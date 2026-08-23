# Markdown Lux — Beautiful Markdown Viewer for Chrome & Edge

A Manifest V3 browser extension that turns raw `.md` / `.markdown` / `.mdx` files into a
beautifully typeset reading experience — with themes, syntax-highlighted code, Mermaid
diagrams, math rendering, copy buttons, and a raw-view escape hatch.

Works identically in **Chrome** and **Edge** (same engine, same manifest).

---

## What it does

When you open a markdown file that the browser would otherwise show as a wall of plain text,
Markdown Lux replaces it with a fully rendered document inside an isolated Shadow DOM:

| Feature | Details |
|---|---|
| **GFM everywhere** | tables (with horizontal scroll + zebra striping), task lists, strikethrough, autolinks, nested lists, blockquotes, images |
| **Code highlighting** | highlight.js with language label and one-click **Copy** on every block; unknown languages are auto-detected; long lines can wrap (setting) |
| **Mermaid diagrams** | ` ```mermaid ` fenced blocks render as real diagrams with **Copy source** button; unparseable diagrams show the source with a warning instead of silently failing |
| **Math** | `$inline$`, `$display$`, `\(...\)`, `\[...\]` via KaTeX |
| **Frontmatter** | leading `---` YAML-ish metadata renders as a styled metadata card, not as body text |
| **Heading anchors** | hover any heading for a `#` anchor link |
| **Themes** | GitHub Dark · GitHub Light · Nord · Dracula · Rosé Pine · Solarized Light · Catppuccin Latte — each theme styles both the document *and* the code palette |
| **View Raw** | header toggle (or press <kbd>r</kbd>) flips between rendered view and original source |
| **Copy source** | copies the entire original markdown (<kbd>c</kbd>) |
| **Safe links** | external links open in new tabs with `rel="noopener noreferrer"` |
| **XSS-safe** | all output passes through DOMPurify; scripts/event handlers in raw HTML inside markdown are stripped |
| **Print-friendly** | header/buttons hidden, clean black-on-white output via browser print |

## Header controls

```
[ logo ] filename.md            [ Theme ▾ ] [ Raw ] [ Copy ] [ ⚙ ]
```

- **Theme dropdown** — switches instantly; Mermaid diagrams re-render to match dark/light palettes.
- **Raw** — toggle rendered ↔ source view.
- **Copy** — copy the whole markdown source.
- **⚙ Settings modal**
  - Theme · Font size (13–22 px) · Content width (600–1200 px)
  - Wrap long code lines
  - Render Mermaid diagrams (on/off)
  - Render math (on/off)
  - Single newline = line break (GitHub-style breaks)
  - Reset defaults

### Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>r</kbd> | toggle raw view |
| <kbd>c</kbd> | copy full source |
| <kbd>t</kbd> | cycle to next theme |
| <kbd>Esc</kbd> | close settings dialog |

## Installation (Chrome or Edge)

1. Open the extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
2. Enable **Developer mode** (toggle, usually top-right).
3. Click **Load unpacked** and select this folder.
4. **For local files only:** click *Details* on Markdown Lux and enable
   **Allow access to file URLs**, then open any `.md` file via `file:///...`.

Remote markdown served as `text/plain` or `text/markdown` works immediately.

> Note: some servers send `.md` files with `Content-Disposition: attachment`, which makes the
> browser download instead of display them — no extension can intercept that. Sites that render
> markdown themselves (GitHub, GitLab, Stack Overflow…) are deliberately left untouched.

## Architecture

```
manifest.json               MV3 manifest; tiny detector injected into every page,
                            heavy renderer injected on demand
src/
  background/sw.js          service worker: injects vendor + viewer stack on request
  content/detect.js         ~40-line gate: md-looking URL + plain-text content-type →
                            stashes text, messages SW
  content/render.js         pure pipeline: frontmatter → mermaid extraction → marked (GFM)
                            → highlight.js → DOMPurify. Exposed as MdRender (unit-testable)
  content/viewer.js         shadow-DOM shell: header, themes, settings modal, raw view,
                            copy buttons, KaTeX auto-render, Mermaid execution
  viewer/viewer.css         chrome + typography (all colors via CSS variables)
  viewer/options.{html,css,js}  extension options page (defaults)
themes/theme-*.css          7 themes: document palette + --hl-* syntax token colors
vendor/                     bundled libs (no CDN, works offline):
                            marked 12, DOMPurify 3, highlight.js 11, KaTeX 0.16 (+fonts),
                            mermaid 10
test/
  render.test.mjs           pipeline unit tests (bun test/render.test.mjs)
  fixture.md                E2E fixture exercising every feature
icons/                      toolbar/store icons
```

### Design notes

- **Lazy injection**: the detector is the only script running on normal web pages (a few KB);
  marked/highlight/KaTeX/Mermaid (~4 MB) load only when a markdown page is actually detected.
- **Shadow DOM isolation**: page CSS can't leak in, extension CSS can't break the host page.
- **Theme = variables**: switching themes swaps one stylesheet link; syntax colors follow via
  `--hl-*` custom properties, so there's exactly one hljs stylesheet for all themes.
- **Sanitization contract**: every byte of rendered output flows through `DOMPurify.sanitize`
  (asserted in unit tests); Mermaid sources live in data attributes, never inline HTML.

## Development

```bash
bun test/render.test.mjs     # pipeline unit tests
# E2E: load unpacked, open test/fixture.md through any static server that serves it
# as text/plain (python3 -m http.server from test/ works).
```

After editing anything under `src/` or `vendor/`, hit ⟳ on the extension card in
`chrome://extensions` and reload the markdown tab.
