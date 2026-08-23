// Markdown Lux — viewer UI.
// Runs in the page's isolated world AFTER the vendor bundles and render.js.
// Owns: shadow DOM shell, header controls, settings modal, raw view,
// copy buttons, KaTeX auto-render, Mermaid execution, theme switching.

(() => {
  'use strict';
  if (window.__mdluxBooted) return;
  window.__mdluxBooted = true;

  const DEFAULTS = {
    theme: 'github-dark',
    fontSize: 16,
    maxWidth: 860,
    lineWrap: false,
    enableMermaid: true,
    enableMath: true,
    breaks: true
  };

  const THEMES = [
    ['github-dark', 'GitHub Dark'],
    ['github-light', 'GitHub Light'],
    ['nord', 'Nord'],
    ['dracula', 'Dracula'],
    ['rose-pine', 'Rosé Pine'],
    ['solarized-light', 'Solarized Light'],
    ['catppuccin-latte', 'Catppuccin Latte']
  ];
  const DARK_MERMAID = new Set(['github-dark', 'dracula', 'nord', 'rose-pine']);

  const extUrl = f => chrome.runtime.getURL(f);
  let settings = { ...DEFAULTS };
  let rawSource = '';
  let rawMode = false;

  // ---------------------------------------------------------------- shell ---

  const host = document.createElement('div');
  host.id = 'mdlux-host';
  host.style.cssText = 'all:initial';
  // Replace only the body's contents — clearing documentElement.textContent
  // would detach <body> itself and leave document.body null.
  document.body.replaceChildren(host);
  document.title = decodeURIComponent(location.pathname.split('/').pop() || 'Markdown');

  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <link rel="stylesheet" href="${extUrl('vendor/katex/katex.min.css')}">
    <link rel="stylesheet" href="${extUrl('src/viewer/viewer.css')}">
    <link rel="stylesheet" class="mdlux-theme-link" href="">
    <div class="mdlux-shell">
      <header class="mdlux-header">
        <div class="mdlux-header-inner">
          <span class="mdlux-logo">${logoSvg()}</span>
          <span class="mdlux-title"></span>
          <select class="mdlux-select mdlux-theme-select" title="Theme (t)"></select>
          <button type="button" class="mdlux-btn mdlux-raw-btn" title="Toggle raw markdown (r)">
            ${eyeSvg()}<span>Raw</span>
          </button>
          <button type="button" class="mdlux-btn mdlux-copyall-btn" title="Copy entire source (c)">
            ${copySvg()}<span>Copy</span>
          </button>
          <button type="button" class="mdlux-btn mdlux-settings-btn" title="Settings">${gearSvg()}</button>
        </div>
      </header>
      <main class="mdlux-body">
        <article></article>
        <pre class="mdlux-raw" hidden></pre>
      </main>
      <div class="mdlux-overlay" hidden>
        <div class="mdlux-modal" role="dialog" aria-label="Markdown Lux settings"></div>
      </div>
    </div>`;

  const $ = sel => shadow.querySelector(sel);
  const article = $('article');
  const rawEl = $('.mdlux-raw');
  const themeLink = $('.mdlux-theme-link');
  const overlay = $('.mdlux-overlay');
  const modal = $('.mdlux-modal');

  function logoSvg() {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17V7l4 6 4-6v10"/><path d="M19 12v4"/><path d="M17 14h4l-2 3z" fill="currentColor" stroke-width="1"/></svg>`;
  }
  function eyeSvg() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>`;
  }
  function gearSvg() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h0a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55h0a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v0a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z"/></svg>`;
  }
  function copySvg() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>`;
  }

  // ------------------------------------------------------------- storage ---

  function loadSettings() {
    return new Promise(resolve => {
      try {
        chrome.storage.local.get('mdlux', r => resolve((r && r.mdlux) || {}));
      } catch { resolve({}); }
    });
  }
  function saveSettings() {
    try { chrome.storage.local.set({ mdlux: settings }); } catch { /* private mode */ }
  }

  function applyCssVars() {
    host.style.setProperty('--fs', String(settings.fontSize));
    host.style.setProperty('--maxw', String(settings.maxWidth));
    shadow.querySelector('.mdlux-shell').classList.toggle('mdlux-wrap', !!settings.lineWrap);
  }

  // ------------------------------------------------------------ rendering ---

  async function boot() {
    try {
      Object.assign(settings, await loadSettings());
      buildThemeSelect();
      rawSource = collectSource();
      render();
    } catch (err) {
      window.__mdluxBootError = String((err && err.stack) || err);
      throw err;
    }
  }

  function render() {
    applyCssVars();
    themeLink.href = extUrl(`themes/theme-${settings.theme}.css`);
    $('.mdlux-theme-select').value = settings.theme;
    rawEl.hidden = !rawMode;
    article.classList.toggle('mdlux-hidden', rawMode);
    if (rawMode) { rawEl.textContent = rawSource; return; }

    const { html, mermaidStore } = MdRender.render(rawSource, settings);
    article.innerHTML = html;
    postProcess(mermaidStore);
  }

  // The detector stashed the plain-text payload on the shared isolated-world
  // window before we wiped the page. Consume it exactly once.
  function collectSource() {
    const src = typeof window.__mdluxSource === 'string' ? window.__mdluxSource : '';
    delete window.__mdluxSource;
    return src;
  }

  async function postProcess(mermaidStore) {
    decorateTaskLists();

    if (settings.enableMath && typeof renderMathInElement === 'function') {
      try {
        renderMathInElement(article, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '\\[', right: '\\]', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false }
          ],
          throwOnError: false
        });
      } catch { /* math is best-effort */ }
    }

    if (settings.enableMermaid && typeof mermaid !== 'undefined' && mermaidStore.length) {
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: DARK_MERMAID.has(settings.theme) ? 'dark' : 'default',
          fontFamily: getComputedStyle(article).fontFamily
        });
        for (const { id, src } of mermaidStore) {
          const el = article.querySelector(`[data-mermaid-id="${id}"]`);
          if (!el) continue;
          el.dataset.mermaidSrc = src; // keep source for copy + re-render
          el.innerHTML = `<div class="mdlux-diagrambar"><span class="mdlux-lang">mermaid</span>` +
            `<button type="button" class="mdlux-copy" data-copy-diagram="${id}">Copy</button></div>` +
            `<pre class="mdlux-mermaid-src" style="display:none"></pre>`;
          el.appendChild(Object.assign(document.createElement('div'), { className: 'mdlux-mermaid-target', textContent: src }));
        }
        const targets = [...article.querySelectorAll('.mdlux-mermaid-target')];
        targets.forEach(t => t.classList.add('mermaid'));
        await mermaid.run({ nodes: targets, suppressErrors: true }).catch(err => {
          targets.forEach(t => showDiagramError(t, t.textContent));
        });
      } catch { /* diagrams are best-effort */ }
    }
  }

  function showDiagramError(target, src) {
    const box = target.closest('.mdlux-mermaid');
    if (!box) return;
    const err = document.createElement('div');
    err.className = 'mdlux-error';
    err.textContent = '⚠ Mermaid could not parse this diagram:\n\n' + src;
    target.replaceWith(err);
  }

  function decorateTaskLists() {
    // GFM task items become list-style-less rows with aligned checkboxes.
    article.querySelectorAll('li > input[type="checkbox"]:first-child').forEach(cb => {
      cb.parentElement.classList.add('task-list-item');
      const ul = cb.parentElement.parentElement;
      if (ul && [...ul.children].every(li => li.querySelector(':scope > input[type="checkbox"]:first-child'))) {
        ul.classList.add('task-list');
      }
    });
  }

  // ----------------------------------------------------------------- UI ---

  function buildThemeSelect() {
    const sel = $('.mdlux-theme-select');
    sel.innerHTML = THEMES.map(([id, label]) => `<option value="${id}">${label}</option>`).join('');
    sel.addEventListener('change', () => setTheme(sel.value));
  }

  async function setTheme(theme) {
    settings.theme = theme;
    saveSettings();
    // Mermaid colors are baked into rendered SVGs — re-render to recolor.
    render();
  }

  function toggleRaw() {
    rawMode = !rawMode;
    $('.mdlux-raw-btn').classList.toggle('is-active', rawMode);
    render();
  }

  async function copyText(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea'); // clipboard API can be blocked
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    if (btn) {
      btn.classList.add('is-copied');
      const label = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.classList.remove('is-copied'); btn.textContent = label; }, 1200);
    }
  }

  // Event delegation inside the shadow root
  shadow.addEventListener('click', e => {
    const btn = e.target.closest('.mdlux-copy');
    if (btn) {
      if (btn.dataset.copyDiagram) {
        const el = article.querySelector(`[data-mermaid-id="${btn.dataset.copyDiagram}"]`);
        if (el) copyText(el.dataset.mermaidSrc || '', btn);
        return;
      }
      const code = btn.closest('.mdlux-codeblock')?.querySelector('code');
      if (code) copyText(code.textContent, btn);
      return;
    }
    if (e.target.closest('.mdlux-raw-btn')) toggleRaw();
    else if (e.target.closest('.mdlux-copyall-btn')) copyText(rawSource, e.target.closest('.mdlux-copyall-btn').querySelector('span'));
    else if (e.target.closest('.mdlux-settings-btn')) openSettings();
    else if (e.target === overlay) closeSettings();
  });

  document.addEventListener('keydown', e => {
    if (!rawMode && !overlay.hidden) { if (e.key === 'Escape') closeSettings(); return; }
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'r') toggleRaw();
    else if (e.key === 'c') copyText(rawSource);
    else if (e.key === 't') {
      const i = THEMES.findIndex(([id]) => id === settings.theme);
      setTheme(THEMES[(i + 1) % THEMES.length][0]);
    }
  }, true);

  // ------------------------------------------------------------ settings ---

  function openSettings() {
    modal.innerHTML = `
      <h2>Settings</h2>
      <div class="mdlux-field">
        <label>Theme</label>
        <select class="mdlux-select mdlux-s-theme">${THEMES.map(([id, l]) =>
          `<option value="${id}"${id === settings.theme ? ' selected' : ''}>${l}</option>`).join('')}</select>
      </div>
      <div class="mdlux-field">
        <label>Font size</label>
        <span class="mdlux-field-row"><input type="range" min="13" max="22" step="1" value="${settings.fontSize}" class="mdlux-s-fs"><output>${settings.fontSize}px</output></span>
      </div>
      <div class="mdlux-field">
        <label>Content width<span class="mdlux-hint">Reading column width in pixels</span></label>
        <span class="mdlux-field-row"><input type="range" min="600" max="1200" step="20" value="${settings.maxWidth}" class="mdlux-s-w"><output>${settings.maxWidth}px</output></span>
      </div>
      <div class="mdlux-field">
        <label>Wrap long code lines</label>
        <input type="checkbox" class="mdlux-s-wrap"${settings.lineWrap ? ' checked' : ''}>
      </div>
      <div class="mdlux-field">
        <label>Render Mermaid diagrams<span class="mdlux-hint">\`\`\`mermaid fenced blocks</span></label>
        <input type="checkbox" class="mdlux-s-mermaid"${settings.enableMermaid ? ' checked' : ''}>
      </div>
      <div class="mdlux-field">
        <label>Render math<span class="mdlux-hint">$inline$ and $$display$$ via KaTeX</span></label>
        <input type="checkbox" class="mdlux-s-math"${settings.enableMath ? ' checked' : ''}>
      </div>
      <div class="mdlux-field">
        <label>Single newline = line break</label>
        <input type="checkbox" class="mdlux-s-breaks"${settings.breaks ? ' checked' : ''}>
      </div>
      <div class="mdlux-modal-footer">
        <span class="mdlux-kbd-hint">Shortcuts — <b>r</b> raw · <b>c</b> copy · <b>t</b> next theme</span>
        <button type="button" class="mdlux-btn mdlux-s-reset">Reset defaults</button>
      </div>`;
    overlay.hidden = false;

    modal.querySelector('.mdlux-s-theme').addEventListener('change', e => setTheme(e.target.value));
    modal.querySelector('.mdlux-s-fs').addEventListener('input', e => {
      settings.fontSize = +e.target.value; e.target.nextElementSibling.textContent = `${e.target.value}px`;
      applyCssVars(); saveSettings();
    });
    modal.querySelector('.mdlux-s-w').addEventListener('input', e => {
      settings.maxWidth = +e.target.value; e.target.nextElementSibling.textContent = `${e.target.value}px`;
      applyCssVars(); saveSettings();
    });
    modal.querySelector('.mdlux-s-wrap').addEventListener('change', e => { settings.lineWrap = e.target.checked; applyCssVars(); saveSettings(); });
    modal.querySelector('.mdlux-s-mermaid').addEventListener('change', e => { settings.enableMermaid = e.target.checked; render(); });
    modal.querySelector('.mdlux-s-math').addEventListener('change', e => { settings.enableMath = e.target.checked; render(); });
    modal.querySelector('.mdlux-s-breaks').addEventListener('change', e => { settings.breaks = e.target.checked; render(); });
    modal.querySelector('.mdlux-s-reset').addEventListener('click', () => {
      settings = { ...DEFAULTS };
      saveSettings();
      openSettings();
      render();
    });
  }

  function closeSettings() { overlay.hidden = true; }

  // ---------------------------------------------------------------- go ---

  boot();
})();
