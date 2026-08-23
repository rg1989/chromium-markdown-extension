// Unit tests for the Markdown Lux render pipeline.
// Run: bun test/render.test.mjs   (or: node --experimental-vm-modules)
// Loads the same vendor bundles the extension injects; DOMPurify is stubbed
// (it requires a full DOM — its integration is covered by the E2E browser run).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = f => readFileSync(path.join(ROOT, f), 'utf8');

global.window = global;
global.location = { href: 'file:///doc.md', origin: 'null' };
// Minimal DOMPurify stub — pass-through; sanitizer behavior is tested E2E.
global.DOMPurify = { sanitize: html => html };

(0, eval)(load('vendor/marked/marked.min.js'));
(0, eval)(load('vendor/highlight/highlight.min.js'));
(0, eval)(load('src/content/render.js'));

const { render, parseFrontmatter, slugify } = global.MdRender;

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log(`  ok - ${name}`); }
  catch (e) { console.error(`FAIL - ${name}\n  ${e.message}`); process.exitCode = 1; }
}

t('headings get slug ids and anchor links', () => {
  const { html } = render('# Hello World\n\ntext');
  assert.match(html, /<h1 id="hello-world">/);
  assert.match(html, /mdlux-anchor" href="#hello-world"/);
});

t('code fences are highlighted with language label and copy button', () => {
  const { html } = render('```js\nconst x = 1;\n```');
  assert.match(html, /mdlux-codeblock/);
  assert.match(html, /data-lang="js"/);
  assert.match(html, /mdlux-copy/);
  assert.match(html, /hljs-keyword|hljs-literal/); // `const` highlighted
});

t('unknown language is auto-detected but always escaped', () => {
  const { html } = render('```\n<a> & </a>\n```');
  assert.match(html, /&lt;/);
  assert.doesNotMatch(html, /<code class="hljs">[^]*?<a>/); // never raw unescaped markup
});

t('mermaid fences become sanitized placeholder divs', () => {
  const { html, mermaidStore } = render('```mermaid\ngraph TD; A-->B;\n```');
  assert.match(html, /class="mdlux-mermaid"/);
  assert.equal(mermaidStore.length, 1);
  assert.equal(mermaidStore[0].src.trim(), 'graph TD; A-->B;');
  assert.ok(!html.includes('graph TD;'), 'raw mermaid source must not leak into HTML');
});

t('GFM tables are wrapped', () => {
  const { html } = render('| a | b |\n|---|---|\n| 1 | 2 |');
  assert.match(html, /mdlux-tablewrap/);
  assert.match(html, /<th>a<\/th>/);
});

t('task list checkboxes are disabled', () => {
  const { html } = render('- [x] done\n- [ ] todo');
  assert.match(html, /type="checkbox" disabled checked/);
  assert.match(html, /type="checkbox" disabled(?:| )*>/);
});

t('blockquote and nested lists parse', () => {
  const { html } = render('> quote\n\n- a\n  - b\n- c');
  assert.match(html, /<blockquote>/);
  assert.match(html, /<li>a<ul>\s*<li>b<\/li>\s*<\/ul>\s*<\/li>/);
});

t('strikethrough renders', () => {
  const { html } = render('~~gone~~');
  assert.match(html, /<del>gone<\/del>/);
});

t('external links open safely in new tab', () => {
  const { html } = render('[ext](https://example.com) [rel](other.md)');
  assert.match(html, /href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /href="other\.md"><\/a>|href="other\.md">rel<\/a>/);
  assert.doesNotMatch(html, /href="other\.md"[^>]*target="_blank"/);
});

t('frontmatter is extracted into metadata card', () => {
  const md = '---\ntitle: My Doc\nauthor: "Jane"\n---\n\n# Body';
  const r = render(md);
  assert.match(r.html, /mdlux-frontmatter/);
  assert.match(r.html, /mdlux-meta-key">title</);
  assert.match(r.html, /mdlux-meta-val">My Doc</);
  assert.equal(r.frontmatter.author, 'Jane');
  assert.ok(!r.html.includes('title: My Doc'), 'frontmatter must be removed from body');
});

t('inline code, bold, images parse', () => {
  const { html } = render('`code` **bold** ![alt](img.png)');
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<img src="img\.png" alt="alt"/);
});

t('script injection through raw HTML is neutralized by pipeline contract', () => {
  // With the real DOMPurify this strips <script>; with the stub it survives,
  // so we only assert the pipeline passes it through the sanitizer hook.
  let called = false;
  const orig = global.DOMPurify.sanitize;
  global.DOMPurify.sanitize = h => { called = true; return orig(h); };
  render('<script>alert(1)</script>\n\nok');
  global.DOMPurify.sanitize = orig;
  assert.ok(called, 'all output must flow through DOMPurify.sanitize');
});

t('slugify handles punctuation and unicode-ish input', () => {
  assert.equal(slugify('What’s New? — v2!'), 'whats-new-v2');
  assert.equal(slugify('   '), 'section');
});

console.log(`\n${passed} assertions passed${process.exitCode ? ' (with failures above)' : ''}`);
