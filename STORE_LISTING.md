# Chrome Web Store — submission notes

Copy-paste material for the Developer Dashboard forms.

## Single purpose description

Rendered displays raw markdown, code, and config files that the user opens in the browser as a styled viewer with themes, syntax highlighting, diagrams, and math — plus optional in-place editing with save-to-disk, and a local git panel for repositories the user grants folder access to.

## Permission justifications

**storage** — Stores the user's viewer settings (theme, font, layout, feature toggles) and the recent-files list locally. Nothing is synced or transmitted.

**scripting** — The lightweight detector content script asks the service worker to inject the full viewer (renderer libraries + UI) only after it confirms the current tab shows a raw text file; the source-control module is injected the same way, on demand, when the user opens the git panel. Injecting on demand keeps every normal web page untouched.

**webNavigation** — Intercepts `file://` navigations to all supported text file types and routes them to the extension's viewer page, so local files open in the viewer consistently (several of these types, for example `.yaml`, `.toml`, `.ts`, would otherwise be downloaded by the browser instead of displayed).

**downloads** — When the interception above races the browser's download, the extension cancels and removes only that duplicate download (matched by URL, within a 5-second window). Deliberate user downloads are never affected.

**Host permission (http://*/*, https://*/*, file:///*)** — The detector must run on any page to check whether the tab is showing a raw text file; file URLs and raw file pages exist on any host. The detector exits immediately on normal web pages (content-type whitelist). A settings toggle lets the user disable activation on http/https entirely.

## Data usage disclosures (Privacy tab)

- Collects no user data of any category.
- No data sold, no data transferred to third parties, no data used for unrelated purposes, no creditworthiness use.
- Remote code: none. All libraries are bundled in the package; there are no CDN loads and no eval.

## Privacy policy

Host `PRIVACY.md` at a public URL (the GitHub repository file works) and paste that URL into the listing.

## Packaging

Run `./pack.sh` from the repo root. It zips only what the extension ships (`manifest.json`, `icons/`, `src/`, `themes/`, `fonts/`, `vendor/`) and excludes repo files (`test/`, `.claude/`, `.DS_Store`, docs).
