// Rendered — render pipeline.
// Pure(ish) markdown -> sanitized HTML. No DOM insertion, no UI. Exposed as
// globalThis.MdRender so it can be unit-tested under Node/Bun without a browser.
//
// Pipeline: frontmatter -> mermaid extraction -> marked (GFM) -> DOMPurify.
// Post-DOM steps (copy bars, KaTeX, Mermaid execution) live in viewer.js.

(() => {
  'use strict';

  const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  let mermaidSeq = 0;

  function slugify(text) {
    return text.toLowerCase().trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section';
  }

  function parseFrontmatter(md) {
    const m = md.match(FRONTMATTER_RE);
    if (!m) return { meta: null, body: md };
    const meta = {};
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
      if (kv) meta[kv[1]] = kv[2].replace(/^["']|["']$/g, '');
    }
    return { meta, body: md.slice(m[0].length) };
  }

  // Extract ```mermaid fences BEFORE parsing so highlight.js never sees them
  // and the sanitizer has only one custom element shape to preserve.
  function extractMermaid(md) {
    const store = [];
    const out = md.replace(/```mermaid\r?\n([\s\S]*?)```/g, (_, src) => {
      const id = `mdlux-mermaid-${++mermaidSeq}`;
      store.push({ id, src: src.replace(/\s+$/, '') });
      return `<div class="mdlux-mermaid" data-mermaid-id="${id}"></div>`;
    });
    return { html: out, store };
  }

  function buildRenderer() {
    const base = new marked.Renderer();
    const renderer = new marked.Renderer();

    // marked v12 classic signatures: (text, level, raw), (code, infostring, escaped)…

    renderer.heading = (text, level, raw) => {
      const slug = slugify(raw);
      return `<h${level} id="${slug}"><a class="mdlux-anchor" href="#${slug}" aria-label="Link to this section">#</a>${text}</h${level}>\n`;
    };

    renderer.code = (code, infostring) => {
      const language = (infostring || '').trim().split(/\s+/)[0];
      let inner;
      try {
        inner = language && hljs.getLanguage(language)
          ? hljs.highlight(code, { language, ignoreIllegals: true }).value
          : hljs.highlightAuto(code).value;
      } catch {
        inner = escapeHtml(code);
      }
      const langLabel = language || 'text';
      return `<div class="mdlux-codeblock" data-lang="${escapeAttr(langLabel)}">` +
             `<div class="mdlux-codebar"><span class="mdlux-lang">${escapeHtml(langLabel)}</span>` +
             `<button type="button" class="mdlux-copy" data-copy-target="code" title="Copy code" aria-label="Copy code"></button></div>` +
             `<pre><code class="hljs">${inner}</code></pre></div>\n`;
    };

    renderer.link = (href, title, text) => {
      const t = title ? ` title="${escapeAttr(title)}"` : '';
      let external = false;
      try { external = !!href && new URL(href, location.href).origin !== location.origin; } catch { /* keep */ }
      const rel = external ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${escapeAttr(href)}"${t}${rel}>${text}</a>`;
    };

    renderer.checkbox = checked =>
      `<input type="checkbox" disabled${checked ? ' checked' : ''}> `;

    renderer.table = (header, body) =>
      `<div class="mdlux-tablewrap">${base.table(header, body)}</div>\n`;

    return renderer;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function render(markdown, settings) {
    const s = settings || {};
    const { meta, body } = parseFrontmatter(markdown);

    // Mermaid blocks bypass the markdown parser entirely.
    let pendingMermaid = [];
    let source = body;
    if (typeof globalThis.DOMPurify !== 'undefined') {
      const ex = extractMermaid(body);
      source = ex.html;
      pendingMermaid = ex.store;
    }

    const markedApi = globalThis.marked;
    markedApi.use({
      gfm: true,
      breaks: s.breaks !== false,
      renderer: buildRenderer()
    });
    let html = markedApi.parse(source);

    // Sanitize. Keep our custom shapes; drop scripts/events/styles on tags.
    html = DOMPurify.sanitize(html, {
      ADD_ATTR: ['target', 'data-mermaid-id', 'data-lang', 'data-copy-target', 'disabled', 'align'],
      FORBID_TAGS: ['style'],
      ALLOW_UNKNOWN_PROTOCOLS: false
    });

    // Frontmatter card prepended as plain HTML we fully control.
    let metaHtml = '';
    if (meta && Object.keys(meta).length) {
      const rows = Object.entries(meta).map(([k, v]) =>
        `<div class="mdlux-meta-row"><span class="mdlux-meta-key">${escapeHtml(k)}</span>` +
        `<span class="mdlux-meta-val">${escapeHtml(v)}</span></div>`).join('');
      metaHtml = `<aside class="mdlux-frontmatter">${rows}</aside>`;
    }

    return { html: metaHtml + html, mermaidStore: pendingMermaid, frontmatter: meta };
  }

  globalThis.MdRender = { render, parseFrontmatter, extractMermaid, slugify };
})();
