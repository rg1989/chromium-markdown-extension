# Privacy Policy — Rendered

Last updated: 2026-08-24

## Summary

Rendered does not collect, transmit, sell, or share any user data. There are no analytics, no telemetry, no ads, and no external servers. All processing happens locally in your browser.

## What the extension does

Rendered displays markdown, code, and config files that you open in your browser as a styled viewer, with optional in-place editing, saving, and a local source-control panel. It activates only on pages that display a raw text file.

## Data the extension stores

All of the following stays on your device. Nothing is synced or transmitted anywhere.

Stored with the browser's `chrome.storage.local` API:

- **Settings** — theme, font, layout, and feature toggles you choose, plus the resolved theme background color used to avoid a flash while loading.
- **Recent files** — the URLs and open times of files you viewed, so the Recent Files panel and the toolbar popup can list them.
- **Git author** — the name and email you type into the source-control panel's commit form, if you use that feature. It is used only to author your local commits.

Stored in IndexedDB:

- **Folder access handles** — when you grant the source-control panel access to a repository folder, the browser's permission handle is remembered so you are not re-asked every time. On a page served over localhost this handle is stored under that page's origin, so clearing that site's data (or the extension's data, for local files) removes it. Site-origin data can outlive the extension itself — clear site data if you want it gone after uninstalling.

Removing the extension deletes its own storage. You can also clear everything at any time from your browser's site/extension data settings.

## Network requests

The extension has no servers and no telemetry — it never phones home. The requests it makes on its own are all directed at the same server (or local disk) your browser was already reading the file from:

- Re-fetching the file you are viewing, to decode it correctly.
- Fetching a directory listing from the same location, when you open the file explorer panel.
- Probing for `.git/HEAD` in the file's parent directories (local files and localhost only), to decide whether to show the source-control panel.

Separately, **content you open can reference external resources**, exactly as it would in any viewer: a markdown document that embeds an image from another host will cause the browser to load that image, and previewing an HTML file loads that page with its own resources. If that concerns you, the "Render online files" toggle limits the extension to local files.

## Permissions

- **storage** — save your settings and recent-files list locally.
- **scripting** — inject the viewer into a tab after a raw text file is detected.
- **webNavigation** — intercept local file navigations that the browser would otherwise download (for example `.yaml` or `.ts`), and show them in the viewer instead.
- **downloads** — cancel and clean up only the duplicate download the browser may start during that interception. Deliberate downloads are never touched.
- **Host access (http/https/file)** — detect raw text files on any page you open. The detector reads nothing else; it exits immediately on normal web pages. You can disable activation on http/https entirely with the "Render online files" toggle in settings.

## Changes

If this policy changes, the new version will be published at the same location with an updated date.

## Contact

Open an issue on the project's repository.
