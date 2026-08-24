// Rendered — shared UI config: themes, fonts, icon sets, custom dropdowns.
// Loaded as an injected content script (before viewer.js) AND by the options
// page, so both surfaces stay in sync. Exposes globalThis.MdLuxUI.

(() => {
  'use strict';

  const DEFAULTS = {
    theme: 'dracula',
    fontFamily: 'satoshi',
    iconSet: 'sharp',
    customColors: { bg: '#282a36', fg: '#f8f8f2', accent: '#bd93f9' },
    fontSize: 16,
    maxWidth: 860,
    lineWrap: false,
    lineNumbers: true,
    explorerOpen: false,
    panelWidth: 264,
    enableMermaid: true,
    enableMath: true,
    breaks: true,
    remoteFiles: true
  };

  // [id, label, swatch-bg, swatch-fg, swatch-accent, isDark]
  const THEMES = [
    ['dracula', 'Dracula', '#282a36', '#f8f8f2', '#bd93f9', true],
    ['github-dark', 'GitHub Dark', '#0d1117', '#e6edf3', '#58a6ff', true],
    ['github-light', 'GitHub Light', '#ffffff', '#1f2328', '#0969da', false],
    ['tokyo-night', 'Tokyo Night', '#1a1b26', '#c0caf5', '#7aa2f7', true],
    ['one-dark', 'One Dark', '#282c34', '#abb2bf', '#61afef', true],
    ['nord', 'Nord', '#2e3440', '#eceff4', '#88c0d0', true],
    ['gruvbox-dark', 'Gruvbox Dark', '#282828', '#ebdbb2', '#83a598', true],
    ['gruvbox-light', 'Gruvbox Light', '#fbf1c7', '#3c3836', '#b57614', false],
    ['monokai', 'Monokai', '#272822', '#f8f8f2', '#66d9ef', true],
    ['everforest-dark', 'Everforest', '#2d353b', '#d3c6aa', '#a7c080', true],
    ['kanagawa', 'Kanagawa', '#1f1f28', '#dcd7ba', '#7e9cd8', true],
    ['night-owl', 'Night Owl', '#011627', '#d6deeb', '#82aaff', true],
    ['rose-pine', 'Rosé Pine', '#191724', '#e0def4', '#c4a7e7', true],
    ['solarized-light', 'Solarized Light', '#fdf6e3', '#073642', '#268bd2', false],
    ['catppuccin-latte', 'Catppuccin Latte', '#eff1f5', '#4c4f69', '#1e66f5', false],
    ['ayu-light', 'Ayu Light', '#fafafa', '#5c6773', '#ff9940', false],
    ['custom', 'Custom', null, null, null, null]
  ];

  // [id, label, css font stack]
  const FONTS = [
    ['satoshi', 'Satoshi', `'Satoshi', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`],
    ['system', 'System Sans', `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`],
    ['rounded', 'Rounded', `ui-rounded, 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Quicksand, Nunito, sans-serif`],
    ['serif', 'Serif', `'Iowan Old Style', 'Palatino Linotype', Georgia, 'Times New Roman', serif`],
    ['mono', 'Monospace', `ui-monospace, 'SF Mono', 'Cascadia Code', 'JetBrains Mono', Menlo, Consolas, monospace`]
  ];

  // ---------------------------------------------------------------- icons ---
  // "sharp" glyphs are hand-drawn in the Font Awesome Sharp Solid style (flat
  // fills, squared corners) — FA Sharp itself is Pro-licensed, so these are
  // look-alikes; swap the paths for a Pro kit's if licensed.
  // "line"/"duo" reuse Hugeicons (free core set) rounded geometry.

  const SHARP = {
    view: `<path fill-rule="evenodd" d="M12 4.5C7 4.5 2.6 7.5 1 12c1.6 4.5 6 7.5 11 7.5s9.4-3 11-7.5c-1.6-4.5-6-7.5-11-7.5zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0-2a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>`,
    copy: `<path fill-rule="evenodd" d="M3 3h14v14H3V3zm2 2v10h10V5H5z"/><path d="M9 9h12v12H9z"/>`,
    gear: `<path fill-rule="evenodd" d="M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>` +
          `<path d="M10.5 1.5h3v4.5h-3zM10.5 18h3v4.5h-3zM1.5 10.5h4.5v3H1.5zM18 10.5h4.5v3H18z"/>` +
          `<path transform="rotate(45 12 12)" d="M10.5 1.5h3v4.5h-3zM10.5 18h3v4.5h-3zM1.5 10.5h4.5v3H1.5zM18 10.5h4.5v3H18z"/>`,
    check: `<path d="M9.6 15.9 19.9 5.6l2.1 2.1L9.6 20.1 2 12.5l2.1-2.1z"/>`,
    close: `<path d="M12 9.9 18.4 3.5l2.1 2.1L14.1 12l6.4 6.4-2.1 2.1L12 14.1l-6.4 6.4-2.1-2.1L9.9 12 3.5 5.6l2.1-2.1z"/>`,
    pen: `<path d="M16.6 2.5 21.5 7.4 8.4 20.5H3.5v-4.9L16.6 2.5zM14 7.2l2.8 2.8 1.6-1.6L15.6 5.6 14 7.2z" fill-rule="evenodd"/>`,
    save: `<path fill-rule="evenodd" d="M3 3h14l4 4v14H3V3zm4 2v4h8V5H7zm-1 8v6h12v-6H6z"/>`,
    folder: `<path d="M2 4h7.5l2 3H22v13H2V4z"/>`,
    undo: `<path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/>`,
    redo: `<path d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.96 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z"/>`,
    download: `<path d="M10.5 2h3v8.5H17L12 16 7 10.5h3.5V2z"/><path d="M3 17h3v2.5h12V17h3v5.5H3V17z"/>`
  };

  const ROUND = {
    view: [
      'M21.544 11.045C21.848 11.4713 22 11.6845 22 12C22 12.3155 21.848 12.5287 21.544 12.955C20.1779 14.8706 16.6892 19 12 19C7.31078 19 3.8221 14.8706 2.45604 12.955C2.15201 12.5287 2 12.3155 2 12C2 11.6845 2.15201 11.4713 2.45604 11.045C3.8221 9.12944 7.31078 5 12 5C16.6892 5 20.1779 9.12944 21.544 11.045Z',
      'M15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15C13.6569 15 15 13.6569 15 12Z'
    ],
    copy: [
      'M7.5 14.5C7.5 11.2002 7.5 9.55025 8.52513 8.52513C9.55025 7.5 11.2002 7.5 14.5 7.5C17.7998 7.5 19.4497 7.5 20.4749 8.52513C21.5 9.55025 21.5 11.2002 21.5 14.5C21.5 17.7998 21.5 19.4497 20.4749 20.4749C19.4497 21.5 17.7998 21.5 14.5 21.5C11.2002 21.5 9.55025 21.5 8.52513 20.4749C7.5 19.4497 7.5 17.7998 7.5 14.5Z',
      'M7.5 16.5C6.10355 16.5 5.40533 16.5 4.84402 16.3036C3.83866 15.9518 3.0482 15.1613 2.69641 14.156C2.5 13.5947 2.5 12.8964 2.5 11.5V9.5C2.5 6.20017 2.5 4.55025 3.52513 3.52513C4.55025 2.5 6.20017 2.5 9.5 2.5H11.5C12.8964 2.5 13.5947 2.5 14.156 2.69641C15.1613 3.0482 15.9518 3.83866 16.3036 4.84402C16.5 5.40533 16.5 6.10355 16.5 7.5'
    ],
    gear: [
      'M15.5 12C15.5 13.933 13.933 15.5 12 15.5C10.067 15.5 8.5 13.933 8.5 12C8.5 10.067 10.067 8.5 12 8.5C13.933 8.5 15.5 10.067 15.5 12Z',
      'M21.011 14.0965C21.5329 13.9558 21.7939 13.8854 21.8969 13.7508C22 13.6163 22 13.3998 22 12.9669V11.0332C22 10.6003 22 10.3838 21.8969 10.2493C21.7938 10.1147 21.5329 10.0443 21.011 9.90358C19.0606 9.37759 17.8399 7.33851 18.3433 5.40087C18.4817 4.86799 18.5509 4.60156 18.4848 4.44529C18.4187 4.28902 18.2291 4.18134 17.8497 3.96596L16.125 2.98673C15.7528 2.77539 15.5667 2.66972 15.3997 2.69222C15.2326 2.71472 15.0442 2.90273 14.6672 3.27873C13.208 4.73448 10.7936 4.73442 9.33434 3.27864C8.95743 2.90263 8.76898 2.71463 8.60193 2.69212C8.43489 2.66962 8.24877 2.77529 7.87653 2.98663L6.15184 3.96587C5.77253 4.18123 5.58287 4.28891 5.51678 4.44515C5.45068 4.6014 5.51987 4.86787 5.65825 5.4008C6.16137 7.3385 4.93972 9.37763 2.98902 9.9036C2.46712 10.0443 2.20617 10.1147 2.10308 10.2492C2 10.3838 2 10.6003 2 11.0332V12.9669C2 13.3998 2 13.6163 2.10308 13.7508C2.20615 13.8854 2.46711 13.9558 2.98902 14.0965C4.9394 14.6225 6.16008 16.6616 5.65672 18.5992C5.51829 19.1321 5.44907 19.3985 5.51516 19.5548C5.58126 19.7111 5.77092 19.8188 6.15025 20.0341L7.87495 21.0134C8.24721 21.2247 8.43334 21.3304 8.6004 21.3079C8.76746 21.2854 8.95588 21.0973 9.33271 20.7213C10.7927 19.2644 13.2088 19.2643 14.6689 20.7212C15.0457 21.0973 15.2341 21.2853 15.4012 21.3078C15.5682 21.3303 15.7544 21.2246 16.1266 21.0133L17.8513 20.034C18.2307 19.8187 18.4204 19.711 18.4864 19.5547C18.5525 19.3984 18.4833 19.132 18.3448 18.5991C17.8412 16.6616 19.0609 14.6226 21.011 14.0965Z'
    ],
    check: ['M5 13L9.17157 17.1716C9.39462 17.3946 9.75542 17.3946 9.97847 17.1716L18.5 8.65013'],
    close: ['M6 6L18 18', 'M18 6L6 18'],
    pen: ['M16.5 3.5l4 4L8 20H4v-4L16.5 3.5', 'M13.5 6.5l4 4'],
    save: ['M4 4h12l4 4v12H4V4z', 'M8 4v5h8V4', 'M7 20v-7h10v7'],
    folder: ['M3 7c0-1.1.9-2 2-2h4.2L11 7.5h8c1.1 0 2 .9 2 2V17c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V7z'],
    download: ['M12 3v11', 'M7.5 10.5L12 14.5l4.5-4', 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2'],
    undo: ['M8 5L3 10l5 5', 'M3 10h10a6 6 0 0 1 6 6v1'],
    redo: ['M16 5l5 5-5 5', 'M21 10H11a6 6 0 0 0-6 6v1']
  };

  const svgSolid = inner =>
    `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${inner}</svg>`;
  const svgLine = paths =>
    `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    paths.map(d => `<path d="${d}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`).join('') +
    `</svg>`;
  const svgDuo = paths =>
    `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    paths.map(d =>
      `<path d="${d}" fill="currentColor" fill-opacity=".22" stroke="none"/>` +
      `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`
    ).join('') + `</svg>`;

  // [id, label, glyph renderer]
  const ICONSETS = [
    ['sharp', 'Sharp Solid', name => svgSolid(SHARP[name])],
    ['line', 'Round Line', name => svgLine(ROUND[name])],
    ['duo', 'Round Duotone', name => svgDuo(ROUND[name])]
  ];

  function iconFor(setId, name) {
    const set = ICONSETS.find(s => s[0] === setId) || ICONSETS[0];
    // A glyph missing from a set must never crash the viewer's render pass —
    // fall back to the Sharp drawing, which has every name.
    if (set[0] !== 'sharp' && !ROUND[name]) return svgSolid(SHARP[name]);
    return set[2](name);
  }

  // CSS mask data-URI for a glyph (mask reads alpha, so color is irrelevant).
  const maskUri = markup =>
    `url("data:image/svg+xml,${encodeURIComponent(markup.replace(/currentColor/g, '#000'))}")`;

  // --------------------------------------------------------- custom theme ---

  function isDark(hex) {
    const h = String(hex || '').replace('#', '');
    const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    const r = parseInt(v.slice(0, 2), 16), g = parseInt(v.slice(2, 4), 16), b = parseInt(v.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  }

  // Derive the full theme var contract from three picked colors.
  function customVars(c) {
    const mix = (a, p, b) => `color-mix(in srgb, ${a} ${p}%, ${b})`;
    const { bg, fg, accent } = c;
    return {
      '--bg': bg, '--fg': fg, '--accent': accent,
      '--accent-fg': bg,
      '--muted': mix(fg, 62, bg),
      '--border': mix(fg, 16, bg),
      '--card': mix(fg, 6, bg),
      '--hover': mix(fg, 11, bg),
      '--pre-bg': mix(fg, 5, bg),
      '--code-bg': mix(fg, 11, bg),
      '--inline-code': mix(accent, 80, fg),
      '--highlight': mix(accent, 30, 'transparent'),
      '--ok': '#3fb950', '--err': '#f85149',
      '--shadow': '0 1px 3px rgba(0,0,0,.35)',
      '--modal-bg': mix(fg, 4, bg),
      '--hl-text': fg,
      '--hl-comment': mix(fg, 55, bg),
      '--hl-keyword': accent,
      '--hl-string': mix(accent, 45, fg),
      '--hl-number': mix(accent, 70, fg),
      '--hl-title': mix(accent, 85, fg),
      '--hl-type': mix(accent, 60, fg),
      '--hl-attr': mix(accent, 70, fg),
      '--hl-tag': mix(accent, 50, fg),
      '--hl-meta': mix(fg, 55, bg)
    };
  }

  // ------------------------------------------------- custom dropdown (dd) ---
  // Replaces native <select> so options can carry live previews.

  const themeItem = t => t[0] === 'custom'
    ? { id: 'custom', html: `<span class="mdlux-swatch mdlux-swatch-custom"></span><span>Custom…</span>` }
    : { id: t[0], html: `<span class="mdlux-swatch" style="background:${t[2]}"><i style="background:${t[4]}"></i></span><span>${t[1]}</span>` };

  const fontItem = f =>
    ({ id: f[0], html: `<span class="mdlux-fontprev" style="font-family:${f[2].replace(/"/g, '&quot;')}">Ag</span><span style="font-family:${f[2].replace(/"/g, '&quot;')}">${f[1]}</span>` });

  const iconItem = s =>
    ({ id: s[0], html: `<span class="mdlux-iconprev">${s[2]('view')}${s[2]('copy')}${s[2]('gear')}</span><span>${s[1]}</span>` });

  function ddHtml(key, items, current, cls) {
    const cur = items.find(i => i.id === current) || items[0];
    return `<div class="mdlux-dd${cls ? ' ' + cls : ''}" data-dd="${key}">` +
      `<button type="button" class="mdlux-dd-btn" aria-haspopup="listbox">` +
        `<span class="mdlux-dd-cur">${cur.html}</span>` +
        `<svg class="mdlux-dd-chev" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>` +
      `</button>` +
      `<div class="mdlux-dd-menu" role="listbox" hidden>` +
        items.map(i => `<button type="button" class="mdlux-dd-opt${i.id === current ? ' is-selected' : ''}" role="option" data-value="${i.id}">${i.html}</button>`).join('') +
      `</div></div>`;
  }

  function closeMenus(root, except) {
    root.querySelectorAll('.mdlux-dd-menu').forEach(m => { if (m !== except) m.hidden = true; });
  }

  // Wire once per root (event delegation — survives innerHTML rebuilds).
  function wireDropdowns(root, onPick) {
    root.addEventListener('click', e => {
      const opt = e.target.closest('.mdlux-dd-opt');
      if (opt) {
        closeMenus(root);
        onPick(opt.closest('.mdlux-dd').dataset.dd, opt.dataset.value);
        return;
      }
      const btn = e.target.closest('.mdlux-dd-btn');
      if (btn) {
        const menu = btn.parentElement.querySelector('.mdlux-dd-menu');
        const wasHidden = menu.hidden;
        closeMenus(root);
        menu.hidden = !wasHidden;
        return;
      }
      closeMenus(root);
    });
  }

  globalThis.MdLuxUI = {
    DEFAULTS, THEMES, FONTS, ICONSETS,
    iconFor, maskUri, isDark, customVars,
    themeItem, fontItem, iconItem, ddHtml, wireDropdowns, closeMenus
  };
})();
