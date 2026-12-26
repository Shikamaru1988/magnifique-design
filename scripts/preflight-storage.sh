#!/usr/bin/env bash
set -euo pipefail

DATA_DIR="${DATA_DIR:-/var/lib/magnifique-design/data}"
REQUIRE_EBS_MOUNT="${REQUIRE_EBS_MOUNT:-false}"
MOUNT_POINT="${MOUNT_POINT:-/var/lib/magnifique-design}"

if [ "$REQUIRE_EBS_MOUNT" = "true" ]; then
  if ! mountpoint -q "$MOUNT_POINT"; then
    echo "PREFLIGHT_FAILED: Required EBS mount point $MOUNT_POINT is not mounted." >&2
    exit 1
  fi
fi

if [ ! -d "$DATA_DIR" ]; then
  echo "PREFLIGHT_FAILED: Persistent data directory $DATA_DIR does not exist." >&2
  exit 1
fi

if [ ! -r "$DATA_DIR" ] || [ ! -w "$DATA_DIR" ]; then
  echo "PREFLIGHT_FAILED: Persistent data directory $DATA_DIR is not readable/writable by $(id -un)." >&2
  exit 1
fi

echo "PREFLIGHT_OK: $DATA_DIR is present and writable."
