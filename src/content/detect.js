// Markdown Lux — detector content script.
// Deliberately tiny: it is injected into EVERY http(s)/file page. It bails out
// immediately unless the URL looks like a markdown file AND the browser showed
// it as plain text (i.e. Chrome did not download it and no site rendered it).
// Only then does it ask the service worker to inject the heavy renderer stack.

(() => {
  'use strict';
  if (window.__mdluxActive) return;

  const path = location.pathname.toLowerCase();
  if (!/\.(md|markdown|mdx)$/.test(path)) return;

  // Sites that render markdown themselves — never touch them.
  const host = location.hostname;
  if (/(^|\.)github\.com$/.test(host) || /(^|\.)gitlab\.com$/.test(host) ||
      /(^|\.)stackoverflow\.com$/.test(host) || /(^|\.)notion\.so$/.test(host)) return;

  const ct = (document.contentType || '').toLowerCase();
  if (!ct.includes('text/plain') && !ct.includes('text/markdown')) return;

  // Plain-text documents put the payload in a <pre> inside <body>.
  const pre = document.body && document.body.querySelector('pre');
  const text = (pre || document.body).textContent || '';
  if (!text.trim()) return;
  window.__mdluxActive = true;

  // Shared isolated-world window: viewer.js consumes this after injection.
  window.__mdluxSource = text;

  chrome.runtime.sendMessage({ type: 'MDLUX_RENDER' }, () => {
    void chrome.runtime.lastError; // swallow "receiving end does not exist"
  });
})();
