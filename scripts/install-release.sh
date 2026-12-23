#!/usr/bin/env bash
set -euo pipefail

SKIP_CHECKSUM=false
ARTIFACT=""
for arg in "$@"; do
  if [ "$arg" = "--skip-checksum" ]; then
    SKIP_CHECKSUM=true
  else
    ARTIFACT="$arg"
  fi
done

if [ -z "$ARTIFACT" ] || [ ! -f "$ARTIFACT" ]; then
  echo "Usage: bash scripts/install-release.sh [--skip-checksum] <path-to-artifact.tar.gz>" >&2
  exit 1
fi

BASE_DIR="${BASE_DIR:-/opt/magnifique-design}"
DATA_DIR="${DATA_DIR:-/var/lib/magnifique-design/data}"
RELEASES_DIR="$BASE_DIR/releases"

if [ "$SKIP_CHECKSUM" = "false" ]; then
  if [ ! -f "${ARTIFACT}.sha256" ]; then
    echo "ERROR: Missing checksum sidecar ${ARTIFACT}.sha256" >&2
    exit 1
  fi
  (cd "$(dirname "$ARTIFACT")" && sha256sum -c "$(basename "${ARTIFACT}.sha256")")
fi

# Validate archive entries for path traversal or unsafe links
if tar -tzf "$ARTIFACT" | grep -qE '(^/|(^|/)\.\.(/|$))'; then
  echo "ERROR: Archive contains absolute or traversal paths" >&2
  exit 1
fi
if tar -tvzf "$ARTIFACT" | grep -qE '^[lh].* -> (/|\.\.)'; then
  echo "ERROR: Archive contains unsafe symlink or hard-link targets" >&2
  exit 1
fi

TMP_EXTRACT="$(mktemp -d /tmp/md-install-stage-XXXXXX)"
trap 'rm -rf "$TMP_EXTRACT"' EXIT

tar -xzf "$ARTIFACT" -C "$TMP_EXTRACT"
TOP_COUNT="$(find "$TMP_EXTRACT" -mindepth 1 -maxdepth 1 -type d | wc -l)"
if [ "$TOP_COUNT" -ne 1 ]; then
  echo "ERROR: Archive must contain exactly one top-level release directory" >&2
  exit 1
fi

EXTRACTED_DIR="$(find "$TMP_EXTRACT" -mindepth 1 -maxdepth 1 -type d)"
TOP_DIR="$(basename "$EXTRACTED_DIR")"

if [ ! -f "$EXTRACTED_DIR/RELEASE_MANIFEST.json" ]; then
  echo "ERROR: Missing RELEASE_MANIFEST.json in $TOP_DIR" >&2
  exit 1
fi

mkdir -p "$RELEASES_DIR"
TARGET_DIR="$RELEASES_DIR/$TOP_DIR"
if [ -e "$TARGET_DIR" ]; then
  echo "ERROR: Release $TARGET_DIR already exists (version collision)" >&2
  exit 1
fi

mv "$EXTRACTED_DIR" "$TARGET_DIR"
ln -sfn "$DATA_DIR" "$TARGET_DIR/.data"

if ! DATA_DIR="$DATA_DIR" bash "$TARGET_DIR/scripts/preflight-storage.sh"; then
  echo "ERROR: Storage preflight failed; leaving current release unchanged" >&2
  exit 1
fi

TMP_LINK="$BASE_DIR/.current.tmp.$$"
ln -s "$TARGET_DIR" "$TMP_LINK"
mv -Tf "$TMP_LINK" "$BASE_DIR/current"

echo "Installed $TOP_DIR -> $BASE_DIR/current (data -> $DATA_DIR)"
