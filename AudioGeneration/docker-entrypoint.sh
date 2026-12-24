#!/bin/sh
set -eu

APP_DIR="$(CDPATH= cd -- "$(dirname "$0")" && pwd)"
REPO_ROOT="$(dirname "$APP_DIR")"

: "${TTS_CACHE_DIR:=/data/tts-cache}"
: "${COST_TRACKER_PATH:=/data/cost-tracker.json}"
: "${MANIFEST_PATH:=/data/manifest.json}"
export TTS_CACHE_DIR COST_TRACKER_PATH MANIFEST_PATH

if [ -n "${FIREBASE_SERVICE_ACCOUNT_B64:-}" ]; then
  SA_PATH="${FIREBASE_SERVICE_ACCOUNT_PATH:-/tmp/firebase-service-account.json}"
  mkdir -p "$(dirname "$SA_PATH")"
  printf '%s' "$FIREBASE_SERVICE_ACCOUNT_B64" | tr -d '\r\n' | base64 -d > "$SA_PATH"
  chmod 600 "$SA_PATH"
  export FIREBASE_SERVICE_ACCOUNT_PATH="$SA_PATH"
fi

mkdir -p "$TTS_CACHE_DIR" "$(dirname "$COST_TRACKER_PATH")" "$(dirname "$MANIFEST_PATH")"

# Seed persistent volume files from the deployed image on first boot.
if [ ! -f "$COST_TRACKER_PATH" ] && [ -f "$APP_DIR/cost-tracker.json" ]; then
  cp "$APP_DIR/cost-tracker.json" "$COST_TRACKER_PATH"
fi
if [ ! -f "$MANIFEST_PATH" ] && [ -f "$REPO_ROOT/manifest.json" ]; then
  cp "$REPO_ROOT/manifest.json" "$MANIFEST_PATH"
fi

cd "$APP_DIR"
exec "$@"
