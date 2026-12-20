#!/usr/bin/env bash
# Runs inside a transient unprivileged build service with a separate cache.
set -euo pipefail
export HOME="$CACHE_DIRECTORY" NEXT_TELEMETRY_DISABLED=1
export npm_config_cache="$HOME/npm"
export NODE_OPTIONS="--max-old-space-size=2048"
export APEX_DATA_DIR="$HOME/build-data"
release="$CACHE_DIRECTORY/$1"
mkdir -p "$release"
tar -xf "$2" -C "$release"
cd "$release"
npm ci --include=dev --include=optional --no-audit --no-fund --loglevel=error
node scripts/prepare-gallery.mjs
npm test | tail -10
APEX_PACKAGE=standalone npm run build
npm run check:indexing
test -f .next-payments/standalone/server.js
cp -R public .next-payments/standalone/
cp -R .next-payments/static .next-payments/standalone/.next-payments/
echo "Apex Relay build complete."
