#!/usr/bin/env bash
set -euo pipefail

APP_NAME=${APP_NAME:-sportwarren-api}
APP_ROOT=${APP_ROOT:-/opt/sportwarren-api}
SHARED_DIR="$APP_ROOT/shared"
RELEASES_DIR="$APP_ROOT/releases"
CURRENT_LINK="$APP_ROOT/current"
KEEP_RELEASES=${KEEP_RELEASES:-3}
PORT=${PORT:-5200}

if [ $# -lt 1 ]; then
  echo "Usage: $0 <artifact.tar.gz>"
  exit 1
fi

ARTIFACT_PATH=$1
if [ ! -f "$ARTIFACT_PATH" ]; then
  echo "Artifact not found: $ARTIFACT_PATH"
  exit 1
fi

TIMESTAMP=$(date +%Y%m%d-%H%M%S)
RELEASE_DIR="$RELEASES_DIR/$TIMESTAMP"

mkdir -p "$SHARED_DIR" "$RELEASES_DIR" "$RELEASE_DIR"
mkdir -p "$SHARED_DIR/storage"

tar -C "$RELEASE_DIR" -xzf "$ARTIFACT_PATH"
ln -sfn "$SHARED_DIR/storage" "$RELEASE_DIR/storage"

if [ -d "$SHARED_DIR/.kite-passport" ]; then
  ln -sfn "$SHARED_DIR/.kite-passport" "$RELEASE_DIR/.kite-passport"
fi

# The turning-point analyst shells out to the claude-agent-sdk native CLI,
# which ships as a platform-specific optional dependency — the macOS build
# machine's npm install never fetches the linux-x64 binary, and at ~300MB it
# is far too heavy to bake into every artifact. It lives once in shared/ and
# is symlinked into each release. To (re)create it on the server:
#   cd /tmp && npm pack @anthropic-ai/claude-agent-sdk-linux-x64@<version> \
#     && tar -xzf anthropic-ai-claude-agent-sdk-linux-x64-*.tgz \
#     && mv package /opt/sportwarren-api/shared/claude-agent-sdk-linux-x64
if [ -d "$SHARED_DIR/claude-agent-sdk-linux-x64" ]; then
  _SDK_LINK_DIR="$RELEASE_DIR/turning-point/node_modules/@anthropic-ai"
  if [ -d "$_SDK_LINK_DIR" ]; then
    rm -rf "$_SDK_LINK_DIR/claude-agent-sdk-linux-x64"
    ln -sfn "$SHARED_DIR/claude-agent-sdk-linux-x64" "$_SDK_LINK_DIR/claude-agent-sdk-linux-x64"
  fi
fi

if [ -f "$SHARED_DIR/.env" ]; then
  ln -sfn "$SHARED_DIR/.env" "$RELEASE_DIR/.env"
  # Next.js standalone loads .env from the directory containing server.js, not
  # from process.cwd. Replace the baked-in build-time snapshot with a symlink
  # so runtime-only secrets (KAPSO_API_KEY, WHATSAPP_PHONE_NUMBER_ID, etc.)
  # come from shared/.env on every release.
  if [ -f "$RELEASE_DIR/.next/standalone/.env" ]; then
    rm -f "$RELEASE_DIR/.next/standalone/.env"
  fi
  ln -sfn "$SHARED_DIR/.env" "$RELEASE_DIR/.next/standalone/.env"
fi

# Symlink node_modules from the standalone bundle so Prisma can find
# its CLI and config module (@prisma/config lives in
# .next/standalone/node_modules after build-runtime-artifact.sh copies
# them there). This is cleaned up automatically when the release dir
# is pruned later.
if [ -d "$RELEASE_DIR/.next/standalone/node_modules" ]; then
  ln -sfn "$RELEASE_DIR/.next/standalone/node_modules" "$RELEASE_DIR/node_modules"
fi

# Save previous current link for rollback if PM2 start fails
_PREVIOUS_CURRENT=""
if [ -L "$CURRENT_LINK" ]; then
  _PREVIOUS_CURRENT=$(readlink "$CURRENT_LINK")
fi

ln -sfn "$RELEASE_DIR" "$CURRENT_LINK"

# pm2 caches `cwd` on first start; a reload won't move it to the new release.
# Delete + start guarantees the new release's path is picked up.
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 delete "$APP_NAME" >/dev/null
fi
pm2 start "$APP_ROOT/current/ecosystem.config.cjs" --only "$APP_NAME" --update-env

# If pm2 start failed, rewind current to previous release
if ! pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  echo "⚠️  PM2 start failed — rolling back to previous release"
  if [ -n "$_PREVIOUS_CURRENT" ] && [ -d "$_PREVIOUS_CURRENT" ]; then
    ln -sfn "$_PREVIOUS_CURRENT" "$CURRENT_LINK"
    pm2 start "$APP_ROOT/current/ecosystem.config.cjs" --only "$APP_NAME" --update-env || true
    echo "⚠️  Rolled back to $_PREVIOUS_CURRENT"
  else
    echo "❌ No previous release to roll back to — manual recovery needed"
  fi
  exit 1
fi

pm2 save

find "$RELEASES_DIR" -mindepth 1 -maxdepth 1 -type d | sort | head -n -"$KEEP_RELEASES" | xargs -r rm -rf

echo "Deployed $APP_NAME to $RELEASE_DIR on port $PORT"
