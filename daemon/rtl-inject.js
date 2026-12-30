// rtl-inject.js — injected into the app's renderer over CDP.
//
// Sets dir="rtl" on Arabic text blocks (first strong letter is Arabic, or
// Arabic words are the majority), right-aligns them, and keeps code blocks
// LTR. English text is left untouched.
//
// The selectors below are for ZCode 4.2.1. To use this with another
// Electron app, replace them with selectors for that app's UI (see README).
(() => {
  const VERSION = 5;
  if ((window.__electronRtlVersion || 0) >= VERSION) return;
  window.__electronRtlVersion = VERSION;
  // Distinct from the pre-versioned legacy marker (data-rtl-fix /
  // data-zcode-rtl): old copies still running in an already-open window
  // only clear dir attributes that carry their own marker, so they cannot
  // undo what this version sets.
  const MARK = 'data-rtl-fix-3';

  // Letters only (no punctuation), so "ZCode\u060C" counts as a Latin word.
  const RTL_CHAR_RE = /\p{Script=Arabic}|[\u0590-\u05FF]/u;
  const LTR_CHAR_RE = /\p{Script=Latin}/u;
  const RTL_LETTER_RE = /\p{Script=Arabic}|[\u0590-\u05FF]/gu;
  const LTR_LETTER_RE = /\p{Script=Latin}/gu;

  // Rule:
  //  1. First strong character is Arabic -> RTL, even if the line embeds
  //     many English names (normal Arabic prose with technical terms).
  //  2. Starts with Latin -> RTL only when Arabic words outnumber Latin
  //     words (Arabic lines that begin with a file name like "README.md -").
  function pickDir(text) {
    text = text || '';
    let first = null;
    for (const ch of text) {
      if (RTL_CHAR_RE.test(ch)) {
        first = 'rtl';
        break;
      }
      if (LTR_CHAR_RE.test(ch)) {
        first = 'ltr';
        break;
      }
    }
    if (!first) return null;
    if (first === 'rtl') return 'rtl';

    let rtlWords = 0;
    let ltrWords = 0;
    for (const token of text.split(/\s+/)) {
      if (!token) continue;
      const rtl = (token.match(RTL_LETTER_RE) || []).length;
      const ltr = (token.match(LTR_LETTER_RE) || []).length;
      if (rtl === 0 && ltr === 0) continue;
      if (rtl > ltr) rtlWords++;
      else ltrWords++;
    }
    return rtlWords > ltrWords ? 'rtl' : 'ltr';
  }

  // ---- App-specific selectors (ZCode 4.2.1) --------------------------------
  // Markdown message containers. Current ZCode builds render assistant
  // messages inside [data-conversation-selectable]; older builds used .prose.
  const MESSAGE_ROOTS = ['[data-conversation-selectable]', '.prose'];
  const MESSAGE_BLOCK_TAGS = [
    'p',
    'li',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'blockquote',
    'td',
    'th',
    'dt',
    'dd',
    'figcaption',
    'summary',
  ];
  // Plain-text containers of user messages.
  const PLAIN_SELECTOR = [
    '[data-v4-user-input-bubble]',
    '[data-v4-user-input-collapsible-content]',
    '[data-v4-user-input-epilogue-body]',
  ].join(',');
  // Interactive question / elicitation dialog (AskUserQuestion).
  const DIALOG_SELECTOR = '[data-elicitation-dialog-card]';
  // Composer (Lexical contenteditable).
  const EDITOR_SELECTOR = '[data-lexical-editor="true"]';
  // Regular text inputs / textareas get the browser's native dir="auto".
  const INPUT_SELECTOR = 'input:not([type]), input[type="text"], textarea';
  const CODE_ROOTS = ['[data-conversation-selectable]', '.prose'];
  // ---------------------------------------------------------------------------

  const BLOCK_SELECTOR = MESSAGE_BLOCK_TAGS.map((tag) =>
    MESSAGE_ROOTS.map((root) => `${root} ${tag}`).join(', '),
  ).join(',');

  const codePre = CODE_ROOTS.map((root) => `${root} pre`).join(', ');
  const codePreCode = CODE_ROOTS.map((root) => `${root} pre code`).join(', ');
  const codeInline = CODE_ROOTS.map((root) => `${root} code`).join(', ');

  const CSS = `
    ${codePre},
    ${codePreCode} {
      direction: ltr;
      text-align: left;
      unicode-bidi: isolate;
    }
    ${codeInline} {
      unicode-bidi: isolate;
    }
    [${MARK}="rtl"] {
      text-align: right;
    }
    [data-elicitation-dialog-card][${MARK}="rtl"] button,
    [data-elicitation-dialog-card][${MARK}="rtl"] .text-left {
      text-align: right;
    }
    [data-elicitation-dialog-card][${MARK}="rtl"] .mr-2 {
      margin-right: 0;
      margin-left: 0.5rem;
    }
    [data-elicitation-dialog-card][${MARK}="rtl"] .ml-2 {
      margin-left: 0;
      margin-right: 0.5rem;
    }
  `;

  function applyDir(el, dir) {
    const hasRtlAttr = el.getAttribute('dir') === 'rtl';
    if (dir === 'rtl') {
      if (!hasRtlAttr) el.setAttribute('dir', 'rtl');
      if (el.getAttribute(MARK) !== 'rtl') {
        el.setAttribute(MARK, 'rtl');
      }
    } else if (el.getAttribute(MARK) === 'rtl') {
      // Only remove the dir attribute we added ourselves.
      if (hasRtlAttr) el.removeAttribute('dir');
      el.removeAttribute(MARK);
    }
  }

  function ensureStyle() {
    let style = document.getElementById('electron-rtl-style');
    if (!style) {
      const root = document.head || document.documentElement;
      if (!root) return;
      style = document.createElement('style');
      style.id = 'electron-rtl-style';
      root.appendChild(style);
    }
    // Replacing the content is required for live updates: an open window
    // already has the previous version's style tag with the same id.
    if (style.textContent !== CSS) style.textContent = CSS;
  }

  function sweep() {
    if (window.__electronRtlVersion !== VERSION) return;
    ensureStyle();

    for (const el of document.querySelectorAll(BLOCK_SELECTOR + ',' + PLAIN_SELECTOR)) {
      applyDir(el, pickDir(el.textContent) === 'rtl' ? 'rtl' : 'ltr');
    }

    for (const el of document.querySelectorAll(DIALOG_SELECTOR)) {
      applyDir(el, pickDir(el.textContent) === 'rtl' ? 'rtl' : 'ltr');
    }

    for (const el of document.querySelectorAll(EDITOR_SELECTOR)) {
      const dir = pickDir(el.textContent);
      // Empty composer defaults to RTL so the placeholder and new Arabic
      // text start on the right; typing Latin flips it to LTR.
      applyDir(el, dir === 'ltr' ? 'ltr' : 'rtl');
    }

    for (const el of document.querySelectorAll(INPUT_SELECTOR)) {
      const inCode = CODE_ROOTS.some((root) => el.closest(root));
      if (!inCode && !el.hasAttribute('dir')) {
        el.setAttribute('dir', 'auto');
      }
    }
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      sweep();
    });
  }

  try {
    const observer = new MutationObserver(schedule);
    observer.observe(document, { childList: true, subtree: true, characterData: true });
  } catch {
    // Observing document may fail at document-start; the interval still runs.
  }
  setInterval(sweep, 800);
  if (document.readyState !== 'loading') sweep();
  document.addEventListener('DOMContentLoaded', schedule);
  window.addEventListener('load', schedule);
})();
