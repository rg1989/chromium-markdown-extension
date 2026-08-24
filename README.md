# Rendered — Beautiful File Viewer for Chrome & Edge

A Manifest V3 browser extension that turns raw `.md`, code and config files into a
beautifully typeset reading experience — themes, syntax highlighting, Mermaid diagrams,
math, a file explorer, in-place editing with save-to-disk, and a local git panel.

Works identically in **Chrome** and **Edge** (same engine, same manifest).

![Rendered markdown document](docs/screenshots/hero.png)

## What it does

When you open a file that the browser would otherwise show as a wall of plain text (or
just download), Rendered replaces it with a fully rendered document inside an isolated
Shadow DOM:

- **Markdown** (`.md`, `.markdown`, `.mdx`) renders as a typeset document — GFM tables,
  task lists, frontmatter card, heading anchors, images, blockquotes.
- **Code & config files** (`.js`, `.ts`, `.py`, `.go`, `.rs`, `.json`, `.yaml`, `.toml`,
  `.sh`, `.css`, `.sql`, `.log` and ~40 more) render as read-only highlighted source with
  line numbers and per-filetype tab icons.
- Works on `file:///` URLs and on remote files served as plain text — with a settings
  toggle to restrict it to local files only.

| | |
|---|---|
| **GFM everywhere** | tables (horizontal scroll + zebra striping), task lists, strikethrough, autolinks, nested lists, blockquotes, images |
| **Code highlighting** | highlight.js with language label, line numbers and one-click **Copy**; unknown languages are auto-detected |
| **Mermaid diagrams** | ` ```mermaid ` blocks render as real diagrams with a **Copy source** button; unparseable diagrams show the source with a warning |
| **Math** | `$inline$`, `$$display$$`, `\(...\)`, `\[...\]` via KaTeX |
| **Frontmatter** | leading `---` YAML metadata renders as a styled metadata card |
| **File explorer** | sidebar with the surrounding directory tree — browse and open sibling files without leaving the tab |
| **Recent files** | recents panel in the viewer + toolbar popup with your recently opened files |
| **Editing** | edit the file in place and save straight back to disk (File System Access API), or download a copy |
| **Git panel** | connect a local repository folder and get branch, status, staging, log and commits — powered by isomorphic-git, fully local |
| **XSS-safe** | all output passes through DOMPurify; scripts and event handlers in raw HTML are stripped |
| **Print-friendly** | UI chrome hidden, clean output via browser print |

## Free, open source, no strings attached

Rendered is a tool, not a business. Built by a developer who wanted raw files in the
browser to look good — and shared because you probably do too.

- **Free** — no paywall, no premium tier, no "unlock all themes" upsell. Everything the
  extension can do, it does for everyone.
- **Open source** — this repository *is* the extension. What you read here is exactly
  what runs in your browser; audit it, fork it, build the zip yourself with `./pack.sh`.
- **No ads, no tracking, no accounts** — zero analytics, zero telemetry, nothing to sign
  up for. The extension never phones home; it has no home to phone.
- **No remote code** — every library is bundled in the package. Nothing is fetched from
  a CDN, nothing changes behind your back between updates.
- **Your files stay yours** — rendering, editing and the git panel all run locally in
  your browser. No file content ever leaves your machine. See [PRIVACY.md](PRIVACY.md).

## Themes

16 bundled themes — each styles the document *and* the code palette, and Mermaid
re-renders to match dark/light:

> Dracula · GitHub Dark · GitHub Light · Tokyo Night · One Dark · Nord · Gruvbox Dark ·
> Gruvbox Light · Monokai · Everforest · Kanagawa · Night Owl · Rosé Pine ·
> Solarized Light · Catppuccin Latte · Ayu Light — plus a custom-color builder.

![Light theme](docs/screenshots/light.png)

Typography is configurable too: bundled **Satoshi** plus system sans, rounded, serif and
monospace stacks, three icon styles, adjustable font size and content width.

## Code files

![Code viewer with file explorer](docs/screenshots/explorer.png)

## Diagrams & math

![Mermaid diagram, highlighted code and KaTeX math](docs/screenshots/diagram.png)

## Settings

Every option lives in a settings modal inside the viewer (and an options page for
defaults): theme, font, icons, font size, content width, line numbers, code wrapping,
Mermaid/math toggles, GitHub-style line breaks, and the remote-files kill switch.

![Settings modal](docs/screenshots/settings.png)

### Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>s</kbd> | settings |
| <kbd>r</kbd> | toggle raw view |
| <kbd>e</kbd> | edit · <kbd>Esc</kbd> exit edit |
| <kbd>c</kbd> | copy full source |
| <kbd>d</kbd> | download |
| <kbd>b</kbd> | toggle file explorer |
| <kbd>t</kbd> | cycle theme |

## Installation

1. Open the extensions page — Chrome: `chrome://extensions`, Edge: `edge://extensions`.
2. Enable **Developer mode** (toggle, usually top-right).
3. Click **Load unpacked** and select this folder.
4. **For local files:** click *Details* on Rendered and enable
   **Allow access to file URLs**, then open any supported file via `file:///...`.

Remote files served as `text/plain`, `text/markdown` and similar raw content types work
immediately.

> Note: some servers send files with `Content-Disposition: attachment`, which forces a
> download — no extension can intercept that. Sites that render these files themselves
> (GitHub, GitLab, Stack Overflow…) are deliberately left untouched.

## Architecture

```
manifest.json                MV3 manifest; tiny detector injected into every page,
                             heavy renderer injected on demand
src/
  background/sw.js           service worker: injects the renderer stack on request,
                             routes file:// navigations for types Chrome would download
  common/uiconfig.js         shared config: themes, fonts, icon sets, custom dropdowns
  content/detect.js          small gate: raw-text content type + known extension →
                             stashes source, messages the service worker
  content/render.js          pure pipeline: frontmatter → mermaid extraction →
                             marked (GFM) → highlight.js → DOMPurify (unit-testable)
  content/viewer.js          shadow-DOM shell: header, explorer, editor, settings,
                             raw view, KaTeX + Mermaid execution
  content/gitpanel.js        source-control panel (isomorphic-git over the
                             File System Access API), lazy-injected on demand
  popup/                     toolbar popup: recent files
  viewer/                    viewer + options styling, options page,
                             standalone viewer page for intercepted file types
themes/theme-*.css           16 themes: document palette + --hl-* syntax tokens
fonts/                       Satoshi (bundled, no network fetch)
vendor/                      bundled libs, no CDN, works offline: marked, DOMPurify,
                             highlight.js, KaTeX (+fonts), Mermaid, isomorphic-git
test/                        pipeline unit tests + rendering fixture
icons/                       toolbar/store icons
```

### Design notes

- **Lazy injection** — the detector is the only script running on normal web pages
  (a few KB); the renderer stack loads only when a raw file is actually detected, and
  the git module only when the git panel is opened.
- **Shadow DOM isolation** — page CSS can't leak in, extension CSS can't leak out.
- **Theme = variables** — switching themes swaps one stylesheet; syntax colors follow
  via `--hl-*` custom properties.
- **Sanitization contract** — every byte of rendered output flows through
  `DOMPurify.sanitize` (asserted in unit tests); Mermaid sources live in data
  attributes, never inline HTML.
- **Privacy** — no analytics, no telemetry, no remote code, no data collection.
  See [PRIVACY.md](PRIVACY.md).

## Development

```bash
bun test/render.test.mjs     # pipeline unit tests
./pack.sh                    # build the store zip
```

After editing anything under `src/` or `vendor/`, hit ⟳ on the extension card in
`chrome://extensions` and reload the file tab.
