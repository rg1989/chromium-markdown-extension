// Rendered — standalone bootstrap. Runs before viewer.js on standalone.html
// and plays the role detect.js plays on captured pages: it stashes the file
// URL, type metadata, and a source promise on window for viewer.js to consume.

(() => {
  'use strict';
  const unveil = () => document.getElementById('mdlux-boot-style')?.remove();
  // Match the veil to the user's actual theme (no dark flash on light themes).
  try {
    chrome.storage.local.get('mdlux-bg', r => {
      void chrome.runtime.lastError;
      const s = document.getElementById('mdlux-boot-style');
      if (s && r && typeof r['mdlux-bg'] === 'string') {
        s.textContent = s.textContent.replace('#1f2128', r['mdlux-bg']);
      }
    });
  } catch { /* keep the neutral color */ }
  // Failsafe: a crash before viewer.js unveils must never hide the page forever.
  setTimeout(() => { if (!window.__mdluxRendered) unveil(); }, 8000);

  const src = (new URLSearchParams(location.search).get('src') || '').split(/[?#]/)[0];
  if (!/^file:\/\//i.test(src)) {
    unveil();
    document.body.textContent = 'Rendered: open a local file to view it here.';
    window.__mdluxBooted = true; // keep viewer.js from booting without a file
    return;
  }
  const name = (() => {
    const n = src.split('/').pop() || '';
    try { return decodeURIComponent(n); } catch { return n; }
  })();
  const ext = (name.toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
  const MD_EXTS = new Set(['md', 'markdown', 'mdx']);

  window.__mdluxFileUrl = src;
  window.__mdluxMeta = { mode: MD_EXTS.has(ext) ? 'markdown' : 'code', ext };
  window.__mdluxSourcePromise = new Promise(resolve => {
    try {
      chrome.runtime.sendMessage({ type: 'MDLUX_SOURCE', url: src }, res => {
        void chrome.runtime.lastError;
        if (res && res.ok && typeof res.text === 'string') resolve(res.text);
        else resolve(
          `Rendered could not read this file.\n\n` +
          `Most likely "Allow access to file URLs" is disabled for the ` +
          `extension — enable it on the extensions page and reload.\n\n` +
          `${src}\n${res && res.error ? '\n' + res.error : ''}`
        );
      });
    } catch {
      resolve('Rendered could not reach its service worker. Reload the extension and try again.');
    }
  });
})();
