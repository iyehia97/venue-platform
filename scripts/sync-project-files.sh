#!/usr/bin/env bash
# Mirror the committed tree (plus a git bundle with full history) to the shared project folder.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${1:-/mnt/project-files/venue-platform}"
mkdir -p "$DEST/"
find "$DEST/" -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +
git -C "$ROOT" archive HEAD | tar -x -C "$DEST/"
git -C "$ROOT" bundle create "$DEST/venue-platform.bundle" --all >/dev/null 2>&1
echo "synced $(git -C "$ROOT" rev-parse --short HEAD) to $DEST"
