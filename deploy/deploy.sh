#!/usr/bin/env bash
# Push-to-deploy for the Namecheap VPS. Started by deploy/webhook-server.cjs (or
# by hand as root) from the build checkout in /var/www/apex-relay.
#
# Builds the same way as `deploy/namecheap.sh build`: an unprivileged transient
# systemd build, staged into /opt/apex-relay/releases/<commit>-<epoch>, with the
# `current` symlink flipped atomically. It never touches apex-relay.service,
# /etc/apex-relay.env, nginx or the contents of /var/lib/apex-relay. If the new
# release fails its health check, `current` goes back to the previous release.
#
# Everything runs inside main(), so bash parses the whole file before the
# `git pull` below can replace it on disk.
set -Eeuo pipefail

main() {
  [[ $EUID = 0 ]] || { echo 'Administrative access is required.'; exit 1; }
  local repo=/var/www/apex-relay
  local branch="${DEPLOY_BRANCH:-main}"
  local base=/opt/apex-relay
  local keep=4
  local site=www.apexrelaysports.com
  cd "$repo"

  # Shared with deploy/namecheap.sh so manual and automatic releases never overlap.
  exec 9>/run/apex-relay-deploy.lock
  flock -n 9 || { echo 'Another release is in progress.'; exit 1; }
  echo "=== Apex Relay deploy started $(date -Is)"

  git fetch --quiet origin "$branch"
  git checkout --quiet "$branch"
  git pull --ff-only --quiet origin "$branch"
  git diff --quiet HEAD -- || { echo 'Tracked changes found in the build checkout.'; exit 1; }
  local commit old
  commit=$(git rev-parse HEAD)
  old=$(readlink "$base/current" || true)
  if [[ "${FORCE:-0}" != 1 && "$(basename "$old")" == "$commit"-* ]]; then
    echo "Commit $commit is already live. Nothing to do."
    return 0
  fi
  /usr/bin/node -e 'if (+process.versions.node.split(".")[0]<24) process.exit(1)'

  # Global on purpose: the EXIT trap runs after main returns.
  work=$(mktemp -d /run/apex-relay.XXXXXXXX)
  chmod 755 "$work"
  trap 'rm -rf "$work"' EXIT

  ready() {
    curl --fail --silent --max-time 12 -H "Host: $site" \
      http://127.0.0.1:4549/api/health -o "$work/body" || return 1
    grep -q '"ready":true,"service":"apex-relay"' "$work/body" &&
      grep -q '"catalogSource":"ecom"' "$work/body" &&
      grep -Eq '"visibleProducts":[1-9]' "$work/body"
  }

  # Build: identical to namecheap.sh, in an unprivileged sandbox.
  install -d -m 755 "$base/releases"
  local release="$commit-$(date +%s)"
  local dst="$base/releases/$release"
  git archive --format tar HEAD > "$work/source.tar"
  chmod 644 "$work/source.tar"
  echo "Building $release"
  systemd-run --unit="apex-build-$$" --wait --pipe --collect \
    -p DynamicUser=yes -p PrivateTmp=yes -p ProtectHome=yes \
    -p CacheDirectory=apex-relay-build -p MemoryMax=3100M -p Nice=10 \
    /bin/bash -s -- "$release" "$work/source.tar" < deploy/build.sh
  local cache
  cache=$(readlink -f /var/cache/apex-relay-build)
  local output="$cache/$release/.next-payments/standalone"
  test -s "$output/server.js"

  # Stage the release exactly like namecheap.sh.
  mkdir "$dst"
  cp -a --no-preserve=ownership "$output/." "$dst/"
  chmod -R a+rX "$dst"
  test ! -e "$dst/.next-payments/cache" || mv "$dst/.next-payments/cache" "$dst/build-cache"
  ln -s /var/cache/apex-relay "$dst/.next-payments/cache"
  rm -rf "${cache:?}/$release"

  # Back up the order database before the new code can migrate it. The store
  # applies its own SQLite schema and catalog migrations on startup; the
  # migrations/ folder is only for the optional Postgres backend.
  node deploy/prepare-release.mjs --backup
  if grep -q '^DATABASE_URL=.\+' /etc/apex-relay.env; then
    echo 'DATABASE_URL is set: apply migrations/*.sql by hand before relying on Postgres.'
  fi

  # Flip `current` atomically and restart.
  ln -s "$dst" "$base/next-$$"
  mv -Tf "$base/next-$$" "$base/current"
  local ok=0
  if systemctl restart apex-relay; then
    for _ in {1..60}; do
      if ready && curl -fsS --max-time 15 -H "Host: $site" http://127.0.0.1:4549/ -o "$work/home" &&
        grep -q 'Shop by category' "$work/home"; then
        ok=1; break
      fi
      sleep 1
    done
  fi

  if [[ $ok != 1 ]]; then
    echo "Release $release failed its health check. Rolling back to ${old:-nothing}."
    if [[ -n "$old" ]]; then
      ln -s "$old" "$base/prev-$$"
      mv -Tf "$base/prev-$$" "$base/current"
      systemctl restart apex-relay
      for _ in {1..60}; do ready && break; sleep 1; done
      ready && echo "Rolled back to $(basename "$old")." || echo 'Rollback did not pass the health check either.'
    fi
    rm -rf "${dst:?}"
    exit 1
  fi
  echo "Health: $(cat "$work/body")"
  echo "Release $release is live."

  # Keep the newest $keep releases, never the live one or the one it replaced.
  local live
  live=$(readlink -f "$base/current")
  ls -1dt "$base"/releases/*/ | sed 's:/$::' | tail -n +$((keep + 1)) | while read -r dir; do
    [[ "$dir" == "$live" || "$dir" == "$old" ]] && continue
    echo "Pruning $(basename "$dir")"
    rm -rf "${dir:?}"
  done
  echo "=== Apex Relay deploy finished $(date -Is)"
}

main "$@"
exit
