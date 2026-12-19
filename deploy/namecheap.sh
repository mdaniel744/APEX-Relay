#!/usr/bin/env bash
# Run as root from a clean, pinned Git checkout. Requires systemd, Node 24+,
# Nginx and the host's existing Certbot installation and ACME account.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
[[ $EUID = 0 ]] || { echo 'Administrative access is required.'; exit 1; }
exec 9>/run/apex-relay-deploy.lock
flock -n 9 || { echo 'Another release is in progress.'; exit 1; }
site=apexrelaysports.com
base=/opt/apex-relay
envfile=/etc/apex-relay.env
unit=/etc/systemd/system/apex-relay.service
cfg=/etc/nginx/conf.d/apex-relay.conf
acme=/var/www/apex-relay-acme
commit=$(git rev-parse HEAD)
git diff --quiet HEAD -- || { echo 'Tracked changes found. Use a clean checkout.'; exit 1; }
work=$(mktemp -d /run/apex-relay.XXXXXXXX)
chmod 755 "$work"
trap 'rm -f "$work"/{source.tar,old.conf,old.service,body,headers,connected.env,previous.env}; rmdir "$work" || true' EXIT

ready() {
  curl --fail --silent --max-time 12 -H "Host: www.$site" http://127.0.0.1:4549/api/health -o "$work/body" || return 1
  grep -q '"ready":true,"service":"apex-relay"' "$work/body" || return 1
  if [[ -f "$work/connected.env" ]]; then
    grep -q '"catalogSource":"ecom"' "$work/body" && grep -Eq '"visibleProducts":[1-9]' "$work/body" || return 1
  fi
  return 0
}

build() {
  /usr/bin/node -e 'if (+process.versions.node.split(".")[0]<24) process.exit(1)'
  if [[ -f "$unit" ]] && ! grep -qx 'Description=Apex Relay storefront' "$unit"; then
    echo "Service name is occupied."; exit 1
  fi
  if ! systemctl is-active --quiet apex-relay && ss -H -ltn 'sport = :4549' | grep -q .; then
    echo 'Port 4549 already in use.'; exit 1
  fi
  install -d -m 755 "$base/releases"
  release="$commit-$(date +%s)"
  dst="$base/releases/$release"
  git archive --format tar HEAD > "$work/source.tar"
  chmod 644 "$work/source.tar"
  systemd-run --unit="apex-build-$$" --wait --pipe --collect \
    -p DynamicUser=yes -p PrivateTmp=yes -p ProtectHome=yes \
    -p CacheDirectory=apex-relay-build -p MemoryMax=3100M -p Nice=10 \
    /bin/bash -s -- "$release" "$work/source.tar" < deploy/build.sh
  output="/var/cache/apex-relay-build/$release/.next-payments/standalone"
  test -s "$output/server.js"
  mkdir "$dst"
  cp -a --no-preserve=ownership "$output/." "$dst/"
  chmod -R a+rX "$dst"
  test ! -e "$dst/.next-payments/cache" || mv "$dst/.next-payments/cache" "$dst/build-cache"
  ln -s /var/cache/apex-relay "$dst/.next-payments/cache"
  if [[ ! -e "$envfile" ]]; then
    (umask 077
     {
       echo "APEX_ORIGIN=https://www.$site"
       echo 'APEX_DATA_DIR=/var/lib/apex-relay'
       echo "APEX_SECRET=$(openssl rand -hex 32)"
       echo "APEX_ADMIN_KEY=$(openssl rand -hex 24)"
       echo 'APEX_LIVE_PAYMENTS=false'
       echo 'APEX_BANK_TRANSFER_ENABLED=false'
       echo 'APEX_CRYPTO_PROVIDER='
       echo 'APEX_CATALOG_VERIFIED=false'
       echo 'APEX_PUBLIC_STORE=false'
       echo 'APEX_GOOGLE_FEED=false'
       echo 'SALES_TAX_BPS={}'
     } > "$envfile")
  fi
  chmod 600 "$envfile"
  old=$(readlink "$base/current" || true)
  if [[ -f "$unit" ]]; then cp "$unit" "$work/old.service"; fi
  if [[ -f "$work/connected.env" ]]; then
    cmp -s "$work/previous.env" "$envfile" || { echo "The configuration changed during build."; exit 1; }
    node deploy/prepare-release.mjs --backup
  fi
  install -m 644 deploy/apex-relay.service "$unit"
  ln -s "$dst" "$base/next-$$"
  mv -Tf "$base/next-$$" "$base/current"
  if [[ -f "$work/connected.env" ]]; then
    install -m 600 "$work/connected.env" "$envfile.new-$$"
    mv -Tf "$envfile.new-$$" "$envfile"
  fi
  systemctl daemon-reload
  if systemctl restart apex-relay; then
    for i in {1..45}; do
      if ready && curl -fsS --max-time 15 http://127.0.0.1:4549/ -o "$work/body" && grep -q 'Shop by category' "$work/body"; then
        if [[ -f "$work/connected.env" ]] && ! grep -q 'name="robots" content="index, follow"' "$work/body"; then
          echo "Indexing is disabled on the new release."
          break
        fi
        systemctl enable apex-relay
        echo "Release $commit ready on loopback."
        return 0
      fi
      sleep 1
    done
  fi
  echo "Startup failed. Restoring previous release if present."
  if [[ -n "$old" && -f "$work/old.service" ]]; then
    if [[ -f "$work/previous.env" ]]; then install -m 600 "$work/previous.env" "$envfile"; fi
    ln -sfnT "$old" "$base/current"
    cp "$work/old.service" "$unit"
    systemctl daemon-reload
    systemctl restart apex-relay
  else
    systemctl stop apex-relay
  fi
  exit 1
}

publish_config() {
  if [[ -f "$cfg" ]]; then
    grep -qx '# Managed by Apex Relay' "$cfg" || { echo "Existing virtual host is unmanaged."; exit 1; }
    cp "$cfg" "$work/old.conf"
  fi
  install -m 644 "$1" "$cfg"
  if ! nginx -t || ! systemctl reload nginx; then
    if [[ -f "$work/old.conf" ]]; then cp "$work/old.conf" "$cfg"; else unlink "$cfg"; fi
    nginx -t && systemctl reload nginx
    exit 1
  fi
}

https() {
  ready || { echo 'Start the app first.'; exit 1; }
  nginx -t
  if [[ ! -f "$cfg" ]]; then
    if nginx -T 2>/dev/null | grep -E '^[[:space:]]*server_name.*apexrelaysports\.com' > /dev/null; then
      echo "An existing host already serves this name."; exit 1
    fi
  fi
  for name in "$site" "www.$site"; do
    ips=$(getent ahostsv4 "$name." | awk '{print $1}' | sort -u) || true
    if [[ -z "$ips" ]] || ! ip -4 -o addr show | awk '{split($4,a,"/");print a[1]}' | grep -Fxq "$ips"; then
      echo "Check public DNS for $name before issuing TLS."; exit 1
    fi
  done
  install -d -m 755 "$acme/.well-known/acme-challenge"
  if [[ ! -e "$cfg" ]]; then publish_config deploy/http.conf; fi
  certbot certonly --non-interactive --webroot --webroot-path "$acme" \
    --cert-name "$site" --keep-until-expiring -d "$site" -d "www.$site" \
    --deploy-hook 'nginx -t && systemctl reload nginx'
  publish_config deploy/https.conf
  verify
}

verify() {
  ready
  local www="https://www.$site"
  for url in "http://$site" "https://$site" "http://www.$site"; do
    [[ "$(curl -sS --max-time 15 -o /dev/null -w '%{redirect_url}' "$url/shop?check=1")" == "$www/shop?check=1" ]]
  done
  node deploy/indexing.mjs
  for route in / /shop /cart /checkout /api/health /hero.webp /robots.txt; do
    curl -fsS --max-time 25 -D "$work/headers" "$www$route" -o "$work/body"
    grep -Eq '^HTTP/[^ ]+ 200' "$work/headers"
    case "$route" in
      /) grep -q 'Shop by category' "$work/body" ;;
      /api/health) grep -q '"ready":true,"service":"apex-relay"' "$work/body" ;;
    esac
    echo "HTTPS 200 $route"
  done
  echo "Verified HTTPS and redirects for $www"
  systemctl is-active apex-relay nginx
}

case "$1" in
  release)
    test -f "$envfile" && test -f "$unit" && test -L "$base/current" || { echo "No existing Apex Relay service."; exit 1; }
    install -m 600 "$envfile" "$work/previous.env"
    node deploy/prepare-release.mjs "$work"
    build
    verify
    ;;
  build) build ;;
  https) https ;;
  verify) verify ;;
  *) echo 'Usage: bash deploy/namecheap.sh build|https|verify'; exit 2 ;;
esac
