// Attaches to an Electron app's renderer over the Chrome DevTools Protocol
// and injects the RTL text helper (rtl-inject.js) into every document.
//
// Requires Node.js 22+ (for the built-in WebSocket global).
//
// Environment variables (all optional):
//   RTL_PORT     DevTools port the app was launched with   (default: 9223)
//   RTL_TARGET   Regex matching the renderer page URL      (default: index\.html)
//   RTL_EXCLUDE  Regex of page URLs to skip                (default: ZCode child windows)
//   RTL_SCRIPT   Path to the script to inject              (default: ./rtl-inject.js)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.RTL_PORT || 9223);
const TARGET = new RegExp(process.env.RTL_TARGET || 'index\\.html(\\?|#|$)');
const EXCLUDE = new RegExp(
  process.env.RTL_EXCLUDE ?? 'plugin-sandbox|resource-manager|cua-permission|devtools',
);
const SCRIPT_PATH =
  process.env.RTL_SCRIPT || fileURLToPath(new URL('./rtl-inject.js', import.meta.url));
const script = fs.readFileSync(SCRIPT_PATH, 'utf8');

const attached = new Map(); // targetId -> connection state
let misses = 0;

function isTarget(t) {
  if (t.type !== 'page') return false;
  const url = t.url || '';
  return TARGET.test(url) && !EXCLUDE.test(url);
}

function connect(target) {
  let ws;
  try {
    ws = new WebSocket(target.webSocketDebuggerUrl);
  } catch {
    return;
  }
  const state = { ws, nextId: 0, pending: new Map() };
  attached.set(target.id, state);

  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++state.nextId;
      state.pending.set(id, resolve);
      try {
        ws.send(JSON.stringify({ id, method, params }));
      } catch {
        resolve(null);
      }
    });

  ws.addEventListener('open', async () => {
    await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: script });
    await send('Runtime.evaluate', { expression: script });
  });

  ws.addEventListener('message', (ev) => {
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    if (msg.id && state.pending.has(msg.id)) {
      state.pending.get(msg.id)(msg);
      state.pending.delete(msg.id);
    }
  });

  const drop = () => {
    if (attached.get(target.id) === state) attached.delete(target.id);
  };
  ws.addEventListener('close', drop);
  ws.addEventListener('error', drop);
}

async function poll() {
  let targets;
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`, {
      signal: AbortSignal.timeout(1500),
    });
    targets = await res.json();
    misses = 0;
  } catch {
    misses++;
    // Port never appeared, or the app was closed. Exit so the daemon is not left behind.
    if (misses > 90) process.exit(0);
    return;
  }

  const pages = targets.filter(isTarget);
  const ids = new Set(pages.map((p) => p.id));
  for (const t of pages) {
    if (!attached.has(t.id)) connect(t);
  }
  for (const [id, state] of attached) {
    if (!ids.has(id)) {
      try {
        state.ws.close();
      } catch {}
      attached.delete(id);
    }
  }
}

setInterval(poll, 500);
poll();
