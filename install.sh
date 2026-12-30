#!/usr/bin/env bash
# Install the ZCode RTL text injector for the current user (Linux).
# Usage:
#   ./install.sh
#   ZCODE_BIN=/path/to/zcode RTL_PORT=9223 ./install.sh
set -euo pipefail

PORT="${RTL_PORT:-9223}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SHARE_DIR="$HOME/.local/share/zcode-rtl"
BIN_DIR="$HOME/.local/bin"
APPS_DIR="$HOME/.local/share/applications"
WRAPPER="$BIN_DIR/zcode-rtl"
DESKTOP="$APPS_DIR/zcode.desktop"

if [ "$(uname -s)" != "Linux" ]; then
  echo "Error: this installer currently supports Linux only." >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 22 or newer is required (for the built-in WebSocket)." >&2
  exit 1
fi
if ! node -e 'process.exit(typeof WebSocket === "undefined" ? 1 : 0)' 2>/dev/null; then
  echo "Error: Node.js 22 or newer is required (found $(node -v))." >&2
  exit 1
fi

# Locate the ZCode executable.
APP_BIN="${ZCODE_BIN:-}"
if [ -z "$APP_BIN" ]; then
  for candidate in \
    /opt/ZCode/zcode \
    "$(command -v zcode 2>/dev/null || true)" \
    /usr/bin/zcode \
    /usr/local/bin/zcode; do
    if [ -n "$candidate" ] && [ -x "$candidate" ]; then
      APP_BIN="$candidate"
      break
    fi
  done
fi
if [ -z "$APP_BIN" ] || [ ! -x "$APP_BIN" ]; then
  echo "Error: ZCode executable not found." >&2
  echo "Set ZCODE_BIN=/path/to/zcode and run the installer again." >&2
  exit 1
fi

mkdir -p "$SHARE_DIR" "$BIN_DIR" "$APPS_DIR"
install -m 644 "$REPO_DIR/daemon/inject.mjs" "$SHARE_DIR/inject.mjs"
install -m 644 "$REPO_DIR/daemon/rtl-inject.js" "$SHARE_DIR/rtl-inject.js"

cat > "$WRAPPER" <<EOF
#!/usr/bin/env bash
# Launch ZCode with the Chrome DevTools Protocol enabled and the RTL
# text injector attached.
set -u

RTL_DIR="$SHARE_DIR"
export RTL_PORT="$PORT"
LOG="\$RTL_DIR/inject.log"

if ! pgrep -f "\$RTL_DIR/inject.mjs" >/dev/null 2>&1; then
  printf '\n--- %s ---\n' "\$(date -Is)" >>"\$LOG"
  setsid nohup node "\$RTL_DIR/inject.mjs" >>"\$LOG" 2>&1 &
fi

exec "$APP_BIN" --remote-debugging-port="$PORT" "\$@"
EOF
chmod +x "$WRAPPER"

# Desktop entry: derive from the system entry when present, so name/icon match.
# ZCode deletes ~/.local/share/applications/zcode.desktop on startup when it
# contains the exact line "Comment=ZCode Desktop App" (it treats it as a
# leftover it wrote itself) and a system entry exists. Keep a different
# Comment so ZCode preserves our override.
SYSTEM_DESKTOP="/usr/share/applications/zcode.desktop"
if [ -f "$SYSTEM_DESKTOP" ]; then
  sed -E \
    -e "s|^Exec=.*|Exec=$WRAPPER %U|" \
    -e "s|^Comment=.*|Comment=ZCode Desktop App (RTL text)|" \
    "$SYSTEM_DESKTOP" > "$DESKTOP"
else
  cat > "$DESKTOP" <<EOF
[Desktop Entry]
Name=ZCode
Exec=$WRAPPER %U
Terminal=false
Type=Application
Icon=zcode
StartupWMClass=ZCode
Comment=ZCode Desktop App (RTL text)
MimeType=x-scheme-handler/zcode;
Categories=Development;
EOF
fi

# Refresh KDE's application cache if available.
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 >/dev/null 2>&1 || true
elif command -v kbuildsycoca5 >/dev/null 2>&1; then
  kbuildsycoca5 >/dev/null 2>&1 || true
fi

# If ZCode is already running with the DevTools port, restart the injector
# so the new files take effect in the open window.
if curl -s -m 1 "http://127.0.0.1:$PORT/json/list" >/dev/null 2>&1; then
  pkill -f "$SHARE_DIR/inject.mjs" 2>/dev/null || true
  sleep 0.5
  printf '\n--- %s (installer restart) ---\n' "$(date -Is)" >> "$SHARE_DIR/inject.log"
  setsid nohup node "$SHARE_DIR/inject.mjs" >> "$SHARE_DIR/inject.log" 2>&1 &
  echo "Injector restarted for the running ZCode window."
fi

cat <<EOF

Installed:
  $WRAPPER
  $SHARE_DIR/inject.mjs
  $SHARE_DIR/rtl-inject.js
  $DESKTOP

Next step:
  Quit ZCode completely and start it again from the applications menu
  (or run: $WRAPPER). The first launch must use the wrapper so ZCode starts
  with the DevTools port enabled.

Logs: $SHARE_DIR/inject.log
EOF
