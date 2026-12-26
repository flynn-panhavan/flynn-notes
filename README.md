<div align="center">

<img src="src/assets/icons/128.png" alt="Flynn Notes logo" width="96" height="96">

# Flynn Notes

**A modern notepad that lives in Chrome's side panel, or opens as a full page.**
Fast writing, notebooks, web clipping, and Markdown files saved to a folder you choose.

![Version](https://img.shields.io/badge/version-2.29.0-C2603A)
![Platform](https://img.shields.io/badge/platform-Chrome-4285F4?logo=googlechrome&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-34A853)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-success)
![Build](https://img.shields.io/badge/build%20step-none-lightgrey)
![Storage](https://img.shields.io/badge/data-local%20only-blueviolet)

[Features](#features) · [Install](#installation) · [Shortcuts](#keyboard-shortcuts) · [Project layout](#project-layout) · [Documentation](#documentation) · [Changelog](CHANGELOG.md)

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Installation](#installation)
- [Usage](#usage)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Settings](#settings)
- [Project layout](#project-layout)
- [Documentation](#documentation)
- [Troubleshooting](#troubleshooting)
- [Tech stack and credits](#tech-stack-and-credits)
- [License](#license)
- [Changelog](CHANGELOG.md)

## Overview

Flynn Notes is a Manifest V3 Chrome extension for quick, distraction-free note taking while you browse. The same interface runs in the browser's side panel or in a full browser tab. Notes are saved in Chrome extension storage and can optionally be kept in sync with a local folder of plain Markdown files, in both directions.

| | |
| --- | --- |
| **Current version** | 2.29.0 |
| **Platform** | Google Chrome (Manifest V3) |
| **Language** | Vanilla JavaScript, HTML, CSS |
| **Build tooling** | None. The folder loads directly into Chrome. |
| **Runtime dependencies** | None. Fonts and Font Awesome are bundled locally. |
| **Accounts / cloud** | None required. Optional sync to your own Firebase |

## Features

### Writing
- **Rich-text editor**: bold, italic, underline, strikethrough, headings, bullet / numbered / check lists, quotes, links, inline code, code blocks with a language, highlights and text colors.
- **Code blocks with a header**: each block shows its language (click to change it) with **Copy** and **Download** buttons. Type ```` ```js ```` + Space to start one.
- **Back, Next and Save bar**: always visible above the editor, even when the formatting toolbar is hidden.
- **Flexible saving**: save instantly, N minutes after you start writing, or only when you press Save. Unsaved text is kept as a draft and restored if the panel closes.
- **Writing statistics**: word count, character count and estimated reading time.

### Markdown views
- **Four views, one note.** A switch under the Back / Next / Save bar changes how the same note is shown: **Rich** (the normal editor), **Markdown** (the source text), **Split** (source and live preview, stacked in the side panel and side by side in a wide tab) and **Read** (a clean reader). The last view you used is remembered.
- **Markdown toolbar.** In Markdown and Split the toolbar becomes Markdown tools: bold, italic, strikethrough, highlight, inline code, H1 to H3, bullet / numbered / task lists, quote, link, image, table, code block and horizontal line. They wrap the selection, or toggle the marker if it is already there.
- **Source editing helpers.** `Enter` continues a list, a task list or a quote (and ends it on an empty item), `Tab` / `Shift+Tab` indent and outdent lines, `Ctrl+B`, `Ctrl+I`, `Ctrl+K` and `Ctrl+Shift+X` format, and undo / redo work as in any text box.
- **Reader.** A centred column with a title block, reading time and word count. The **Aa** button sets text size, line spacing, width and font. Task boxes can be ticked in the reader, code blocks have a Copy button, and footnote markers jump to their note.
- **Outline.** The outline button lists every heading of the note, marks the section you are in and jumps to it. It works in all four views.
- **Reorder sections.** Drag a heading in the outline to move its whole section (the heading, its text and its sub-headings) to a new place; a line shows where it will land. Or focus a heading and press `Alt + ↑` / `Alt + ↓` to swap it with the neighbouring section of the same level. Moving keeps each heading's own level. Footnote definitions at the end of a note stay at the end, and a heading inside a quote cannot be moved (its row has no grip). Works in all four views except for notes in the Trash. A toast offers **Undo**; Back and `Ctrl+Z` also undo the move (see [Undoing a move](docs/MARKDOWN-ENGINE.md#undoing-a-section-move)).
- **Find and replace.** The magnifier button (or `Ctrl + F`; `Ctrl + H` opens it with Replace) searches the open note in every view and paints all matches, with the current one in orange. Options: **Aa** match case, **ab** whole word, **.\*** regular expression (`Alt + C`, `Alt + W`, `Alt + R`); they are remembered. `Enter` / `Shift + Enter` (or `F3`) step through the matches. In Replace, `Enter` replaces the current match and moves on, and `Ctrl + Alt + Enter` (or **All**) replaces every match. With regular expressions on, the replacement understands `$1`, `$&`, `$<name>` and `$$`; otherwise it is taken literally. Whole word works for every script, Khmer included, and treats a zero-width space as a word break. Details and limits: [Find and replace](docs/MARKDOWN-ENGINE.md#find-and-replace-details).
- **Smart paste.** Text copied from a web page, Google Docs, Word, a spreadsheet, a chat answer (Markdown text) or another Flynn note keeps its structure: headings, bold, italic, underline, strike, links, lists, checklists, code blocks (with their language), tables, quotes and images. Fonts, sizes, colours and everything else are dropped, so it takes on the note's own look. In the Markdown and Split views it arrives as Markdown. A web address pasted **over selected text** turns that text into a link. Text copied from a code editor or a terminal has no such formatting and pastes as plain text with its exact spacing. Pasting inside a code block, and `Ctrl + Shift + V` anywhere, always paste plain text. Settings > Smart paste turns the whole thing off. Details: [Smart paste](docs/MARKDOWN-ENGINE.md#smart-paste-details).

### Organization
- **Notebooks**: separate spaces for notes; move, rename or delete them.
- **Pin, favorite, archive and trash** for every note.
- **Search** across titles and content.

### Capture and export
- **Web clipping**: select anything on a page, right-click, and save it to a "Web clips" note with the page link. The clip keeps its formatting like copy and paste does: headings, bold, italic, underline, strike, text colour, highlight, links, lists, checklists, tables, images, inline code and code blocks (with their language).
- **Import** `.md`, `.markdown` and `.txt` files by button, menu or drag and drop. Front matter `title`, `created`, `modified`, `pinned` and `tags` are read, and any other front matter keys (for example `aliases`) are kept and written back on export.
- **Export**: download a note as Markdown (named exactly like the note), copy it as Markdown from the note menu, or back up and restore all notes from Settings → Storage.
- **Full Markdown support**: headings 1 to 6, nested bullet / numbered / task lists, nested quotes, tables with column alignment, footnotes, `==highlight==`, images, `<u>`, `<sub>`, `<sup>`, `<kbd>` and coloured text. Markdown that comes out of a note goes back in unchanged (see [Markdown engine](docs/MARKDOWN-ENGINE.md)).
- **Save folder, two-way**: connect a folder and each notebook becomes a subfolder of Markdown files. Files you add, edit or delete in that folder show up in Flynn too (new file = new note, edited file = updated note, deleted file = note in the Trash).
- **Print / PDF**: A4 print layout through the browser print dialog.

### Interface
- **Side panel or full page**: expand into a normal tab from the button in the Back / Next / Save bar, the notes drawer, the note menu, a shortcut, or the right-click menu. The side panel closes automatically so the same notes are not open twice.
- **Soft Glass design system, two skins**: **Ember** (warm ivory / charcoal, frosted glass, rounded squares) and **Stitch** (cool grey canvas with an adjustable pattern (dots, grid, rectangles, cubes, hexagons, crosses, diagonal or none) and cursor spotlight, flat ink buttons, pills). Four accent colors (terracotta, blue, lavender, teal; terracotta is called **Ink** under Stitch) and Auto / Light / Dark modes.
- **Premium look and motion**: gradients, spring animations and the Anime Night theme, controlled by an Animation setting (Lively, Subtle, Off).
- **Personalization**: fonts, font sizes, editor colors and customizable editor shortcuts.

## Installation

### Load unpacked (developer mode)

1. Download or clone this repository. Unzip it if you downloaded a ZIP.
2. Open `chrome://extensions` in Google Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked**.
5. Select the **`flynn-notes`** folder itself, the one that contains `manifest.json`.
6. Click the Flynn Notes icon in the toolbar to open the side panel.

### Update

1. Replace the project files with the new version (keep the same folder, so Chrome keeps your notes).
2. Go to `chrome://extensions` and click the reload icon on **Flynn Notes**.
3. Reopen the side panel.

Notes live in Chrome extension storage and survive updates. Export a backup before removing the extension.

### Requirements

| Requirement | Why |
| --- | --- |
| Chrome 123 or newer | The theme uses the CSS `light-dark()` function, and the side panel API needs a recent Chrome. |
| Chrome 141 or newer (optional) | Lets the extension close the side panel itself when opening the full page from a shortcut or the right-click menu. |
| A Chromium browser with `showDirectoryPicker` | Needed only for the optional save-to-folder feature. |
### Build a ZIP for the Chrome Web Store

```bash
npm run package      # needs only Node; writes dist/flynn-notes-<version>.zip
```

The ZIP has `manifest.json` at its top level and the `src/` folder next to it, as the store expects.

## Usage

| I want to… | Do this |
| --- | --- |
| Open the notes | Click the toolbar icon, or press `Alt + Shift + S` |
| Switch between Rich, Markdown, Split and Read | Use the switch under the Back / Next / Save bar, or press `Ctrl + Alt + M` to cycle |
| Jump to a heading | Click the outline button (or press `Ctrl + Alt + O`) and pick a heading |
| Move a section | Drag its heading in the outline, or focus it there and press `Alt + ↑` / `Alt + ↓` |
| Find in the note | `Ctrl + F` (the selected text is filled in); `Esc` closes and leaves the match selected |
| Find and replace | `Ctrl + H`, or the arrow at the left of the find bar |
| Paste with formatting | `Ctrl + V` (web pages, Docs and Word arrive as clean formatting) |
| Paste as plain text | `Ctrl + Shift + V` |
| Turn a selection into a link | Select the text, then paste a web address over it |
| Add a code block | Click the `</>` button, press `Ctrl + Alt + C`, or type ```` ```js ```` and Space |
| Copy or download a code block | Use **Copy** / **Download** in the block's header |
| Start a new note | Press `Alt + Shift + N`, or use **New note** in the drawer |
| Open as a full page | Click the expand-arrows button next to Save, or press `Alt + Shift + F` |
| Clip from a page (with formatting) | Select, right-click, **Save selection to Flynn Notes** |
| Import files | Import button, note menu, Settings → Storage, or drag files onto the window |
| Keep a folder in sync | Settings → Storage → **Choose folder**. Add, edit or delete `.md` files there and Flynn follows (every 15 s while open, or **Sync now**) |
| Print or save as PDF | Note menu (⋯) → **Print / save as PDF** |
| Back up everything | Settings → Storage → export |

## Keyboard shortcuts

| Action | Default |
| --- | --- |
| Open the side panel | `Alt + Shift + S` |
| Open as a full page | `Alt + Shift + F` |
| Open and start a new note | `Alt + Shift + N` |
| Save now | `Ctrl + S` |
| Increase editor font size | `Ctrl + Shift + .` |
| Decrease editor font size | `Ctrl + Shift + ,` |
| Code block | `Ctrl + Alt + C` |
| Hide or show the toolbar | `Alt + T` |
| Switch view (Rich / Markdown / Split / Read) | `Ctrl + Alt + M` |
| Show the outline | `Ctrl + Alt + O` |
| Heading 3 | `Ctrl + Alt + 3` |
| Pin or unpin the toolbar | `Alt + P` |

In the Markdown view, `Ctrl + B`, `Ctrl + I`, `Ctrl + K` and `Ctrl + Shift + X` wrap the selection in bold, italic, a link and strikethrough.

Editor shortcuts can be changed in **Settings → Shortcuts**. Extension-level shortcuts (the first three) are managed at `chrome://extensions/shortcuts`.

## Settings

Open Settings from the drawer or the extension's options page. It has seven sections:

| Section | What it controls |
| --- | --- |
| Appearance | Style (Ember, Stitch), Stitch background (pattern, size, strength, cursor spotlight), theme (auto, light, dark, Anime Night), accent color, animation level, Reset appearance |
| Typography | Fonts, font style, font sizes |
| Colors | Editor text and highlight colors |
| Editor | Saving mode, spell check, toolbar behavior |
| Shortcuts | Editor keyboard shortcuts |
| Storage | Save folder and two-way sync, export / import backups |
| About | Version and project information |

## Project layout

```text
flynn-notes/
├── manifest.json the extension's manifest: Chrome loads this project folder
├── src/          the extension's files
│   ├── background/   service worker
│   ├── sidepanel/    main notes interface (side panel and full page)
│   ├── options/      settings page
│   ├── print/        print view
│   ├── shared/       logic and base styles used by several pages
│   ├── theme/        tokens, skins, motion, the Soft Glass kit
│   └── assets/       icons, fonts, vendor (Font Awesome)
├── tests/        Markdown, paste, find and folder sync tests
├── scripts/      check.mjs, package.mjs
├── docs/         architecture, development, Markdown engine, theming
├── CHANGELOG.md
└── package.json
```

The full tree with a line for every file is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#project-structure).

## Documentation

| Document | What it covers |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pages fit together, script and stylesheet load order, the full file tree, data and storage, permissions and privacy |
| [docs/MARKDOWN-ENGINE.md](docs/MARKDOWN-ENGINE.md) | The Markdown engine, find and replace, and Smart paste |
| [docs/THEMING.md](docs/THEMING.md) | Soft Glass, the Stitch skin, accents, backgrounds and Anime Night |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Code style, development workflow, tests, pre-release checklist, contributing |
| [CHANGELOG.md](CHANGELOG.md) | Every release, newest first |

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Icon does nothing | Reload the extension at `chrome://extensions` and try again |
| Side panel or Settings looks unstyled | A file path is wrong. Open the page's DevTools and check the Network tab for 404s |
| Colors look wrong or broken | Chrome is older than 123; update Chrome |
| Shortcut does not work | Another extension may use it; change it at `chrome://extensions/shortcuts` |
| Side panel stays open after opening the full page by shortcut | Chrome is older than 141; close it manually |
| "Choose folder" is missing | The browser does not support the File System Access API |
| Notes disappeared | They are stored per Chrome profile; check you are in the same profile, and restore from a backup |
| A file I put in the folder does not show up | Only `.md` and `.markdown` files count, in the folder itself or one notebook subfolder deep (not deeper, not hidden folders). Flynn reads the folder when it opens, when you come back to it and every 15 seconds; **Settings → Storage → Sync now** does it at once. If the status says paused, press **Reconnect**; Chrome asks again after a restart. Check that **Two-way sync** is on |
| A note went to the Trash by itself | Its file was deleted (or renamed) in the folder. Restore it from the Trash and the file is written again. A rename looks like a delete plus a new file, so you will also see a new note with the new name |
| "… (folder copy)" notes appeared | A file was edited outside Flynn while you were typing in the same note. Your version won; the other one is kept as the copy so you can merge by hand |
| Chrome refuses to load the folder (a name starting with `_`) | It found a `node_modules` folder from running `npm install` for the tests. Delete it (the extension does not need it) and load again |

## Tech stack and credits

- HTML, CSS and JavaScript (no framework)
- Chrome Extensions Manifest V3: Side Panel, Storage, Context Menus, Commands APIs
- File System Access API for the optional save folder
- [Font Awesome Free](https://fontawesome.com) 7.3.1 (icons: CC BY 4.0, fonts: SIL OFL 1.1, code: MIT)
- Fonts bundled locally: Plus Jakarta Sans, Roboto, Open Sans, Battambang (for Khmer)

## License

No license file is currently included. Unless a license is added to this repository, all rights remain with the copyright holder. Add a `LICENSE` file before sharing or publishing the project, and update this section to match.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
