// Rendered — viewer UI.
// Runs in the page's isolated world AFTER the vendor bundles and render.js.
// Owns: shadow DOM shell, header controls, settings modal, raw view,
// copy buttons, KaTeX auto-render, Mermaid execution, theme switching.

(() => {
  'use strict';
  if (window.__mdluxBooted) return;
  window.__mdluxBooted = true;
  // Everything below runs inside this try: a throw anywhere during setup must
  // remove the detector's boot veil, or the page stays hidden forever.
  try {

  const UI = globalThis.MdLuxUI; // shared themes/fonts/icons config
  const DEFAULTS = UI.DEFAULTS;

  const extUrl = f => chrome.runtime.getURL(f);
  let settings = structuredClone(DEFAULTS);
  let rawSource = '';
  let rawMode = false;
  let editMode = false;

  // What kind of file the detector matched: markdown gets the full pipeline,
  // everything else renders as read-only highlighted code (never executed).
  // Mutable — the explorer switches files in place without a page reload.
  const meta = window.__mdluxMeta || { mode: 'markdown', ext: 'md' };
  delete window.__mdluxMeta;
  let isCode = meta.mode === 'code';

  // Standalone mode: the SW intercepted a file:// navigation the browser
  // would have downloaded and opened src/viewer/standalone.html?src=<url>
  // instead. The real document URL then lives here, not in location.
  const standaloneUrl = window.__mdluxFileUrl || null;
  delete window.__mdluxFileUrl;

  // Explorer-opened images render as the actual image; "view raw" still shows
  // the fetched bytes-as-text (or the XML, for SVG). SVG is the only editable
  // one — the rest are binary, and saving their mojibake would corrupt them.
  const IMG_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'bmp', 'avif']);
  const binaryImage = () => IMG_EXTS.has(meta.ext) && meta.ext !== 'svg';

  // ext -> [hljs language, display label, FA icon file, brand color]
  // Colors are the official brand hexes (verified against brand guidelines /
  // official logo SVGs) so tabs stay identifiable regardless of theme; where
  // no brand exists, or the official color is too dark for dark themes, the
  // standard editor file-icon convention (Seti/Material) is used instead.
  const FILETYPES = {
    md: ['markdown', 'Markdown', 'brands/markdown', '#519aba'],
    markdown: ['markdown', 'Markdown', 'brands/markdown', '#519aba'],
    mdx: ['markdown', 'MDX', 'brands/markdown', '#519aba'],
    py: ['python', 'Python', 'brands/python', '#3776ab'],
    java: ['java', 'Java', 'brands/java', '#f89820'],
    js: ['javascript', 'JavaScript', 'brands/js', '#f7df1e'],
    mjs: ['javascript', 'JavaScript', 'brands/js', '#f7df1e'],
    cjs: ['javascript', 'JavaScript', 'brands/js', '#f7df1e'],
    ts: ['typescript', 'TypeScript', 'solid/file-code', '#3178c6'],
    tsx: ['typescript', 'TSX', 'brands/react', '#61dafb'],
    jsx: ['javascript', 'JSX', 'brands/react', '#61dafb'],
    json: ['json', 'JSON', 'solid/code', '#cbcb41'],
    jsonc: ['json', 'JSON', 'solid/code', '#cbcb41'],
    yaml: ['yaml', 'YAML', 'solid/gear', '#90a4ae'],
    yml: ['yaml', 'YAML', 'solid/gear', '#90a4ae'],
    toml: ['ini', 'TOML', 'solid/gear', '#90a4ae'],
    ini: ['ini', 'INI', 'solid/gear', '#90a4ae'],
    conf: ['ini', 'Config', 'solid/gear', '#90a4ae'],
    env: ['ini', 'Env', 'solid/gear', '#90a4ae'],
    xml: ['xml', 'XML', 'solid/code', '#e37933'],
    html: ['xml', 'HTML', 'brands/html5', '#e34f26'],
    htm: ['xml', 'HTML', 'brands/html5', '#e34f26'],
    css: ['css', 'CSS', 'brands/css3-alt', '#a074c4'],
    scss: ['scss', 'SCSS', 'brands/sass', '#cc6699'],
    less: ['less', 'Less', 'brands/css3-alt', '#a074c4'],
    sh: ['bash', 'Shell', 'solid/terminal', '#4eaa25'],
    bash: ['bash', 'Bash', 'solid/terminal', '#4eaa25'],
    zsh: ['bash', 'Zsh', 'solid/terminal', '#4eaa25'],
    fish: ['bash', 'Fish', 'solid/terminal', '#4eaa25'],
    ps1: ['powershell', 'PowerShell', 'solid/terminal', '#5391fe'],
    bat: ['dos', 'Batch', 'solid/terminal', '#4eaa25'],
    rb: ['ruby', 'Ruby', 'solid/gem', '#cc342d'],
    go: ['go', 'Go', 'brands/golang', '#00add8'],
    rs: ['rust', 'Rust', 'brands/rust', '#ff7043'],
    php: ['php', 'PHP', 'brands/php', '#777bb3'],
    swift: ['swift', 'Swift', 'brands/swift', '#f05138'],
    kt: ['kotlin', 'Kotlin', 'solid/file-code', '#7f52ff'],
    kts: ['kotlin', 'Kotlin', 'solid/file-code', '#7f52ff'],
    scala: ['scala', 'Scala', 'solid/file-code', '#dc322f'],
    lua: ['lua', 'Lua', 'solid/file-code', '#42a5f5'],
    r: ['r', 'R', 'solid/file-code', '#276dc3'],
    pl: ['perl', 'Perl', 'solid/file-code', '#0073a1'],
    pm: ['perl', 'Perl', 'solid/file-code', '#0073a1'],
    sql: ['sql', 'SQL', 'solid/database', '#e38c00'],
    c: ['c', 'C', 'solid/file-code', '#a8b9cc'],
    h: ['c', 'C header', 'solid/file-code', '#a8b9cc'],
    cc: ['cpp', 'C++', 'solid/file-code', '#659ad2'],
    hh: ['cpp', 'C++ header', 'solid/file-code', '#659ad2'],
    cpp: ['cpp', 'C++', 'solid/file-code', '#659ad2'],
    hpp: ['cpp', 'C++ header', 'solid/file-code', '#659ad2'],
    cxx: ['cpp', 'C++', 'solid/file-code', '#659ad2'],
    cs: ['csharp', 'C#', 'solid/file-code', '#512bd4'],
    diff: ['diff', 'Diff', 'solid/file-code', '#8a9ba8'],
    patch: ['diff', 'Patch', 'solid/file-code', '#8a9ba8'],
    txt: ['', 'Plain text', 'solid/file-lines', '#9e9e9e'],
    log: ['', 'Log', 'solid/file-lines', '#9e9e9e'],
    // Archives / binaries / assets — distinct silhouettes so they never blur
    // together in the tree.
    zip: ['', 'Archive', 'solid/file-zipper', '#f4b942'],
    tar: ['', 'Archive', 'solid/file-zipper', '#f4b942'],
    gz: ['', 'Archive', 'solid/file-zipper', '#f4b942'],
    tgz: ['', 'Archive', 'solid/file-zipper', '#f4b942'],
    bz2: ['', 'Archive', 'solid/file-zipper', '#f4b942'],
    xz: ['', 'Archive', 'solid/file-zipper', '#f4b942'],
    rar: ['', 'Archive', 'solid/box-archive', '#f4b942'],
    '7z': ['', 'Archive', 'solid/box-archive', '#f4b942'],
    bin: ['', 'Binary', 'solid/microchip', '#8d9199'],
    exe: ['', 'Executable', 'solid/microchip', '#8d9199'],
    dll: ['', 'Library', 'solid/microchip', '#8d9199'],
    so: ['', 'Library', 'solid/microchip', '#8d9199'],
    dylib: ['', 'Library', 'solid/microchip', '#8d9199'],
    o: ['', 'Object', 'solid/microchip', '#8d9199'],
    wasm: ['', 'WebAssembly', 'solid/cube', '#654ff0'],
    img: ['', 'Disk image', 'solid/microchip', '#8d9199'],
    iso: ['', 'Disk image', 'solid/microchip', '#8d9199'],
    dmg: ['', 'Disk image', 'solid/microchip', '#8d9199'],
    pdf: ['', 'PDF', 'solid/file-pdf', '#e5433d'],
    png: ['', 'Image', 'solid/image', '#26c99e'],
    jpg: ['', 'Image', 'solid/image', '#26c99e'],
    jpeg: ['', 'Image', 'solid/image', '#26c99e'],
    gif: ['', 'Image', 'solid/image', '#26c99e'],
    webp: ['', 'Image', 'solid/image', '#26c99e'],
    bmp: ['', 'Image', 'solid/image', '#26c99e'],
    avif: ['', 'Image', 'solid/image', '#26c99e'],
    svg: ['xml', 'SVG', 'solid/image', '#ffb13b'],
    ico: ['', 'Icon', 'solid/image', '#26c99e'],
    csv: ['', 'CSV', 'solid/table', '#1a9e57'],
    tsv: ['', 'TSV', 'solid/table', '#1a9e57'],
    lock: ['yaml', 'Lockfile', 'solid/lock', '#b0642e'],
    key: ['', 'Key', 'solid/key', '#d4a017'],
    pem: ['', 'Certificate', 'solid/key', '#d4a017'],
    crt: ['', 'Certificate', 'solid/key', '#d4a017'],
    epub: ['', 'E-book', 'solid/book', '#8a5cd6'],
    gitignore: ['', 'Git ignore', 'brands/git-alt', '#f05133'],
    gitattributes: ['', 'Git attributes', 'brands/git-alt', '#f05133'],
    gitmodules: ['', 'Git modules', 'brands/git-alt', '#f05133']
  };

  // Extensionless / special filenames get their own icons (checked before ext).
  const FILENAMES = {
    dockerfile: ['', 'Dockerfile', 'brands/docker', '#2496ed'],
    makefile: ['', 'Makefile', 'solid/wrench', '#a5794b'],
    license: ['', 'License', 'solid/scale-balanced', '#d4a017'],
    licence: ['', 'License', 'solid/scale-balanced', '#d4a017'],
    copying: ['', 'License', 'solid/scale-balanced', '#d4a017'],
    readme: ['markdown', 'Readme', 'solid/book', '#519aba'],
    procfile: ['', 'Procfile', 'solid/gears', '#a970d6'],
    '.gitignore': ['', 'Git ignore', 'brands/git-alt', '#f05133'],
    '.gitattributes': ['', 'Git attributes', 'brands/git-alt', '#f05133'],
    '.gitmodules': ['', 'Git modules', 'brands/git-alt', '#f05133'],
    '.dockerignore': ['', 'Docker ignore', 'brands/docker', '#2496ed'],
    '.npmrc': ['ini', 'npm config', 'brands/npm', '#cb3837'],
    '.editorconfig': ['ini', 'EditorConfig', 'solid/gears', '#6d8086'],
    '.ds_store': ['', 'macOS metadata', 'solid/gear', '#8d9199'],
    '.env': ['ini', 'Env', 'solid/gear', '#90a4ae']
  };

  // Pick the type for a filename: exact-name match, then extension, then a
  // sensible default — so extensionless files and dotfiles don't all collapse
  // to one generic glyph.
  function ftypeFor(name) {
    const lower = (name || '').toLowerCase();
    if (FILENAMES[lower]) return FILENAMES[lower];
    const base = lower.replace(/^.*\//, '');
    if (FILENAMES[base]) return FILENAMES[base];
    const dot = base.lastIndexOf('.');
    // A leading-dot name with no other dot (".gitignore") has no extension.
    const ext = dot > 0 ? base.slice(dot + 1) : (dot === 0 ? base.slice(1) : '');
    if (FILETYPES[ext]) return FILETYPES[ext];
    if (dot <= 0) return ['', base || 'File', 'solid/file-lines', '#9aa7b0']; // extensionless
    return ['', ext.toUpperCase(), 'solid/file-code', '#6d8086'];
  }
  // fileName isn't declared yet here — derive the name from the URL directly.
  let ftype = ftypeFor((() => {
    const n = (standaloneUrl ? new URL(standaloneUrl).pathname : location.pathname).split('/').pop() || '';
    try { return decodeURIComponent(n); } catch { return n; }
  })());

  // Glyph in the currently selected icon set.
  const icon = name => UI.iconFor(settings.iconSet, name);
  // ---------------------------------------------------------------- shell ---

  // Chrome ignores @font-face inside shadow-root stylesheets, so Satoshi is
  // registered at document scope; the face name is visible inside the shadow.
  const fontStyle = document.createElement('style');
  fontStyle.textContent =
    `@font-face{font-family:'Satoshi';src:url('${extUrl('fonts/Satoshi-Variable.woff2')}') format('woff2-variations');font-weight:300 900;font-style:normal;font-display:swap}` +
    `@font-face{font-family:'Satoshi';src:url('${extUrl('fonts/Satoshi-VariableItalic.woff2')}') format('woff2-variations');font-weight:300 900;font-style:italic;font-display:swap}` +
    // Kill the default 8px body margin so the raw page background never
    // shows around the themed shell.
    `html,body{margin:0;padding:0}`;
  document.head.appendChild(fontStyle);

  const host = document.createElement('div');
  host.id = 'mdlux-host';
  host.style.cssText = 'all:initial';
  // Replace only the body's contents — clearing documentElement.textContent
  // would detach <body> itself and leave document.body null.
  document.body.replaceChildren(host);
  // decodeURIComponent throws on malformed percent-escapes in legal URLs.
  const safeDecode = s => { try { return decodeURIComponent(s); } catch { return s; } };
  document.title = safeDecode(
    (standaloneUrl ? new URL(standaloneUrl).pathname : location.pathname).split('/').pop() || 'File');

  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <link rel="stylesheet" href="${extUrl('vendor/katex/katex.min.css')}">
    <link rel="stylesheet" href="${extUrl('src/viewer/viewer.css')}">
    <link rel="stylesheet" href="${extUrl('src/viewer/controls.css')}">
    <link rel="stylesheet" class="mdlux-theme-link" href="">
    <div class="mdlux-shell">
      <nav class="mdlux-rail">
        <button type="button" class="mdlux-iconbtn mdlux-explorer-btn" title="Explorer (b)" aria-label="Toggle file explorer">${icon('folder')}</button>
        <button type="button" class="mdlux-iconbtn mdlux-recents-btn" title="Recent files" aria-label="Toggle recent files">${clockSvg()}</button>
        <button type="button" class="mdlux-iconbtn mdlux-git-btn" title="Source control" aria-label="Toggle source control" hidden>${branchSvg()}</button>
        <button type="button" class="mdlux-iconbtn mdlux-settings-btn" title="Settings" aria-label="Settings">${icon('gear')}</button>
      </nav>
      <aside class="mdlux-explorer" hidden>
        <div class="mdlux-exp-head">
          <button type="button" class="mdlux-iconbtn mdlux-exp-up" title="Parent directory" aria-label="Parent directory"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 14.5l7-7 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <span class="mdlux-exp-path"></span>
        </div>
        <div class="mdlux-exp-tree"></div>
      </aside>
      <aside class="mdlux-explorer mdlux-git" hidden></aside>
      <aside class="mdlux-explorer mdlux-recents" hidden></aside>
      <div class="mdlux-panel-resize" title="Drag to resize panel"></div>
      <header class="mdlux-header">
        <div class="mdlux-header-inner">
          <div class="mdlux-header-left">
            <span class="mdlux-logo">${logoSvg()}</span>
            <span class="mdlux-title"></span>
          </div>
          <div class="mdlux-header-right">
            <button type="button" class="mdlux-iconbtn mdlux-edit-btn" title="Edit file (e)" aria-label="Edit file">${icon('pen')}</button>
            <button type="button" class="mdlux-iconbtn mdlux-raw-btn" title="Toggle raw source (r)" aria-label="Toggle raw source">${icon('view')}</button>
            <button type="button" class="mdlux-iconbtn mdlux-copyall-btn" title="Copy entire source (c)" aria-label="Copy entire source">${icon('copy')}</button>
            <button type="button" class="mdlux-iconbtn mdlux-dl-btn" title="Download file (d)" aria-label="Download file" hidden>${icon('download')}</button>
          </div>
        </div>
      </header>
      <main class="mdlux-body">
        <article></article>
        <pre class="mdlux-raw" hidden></pre>
        <div class="mdlux-edit-toolbar" hidden>
          <button type="button" class="mdlux-etool mdlux-etool-undo" title="Undo (⌘Z)" aria-label="Undo">${icon('undo')}</button>
          <div class="mdlux-etool-mid">
            <button type="button" class="mdlux-etool mdlux-etool-save" title="Save (⌘S)">${icon('save')}<span>Save</span></button>
            <button type="button" class="mdlux-etool mdlux-etool-cancel" title="Discard all changes">${icon('close')}<span>Cancel</span></button>
          </div>
          <button type="button" class="mdlux-etool mdlux-etool-redo" title="Redo (⌘⇧Z)" aria-label="Redo">${icon('redo')}</button>
        </div>
        <div class="mdlux-editwrap" hidden>
          <div class="mdlux-gutter mdlux-edit-gutter" aria-hidden="true"></div>
          <div class="mdlux-editstack">
            <pre class="mdlux-edit-hl" aria-hidden="true"><code class="hljs"></code></pre>
            <textarea class="mdlux-editor" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off"></textarea>
          </div>
        </div>
        <div class="mdlux-resize mdlux-resize-l" title="Drag to resize"></div>
        <div class="mdlux-resize mdlux-resize-r" title="Drag to resize"></div>
      </main>
      <div class="mdlux-toast" role="status" aria-live="polite" hidden></div>
      <div class="mdlux-overlay" hidden>
        <div class="mdlux-modal" role="dialog" aria-label="Rendered settings"></div>
      </div>
      <div class="mdlux-overlay mdlux-confirm-overlay" hidden>
        <div class="mdlux-modal mdlux-confirm" role="alertdialog" aria-label="Unsaved changes">
          <div class="mdlux-modal-head"><h2>Unsaved changes</h2></div>
          <p class="mdlux-confirm-msg"></p>
          <div class="mdlux-confirm-actions">
            <button type="button" class="mdlux-btn mdlux-btn-primary mdlux-confirm-leave">Discard &amp; leave</button>
            <button type="button" class="mdlux-btn mdlux-btn-outline mdlux-confirm-stay">Cancel</button>
          </div>
        </div>
      </div>
    </div>`;

  const $ = sel => shadow.querySelector(sel);
  const article = $('article');
  const rawEl = $('.mdlux-raw');
  let editorEl = $('.mdlux-editor'); // reassigned on file switch, see resetEditorHistory
  const editWrap = $('.mdlux-editwrap');
  const editHl = $('.mdlux-edit-hl code');
  const editGutter = $('.mdlux-edit-gutter');
  const themeLink = $('.mdlux-theme-link');
  const overlay = $('.mdlux-overlay');
  const modal = $('.mdlux-modal');

  // File path drives the header title; document.title keeps just the name.
  // fileUrl tracks the file actually on screen — on file:// the address bar
  // can go stale (pushState refused), so location.href is not authoritative.
  let fileUrl = standaloneUrl || location.href.split(/[?#]/)[0];
  let filePath = safeDecode(new URL(fileUrl).pathname) || 'File';
  let fileName = filePath.split('/').pop() || 'file';
  const titleEl = $('.mdlux-title');
  function setHeaderTitle() {
    const cut = filePath.lastIndexOf('/') + 1;
    titleEl.innerHTML = '<span class="mdlux-title-dir"></span><span class="mdlux-title-name"></span>';
    titleEl.firstChild.textContent = filePath.slice(0, cut);
    titleEl.lastChild.textContent = filePath.slice(cut);
    titleEl.title = filePath;
  }
  setHeaderTitle();

  // FA glyph loader with a cache — the explorer tree requests many of these.
  const svgCache = new Map();
  async function faSvg(p) {
    if (!svgCache.has(p)) {
      const res = await fetch(extUrl(`vendor/fontawesome/${p}.svg`));
      svgCache.set(p, await res.text());
    }
    return svgCache.get(p);
  }

  // Tab favicon + header mark follow the file type (FA Free glyphs, tinted
  // with the type's brand color).
  async function applyFileIcon() {
    try {
      let svg = await faSvg(ftype[2]);
      svg = svg.replace('<path', `<path fill="${ftype[3]}"`);
      document.querySelectorAll('link[rel*="icon"]').forEach(l => l.remove());
      const link = document.createElement('link');
      link.rel = 'icon';
      link.type = 'image/svg+xml';
      link.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
      document.head.appendChild(link);
      const logo = $('.mdlux-logo');
      logo.innerHTML = svg;
      logo.title = ftype[1];
    } catch { /* keep the default logo */ }
  }
  applyFileIcon();

  function logoSvg() {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17V7l4 6 4-6v10"/><path d="M19 12v4"/><path d="M17 14h4l-2 3z" fill="currentColor" stroke-width="1"/></svg>`;
  }

  function branchSvg() {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="5" r="2.4"/><circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="7" r="2.4"/><path d="M6 7.4v9.2"/><path d="M18 9.4c0 4.2-5.6 4.4-9.6 5.2"/></svg>`;
  }

  function clockSvg() {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 1.9"/></svg>`;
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
    host.style.setProperty('--panelw', (settings.panelWidth || 264) + 'px');
    const font = UI.FONTS.find(f => f[0] === settings.fontFamily) || UI.FONTS[0];
    host.style.setProperty('--font-body', font[2]);
    // Copy buttons paint their glyph via CSS mask — regenerate per icon set.
    host.style.setProperty('--icon-copy', UI.maskUri(icon('copy')));
    host.style.setProperty('--icon-check', UI.maskUri(icon('check')));
    shadow.querySelector('.mdlux-shell').classList.toggle('mdlux-wrap', !!settings.lineWrap);
  }

  // The custom theme sets the full var contract inline on the host (inline
  // wins over the theme stylesheet); named themes clear those overrides.
  const CUSTOM_VAR_KEYS = Object.keys(UI.customVars(DEFAULTS.customColors));
  function applyTheme() {
    if (settings.theme === 'custom') {
      themeLink.href = extUrl('themes/theme-dracula.css'); // base for any var not derived
      const vars = UI.customVars(settings.customColors);
      for (const k of CUSTOM_VAR_KEYS) host.style.setProperty(k, vars[k]);
      storeBgHint(); // inline vars apply without a stylesheet load event
    } else {
      for (const k of CUSTOM_VAR_KEYS) host.style.removeProperty(k);
      themeLink.href = extUrl(`themes/theme-${settings.theme}.css`);
      storeBgHint(); // rAF-deferred; the link's load listener refines it after
    }
  }

  function themeIsDark() {
    if (settings.theme === 'custom') return UI.isDark(settings.customColors.bg);
    const t = UI.THEMES.find(t => t[0] === settings.theme);
    return !!(t && t[5]);
  }

  // Persist the resolved page background so the detector's boot veil can match
  // the user's theme on the next load (no flash of the wrong color).
  function storeBgHint() {
    requestAnimationFrame(() => {
      try {
        const cs = getComputedStyle(shadow.querySelector('.mdlux-shell'));
        const bg = cs.backgroundColor;
        if (bg && bg !== 'rgba(0, 0, 0, 0)') chrome.storage.local.set({ 'mdlux-bg': bg });
        // The page-level scrollbar lives outside the shadow root — theme it here.
        document.documentElement.style.scrollbarColor = cs.scrollbarColor;
      } catch { /* private mode */ }
    });
  }
  themeLink.addEventListener('load', storeBgHint); // fires per theme-file switch

  // Settings changed in another tab (or the options page) apply here live, and
  // keep this tab's in-memory copy fresh so its own saves never clobber them.
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes.mdlux || !changes.mdlux.newValue) return;
      const incoming = changes.mdlux.newValue;
      if (JSON.stringify(incoming) === JSON.stringify(settings)) return; // our own write
      Object.assign(settings, incoming);
      render();
      if (!overlay.hidden) openSettings(); // refresh the modal if it is open
    });
  } catch { /* extension context gone */ }

  // ------------------------------------------------------------ rendering ---

  const unveil = () => document.getElementById('mdlux-boot-style')?.remove();

  // The shadow <link> stylesheets (viewer.css + theme) load asynchronously;
  // dropping the veil before they apply would flash an unstyled white shell —
  // the very artifact the veil exists to prevent. Cap the wait so a broken
  // stylesheet can never hold the page hostage.
  function stylesReady() {
    const links = [...shadow.querySelectorAll('link[rel="stylesheet"]')];
    return Promise.all(links.map(l => l.sheet ? null : new Promise(res => {
      l.addEventListener('load', res, { once: true });
      l.addEventListener('error', res, { once: true });
      setTimeout(res, 1500);
    })));
  }

  async function boot() {
    try {
      const stored = await loadSettings();
      // Pre-customization schema stored the old default theme; treat it as
      // unset so those installs land on the new Dracula default.
      if (stored.theme === 'github-dark' && stored.iconSet === undefined) delete stored.theme;
      Object.assign(settings, stored);
      // The detector fetches the source in parallel with script injection.
      rawSource = window.__mdluxSourcePromise ? await window.__mdluxSourcePromise : collectSource();
      delete window.__mdluxSourcePromise;
      savedSource = rawSource;
      syntaxError = checkSyntax(rawSource);
      render();
      if (settings.explorerOpen) setExplorer(true);
      detectGitRepo(); // async; unhides the rail button when a repo is found
      recordRecent();
      await stylesReady();
      window.__mdluxRendered = true; // disarms the detector's unveil failsafe
      unveil(); // drop the detector's boot veil — the themed view is ready
    } catch (err) {
      window.__mdluxBootError = String((err && err.stack) || err);
      unveil(); // never leave the page hidden behind the veil
      throw err;
    }
  }

  function render() {
    applyCssVars();
    applyTheme();
    // Header glyphs follow the selected icon set.
    $('.mdlux-edit-btn').innerHTML = icon('pen');
    $('.mdlux-edit-btn').hidden = binaryImage();
    $('.mdlux-raw-btn').innerHTML = icon('view');
    $('.mdlux-copyall-btn').innerHTML = icon('copy');
    // Local files are already on disk — download only makes sense for remote ones.
    $('.mdlux-dl-btn').innerHTML = icon('download');
    $('.mdlux-dl-btn').hidden = !/^https?:$/.test(new URL(fileUrl).protocol);
    $('.mdlux-settings-btn').innerHTML = icon('gear');
    $('.mdlux-etool-undo').innerHTML = icon('undo');
    $('.mdlux-etool-redo').innerHTML = icon('redo');
    $('.mdlux-etool-save').innerHTML = icon('save') + '<span>Save</span>';
    $('.mdlux-etool-cancel').innerHTML = icon('close') + '<span>Cancel</span>';

    editWrap.hidden = !editMode;
    $('.mdlux-edit-toolbar').hidden = !editMode;
    rawEl.hidden = editMode || !rawMode;
    article.classList.toggle('mdlux-hidden', editMode || rawMode);
    if (editMode) return; // textarea holds the live source
    if (rawMode) { rawEl.textContent = rawSource; return; }

    if (isCode) {
      // HTML reached via the explorer renders live; direct opens never boot
      // the viewer at all (the detector refuses text/html), so Finder or
      // address-bar opens keep Chrome's native full-page rendering.
      if (HTML_EXTS.has(meta.ext)) { renderHtmlPreview(); return; }
      if (IMG_EXTS.has(meta.ext)) { renderImage(); return; }
      renderCode();
      return;
    }
    const { html, mermaidStore } = MdRender.render(rawSource, settings);
    article.innerHTML = html;
    postProcess(mermaidStore);
  }

  // Read-only highlighted view for code/config/text files. The source is only
  // ever assigned as highlighted text — nothing on the page can execute it.
  function renderCode() {
    let inner;
    try {
      inner = ftype[0] && hljs.getLanguage(ftype[0])
        ? hljs.highlight(rawSource, { language: ftype[0], ignoreIllegals: true }).value
        : hljs.highlightAuto(rawSource).value;
    } catch {
      inner = rawSource.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    inner = DOMPurify.sanitize(inner);
    const gutter = settings.lineNumbers
      ? `<div class="mdlux-gutter" aria-hidden="true">${Array.from(
          { length: rawSource.split('\n').length }, (_, i) => i + 1).join('\n')}</div>`
      : '';
    article.innerHTML =
      `<div class="mdlux-codeblock mdlux-codefile">` +
      `<div class="mdlux-codebar"><span class="mdlux-lang"></span>` +
      `<button type="button" class="mdlux-copy" data-copy-target="code" title="Copy code" aria-label="Copy code"></button></div>` +
      `<div class="mdlux-codewrap">${gutter}<pre><code class="hljs">${inner}</code></pre></div></div>`;
    const label = article.querySelector('.mdlux-lang');
    label.textContent = fileName; // full name, not just the type label
    label.title = ftype[1];
  }

  // Explorer-opened images: same slim filename bar as code files, then the
  // image itself, loaded from its own URL (never from the fetched text).
  function renderImage() {
    article.innerHTML =
      `<div class="mdlux-codeblock mdlux-codefile mdlux-imgfile">` +
      `<div class="mdlux-codebar"><span class="mdlux-lang"></span></div>` +
      `<div class="mdlux-imgwrap"></div></div>`;
    const label = article.querySelector('.mdlux-lang');
    label.textContent = fileName;
    label.title = ftype[1];
    const img = document.createElement('img');
    img.className = 'mdlux-imgview';
    img.src = fileUrl;
    img.alt = fileName;
    article.querySelector('.mdlux-imgwrap').appendChild(img);
  }

  // Live preview for explorer-opened HTML: a plain frame pointed at the file's
  // own URL, so relative assets and scripts resolve exactly as a direct open
  // would. Raw view and edit mode still work off the fetched source.
  function renderHtmlPreview() {
    article.innerHTML = '';
    const f = document.createElement('iframe');
    f.className = 'mdlux-htmlframe';
    f.src = fileUrl;
    article.appendChild(f);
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
          theme: themeIsDark() ? 'dark' : 'default',
          fontFamily: getComputedStyle(article).fontFamily
        });
        for (const { id, src } of mermaidStore) {
          const el = article.querySelector(`[data-mermaid-id="${id}"]`);
          if (!el) continue;
          el.dataset.mermaidSrc = src; // keep source for copy + re-render
          el.innerHTML = `<div class="mdlux-diagrambar"><span class="mdlux-lang">mermaid</span>` +
            `<button type="button" class="mdlux-copy" data-copy-diagram="${id}" title="Copy diagram source" aria-label="Copy diagram source"></button></div>` +
            `<pre class="mdlux-mermaid-src" style="display:none"></pre>`;
          el.appendChild(Object.assign(document.createElement('div'), { className: 'mdlux-mermaid-target', textContent: src }));
        }
        // mermaid.run() resolves elements through document.getElementById,
        // which cannot see into our shadow root — render off-DOM and inject
        // the SVG instead.
        const targets = [...article.querySelectorAll('.mdlux-mermaid-target')];
        for (let i = 0; i < targets.length; i++) {
          const t = targets[i];
          const src = t.textContent;
          try {
            const { svg } = await mermaid.render(`mdlux-diag-${Date.now()}-${i}`, src);
            t.innerHTML = svg;
          } catch {
            showDiagramError(t, src);
          }
        }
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


  async function setTheme(theme) {
    settings.theme = theme;
    saveSettings();
    // Mermaid colors are baked into rendered SVGs — re-render to recolor.
    render();
    const t = UI.THEMES.find(([id]) => id === theme);
    toast(t ? t[1] : theme);
  }

  // Bottom-center feedback pill for actions with no other visible effect.
  let toastTimer = 0;
  function toast(msg) {
    const el = $('.mdlux-toast');
    el.textContent = msg;
    el.hidden = false;
    el.classList.remove('is-out');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('is-out');
      toastTimer = setTimeout(() => { el.hidden = true; }, 250);
    }, 1400);
  }

  // Modes have very different heights, so keep the scroll FRACTION across a
  // switch — same relative place in the document, both directions.
  // ponytail: proportional, not line-accurate; map source lines if it matters.
  function scrollFraction() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return max > 0 ? window.scrollY / max : 0;
  }
  function restoreScrollFraction(f) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, f * max);
  }

  function toggleRaw() {
    const frac = scrollFraction();
    if (editMode) toggleEdit(); // commit pending edits back to the source first
    rawMode = !rawMode;
    $('.mdlux-raw-btn').classList.toggle('is-active', rawMode);
    render();
    restoreScrollFraction(frac);
    toast(rawMode ? 'Raw source' : isCode ? 'Highlighted' : 'Rendered');
  }

  // ------------------------------------------------------------ edit mode ---
  // Opt-in source editor (off by default). Tab indents, Enter keeps the
  // current line's indentation (plus one level after an opening bracket/colon).

  function toggleEdit() {
    if (!editMode && binaryImage()) return; // saving mojibake would corrupt the file
    const frac = scrollFraction();
    if (!editMode) {
      editorEl.value = rawSource;
      editorEl.setSelectionRange(0, 0); // else focus lands at EOF and scrolls there
      editMode = true;
      rawMode = false;
      $('.mdlux-raw-btn').classList.remove('is-active');
      syncEditor();
    } else {
      rawSource = editorEl.value;
      editMode = false;
    }
    $('.mdlux-edit-btn').classList.toggle('is-active', editMode);
    render();
    restoreScrollFraction(frac);
    updateExplorerState();
    if (editMode) { updateToolbar(); editorEl.focus({ preventScroll: true }); }
  }

  // The editor is a transparent textarea overlaying a highlighted twin — the
  // two layers share identical text metrics, so rows line up with the gutter
  // and the whole thing flows at natural height (the PAGE scrolls, not the
  // editor). Re-render the twin from the textarea on every change.
  const escHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function syncEditor() {
    const v = editorEl.value;
    const lang = isCode ? ftype[0] : 'markdown';
    let html;
    try {
      html = lang && hljs.getLanguage(lang)
        ? hljs.highlight(v, { language: lang, ignoreIllegals: true }).value
        : escHtml(v);
    } catch {
      html = escHtml(v);
    }
    // Trailing sentinel newline keeps the highlight layer as tall as the
    // textarea's empty last line.
    editHl.innerHTML = DOMPurify.sanitize(html) + '\n';
    editGutter.textContent = Array.from(
      { length: v.split('\n').length }, (_, i) => i + 1).join('\n');
    syntaxError = checkSyntax(v);
    updateExplorerState();
    updateToolbar();
  }

  // Save/Cancel are only meaningful with pending edits; undo/redo drive the
  // textarea's native history, which survives a save AND toggling edit mode
  // (the text is committed on exit and restored on entry, so old steps stay
  // valid). Chrome's frame undo stack is the single source of truth for the
  // buttons — counting input events overcounts, because keystrokes coalesce
  // into undo units, and leaves buttons armed with nothing left to do.
  let sawHistory = false; // set when an undo/redo actually changed text
  function updateToolbar() {
    const dirty = isDirty();
    const save = $('.mdlux-etool-save'), cancel = $('.mdlux-etool-cancel');
    if (save) save.disabled = !dirty;
    if (cancel) cancel.disabled = !dirty;
    const canUndo = document.queryCommandEnabled('undo');
    const canRedo = document.queryCommandEnabled('redo');
    $('.mdlux-etool-undo').disabled = !canUndo;
    $('.mdlux-etool-redo').disabled = !canRedo;
    $('.mdlux-edit-toolbar').classList.toggle('is-pristine', !dirty && !canUndo && !canRedo);
  }
  // Steps recorded against a replaced textarea (see resetEditorHistory) pop
  // as no-ops — keep popping until one acts or that side of the stack is dry,
  // so a stale zone costs the user at most one apparent no-op click.
  function editUndo() {
    editorEl.focus();
    sawHistory = false;
    let guard = 100;
    do { document.execCommand('undo'); }
    while (!sawHistory && guard-- > 0 && document.queryCommandEnabled('undo'));
    syncEditor();
  }
  function editRedo() {
    editorEl.focus();
    sawHistory = false;
    let guard = 100;
    do { document.execCommand('redo'); }
    while (!sawHistory && guard-- > 0 && document.queryCommandEnabled('redo'));
    syncEditor();
  }
  // The frame's undo stack cannot be cleared programmatically, but steps
  // pinned to a detached element apply as harmless no-ops. Swapping in a
  // fresh textarea on file switch guarantees the previous file's history can
  // never edit the new file's text.
  // ponytail: queryCommandEnabled still counts those dead steps, so after a
  // file switch the buttons may sit armed for one no-op click; the drain
  // loops above clear a whole stale zone per click, and any new keystroke
  // wipes the redo side for good.
  function resetEditorHistory() {
    const fresh = editorEl.cloneNode(false);
    editorEl.replaceWith(fresh);
    editorEl = fresh;
    wireEditor(fresh);
  }
  function cancelEdits() {
    if (!isDirty()) return;
    // Replace via the editor so the revert is itself a single undoable step.
    editorEl.focus();
    editorEl.select();
    document.execCommand('insertText', false, savedSource);
    syncEditor();
  }
  let syncQueued = false;
  function queueSync() {
    if (syncQueued) return;
    syncQueued = true;
    const run = () => { if (!syncQueued) return; syncQueued = false; syncEditor(); };
    requestAnimationFrame(run);
    setTimeout(run, 50); // rAF never fires in hidden tabs — don't go stale there
  }
  function wireEditor(el) {
  el.addEventListener('input', e => {
    if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') sawHistory = true;
    queueSync();
  });

  el.addEventListener('keydown', e => {
    // Match the file's own indent style: tabs, else its smallest space step.
    const firstIndent = el.value.match(/\n( +)\S/);
    const unit = /\n\t/.test(el.value) ? '\t'
      : firstIndent && firstIndent[1].length >= 4 ? '    ' : '  ';
    // All edits go through execCommand('insertText')/('delete') — unlike
    // setRangeText they join the native undo history; a programmatic
    // setRangeText silently invalidates every earlier undo step in Chrome.
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: en, value: v } = el;
      if (s !== en && v.slice(s, en).includes('\n')) {
        // Block indent/dedent across the selected lines.
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        const block = v.slice(ls, en);
        const out = e.shiftKey
          ? block.replace(new RegExp('(^|\\n)' + (unit === '\t' ? '\\t' : unit), 'g'), '$1')
          : block.replace(/(^|\n)/g, '$1' + unit);
        el.setSelectionRange(ls, en);
        document.execCommand('insertText', false, out);
        el.setSelectionRange(ls, ls + out.length);
      } else if (e.shiftKey) {
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        if (v.startsWith(unit, ls)) {
          el.setSelectionRange(ls, ls + unit.length);
          document.execCommand('delete');
          const back = p => Math.max(ls, p - unit.length);
          el.setSelectionRange(back(s), back(en));
        }
      } else {
        document.execCommand('insertText', false, unit);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const { selectionStart: s, value: v } = el;
      const ls = v.lastIndexOf('\n', s - 1) + 1;
      const line = v.slice(ls, s);
      const lead = (line.match(/^[ \t]*/) || [''])[0];
      const extra = /[({[:]\s*$/.test(line) ? unit : '';
      document.execCommand('insertText', false, '\n' + lead + extra);
    }
    // setRangeText fires no 'input' event — refresh the highlight layer.
    if (e.defaultPrevented) queueSync();
  });
  }
  wireEditor(editorEl);

  // Extensions cannot silently overwrite the viewed file — the File System
  // Access picker grants a writable handle once, then ⌘S saves in place.
  // Contexts without the picker fall back to downloading a copy.
  let fileHandle = null;
  async function saveFile() {
    if (editMode) rawSource = editorEl.value;
    const btn = $('.mdlux-etool-save');
    try {
      if (!fileHandle) {
        if (typeof window.showSaveFilePicker !== 'function') throw new Error('no-fsa');
        fileHandle = await window.showSaveFilePicker({ suggestedName: fileName });
      }
      const w = await fileHandle.createWritable();
      await w.write(rawSource);
      await w.close();
    } catch (err) {
      if (err && err.name === 'AbortError') return; // user cancelled the picker
      fileHandle = null;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([rawSource], { type: 'text/plain' }));
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    savedSource = rawSource;
    updateExplorerState();
    updateToolbar();
    flashSavedInExplorer();
    try { globalThis.MdLuxGit && globalThis.MdLuxGit.notifySaved(); } catch { /* panel optional */ }
    if (btn) {
      // Save button flashes to a checkmark; disabled again once clean, but
      // undo/redo stay live so the user can still step back after saving.
      const prev = btn.innerHTML;
      btn.classList.add('is-saved');
      btn.innerHTML = icon('check') + '<span>Saved</span>';
      setTimeout(() => { btn.classList.remove('is-saved'); btn.innerHTML = prev; updateToolbar(); }, 1200);
    }
  }

  // ---------------------------------------------- dirty state + navigation ---

  let savedSource = null;      // last on-disk content; baseline for "modified"
  let skipUnloadGuard = false; // set when the user confirmed discarding edits
  const isDirty = () =>
    savedSource !== null && (editMode ? editorEl.value : rawSource) !== savedSource;

  window.addEventListener('beforeunload', e => {
    if (!skipUnloadGuard && isDirty()) { e.preventDefault(); e.returnValue = ''; }
  });

  const confirmOverlay = $('.mdlux-confirm-overlay');
  let confirmAction = null;
  function openConfirm(msg, onLeave) {
    confirmOverlay.querySelector('.mdlux-confirm-msg').textContent = msg;
    confirmAction = onLeave;
    confirmOverlay.hidden = false;
  }
  confirmOverlay.addEventListener('click', e => {
    if (e.target === confirmOverlay || e.target.closest('.mdlux-confirm-stay')) {
      confirmOverlay.hidden = true;
    } else if (e.target.closest('.mdlux-confirm-leave')) {
      confirmOverlay.hidden = true;
      if (confirmAction) confirmAction();
    }
  });

  function guardedNavigate(url) {
    if (!isDirty()) { openFileInPlace(url); return; }
    openConfirm('This file has unsaved edits. Leave and discard them?', () => openFileInPlace(url));
  }

  // ------------------------------------------- in-place file switching ------
  // Explorer clicks swap the document without a page reload: fetch the new
  // source via the SW, pushState the URL, and cross-fade title/icon/content.
  // Unsupported types (or a refused pushState, e.g. some file:// contexts)
  // fall back to a real navigation, which the boot veil keeps flash-free.

  const MD_EXTS = new Set(['md', 'markdown', 'mdx']);
  const HTML_EXTS = new Set(['html', 'htm']);
  const extOf = url => (url.toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';

  function updateExplorerCurrent(url) {
    const target = safeDecode(url);
    shadow.querySelectorAll('.mdlux-node-row[data-url]').forEach(r => {
      const cur = safeDecode(r.dataset.url) === target;
      r.classList.toggle('is-current', cur);
      if (!cur) { r.classList.remove('is-dirty', 'is-error'); r.title = ''; }
    });
    updateExplorerState();
  }

  async function openFileInPlace(url, push = true) {
    const ext = extOf(url);
    const fullNav = () => {
      skipUnloadGuard = true;
      // A chrome-extension page cannot navigate itself to file:// — hand the
      // navigation to the tabs API (the SW re-intercepts supported types).
      if (standaloneUrl && chrome.tabs) chrome.tabs.update({ url });
      else location.href = url;
    };
    if (!MD_EXTS.has(ext) && !FILETYPES[ext]) { fullNav(); return; }
    const res = await new Promise(r => {
      try {
        chrome.runtime.sendMessage({ type: 'MDLUX_SOURCE', url }, x => { void chrome.runtime.lastError; r(x); });
      } catch { r(null); }
    });
    if (!res || !res.ok || typeof res.text !== 'string') { fullNav(); return; }
    if (push) {
      if (standaloneUrl) {
        // Same-origin URL param update — keeps reload and back/forward honest.
        try { history.pushState({ mdlux: true }, '', location.pathname + '?src=' + encodeURIComponent(url)); }
        catch { /* cosmetic only */ }
      } else {
        try { history.pushState({ mdlux: true }, '', url); } catch {
          // file:// refuses cross-path pushState. Markdown/code can fall back
          // to a real navigation (the detector re-enters the viewer on load),
          // but HTML/images would escape to the native page and lose the
          // whole toolbar — stay in-place, let the address bar go stale.
          if (!HTML_EXTS.has(ext) && !IMG_EXTS.has(ext)) { fullNav(); return; }
        }
      }
    }
    const shell = shadow.querySelector('.mdlux-shell');
    shell.classList.add('mdlux-switching');
    await new Promise(r => setTimeout(r, 170)); // let the fade-out finish
    editMode = false;
    rawMode = false;
    fileHandle = null;
    resetEditorHistory(); // the old file's undo steps must never touch this one
    $('.mdlux-edit-btn').classList.remove('is-active');
    $('.mdlux-raw-btn').classList.remove('is-active');
    rawSource = res.text;
    savedSource = rawSource;
    meta.ext = ext;
    meta.mode = MD_EXTS.has(ext) ? 'markdown' : 'code';
    isCode = meta.mode === 'code';
    fileUrl = url;
    filePath = safeDecode(new URL(url).pathname) || 'File';
    fileName = filePath.split('/').pop() || 'file';
    ftype = ftypeFor(fileName);
    setHeaderTitle();
    document.title = fileName;
    applyFileIcon();
    syntaxError = checkSyntax(rawSource);
    render();
    updateExplorerCurrent(url);
    detectGitRepo(); // the repo (or its presence) may differ in the new dir
    // Wait for the write — rendering immediately would read the stale list
    // and show the previous file at the top instead of this one.
    recordRecent(() => { if (!recPanel.hidden) renderRecents(); });
    window.scrollTo(0, 0);
    requestAnimationFrame(() => shell.classList.remove('mdlux-switching'));
  }

  // Back/forward re-opens the file the URL now points at, in place.
  window.addEventListener('popstate', () => {
    const url = standaloneUrl
      ? ((new URLSearchParams(location.search).get('src') || standaloneUrl).split(/[?#]/)[0])
      : location.href.split(/[?#]/)[0];
    if (isDirty()) openConfirm('This file has unsaved edits. Discard them?', () => openFileInPlace(url, false));
    else openFileInPlace(url, false);
  });

  // ------------------------------------------------------- syntax checking ---
  // Deliberately basic: JSON gets a real parse; bracket-shaped languages get a
  // comment/string-aware bracket-balance scan. Enough to flag the obviously
  // broken file, cheap enough to run on every keystroke.
  // ponytail: heuristic scanner (JS regex literals can false-flag); a real
  // per-language parser is the upgrade path if it ever matters.

  const SLASH_COMMENT_LANGS = new Set(['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'json', 'jsonc',
    'c', 'h', 'cc', 'hh', 'cpp', 'hpp', 'cxx', 'cs', 'java', 'go', 'rs', 'php', 'swift',
    'kt', 'kts', 'scala', 'css', 'scss', 'less']);
  const HASH_COMMENT_LANGS = new Set(['py', 'rb', 'r']);

  function checkSyntax(src) {
    if (!isCode) return null;
    if (meta.ext === 'json' || meta.ext === 'jsonc') {
      try { JSON.parse(src); return null; } catch (e) {
        const pos = +(String(e.message).match(/position (\d+)/) || [])[1] || 0;
        return { line: src.slice(0, pos).split('\n').length, message: String(e.message) };
      }
    }
    const slash = SLASH_COMMENT_LANGS.has(meta.ext);
    const hash = HASH_COMMENT_LANGS.has(meta.ext);
    if (!slash && !hash) return null; // shell/yaml/sql/etc: too many false positives
    const OPEN = '([{', CLOSE = ')]}', MATCH = { ')': '(', ']': '[', '}': '{' };
    const stack = [];
    let line = 1;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (ch === '\n') { line++; continue; }
      if (slash && ch === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; i--; continue; }
      if (slash && ch === '/' && src[i + 1] === '*') {
        const e = src.indexOf('*/', i + 2);
        const seg = src.slice(i, e < 0 ? src.length : e);
        line += (seg.match(/\n/g) || []).length;
        if (e < 0) break;
        i = e + 1;
        continue;
      }
      if (hash && ch === '#') { i = src.indexOf('\n', i); if (i < 0) break; i--; continue; }
      if (ch === '"' || ch === "'" || ch === '`') {
        for (i++; i < src.length; i++) {
          if (src[i] === '\\') { i++; continue; }
          if (src[i] === '\n') { line++; if (ch !== '`') break; } // only template strings span lines
          else if (src[i] === ch) break;
        }
        continue;
      }
      if (OPEN.includes(ch)) stack.push({ ch, line });
      else if (CLOSE.includes(ch)) {
        const top = stack.pop();
        if (!top || top.ch !== MATCH[ch]) return { line, message: `Unexpected '${ch}'` };
      }
    }
    if (stack.length) {
      const top = stack[stack.length - 1];
      return { line: top.line, message: `Unclosed '${top.ch}'` };
    }
    return null;
  }

  let syntaxError = null;

  // -------------------------------------------------------------- explorer ---

  const expPanel = $('.mdlux-explorer');
  const expTree = $('.mdlux-exp-tree');
  const expPath = $('.mdlux-exp-path');
  let explorerRoot = null;

  const dirOf = url => url.slice(0, url.lastIndexOf('/') + 1);
  const chevSvg = `<svg class="mdlux-node-chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1l4 4-4 4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function listDir(url) {
    return new Promise(resolve => {
      try {
        chrome.runtime.sendMessage({ type: 'MDLUX_LIST', url }, res => {
          void chrome.runtime.lastError;
          resolve(res && res.ok ? res.entries : null);
        });
      } catch { resolve(null); }
    });
  }

  async function nodeIconHtml(name, dir) {
    if (dir) return icon('folder');
    const ft = ftypeFor(name);
    try {
      const svg = (await faSvg(ft[2])).replace('<path', '<path fill="currentColor"');
      return ft[3] ? `<span style="color:${ft[3]}">${svg}</span>` : svg;
    } catch { return ''; }
  }

  // Modified (orange + dot) / syntax-error (red + tooltip) state on the
  // current file's row.
  function updateExplorerState() {
    const row = shadow.querySelector('.mdlux-node-row.is-current');
    if (!row) return;
    row.classList.toggle('is-dirty', isDirty());
    row.classList.toggle('is-error', !!syntaxError);
    row.title = syntaxError ? `Line ${syntaxError.line}: ${syntaxError.message}` : '';
  }

  function flashSavedInExplorer() {
    const row = shadow.querySelector('.mdlux-node-row.is-current');
    if (!row || row.querySelector('.mdlux-node-saved')) return;
    const s = document.createElement('span');
    s.className = 'mdlux-node-saved';
    s.innerHTML = icon('save');
    row.appendChild(s);
    setTimeout(() => s.remove(), 1600);
  }

  async function renderDirInto(container, dirUrl, depth) {
    const entries = await listDir(dirUrl);
    if (!entries) {
      container.innerHTML = `<div class="mdlux-exp-empty">Directory listing is not available here.</div>`;
      return;
    }
    if (!entries.length) {
      container.innerHTML = `<div class="mdlux-exp-empty">Empty directory</div>`;
      return;
    }
    entries.sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name));
    const frag = document.createDocumentFragment();
    const here = safeDecode(fileUrl);
    for (const en of entries) {
      const url = dirUrl + encodeURIComponent(en.name) + (en.dir ? '/' : '');
      const node = document.createElement('div');
      node.className = 'mdlux-node';
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'mdlux-node-row' + (en.dir ? ' is-dir' : '');
      row.style.paddingLeft = (8 + depth * 14) + 'px';
      if (!en.dir) row.dataset.url = url; // lets in-place switching move the highlight
      row.innerHTML = (en.dir ? chevSvg : '<span class="mdlux-node-chev"></span>') +
        `<span class="mdlux-node-icon"></span><span class="mdlux-node-name"></span>`;
      row.querySelector('.mdlux-node-name').textContent = en.name;
      nodeIconHtml(en.name, en.dir).then(svg => { row.querySelector('.mdlux-node-icon').innerHTML = svg; });
      node.appendChild(row);
      if (!en.dir && safeDecode(url) === here) row.classList.add('is-current');
      if (en.dir) {
        const kids = document.createElement('div');
        kids.className = 'mdlux-node-children';
        kids.hidden = true;
        node.appendChild(kids);
        row.addEventListener('click', () => {
          kids.hidden = !kids.hidden;
          row.classList.toggle('is-open', !kids.hidden);
          if (!kids.hidden && !kids.dataset.loaded) {
            kids.dataset.loaded = '1';
            kids.innerHTML = `<div class="mdlux-exp-empty">Loading…</div>`;
            renderDirInto(kids, url, depth + 1);
          }
        });
        // Double-click enters the folder: it becomes the explorer's base.
        row.addEventListener('dblclick', () => loadExplorer(url));
      } else {
        row.addEventListener('click', () => {
          if (!row.classList.contains('is-current')) guardedNavigate(url);
        });
      }
      frag.appendChild(node);
    }
    container.replaceChildren(frag);
    updateExplorerState();
  }

  function loadExplorer(rootUrl) {
    explorerRoot = rootUrl;
    const shown = safeDecode(rootUrl).replace(/^[a-z]+:\/\//i, '').replace(/\/$/, '');
    expPath.textContent = shown.split('/').pop() || shown || '/';
    expPath.title = safeDecode(rootUrl);
    expTree.innerHTML = `<div class="mdlux-exp-empty">Loading…</div>`;
    return renderDirInto(expTree, rootUrl, 0);
  }

  // One side-panel slot, three occupants: explorer, git, recents. Opening one
  // closes the others; the shell padding follows whether ANY panel is open.
  function setPanel(which, open) {
    const panels = [
      ['exp', expPanel, '.mdlux-explorer-btn'],
      ['git', gitPanel, '.mdlux-git-btn'],
      ['rec', recPanel, '.mdlux-recents-btn']
    ];
    for (const [k, el, sel] of panels) {
      const on = open ? k === which : (k !== which && !el.hidden);
      el.hidden = !on;
      $(sel).classList.toggle('is-active', on);
    }
    shadow.querySelector('.mdlux-shell').classList.toggle('mdlux-exp-open', panels.some(([, el]) => !el.hidden));
    if (which === 'exp') {
      if (settings.explorerOpen !== open) { settings.explorerOpen = open; saveSettings(); }
      if (open && !explorerRoot) loadExplorer(dirOf(fileUrl));
    }
    if (open && which === 'git') openGitPanel();
    if (open && which === 'rec') renderRecents();
  }
  function setExplorer(open) { setPanel('exp', open); }

  $('.mdlux-exp-up').addEventListener('click', () => {
    if (!explorerRoot) return;
    const parent = dirOf(explorerRoot.replace(/\/$/, ''));
    if (/^[a-z]+:\/\/[^/]*\//i.test(parent)) loadExplorer(parent);
  });

  // ------------------------------------------------------------ git panel ---
  // Repo detection and panel toggling live here; the real git machinery
  // (isomorphic-git + File System Access) is in gitpanel.js, injected lazily
  // on first open. Probing .git/HEAD is limited to file:// and localhost —
  // the extension never scans remote servers for repositories.

  const gitPanel = $('.mdlux-git');
  let gitRoot = null;
  let gitHead = '';

  const gitProbeAllowed = () => {
    try {
      const u = new URL(fileUrl);
      return u.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(u.hostname);
    } catch { return false; }
  };

  async function detectGitRepo() {
    if (!gitProbeAllowed()) return;
    let d = dirOf(fileUrl);
    let found = null, head = '';
    for (let i = 0; i < 8 && /^[a-z]+:\/\/[^/]*\//i.test(d); i++) {
      const res = await new Promise(r => {
        try { chrome.runtime.sendMessage({ type: 'MDLUX_SOURCE', url: d + '.git/HEAD' }, x => { void chrome.runtime.lastError; r(x); }); }
        catch { r(null); }
      });
      const text = res && res.ok ? String(res.text).trim() : '';
      if (/^(ref: |[0-9a-f]{40})/.test(text)) { found = d; head = text; break; }
      const parent = dirOf(d.replace(/\/$/, ''));
      if (!parent || parent === d) break;
      d = parent;
    }
    const changed = found !== gitRoot;
    gitRoot = found;
    gitHead = head;
    $('.mdlux-git-btn').hidden = !found;
    if (!found) { if (!gitPanel.hidden) setGitPanel(false); }
    else if (changed && !gitPanel.hidden) openGitPanel(); // repo switched under an open panel
  }

  function setGitPanel(open) { setPanel('git', open); }

  let gitInjected = null;
  async function openGitPanel() {
    if (!globalThis.MdLuxGit) {
      gitPanel.innerHTML = `<div class="mdlux-exp-empty">Loading source control…</div>`;
      // chrome.scripting cannot inject into the extension's own standalone
      // page (no host permission for chrome-extension://) — load the git
      // stack there with plain script tags instead; page CSP allows 'self'.
      gitInjected ||= location.protocol === 'chrome-extension:'
        ? ['vendor/isomorphic-git/buffer-global.min.js',
           'vendor/isomorphic-git/index.umd.min.js',
           'src/content/gitpanel.js'].reduce((p, f) => p.then(() => new Promise((res, rej) => {
            const s = document.createElement('script');
            s.src = extUrl(f);
            s.onload = res;
            s.onerror = rej;
            document.head.appendChild(s);
          })), Promise.resolve()).catch(() => null)
        : new Promise(r => {
            try { chrome.runtime.sendMessage({ type: 'MDLUX_GIT' }, x => { void chrome.runtime.lastError; r(x); }); }
            catch { r(null); }
          });
      await gitInjected;
      if (!globalThis.MdLuxGit) {
        gitPanel.innerHTML = `<div class="mdlux-exp-empty">Source control module failed to load.</div>`;
        return;
      }
    }
    if (gitRoot) globalThis.MdLuxGit.open({ panel: gitPanel, root: gitRoot, head: gitHead });
  }

  // -------------------------------------------------------------- recents ---
  // Every file the viewer shows is recorded (url + timestamp) in
  // chrome.storage; the panel buckets them Today / Last week / Older and
  // groups each bucket by containing folder, most recent first.

  const recPanel = $('.mdlux-recents');
  const REC_MAX = 200;

  function recordRecent(done) {
    try {
      chrome.storage.local.get('mdlux-recents', r => {
        void chrome.runtime.lastError;
        const list = ((r && r['mdlux-recents']) || []).filter(e => e && e.url !== fileUrl);
        list.unshift({ url: fileUrl, t: Date.now() });
        chrome.storage.local.set({ 'mdlux-recents': list.slice(0, REC_MAX) }, () => {
          void chrome.runtime.lastError;
          done && done();
        });
      });
    } catch { done && done(); /* private mode */ }
  }

  let recShowOlder = false;
  function renderRecents() {
    recPanel.innerHTML =
      `<div class="mdlux-exp-head"><span class="mdlux-exp-path">Recent files</span></div>` +
      `<div class="mdlux-rec-body"><div class="mdlux-exp-empty">Loading…</div></div>`;
    try {
      chrome.storage.local.get('mdlux-recents', r => {
        void chrome.runtime.lastError;
        buildRecents(((r && r['mdlux-recents']) || []).filter(e => e && e.url && e.t));
      });
    } catch { buildRecents([]); }
  }

  function recAgo(t) {
    const m = Math.max(1, Math.round((Date.now() - t) / 60000));
    if (m < 60) return `${m}m`;
    if (m < 1440) return `${Math.round(m / 60)}h`;
    return `${Math.round(m / 1440)}d`;
  }

  function buildRecents(list) {
    const body = recPanel.querySelector('.mdlux-rec-body');
    if (!list.length) {
      body.innerHTML = `<div class="mdlux-exp-empty">No recent files yet.</div>`;
      return;
    }
    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekStart = dayStart - 6 * 86400000;
    const buckets = [['Today', []], ['Last week', []], ['Older', []]];
    for (const e of list) {
      (e.t >= dayStart ? buckets[0][1] : e.t >= weekStart ? buckets[1][1] : buckets[2][1]).push(e);
    }
    body.replaceChildren();
    for (const [title, items] of buckets) {
      if (!items.length) continue;
      if (title === 'Older' && !recShowOlder) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mdlux-btn mdlux-btn-outline mdlux-rec-older';
        btn.textContent = `Show older (${items.length})`;
        btn.addEventListener('click', () => { recShowOlder = true; buildRecents(list); });
        body.appendChild(btn);
        continue;
      }
      const sect = document.createElement('div');
      sect.className = 'mdlux-git-sect'; // same small-caps section style as git
      sect.innerHTML = `<span></span><span class="mdlux-git-count">${items.length}</span>`;
      sect.firstChild.textContent = title;
      body.appendChild(sect);
      // Group by containing folder, ordered by each folder's freshest entry.
      const groups = new Map();
      for (const e of items) {
        const dir = safeDecode(e.url).replace(/^[a-z]+:\/\//i, '').replace(/[^/]*$/, '');
        if (!groups.has(dir)) groups.set(dir, []);
        groups.get(dir).push(e);
      }
      for (const [dir, files] of groups) {
        const head = document.createElement('div');
        head.className = 'mdlux-rec-dir';
        head.title = dir;
        head.textContent = dir;
        body.appendChild(head);
        for (const e of files) {
          const name = safeDecode(e.url).split('/').pop() || e.url;
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'mdlux-node-row';
          row.title = safeDecode(e.url);
          row.innerHTML = `<span class="mdlux-node-icon"></span><span class="mdlux-node-name"></span><span class="mdlux-rec-when"></span>`;
          row.querySelector('.mdlux-node-name').textContent = name;
          row.querySelector('.mdlux-rec-when').textContent = recAgo(e.t);
          nodeIconHtml(name, false).then(svg => { row.querySelector('.mdlux-node-icon').innerHTML = svg; });
          if (e.url === fileUrl) row.classList.add('is-current');
          else row.addEventListener('click', () => guardedNavigate(e.url));
          body.appendChild(row);
        }
      }
    }
  }

  // ------------------------------------------------------- panel resizing ---
  // Drag the panel's right edge; the width is a host CSS var so the shell
  // padding, header offset, and content ceiling all follow automatically.

  $('.mdlux-panel-resize').addEventListener('pointerdown', e => {
    e.preventDefault();
    const h = e.currentTarget;
    const shell = shadow.querySelector('.mdlux-shell');
    const startX = e.clientX;
    const startW = settings.panelWidth || 264;
    h.setPointerCapture(e.pointerId);
    shell.classList.add('mdlux-panel-resizing');
    const move = ev => {
      const max = Math.max(264, Math.round(window.innerWidth * 0.5));
      const w = Math.max(200, Math.min(max, startW + Math.round(ev.clientX - startX)));
      settings.panelWidth = w;
      host.style.setProperty('--panelw', w + 'px');
    };
    const up = () => {
      h.removeEventListener('pointermove', move);
      shell.classList.remove('mdlux-panel-resizing');
      saveSettings();
    };
    h.addEventListener('pointermove', move);
    h.addEventListener('pointerup', up, { once: true });
    h.addEventListener('pointercancel', up, { once: true });
  });

  // Remote files only (button hidden on file://). Text files reuse the source
  // already in memory; binary images must be re-fetched (same-origin, cached).
  async function downloadFile() {
    let blob;
    if (binaryImage()) {
      // Page-context fetch — a cross-origin image without CORS headers rejects.
      try { blob = await (await fetch(fileUrl)).blob(); } catch { toast('Download failed'); return; }
    } else {
      // In edit mode the live document is the editor buffer, not rawSource.
      blob = new Blob([editMode ? editorEl.value : rawSource], { type: 'text/plain' });
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(a.href);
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
    toast('Copied');
    if (btn) {
      btn.classList.add('is-copied');
      if (btn.classList.contains('mdlux-iconbtn')) {
        // Header icon button: flash a checkmark in place of the glyph.
        const prev = btn.innerHTML;
        btn.innerHTML = icon('check');
        setTimeout(() => { btn.classList.remove('is-copied'); btn.innerHTML = prev; }, 1200);
      } else {
        // .mdlux-copy buttons swap to a checkmark purely via CSS mask.
        setTimeout(() => btn.classList.remove('is-copied'), 1200);
      }
    }
  }

  // ------------------------------------------------------ drag-to-resize ---
  // Grab either edge of the reading card to change the content width. The
  // ceiling is the space beside the rail/explorer minus the 32px side gutters
  // (CSS min() enforces the same cap for display, so an open explorer shrinks
  // an oversized card automatically).

  function maxContentWidth() {
    const shell = shadow.querySelector('.mdlux-shell');
    return Math.max(600, Math.round(shell.clientWidth - parseFloat(getComputedStyle(shell).paddingLeft) - 64));
  }

  shadow.querySelectorAll('.mdlux-resize').forEach(h => {
    h.addEventListener('pointerdown', e => {
      e.preventDefault();
      const shell = shadow.querySelector('.mdlux-shell');
      const startX = e.clientX;
      const startW = Math.min(settings.maxWidth, maxContentWidth());
      const sign = h.classList.contains('mdlux-resize-r') ? 2 : -2; // centered card: edges move symmetrically
      h.setPointerCapture(e.pointerId);
      shell.classList.add('mdlux-resizing');
      const move = ev => {
        const w = Math.max(600, Math.min(maxContentWidth(), Math.round(startW + sign * (ev.clientX - startX))));
        settings.maxWidth = w;
        host.style.setProperty('--maxw', String(w));
      };
      const up = () => {
        h.removeEventListener('pointermove', move);
        shell.classList.remove('mdlux-resizing');
        saveSettings();
      };
      move(e);
      h.addEventListener('pointermove', move);
      h.addEventListener('pointerup', up, { once: true });
      h.addEventListener('pointercancel', up, { once: true });
    });
  });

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
    if (e.target.closest('.mdlux-explorer-btn')) setExplorer(expPanel.hidden);
    else if (e.target.closest('.mdlux-git-btn')) setGitPanel(gitPanel.hidden);
    else if (e.target.closest('.mdlux-recents-btn')) setPanel('rec', recPanel.hidden);
    else if (e.target.closest('.mdlux-raw-btn')) toggleRaw();
    else if (e.target.closest('.mdlux-edit-btn')) toggleEdit();
    else if (e.target.closest('.mdlux-etool-undo')) editUndo();
    else if (e.target.closest('.mdlux-etool-redo')) editRedo();
    else if (e.target.closest('.mdlux-etool-save')) saveFile();
    else if (e.target.closest('.mdlux-etool-cancel')) cancelEdits();
    else if (e.target.closest('.mdlux-copyall-btn')) copyText(rawSource, e.target.closest('.mdlux-copyall-btn'));
    else if (e.target.closest('.mdlux-dl-btn')) downloadFile();
    else if (e.target.closest('.mdlux-settings-btn')) openSettings();
    else if (e.target === overlay) closeSettings();
  });

  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's' && editMode) { e.preventDefault(); saveFile(); return; }
    if (!overlay.hidden) { if (e.key === 'Escape') closeSettings(); return; }
    if (!confirmOverlay.hidden) return; // alertdialog owns the keyboard
    // Inside the editor every letter must type (including "e"), so Escape is
    // the way out of edit mode; it works from anywhere, focused or not.
    if (e.key === 'Escape' && editMode) { e.preventDefault(); toggleEdit(); return; }
    // e.target retargets to the shadow host — resolve the real element.
    const t = e.composedPath()[0] || e.target;
    const tag = (t.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable ||
        e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'r') toggleRaw();
    // preventDefault: the same keystroke would otherwise be typed into the
    // editor textarea that toggleEdit just focused, dirtying a pristine file.
    else if (e.key === 'e') { e.preventDefault(); toggleEdit(); }
    else if (e.key === 'b') setExplorer(expPanel.hidden);
    else if (e.key === 'c') copyText(rawSource);
    else if (e.key === 'd' && !$('.mdlux-dl-btn').hidden) downloadFile();
    else if (e.key === 's') openSettings();
    else if (e.key === 't') {
      const list = UI.THEMES.filter(t => t[0] !== 'custom');
      const i = list.findIndex(([id]) => id === settings.theme);
      setTheme(list[(i + 1) % list.length][0]);
    }
  }, true);

  // ------------------------------------------------------------ settings ---

  function openSettings() {
    const c = settings.customColors;
    modal.innerHTML = `
      <div class="mdlux-modal-head">
        <h2>Settings</h2>
        <button type="button" class="mdlux-iconbtn mdlux-modal-close" title="Close" aria-label="Close settings">${icon('close')}</button>
      </div>

      <h3 class="mdlux-sect">Appearance</h3>
      <div class="mdlux-field">
        <label>Theme</label>
        ${UI.ddHtml('theme', UI.THEMES.map(UI.themeItem), settings.theme, 'mdlux-dd-themes')}
      </div>
      ${settings.theme === 'custom' ? `
      <div class="mdlux-field">
        <label>Custom colors<span class="mdlux-hint">Everything else is derived</span></label>
        <span class="mdlux-colors">
          <label class="mdlux-colorwrap"><input type="color" data-ck="bg" value="${c.bg}"><span>Background</span></label>
          <label class="mdlux-colorwrap"><input type="color" data-ck="fg" value="${c.fg}"><span>Text</span></label>
          <label class="mdlux-colorwrap"><input type="color" data-ck="accent" value="${c.accent}"><span>Accent</span></label>
        </span>
      </div>` : ''}
      <div class="mdlux-field">
        <label>Font</label>
        ${UI.ddHtml('font', UI.FONTS.map(UI.fontItem), settings.fontFamily)}
      </div>
      <div class="mdlux-field">
        <label>Icons</label>
        ${UI.ddHtml('icons', UI.ICONSETS.map(UI.iconItem), settings.iconSet)}
      </div>

      <h3 class="mdlux-sect">Layout</h3>
      <div class="mdlux-field">
        <label>Font size</label>
        <span class="mdlux-field-row"><input type="range" min="13" max="22" step="1" value="${settings.fontSize}" class="mdlux-s-fs"><output>${settings.fontSize}px</output></span>
      </div>
      <div class="mdlux-field">
        <label>Content width</label>
        <span class="mdlux-field-row"><input type="range" min="600" max="${maxContentWidth()}" step="20" value="${settings.maxWidth}" class="mdlux-s-w"><output>${settings.maxWidth}px</output></span>
      </div>

      <h3 class="mdlux-sect">Rendering</h3>
      <div class="mdlux-checks">${isCode ? `
        <label><input type="checkbox" class="mdlux-s-linenos"${settings.lineNumbers ? ' checked' : ''}> Line numbers</label>` : `
        <label><input type="checkbox" class="mdlux-s-mermaid"${settings.enableMermaid ? ' checked' : ''}> Mermaid diagrams</label>
        <label><input type="checkbox" class="mdlux-s-math"${settings.enableMath ? ' checked' : ''}> Math (KaTeX)</label>
        <label><input type="checkbox" class="mdlux-s-wrap"${settings.lineWrap ? ' checked' : ''}> Wrap code lines</label>
        <label><input type="checkbox" class="mdlux-s-breaks"${settings.breaks ? ' checked' : ''}> Newline = line break</label>`}
      </div>

      <h3 class="mdlux-sect">Security</h3>
      <div class="mdlux-checks">
        <label><input type="checkbox" class="mdlux-s-remote"${settings.remoteFiles !== false ? ' checked' : ''}> Render online files (http/https)</label>
      </div>

      <div class="mdlux-modal-footer">
        <span class="mdlux-kbd-hint"><span><b>s</b> settings</span><span><b>r</b> raw</span><span><b>e</b> edit</span><span><b>esc</b> exit edit</span><span><b>c</b> copy</span><span><b>d</b> download</span><span><b>b</b> files</span><span><b>t</b> theme</span></span>
        <button type="button" class="mdlux-btn mdlux-btn-outline mdlux-s-reset">Reset defaults</button>
      </div>`;
    overlay.hidden = false;

    modal.querySelector('.mdlux-modal-close').addEventListener('click', closeSettings);
    modal.querySelector('.mdlux-s-fs').addEventListener('input', e => {
      settings.fontSize = +e.target.value; e.target.nextElementSibling.textContent = `${e.target.value}px`;
      applyCssVars(); saveSettings();
    });
    modal.querySelector('.mdlux-s-w').addEventListener('input', e => {
      settings.maxWidth = +e.target.value; e.target.nextElementSibling.textContent = `${e.target.value}px`;
      applyCssVars(); saveSettings();
    });
    modal.querySelector('.mdlux-s-wrap')?.addEventListener('change', e => { settings.lineWrap = e.target.checked; applyCssVars(); saveSettings(); });
    modal.querySelector('.mdlux-s-linenos')?.addEventListener('change', e => { settings.lineNumbers = e.target.checked; saveSettings(); render(); });
    modal.querySelector('.mdlux-s-mermaid')?.addEventListener('change', e => { settings.enableMermaid = e.target.checked; saveSettings(); render(); });
    modal.querySelector('.mdlux-s-math')?.addEventListener('change', e => { settings.enableMath = e.target.checked; saveSettings(); render(); });
    modal.querySelector('.mdlux-s-breaks')?.addEventListener('change', e => { settings.breaks = e.target.checked; saveSettings(); render(); });
    // Takes effect on the next page load; the already-rendered page stays up.
    modal.querySelector('.mdlux-s-remote')?.addEventListener('change', e => { settings.remoteFiles = e.target.checked; saveSettings(); });
    modal.querySelector('.mdlux-s-reset').addEventListener('click', () => {
      settings = structuredClone(DEFAULTS);
      saveSettings();
      render();
      openSettings();
    });
    modal.querySelectorAll('.mdlux-colorwrap input[type="color"]').forEach(inp => {
      // 'input' fires continuously while dragging in the picker — live-preview
      // the vars cheaply; the full re-render (Mermaid recolor) waits for 'change'.
      inp.addEventListener('input', e => {
        settings.customColors[e.target.dataset.ck] = e.target.value;
        applyTheme();
      });
      inp.addEventListener('change', () => { saveSettings(); render(); });
    });
  }

  // Preview dropdowns (theme / font / icons) — wired once via delegation, so
  // the listener survives every modal rebuild.
  UI.wireDropdowns(modal, (key, value) => {
    if (key === 'theme') settings.theme = value;
    else if (key === 'font') settings.fontFamily = value;
    else if (key === 'icons') settings.iconSet = value;
    saveSettings();
    render();
    openSettings(); // rebuild so the dropdown buttons show the new selection
  });

  function closeSettings() { overlay.hidden = true; }

  // ---------------------------------------------------------------- go ---

  boot();
  } catch (err) {
    window.__mdluxBootError = String((err && err.stack) || err);
    document.getElementById('mdlux-boot-style')?.remove();
    throw err;
  }
})();
