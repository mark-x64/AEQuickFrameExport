#!/usr/bin/env bash
# Dev install: symlink this folder into Adobe's CEP extensions directory
# and enable loading of unsigned extensions. macOS only.
set -euo pipefail

BUNDLE_ID="com.mark.aequickframeexport"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXT_DIR="$HOME/Library/Application Support/Adobe/CEP/extensions"
TARGET="$EXT_DIR/$BUNDLE_ID"

mkdir -p "$EXT_DIR"

if [ -L "$TARGET" ] || [ -e "$TARGET" ]; then
  echo "Removing existing: $TARGET"
  rm -rf "$TARGET"
fi

ln -s "$SRC_DIR" "$TARGET"
echo "Linked $SRC_DIR → $TARGET"

# Enable unsigned extensions for CEP 11 (AE 2022+)
for v in 11 12; do
  defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1
  defaults write "com.adobe.CSXS.$v" LogLevel 2
done
echo "Enabled PlayerDebugMode for CSXS 11 and 12."
echo "Restart After Effects, then open: Window → Extensions → Quick Frame Export"
echo "Debug panel: http://localhost:8088"
