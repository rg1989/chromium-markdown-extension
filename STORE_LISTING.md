# Store submission guide — Chrome Web Store & Microsoft Edge Add-ons

Copy-paste material and checklists for both dashboards. All referenced assets live in
`docs/store/`.

## Package

Run `./pack.sh` from the repo root → produces `rendered-<version>.zip`. It zips only what
the extension ships (`manifest.json`, `icons/`, `src/`, `themes/`, `fonts/`, `vendor/`)
and excludes repo files (`test/`, `docs/`, `.claude/`, `.DS_Store`).

Manifest facts both stores read from the package:

- **Name**: `Rendered — Beautiful File Viewer`
- **Short description** (from manifest `description`, ≤132 chars — Chrome hard limit):
  *Opens markdown, code and config files as a beautiful themed viewer: syntax
  highlighting, Mermaid diagrams, math and editing.*
- **Manifest V3**, no remote code, no eval — all libraries bundled.

## Assets (`docs/store/`)

| Asset | File | Used by |
|---|---|---|
| Store icon 128×128 | `icons/icon128.png` (in package) | Chrome (required) |
| Logo 300×300 | `logo-300x300.png` | Edge (required per language) |
| Screenshots 1280×800 (×5) | `screenshots/*-1280x800.png` | Chrome (1–5, required ≥1) · Edge (≤6, optional but recommended) |
| Small promo tile 440×280 | `tile-small-440x280.png` | Chrome (strongly recommended — lower search ranking without) · Edge (optional) |
| Large tile / marquee 1400×560 | `tile-large-1400x560.png` | Chrome marquee (optional) · Edge large tile (optional) |

## Listing description (Edge requires ≥250 chars; also use for Chrome)

> Rendered turns raw files in your browser into a beautiful reading experience. Open any
> markdown, code or config file — locally via file:// or on the web — and instead of a
> wall of plain text you get a fully typeset document: GitHub-flavored markdown with
> tables and task lists, syntax-highlighted code with line numbers, Mermaid diagrams,
> KaTeX math, and a styled frontmatter card.
>
> Sixteen hand-tuned themes (Dracula, GitHub, Tokyo Night, Nord, Gruvbox, Catppuccin and
> more) style the document and the code palette together, with configurable fonts,
> icons, font size and content width. A file-explorer sidebar lets you browse the
> surrounding folder, a recents list gets you back to files quickly, and you can edit a
> file in place and save it straight back to disk. A local git panel (isomorphic-git)
> shows branch, status and log, and lets you stage and commit — entirely on your
> machine.
>
> Rendered is free and open source. No ads, no tracking, no accounts, no remote code:
> every library is bundled, nothing is fetched from a CDN, and no file content ever
> leaves your computer.

## Single purpose description

Rendered displays raw markdown, code, and config files that the user opens in the browser as a styled viewer with themes, syntax highlighting, diagrams, and math — plus optional in-place editing with save-to-disk, and a local git panel for repositories the user grants folder access to.

## Permission justifications

**storage** — Stores the user's viewer settings (theme, font, layout, feature toggles) and the recent-files list locally. Nothing is synced or transmitted.

**scripting** — The lightweight detector content script asks the service worker to inject the full viewer (renderer libraries + UI) only after it confirms the current tab shows a raw text file; the source-control module is injected the same way, on demand, when the user opens the git panel. Injecting on demand keeps every normal web page untouched.

**webNavigation** — Intercepts `file://` navigations to all supported text file types and routes them to the extension's viewer page, so local files open in the viewer consistently (several of these types, for example `.yaml`, `.toml`, `.ts`, would otherwise be downloaded by the browser instead of displayed).

**downloads** — When the interception above races the browser's download, the extension cancels and removes only that duplicate download (matched by URL, within a 5-second window). Deliberate user downloads are never affected.

**Host permission (http://*/*, https://*/*, file:///*)** — The detector must run on any page to check whether the tab is showing a raw text file; file URLs and raw file pages exist on any host. The detector is a few KB and exits immediately on normal web pages (strict content-type whitelist; text/html is never touched). A settings toggle lets the user disable activation on http/https entirely, restricting the extension to local files.

## Remote code declaration

**No remote code.** All libraries (marked, DOMPurify, highlight.js, KaTeX, Mermaid,
isomorphic-git) are bundled in the package. No CDN loads, no eval, no dynamically
fetched scripts. (MV3 forbids remote code; answer "No, I am not using remote code.")

## Data usage disclosures (Privacy tab / Data usage section)

- Collects **no user data of any category** — tick nothing in the collection list.
- Certify: no sale of data, no transfer to third parties, no use unrelated to the
  single purpose, no use for creditworthiness/lending.

## Privacy policy

Required URL (both stores): https://github.com/rg1989/rendered/blob/main/PRIVACY.md

## Category

- Chrome: **Developer Tools** (alt: Productivity → Tools)
- Edge: **Developer tools**

## Search terms (Edge: ≤7 terms, ≤21 words, ≤30 chars each)

`markdown viewer` · `markdown preview` · `code viewer` · `mermaid` · `katex` ·
`syntax highlighting` · `file viewer`

## Notes for certification (Edge) / Test instructions (Chrome)

> 1. Load any raw markdown file — e.g. open
>    https://raw.githubusercontent.com/rg1989/rendered/main/test/fixture.md
>    (served as text/plain). The extension replaces the plain-text dump with a themed,
>    rendered document. Press `r` to toggle the raw view, `t` to cycle themes.
> 2. Local files: enable "Allow access to file URLs" on the extension card, then open
>    any .md or .ts file from disk via file:///. The b key toggles a directory sidebar.
> 3. Editing: press `e`, change text, save with ⌘S/Ctrl+S (uses the File System Access
>    API and asks for permission), or use the download button.
> 4. The git panel button (left rail) asks for a repository folder via the native
>    directory picker; all git operations run locally via bundled isomorphic-git.
> 5. The extension never activates on normal web pages (content-type whitelist), and a
>    settings toggle ("Render online files") restricts it to file:// only.
> No accounts, no server, no data collection.

## Submission checklists

### Chrome Web Store (developer dashboard)

1. One-time: developer account + $5 registration fee. New accounts are limited to two
   published extensions initially.
2. **Add new item** → upload `rendered-<version>.zip`.
3. **Store listing**: description (above), category, language; upload icon (auto from
   package), 1–5 screenshots (1280×800), small promo tile 440×280, optional marquee
   1400×560.
4. **Privacy**: single purpose, per-permission justifications, remote code = No, data
   usage = collects nothing, privacy policy URL.
5. **Distribution**: free, public, choose regions (default all).
6. Submit for review. Broad host permissions trigger in-depth review — expect days, not
   hours.

### Microsoft Edge Add-ons (Partner Center)

1. One-time: register a Microsoft Edge developer account in Partner Center (free).
2. **Create new extension** → upload `rendered-<version>.zip`.
3. **Availability**: Public, all markets (default).
4. **Properties**: category Developer tools; website + support contact optional; no
   mature content.
5. **Privacy**: single purpose, per-permission justifications, remote code = No, data
   usage = collects nothing + certifications, privacy policy URL.
6. **Store listings** (per language): description ≥250 chars (above), logo 300×300,
   screenshots (640×480 or 1280×800, ≤6), optional tiles 440×280 / 1400×560, search
   terms.
7. **Submit** with the certification notes above. Certification can take up to seven
   business days.
