#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-}"
BASE_DIR="${BASE_DIR:-/opt/magnifique-design}"
DATA_DIR="${DATA_DIR:-/var/lib/magnifique-design/data}"
TARGET_DIR="$BASE_DIR/releases/$VERSION"

if [ -z "$VERSION" ] || [ ! -d "$TARGET_DIR" ]; then
  echo "Usage: bash scripts/rollback-release.sh <release-dir-name>" >&2
  exit 1
fi

if [ ! -f "$TARGET_DIR/RELEASE_MANIFEST.json" ] || [ ! -L "$TARGET_DIR/.data" ]; then
  echo "ERROR: Target release $TARGET_DIR is missing RELEASE_MANIFEST.json or .data symlink" >&2
  exit 1
fi

if [ -L "$BASE_DIR/current" ] && [ "$(readlink -f "$BASE_DIR/current")" = "$(readlink -f "$TARGET_DIR")" ]; then
  echo "ERROR: Target release $VERSION is already current" >&2
  exit 1
fi

DATA_DIR="$DATA_DIR" bash "$TARGET_DIR/scripts/preflight-storage.sh"

TMP_LINK="$BASE_DIR/.current.tmp.$$"
ln -s "$TARGET_DIR" "$TMP_LINK"
mv -Tf "$TMP_LINK" "$BASE_DIR/current"

echo "Rolled back $BASE_DIR/current -> $TARGET_DIR (persistent data untouched)"
