// Markdown Lux — service worker.
// Receives render requests from the detector content script and injects the
// full rendering stack (vendor libs + viewer) into the tab on demand.

const INJECT_FILES = [
  'vendor/marked/marked.min.js',
  'vendor/purify/purify.min.js',
  'vendor/highlight/highlight.min.js',
  'vendor/katex/katex.min.js',
  'vendor/katex/auto-render.min.js',
  'vendor/mermaid/mermaid.min.js',
  'src/content/render.js',
  'src/content/viewer.js'
];

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'MDLUX_RENDER' || !sender.tab) return false;
  const tabId = sender.tab.id;
  (async () => {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: INJECT_FILES });
      chrome.storage.local.set({ 'mdlux-debug': JSON.stringify({ step: 'sw inject ok', tabId }) });
      sendResponse({ ok: true });
    } catch (err) {
      const msg2 = String((err && err.message) || err);
      chrome.storage.local.set({ 'mdlux-debug': JSON.stringify({ step: 'sw inject fail', msg: msg2 }) });
      sendResponse({ ok: false, error: msg2 });
    }
  })();
  return true; // async sendResponse
});
