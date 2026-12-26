#!/usr/bin/env bash
set -euo pipefail

DEV_MODE=false
if [ "${1:-}" = "--dev" ]; then
  DEV_MODE=true
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

NODE_VER="$(node -v 2>/dev/null || echo 'missing')"
NPM_VER="$(npm -v 2>/dev/null || echo 'missing')"
if [ "$NODE_VER" = "missing" ] || [ "$NPM_VER" = "missing" ] || ! node -e "const [maj,min]=process.versions.node.split('.').map(Number); process.exit(maj>24||(maj===24&&min>=12)?0:1)" 2>/dev/null; then
  echo "ERROR: Node.js >=24.12.0 and npm required (got node=$NODE_VER, npm=$NPM_VER)" >&2
  exit 1
fi

IS_DIRTY=false
if [ -n "$(git status --porcelain)" ]; then
  IS_DIRTY=true
fi

if [ "$DEV_MODE" = "false" ] && [ "$IS_DIRTY" = "true" ]; then
  echo "ERROR: Working tree is dirty. Commit changes or pass --dev for a development build." >&2
  exit 1
fi

APP_NAME="$(node -e "console.log(require('./package.json').name)")"
APP_VERSION="$(node -e "console.log(require('./package.json').version)")"
GIT_BRANCH="$(git branch --show-current)"
GIT_SHA="$(git rev-parse HEAD)"
SHORT_SHA="$(git rev-parse --short HEAD)"
GIT_TAG="$(git describe --tags --exact-match 2>/dev/null || echo '')"
BUILD_TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

RELEASE_LABEL="${APP_NAME}-v${APP_VERSION}"
if [ "$DEV_MODE" = "true" ]; then
  RELEASE_LABEL="${RELEASE_LABEL}-dev.${SHORT_SHA}"
fi

OUT_DIR="$REPO_ROOT/release-artifacts"
mkdir -p "$OUT_DIR"

ARTIFACT_NAME="${RELEASE_LABEL}.tar.gz"
ARTIFACT_PATH="$OUT_DIR/$ARTIFACT_NAME"
SHA_PATH="${ARTIFACT_PATH}.sha256"

STAGE_PARENT="$(mktemp -d /tmp/md-release-build-XXXXXX)"
BUILD_LOG="$STAGE_PARENT/build.log"
cleanup() {
  local rc=$?
  if [ $rc -ne 0 ] && [ -f "$BUILD_LOG" ]; then
    echo "--- Build failure log ---" >&2
    tail -n 40 "$BUILD_LOG" >&2 || true
  fi
  rm -rf "$STAGE_PARENT"
}
trap cleanup EXIT

STAGE_DIR="$STAGE_PARENT/$RELEASE_LABEL"
mkdir -p "$STAGE_DIR/apps" "$STAGE_DIR/packages" "$STAGE_DIR/scripts" "$STAGE_DIR/infra" "$STAGE_DIR/templates"

npm ci --no-audit --no-fund >"$BUILD_LOG" 2>&1
npm run build >>"$BUILD_LOG" 2>&1

cp -r dist package.json package-lock.json tsconfig.json firebase-applet-config.json "$STAGE_DIR/"
cp -r apps/api "$STAGE_DIR/apps/"
cp -r packages/shared "$STAGE_DIR/packages/"
cp scripts/preflight-storage.sh scripts/install-release.sh scripts/rollback-release.sh "$STAGE_DIR/scripts/"
cp infra/magnifique-design.service "$STAGE_DIR/infra/"
[ -f templates/env.template ] && cp templates/env.template "$STAGE_DIR/templates/"

(cd "$STAGE_DIR" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund >>"$BUILD_LOG" 2>&1)

cat >"$STAGE_DIR/RELEASE_MANIFEST.json" <<EOF
{
  "name": "$APP_NAME",
  "version": "$APP_VERSION",
  "branch": "$GIT_BRANCH",
  "commit": "$GIT_SHA",
  "tag": "$GIT_TAG",
  "dirty": $IS_DIRTY,
  "nodeVersion": "$NODE_VER",
  "npmVersion": "$NPM_VER",
  "builtAtUtc": "$BUILD_TS",
  "artifact": "$ARTIFACT_NAME"
}
EOF

tar -czf "$ARTIFACT_PATH" -C "$STAGE_PARENT" "$RELEASE_LABEL"
SHA256="$(sha256sum "$ARTIFACT_PATH" | awk '{print $1}')"
echo "$SHA256  $ARTIFACT_NAME" >"$SHA_PATH"

MANIFEST_PATH="$OUT_DIR/RELEASE_MANIFEST.json"
cat >"$MANIFEST_PATH" <<EOF
{
  "name": "$APP_NAME",
  "version": "$APP_VERSION",
  "branch": "$GIT_BRANCH",
  "commit": "$GIT_SHA",
  "tag": "$GIT_TAG",
  "dirty": $IS_DIRTY,
  "nodeVersion": "$NODE_VER",
  "npmVersion": "$NPM_VER",
  "builtAtUtc": "$BUILD_TS",
  "artifact": "$ARTIFACT_NAME",
  "sha256": "$SHA256"
}
EOF

echo "Release artifact built: $ARTIFACT_PATH"
echo "SHA256: $SHA256"
