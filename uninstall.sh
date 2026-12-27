#!/usr/bin/env bash
# Remove the ZCode RTL text injector for the current user.
set -euo pipefail

SHARE_DIR="$HOME/.local/share/zcode-rtl"
WRAPPER="$HOME/.local/bin/zcode-rtl"
DESKTOP="$HOME/.local/share/applications/zcode.desktop"

pkill -f "$SHARE_DIR/inject.mjs" 2>/dev/null || true
rm -rf "$SHARE_DIR"
rm -f "$WRAPPER" "$DESKTOP"

if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 >/dev/null 2>&1 || true
elif command -v kbuildsycoca5 >/dev/null 2>&1; then
  kbuildsycoca5 >/dev/null 2>&1 || true
fi

echo "Uninstalled. Start ZCode normally from now on (restart it if it is running)."
