#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$ROOT_DIR"

log() {
  printf '\n[deploy] %s\n' "$1"
}

fail() {
  printf '\n[deploy] %s\n' "$1" >&2
  exit 1
}

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    fail "required command not found: $1"
  fi
}

require_command npm
require_command pm2
require_command lsof

[[ -d "$APP_DIR" ]] || fail "app directory not found: $APP_DIR"
[[ -f "$APP_DIR/package.json" ]] || fail "package.json not found in: $APP_DIR"

CURRENT_BRANCH="${DEPLOY_BRANCH:-${GITHUB_REF_NAME:-$(git -C "$ROOT_DIR" branch --show-current 2>/dev/null || true)}}"

[[ -n "$CURRENT_BRANCH" ]] || fail "deploy branch could not be resolved. set DEPLOY_BRANCH or run from a checked-out branch."

case "$CURRENT_BRANCH" in
  main)
    PORT="4000"
    PROCESS_NAME="planlog-frontend-main"
    ;;
  dev)
    PORT="4001"
    PROCESS_NAME="planlog-frontend-dev"
    ;;
  *)
    fail "current branch is \"$CURRENT_BRANCH\". deploy is allowed only on \"main\" or \"dev\"."
    ;;
esac

log "branch: $CURRENT_BRANCH"
log "port: $PORT"
log "process: $PROCESS_NAME"

# 운영 중인 .next / node_modules 를 건드리지 않도록 별도 폴더에서 빌드한 뒤 교체한다.
# (예전에는 운영 폴더에서 지우고 빌드해서, 빌드가 끝날 때까지 사이트가 깨져 있었다)
BUILD_DIR="$(dirname "$ROOT_DIR")/.planlog-frontend-build-$CURRENT_BRANCH"
lock_hash() { shasum "$APP_DIR/package-lock.json" | cut -d' ' -f1; }

log "sync sources to $BUILD_DIR"
mkdir -p "$BUILD_DIR"
rsync -a --delete --exclude .git --exclude '.next*' --exclude node_modules --exclude .lock-hash "$APP_DIR/" "$BUILD_DIR/"

if [[ ! -d "$BUILD_DIR/node_modules" || "$(cat "$BUILD_DIR/.lock-hash" 2>/dev/null || true)" != "$(lock_hash)" ]]; then
  log "install dependencies"
  npm --prefix "$BUILD_DIR" ci
  lock_hash > "$BUILD_DIR/.lock-hash"
fi

log "build next app"
rm -rf "$BUILD_DIR/.next"
(cd "$BUILD_DIR" && npm run build)

if ! cmp -s "$BUILD_DIR/node_modules/.package-lock.json" "$APP_DIR/node_modules/.package-lock.json"; then
  log "update runtime dependencies"
  npm --prefix "$APP_DIR" ci
fi

log "swap build output"
rm -rf "$APP_DIR/.next.previous"
if [[ -d "$APP_DIR/.next" ]]; then
  # 이미 페이지를 열어 둔 사용자가 쓰는 이전 청크를 남겨 둔다
  cp -Rn "$APP_DIR/.next/static/" "$BUILD_DIR/.next/static/" 2>/dev/null || true
  mv "$APP_DIR/.next" "$APP_DIR/.next.previous"
fi
mv "$BUILD_DIR/.next" "$APP_DIR/.next"

if pm2 describe "$PROCESS_NAME" >/dev/null 2>&1; then
  log "delete existing pm2 process"
  pm2 delete "$PROCESS_NAME"
fi

EXISTING_PIDS="$(lsof -ti tcp:"$PORT" -sTCP:LISTEN || true)"
if [[ -n "$EXISTING_PIDS" ]]; then
  log "kill process using port $PORT"
  while IFS= read -r pid; do
    [[ -n "$pid" ]] || continue
    kill -9 "$pid"
  done <<< "$EXISTING_PIDS"
fi

log "start next server on port $PORT with pm2"
pm2 start "$APP_DIR/node_modules/next/dist/bin/next" \
  --name "$PROCESS_NAME" \
  --cwd "$APP_DIR" \
  --interpreter node \
  -- start --port "$PORT"

log "health check"
for _ in $(seq 1 30); do
  if curl -fsS -o /dev/null "http://localhost:$PORT/"; then HEALTHY=1; break; fi
  sleep 1
done
if [[ -z "${HEALTHY:-}" ]]; then
  if [[ -d "$APP_DIR/.next.previous" ]]; then
    log "health check failed. restore previous build"
    rm -rf "$APP_DIR/.next"
    mv "$APP_DIR/.next.previous" "$APP_DIR/.next"
    pm2 restart "$PROCESS_NAME"
  fi
  fail "new build did not respond on port $PORT"
fi

log "save pm2 process list"
pm2 save

log "deploy completed"
