# ZCode RTL

Arabic RTL text for ZCode on Linux.

[العربية](README.md)

ZCode is Electron and has no RTL support, and its plugins cannot change the UI.
This launches ZCode with the DevTools protocol and injects CSS/JS into the
renderer at runtime. App files are not modified, so updates keep it working.

## What it does

- Arabic message blocks, lists, tables, quotes and user bubbles get `dir="rtl"`.
- Composer is RTL when empty and flips to LTR when you type English.
- Code (`pre`, `code`) stays LTR. English text is untouched.
- Interactive AI question dialogs (AskUserQuestion) get RTL too.
- Arabic blocks go RTL when the first strong letter is Arabic, or when Arabic words outnumber Latin words (lines starting with an English file name).

## Requirements

- Linux, Node.js 22+, ZCode desktop (tested on 4.2.1)

## Install

```bash
./install.sh
```

This installs `~/.local/share/zcode-rtl/`, a launcher at
`~/.local/bin/zcode-rtl`, and a desktop entry override
`~/.local/share/applications/zcode.desktop`.

Then quit ZCode completely and start it again from the applications menu
(or run `~/.local/bin/zcode-rtl`). The first launch must go through the
launcher to enable `--remote-debugging-port=9223`.

Options: `ZCODE_BIN=/path/to/zcode ./install.sh`, `RTL_PORT=9224 ./install.sh`.

## Uninstall

```bash
./uninstall.sh
```

Start ZCode normally afterwards.

## Troubleshooting

- Log: `~/.local/share/zcode-rtl/inject.log`
- Port check: `curl -s http://127.0.0.1:9223/json/list`
  → look for a `page` target with `renderer/index.html` in the URL.

## Adapting to another Electron app

1. Start the app with `--remote-debugging-port=9223`.
2. Find its window URL: `curl -s http://127.0.0.1:9223/json/list`.
3. Run the daemon: `RTL_TARGET='<url-regex>' node daemon/inject.mjs`
   Env vars in `daemon/inject.mjs`: `RTL_PORT`, `RTL_TARGET`, `RTL_EXCLUDE`,
   `RTL_SCRIPT`.
4. Change the selectors at the top of `daemon/rtl-inject.js`
   (`MESSAGE_ROOTS`, `PLAIN_SELECTOR`, `EDITOR_SELECTOR`, `INPUT_SELECTOR`,
   `CODE_ROOTS`).
5. Wrap the app with a launcher like `~/.local/bin/zcode-rtl`.

Only works with Electron apps; non-Electron apps are out.

## Security

While running, Chromium listens on `127.0.0.1:9223`. Any local process can
use it to control the renderer while the app is open.
