// Rendered — detector content script.
// Deliberately tiny: it is injected into EVERY http(s)/file page. It bails out
// immediately unless the URL looks like a markdown or code/text file AND the
// browser showed it as plain text (i.e. Chrome did not download it and no site
// rendered it). Only then does it ask the SW to inject the renderer stack.

(() => {
  'use strict';
  if (window.__mdluxActive) return;

  const path = location.pathname.toLowerCase();
  const MD_RE = /\.(md|markdown|mdx)$/;
  // Source/config/text files rendered as read-only highlighted code. The
  // viewer only ever assigns highlighted text — nothing is executed.
  const CODE_RE = /\.(c|h|cc|hh|cpp|hpp|cxx|cs|py|java|js|mjs|cjs|ts|tsx|jsx|json|jsonc|yaml|yml|toml|ini|conf|env|xml|sh|bash|zsh|fish|ps1|bat|rb|go|rs|php|swift|kt|kts|scala|lua|r|pl|pm|sql|css|scss|less|diff|patch|txt|log)$/;
  const m = path.match(MD_RE) || path.match(CODE_RE);
  if (!m) return;
  const mode = MD_RE.test(path) ? 'markdown' : 'code';
  const ext = path.split('.').pop();

  // Sites that render these files themselves — never touch them.
  const host = location.hostname;
  if (/(^|\.)github\.com$/.test(host) || /(^|\.)gitlab\.com$/.test(host) ||
      /(^|\.)stackoverflow\.com$/.test(host) || /(^|\.)notion\.so$/.test(host)) return;

  // Only take over documents the browser is showing as raw text. This is a
  // strict whitelist: text/html and the XML family are explicitly OUT — a real
  // web page whose URL merely ends in .php/.js/.md, or an XSLT-styled feed,
  // must never be hijacked.
  const ct = (document.contentType || '').toLowerCase();
  const RAW_TEXT_CT = /^text\/(plain|markdown|x-|css|csv|javascript|ecmascript)|^application\/(json|javascript|ecmascript|x-sh|x-shellscript|toml|yaml|x-yaml)/;
  if (!RAW_TEXT_CT.test(ct)) return;

  // User kill-switch: "Render online files" off restricts the extension to
  // local files. Remote pages pay one storage read before booting (the veil
  // may miss first paint — acceptable, the raw text was going to show anyway
  // when disabled); file:// boots synchronously as before. Storage failure on
  // a remote page fails CLOSED — never render remote content by accident.
  if (location.protocol === 'file:') { boot(); return; }
  try {
    chrome.storage.local.get('mdlux', r => {
      // A failed read must fail CLOSED on remote pages — never render because
      // the preference could not be checked. (A successful read with nothing
      // stored yields r = {}, so fresh installs still boot.)
      if (chrome.runtime.lastError || !r) return;
      if ((r.mdlux || {}).remoteFiles === false) return;
      boot();
    });
  } catch { /* storage unavailable — stay off on remote pages */ }
  return;

  function boot() {
  window.__mdluxActive = true;
  window.__mdluxMeta = { mode, ext };

  // ---- boot veil -----------------------------------------------------------
  // We run at document_start, before first paint: hide the raw text dump and
  // show a spinner on a themed background so there is no white flash. The
  // viewer removes the veil once it has rendered; the failsafe below removes
  // it if the viewer never boots (e.g. file:// access not granted).
  const veil = document.createElement('style');
  veil.id = 'mdlux-boot-style';
  const veilCss = bg => `
    html { background: ${bg} !important; }
    body { visibility: hidden !important; }
    /* The viewer host's inline all:initial resets inherited visibility —
       without this, the shadow UI shows unstyled before its CSS loads. */
    #mdlux-host { visibility: hidden !important; }
    html::after {
      content: ''; position: fixed; inset: 0; margin: auto; width: 26px; height: 26px;
      border: 3px solid rgba(128,128,128,.3); border-top-color: rgba(128,128,128,.85);
      border-radius: 50%; animation: mdlux-spin .7s linear infinite;
    }
    @keyframes mdlux-spin { to { transform: rotate(360deg); } }`;
  veil.textContent = veilCss('#1f2128'); // neutral dark until the stored theme loads
  document.documentElement.appendChild(veil);
  try {
    // The viewer stores its resolved background on every render, so the veil
    // can match the user's actual theme (light themes get no dark flash).
    chrome.storage.local.get('mdlux-bg', r => {
      void chrome.runtime.lastError;
      if (r && typeof r['mdlux-bg'] === 'string') veil.textContent = veilCss(r['mdlux-bg']);
    });
  } catch { /* storage unavailable — keep the neutral color */ }
  const unveil = () => {
    const el = document.getElementById('mdlux-boot-style');
    if (el) el.remove();
  };
  // __mdluxRendered is set by viewer.js only after a successful render — a
  // crash anywhere before that (or a hung fetch) must never leave the page
  // hidden behind the veil.
  setTimeout(() => { if (!window.__mdluxRendered) unveil(); }, 8000);

  // ---- source + renderer, in parallel --------------------------------------
  // The DOM <pre> is NOT trustworthy as source material: Chrome decodes
  // charset-less plain-text documents with its legacy default encoding
  // (windows-1252 on Western locales), so UTF-8 em dashes etc. arrive as
  // "â€”" mojibake. Ask the service worker to refetch the raw bytes and decode
  // them properly; the page text is only a last-resort fallback. The renderer
  // stack is injected concurrently — viewer.js awaits this promise.
  // Snapshot the DOM text EAGERLY at DOMContentLoaded — viewer.js wipes the
  // body at injection time, so reading the DOM lazily when a slow SW fetch
  // finally fails would find nothing and render a blank document.
  let domSnapshot = null;
  const takeSnapshot = () => {
    const pre = document.body && document.body.querySelector('pre');
    domSnapshot = ((pre || document.body || {}).textContent) || '';
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', takeSnapshot, { once: true });
  } else {
    takeSnapshot();
  }

  window.__mdluxSourcePromise = new Promise(resolve => {
    let settled = false;
    const finish = txt => { if (!settled) { settled = true; resolve(txt); } };
    const fallback = () => {
      if (domSnapshot !== null) {
        finish(repairMojibake(domSnapshot));
      } else {
        document.addEventListener('DOMContentLoaded', () => finish(repairMojibake(domSnapshot || '')), { once: true });
      }
    };
    try {
      chrome.runtime.sendMessage({ type: 'MDLUX_SOURCE', url: location.href }, res => {
        void chrome.runtime.lastError;
        if (res && res.ok && typeof res.text === 'string') finish(res.text);
        else fallback();
      });
    } catch {
      fallback();
    }
  });

  chrome.runtime.sendMessage({ type: 'MDLUX_RENDER' }, res => {
    void chrome.runtime.lastError; // swallow "receiving end does not exist"
    if (!res || !res.ok) unveil(); // injection failed — reveal the raw page
  });
  }
})();

// Best-effort rescue when the SW fetch fails (e.g. file URLs without
// "Allow access to file URLs"): undo latin1-as-utf8 double decoding.
function repairMojibake(s) {
  if (!/[\u0080-\u02FF\u2010-\u2122]/.test(s)) return s; // pure ASCII, nothing to repair
  // Chrome decodes with windows-1252, whose 0x80-0x9F map to chars ABOVE
  // U+00FF (€ = 0x80, ” = 0x94, — = 0x97). Reverse through the cp1252 table.
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const cp = s.codePointAt(i);
    if (cp > 0xFFFF || !CP1252_TO_BYTE.has(cp)) return s; // not recoverable
    bytes[i] = CP1252_TO_BYTE.get(cp);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return s; // wasn't double-decoded UTF-8; show it as-is
  }
}

// windows-1252 byte 0x80-0x9F -> Unicode code point (undefined slots map to
// the control code point itself, matching the WHATWG encoding standard).
const CP1252_TO_BYTE = (() => {
  const HIGH = [
    0x20AC, 0x0081, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021,
    0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0x008D, 0x017D, 0x008F,
    0x0090, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014,
    0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0x009D, 0x017E, 0x0178
  ];
  const m = new Map();
  for (let b = 0x00; b < 0x100; b++) m.set(b < 0x80 || b > 0x9F ? b : HIGH[b - 0x80], b);
  return m;
})();
