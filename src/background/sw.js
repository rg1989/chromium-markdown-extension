// Rendered — service worker.
// Receives render requests from the detector content script and injects the
// full rendering stack (vendor libs + viewer) into the tab on demand.

// file:// navigations to these extensions are intercepted BEFORE the browser
// can turn them into downloads (yaml, toml, ts… have no browser-displayable
// MIME type) and routed to the standalone viewer page instead. html/htm are
// deliberately absent — those must keep Chrome's native rendering.
const VIEW_EXTS = new Set((
  'md markdown mdx c h cc hh cpp hpp cxx cs py java js mjs cjs ts tsx jsx ' +
  'json jsonc yaml yml toml ini conf env xml sh bash zsh fish ps1 bat rb go ' +
  'rs php swift kt kts scala lua r pl pm sql css scss less diff patch txt log'
).split(' '));

// url -> timestamp of interception; lets the downloads listener recognize and
// clean up a download the browser managed to start before our redirect won.
const intercepted = new Map();

chrome.webNavigation.onBeforeNavigate.addListener(det => {
  if (det.frameId !== 0) return;
  const clean = det.url.split(/[?#]/)[0];
  const ext = (clean.toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1];
  if (!ext || !VIEW_EXTS.has(ext)) return;
  intercepted.set(clean, Date.now());
  chrome.tabs.update(det.tabId, {
    url: chrome.runtime.getURL('src/viewer/standalone.html') + '?src=' + encodeURIComponent(clean)
  });
}, { url: [{ schemes: ['file'] }] });

// If the download raced ahead of the redirect, cancel it and remove the junk
// copy. Only ever touches downloads whose URL we intercepted seconds ago —
// deliberate user downloads are never affected.
chrome.downloads.onCreated.addListener(item => {
  const clean = (item.url || '').split(/[?#]/)[0];
  const ts = intercepted.get(clean);
  if (!ts || Date.now() - ts > 5000) return;
  intercepted.delete(clean);
  chrome.downloads.cancel(item.id, () => {
    void chrome.runtime.lastError;
    chrome.downloads.removeFile(item.id, () => void chrome.runtime.lastError);
    chrome.downloads.erase({ id: item.id }, () => void chrome.runtime.lastError);
  });
});

// Source-control stack, injected lazily only when the git panel is opened.
const GIT_FILES = [
  'vendor/isomorphic-git/buffer-global.min.js', // isomorphic-git needs a Buffer global
  'vendor/isomorphic-git/index.umd.min.js',
  'src/content/gitpanel.js'
];

const INJECT_FILES = [
  'vendor/marked/marked.min.js',
  'vendor/purify/purify.min.js',
  'vendor/highlight/highlight.min.js',
  'vendor/katex/katex.min.js',
  'vendor/katex/auto-render.min.js',
  'vendor/mermaid/mermaid.min.js',
  'src/common/uiconfig.js',
  'src/content/render.js',
  'src/content/viewer.js'
];

// Decode fetched bytes to a JS string. UTF-8 is the assumption for markdown;
// BOMs are honored explicitly, and genuinely non-UTF-8 files fall back to
// windows-1252 (the legacy default Chrome itself would have guessed).
function decodeDocument(u8) {
  if (u8.length >= 3 && u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) {
    return new TextDecoder('utf-8').decode(u8.subarray(3));
  }
  if (u8.length >= 2 && u8[0] === 0xFF && u8[1] === 0xFE) {
    return new TextDecoder('utf-16le').decode(u8.subarray(2));
  }
  if (u8.length >= 2 && u8[0] === 0xFE && u8[1] === 0xFF) {
    return new TextDecoder('utf-16be').decode(u8.subarray(2));
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(u8);
  } catch {
    return new TextDecoder('windows-1252').decode(u8);
  }
}

// Directory listing for the explorer panel. Chrome's file:// listings embed
// addRow("name","encoded",isDir,...) script calls; generic server autoindex
// pages fall back to anchor parsing.
function parseDirListing(html) {
  const entries = [];
  const rowRe = /addRow\((".*?"),\s*".*?",\s*(0|1|true|false)/g;
  let m;
  while ((m = rowRe.exec(html))) {
    try {
      const name = JSON.parse(m[1]);
      if (name && name !== '.' && name !== '..') entries.push({ name, dir: m[2] === '1' || m[2] === 'true' });
    } catch { /* skip malformed row */ }
  }
  if (entries.length) return entries;
  const aRe = /<a[^>]+href="([^"?#]+)"[^>]*>/gi;
  while ((m = aRe.exec(html))) {
    const href = m[1];
    // Only direct relative children; skip parent/absolute/protocol links.
    if (href === './' || href === '../' || href.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(href)) continue;
    const dir = href.endsWith('/');
    let name;
    try { name = decodeURIComponent(dir ? href.slice(0, -1) : href); } catch { continue; }
    if (!name || name.includes('/')) continue;
    entries.push({ name, dir });
  }
  return entries;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'MDLUX_LIST' && sender.tab && typeof msg.url === 'string') {
    (async () => {
      try {
        const res = await fetch(msg.url, { credentials: 'include' });
        // file:// directory listings resolve with status 0 (not 200) — only a
        // real HTTP error status means failure; hard failures reject instead.
        if (!res.ok && res.status !== 0) throw new Error(`HTTP ${res.status}`);
        sendResponse({ ok: true, entries: parseDirListing(await res.text()) });
      } catch (err) {
        sendResponse({ ok: false, error: String((err && err.message) || err) });
      }
    })();
    return true; // async sendResponse
  }
  // Byte-accurate reload of the document the tab is showing. Chrome renders
  // charset-less plain-text files with its legacy default encoding, so the
  // DOM <pre> may already be mojibake — refetch and decode properly here,
  // where host_permissions apply (including file:///*).
  if (msg && msg.type === 'MDLUX_SOURCE' && sender.tab && typeof msg.url === 'string') {
    (async () => {
      try {
        const res = await fetch(msg.url, { credentials: 'include' });
        // file:// responses can report status 0 on success — see MDLUX_LIST.
        if (!res.ok && res.status !== 0) throw new Error(`HTTP ${res.status}`);
        const text = decodeDocument(new Uint8Array(await res.arrayBuffer()));
        sendResponse({ ok: true, text });
      } catch (err) {
        sendResponse({ ok: false, error: String((err && err.message) || err) });
      }
    })();
    return true; // async sendResponse
  }
  if (msg && msg.type === 'MDLUX_GIT' && sender.tab) {
    const tabId = sender.tab.id;
    (async () => {
      try {
        await chrome.scripting.executeScript({ target: { tabId }, files: GIT_FILES });
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: String((err && err.message) || err) });
      }
    })();
    return true; // async sendResponse
  }
  if (!msg || msg.type !== 'MDLUX_RENDER' || !sender.tab) return false;
  const tabId = sender.tab.id;
  (async () => {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: INJECT_FILES });
      sendResponse({ ok: true });
    } catch (err) {
      sendResponse({ ok: false, error: String((err && err.message) || err) });
    }
  })();
  return true; // async sendResponse
});
