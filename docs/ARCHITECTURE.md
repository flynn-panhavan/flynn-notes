# Architecture

How Flynn Notes is put together: the pages, how they talk to each other, where data lives and what permissions it asks for.

```text
                ┌───────────────────────────────┐
                │  background/background.js     │  service worker
                │  commands · context menu      │
                └───────────────┬───────────────┘
                                │ chrome.storage.local  (cmd, notes)
┌──────────────────────────┐    │    ┌──────────────────────────┐
│ sidepanel/sidepanel.html │◄───┴───►│ options/options.html     │
│  sidepanel/sidepanel.js  │         │  options/options.js      │
│  (side panel / tab)      │         │  (settings)              │
└────────────┬─────────────┘         └────────────┬─────────────┘
             │       shared/js/shared.js          │
             └──────► storage · prefs · folder ◄──┘
                      sync · import / export
                              │
                      shared/js/markdown.js  (MD: Markdown ⇄ HTML)
             │
             └──► print/print.html + print/print.js  (print view)

  the save folder  ◄── FS.write (every save)  ·  FS.pull (reads it back) ──►  chrome.storage.local
```

- **One interface, two containers.** `sidepanel.html` runs both in Chrome's side panel and in a normal tab. `sidepanel.js` uses `chrome.tabs.getCurrent()` to tell which one it is in.
- **Storage as the message bus.** The service worker never talks to the page directly. It writes a command (for example "new note" or a clipped note) to `chrome.storage.local`, and the page reacts to the storage change.
- **Shared module.** `shared.js` holds storage access, preferences, folder sync and Markdown conversion, and is loaded by every page.
- **HTML is the stored format, Markdown is a view.** Notes are saved as HTML. The Markdown view shows `MD.fromHtml(html)`; typing there rebuilds the HTML with `MD.toHtml(text)` (debounced, and always before a save). Split and Read draw their preview from the Markdown, so what you read is what the `.md` file contains.
- **No build step.** Plain scripts loaded with `<script>`. No bundler, transpiler or package manager.

## Script load order

Order matters because the files share globals, with no module system. Paths are relative to `src/`. `manifest.json` sits in the project root and names its files as `src/...`, so Chrome can load the project folder itself; pages build their own URLs from `location.href` and never depend on that prefix. `soft-glass/soft-glass.js` and `theme/sg-sync.js` are loaded deferred in `<head>` on the side panel and settings pages.

| Page | Scripts, in order |
| --- | --- |
| `sidepanel.html` | `theme/sg-early.js` (in `<head>`) → `theme/sg-motion.js` → `shared/js/markdown.js` → `sidepanel/find.js` → `sidepanel/paste.js` → `shared/js/shared.js` → `sidepanel.js` → `theme/spotlight.js` (deferred) |
| `options.html` | `theme/sg-early.js` (in `<head>`) → `theme/sg-motion.js` → `shared/js/markdown.js` → `shared/js/shared.js` → `options.js` → `theme/spotlight.js` (deferred) |
| `print.html` | `shared/js/markdown.js` → `shared/js/shared.js` → `print.js` (always Soft Glass, light) |

## Stylesheet load order

| Layer | File | Role |
| --- | --- | --- |
| 1 | `src/theme/soft-glass/soft-glass.css`, then `theme.css` | The Soft Glass kit owns the tokens, accents (teal is the default), fonts and components. `theme.css` is a small bridge: accent previews and the few tokens the app CSS still names. **Load first; owns all colors.** |
| 2 | `skin-stitch.css` | Stitch skin: token overrides, background patterns. Inert unless `data-skin="stitch"` is set |
| 3 | `sg-motion.css` | Motion kit (spinner, glide, collapse, pulse) |
| 4 | `fonts.css` + Font Awesome | Local fonts and icons |
| 5 | `base.css` | Shared base styles; aliases app tokens to the theme |
| 6 | `sidepanel.css` / `options.css` / `print.css` | Page-specific layout |
| 7 | `premium.css` | Gradients, glass, ambient effects, animation |
| 8 | `polish.css` | Final pass: flat toolbar, focus rings, contrast, forced-colors |
| 9 | `skin-stitch-app.css` | Maps Flynn's own classes onto the Stitch shapes. **Load last** |

## Project structure

The extension is the `src/` folder; everything else supports developing it. Files used by one page sit in that page's folder, files used by several pages go in `shared/` (logic and base styles) or `theme/` (the look).

```text
flynn-notes/
├── manifest.json                 # Extension configuration (Manifest V3). Load THIS project folder in chrome://extensions
├── src/                          # The extension's files, named by the manifest as src/...
│   ├── background/
│   │   └── background.js         # Service worker: commands, context menus, full-page opener
│   ├── sidepanel/                # Main notes interface (side panel and full page)
│   │   ├── sidepanel.html
│   │   ├── sidepanel.js          # Editor and note interactions
│   │   ├── sidepanel.css
│   │   ├── find.js               # Find and replace engine (FIND.compile, textMatches, domMatches, applyDom); no dependencies
│   │   └── paste.js              # Smart paste (PASTE.clean, asUrl, mdLink, looksLikeMarkdown); no dependencies
│   ├── options/                  # Settings page
│   │   ├── options.html
│   │   ├── options.js
│   │   └── options.css
│   ├── print/                    # Print view
│   │   ├── print.html
│   │   ├── print.js
│   │   └── print.css
│   ├── shared/                   # Used by more than one page
│   │   ├── js/
│   │   │   ├── shared.js         # Storage, preferences, two-way folder sync (FS), import / export, toasts and confirm helpers
│   │   │   └── markdown.js       # Markdown engine (MD.toHtml, MD.fromHtml, front matter, outline, section moves); no dependencies
│   │   └── css/
│   │       ├── base.css          # Shared base styles; aliases app tokens to the theme
│   │       ├── fonts.css         # Local @font-face definitions
│   │       ├── premium.css       # Gradients, glass, ambient effects, animation
│   │       └── polish.css        # Final pass: flat toolbar, focus rings, contrast, forced-colors
│   ├── theme/                    # The look: tokens, skins, motion, first-paint scripts
│   │   ├── soft-glass/           # The Soft Glass kit (soft-glass.css, soft-glass.js, fonts). Keep its folder layout
│   │   ├── theme.css             # Bridge on top of the kit (accent previews, --warn, gradients)
│   │   ├── skin-stitch.css       # Stitch skin (alternate cool-grey look)
│   │   ├── skin-stitch-app.css   # Stitch bridge for Flynn's own classes
│   │   ├── sg-motion.css         # Motion kit animations
│   │   ├── sg-motion.js          # Controller for the motion kit (window.SGM)
│   │   ├── sg-early.js           # Sets skin / accent / mode before first paint
│   │   ├── sg-sync.js            # Puts the saved look back after the kit starts
│   │   └── spotlight.js          # Cursor spotlight for the Stitch background pattern
│   └── assets/
│       ├── icons/                # 16, 48 and 128 px extension icons
│       ├── fonts/                # Bundled editor fonts (.woff2)
│       └── vendor/fontawesome/   # Bundled third-party icons
├── tests/                        # Markdown, paste, find and folder sync tests (node tests/run.mjs)
│   ├── cases.js
│   ├── roundtrip.html        # Markdown engine, paste, find
│   ├── sync.html             # Folder sync against a real directory handle (OPFS) with a chrome.storage stand-in
│   └── run.mjs
├── scripts/
│   ├── check.mjs                 # Syntax, manifest, path and version checks (npm run check)
│   └── package.mjs               # Builds dist/flynn-notes-<version>.zip from manifest.json + src/ (npm run package)
├── docs/                         # Architecture, development, Markdown engine and theming notes
├── CHANGELOG.md
├── README.md
├── package.json                  # Scripts and dev tooling only; the extension has no runtime dependencies
└── .gitignore
```

**Size at a glance:** about 6,100 lines across 12 scripts, 11 stylesheets and 3 pages. The largest file is `src/sidepanel/sidepanel.js` (about 3,000 lines).

## Data and storage

Data is kept in your browser. Optional cloud sync (`shared/js/cloud.js`) copies notes and notebooks to your own Firebase Realtime Database.

| Key | Contents |
| --- | --- |
| `note:<id>` | One entry per note: `id`, `title`, `html`, `created`, `modified`, plus flags `pinned`, `favorite`, `archived`, `trashed` and `clips`, and, from Markdown files, `tags` and `fmExtra` (front matter keys Flynn does not use). With a save folder: `file` and `fdir` (the file's name and notebook subfolder), `fmtime` (the file's modified time when Flynn last wrote or read it) and `fpending` (newer than the file, waiting to be written). Code blocks are `<pre data-lang="js">`; the language header is drawn by the editor and is not stored |
| `prefs` | Appearance, typography, editor and shortcut preferences, the last `viewMode` and the Read mode `reader` settings |
| `activeSide` | The note currently open |
| `cmd` | A one-off command from the service worker to the page |
| `fsTomb` | Files Flynn could not delete while folder access was paused (`{ dir, file }`), removed at the next sync |

Storage area: `chrome.storage.local` with `unlimitedStorage`.

**Optional save folder, two-way.** When you connect a folder through the File System Access API (the handle is kept in IndexedDB), the two sides stay equal:

- **Notes to folder** (`FS.write`, on every save). Each note is written as a Markdown file and each notebook becomes a subfolder. Files are named exactly like the note (`Shopping list.md`); duplicate titles become `Title (2).md`. Code blocks are written as fenced blocks with their language (```` ```js ````) and read back the same way. After each write the file's modified time is stored on the note as `fmtime`.
- **Folder to notes** (`FS.pull`, when a page opens, on focus, every 15 s while the side panel is visible, and from Settings → Sync now). It lists the `.md` / `.markdown` files in the folder and one subfolder level down, skipping names that start with a dot and files over 5 MB. A file whose modified time equals the note's `fmtime` is skipped without being read, so a quiet folder costs one `getFile()` per note. Then:
  - a file no note points at becomes a note (title from the front matter, else the file name; the first `# Heading` stays in the text so the file reads back as written; a subfolder becomes, or joins, a notebook). If it is byte-for-byte an existing unlinked note, it is linked to it instead;
  - a file whose time changed and whose text differs updates its note (same id, `modified` moves forward);
  - a note whose file is gone moves to the Trash. Before that, a direct lookup confirms the file is really missing, and if more than half of the linked notes (and more than three) are missing at once the files are written back instead;
  - notes waiting in `fpending` are written out.
- **Safety.** Reading never rewrites a file. A note being typed in (or with an unsaved draft) is skipped (`skip(id)` from the panel). Just before a save replaces a file, `FS.keepOutsideEdit` compares the file's time with `fmtime`; if someone else edited it, that version is stored as a note titled "… (folder copy)". While access is paused (`FS.state === 'needs'`) saves set `fpending`, deletions go to `fsTomb`, and nothing is read or removed. Saves and folder reads take one Web Lock (`flynn-notes-store`) so the side panel, the full page and Settings never write over each other. Picking a different folder clears every note's file link first (`FS.unlinkAll`); picking the same one again keeps them.
- **Limits.** The API has no compare-and-swap, so an outside write landing in the few milliseconds between that final check and the replace can still be overwritten. A file renamed outside Flynn reads as a delete plus a new file. Chrome asks for permission again after a restart; until then the folder is paused.

## Permissions and privacy

| Permission | Used for |
| --- | --- |
| `storage`, `unlimitedStorage` | Saving notes and settings |
| `sidePanel` | Showing the notepad in Chrome's side panel |
| `contextMenus` | Right-click actions: open the side panel, open as full page, save selected text |
| `activeTab`, `scripting` | Read the selection (with its formatting) from the tab you right-clicked in, only at the moment you choose **Save selection** |

- No host permissions, no remote code, no analytics. Network requests happen only after you connect cloud sync (Google sign-in and your database).
- Fonts and icons are bundled, so the extension works offline.
- Notes are sent only to the database you connect.
