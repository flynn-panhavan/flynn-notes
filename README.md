<div align="center">

<img src="icons/128.png" alt="Flynn Notes logo" width="96" height="96">

# Flynn Notes

**A modern notepad that lives in Chrome's side panel, or opens as a full page.**
Fast writing, notebooks, web clipping, and Markdown files saved to a folder you choose.

![Version](https://img.shields.io/badge/version-2.16.0-C2603A)
![Platform](https://img.shields.io/badge/platform-Chrome-4285F4?logo=googlechrome&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-34A853)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-success)
![Build](https://img.shields.io/badge/build%20step-none-lightgrey)
![Storage](https://img.shields.io/badge/data-local%20only-blueviolet)

[Features](#features) · [Install](#installation) · [Shortcuts](#keyboard-shortcuts) · [Architecture](#architecture) · [Code style](#code-style) · [Contributing](#contributing) · [Changelog](#changelog)

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Installation](#installation)
- [Usage](#usage)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Settings](#settings)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Data and storage](#data-and-storage)
- [Permissions and privacy](#permissions-and-privacy)
- [Theming](#theming)
- [Code style](#code-style)
- [Development workflow](#development-workflow)
- [Contributing](#contributing)
- [Troubleshooting](#troubleshooting)
- [Tech stack and credits](#tech-stack-and-credits)
- [License](#license)
- [Changelog](#changelog)

## Overview

Flynn Notes is a Manifest V3 Chrome extension for quick, distraction-free note taking while you browse. The same interface runs in the browser's side panel or in a full browser tab. Notes are saved in Chrome extension storage and can optionally be written to a local folder as plain Markdown files.

| | |
| --- | --- |
| **Current version** | 2.16.0 |
| **Platform** | Google Chrome (Manifest V3) |
| **Language** | Vanilla JavaScript, HTML, CSS |
| **Build tooling** | None. The folder loads directly into Chrome. |
| **Runtime dependencies** | None. Fonts and Font Awesome are bundled locally. |
| **Accounts / cloud** | None required |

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
- **Reorder sections.** Drag a heading in the outline to move its whole section (the heading, its text and its sub-headings) to a new place; a line shows where it will land. Or focus a heading and press `Alt + ↑` / `Alt + ↓` to swap it with the neighbouring section of the same level. Moving keeps each heading's own level. Footnote definitions at the end of a note stay at the end, and a heading inside a quote cannot be moved (its row has no grip). Works in all four views except for notes in the Trash. A toast offers **Undo**; Back and `Ctrl+Z` also undo the move (see [Undoing a move](#undoing-a-section-move)).
- **Find and replace.** The magnifier button (or `Ctrl + F`; `Ctrl + H` opens it with Replace) searches the open note in every view and paints all matches, with the current one in orange. Options: **Aa** match case, **ab** whole word, **.\*** regular expression (`Alt + C`, `Alt + W`, `Alt + R`); they are remembered. `Enter` / `Shift + Enter` (or `F3`) step through the matches. In Replace, `Enter` replaces the current match and moves on, and `Ctrl + Alt + Enter` (or **All**) replaces every match. With regular expressions on, the replacement understands `$1`, `$&`, `$<name>` and `$$`; otherwise it is taken literally. Whole word works for every script, Khmer included, and treats a zero-width space as a word break. Details and limits: [Find and replace](#find-and-replace-details).
- **Smart paste.** Text copied from a web page, Google Docs, Word, a spreadsheet or another Flynn note keeps its structure: headings, bold, italic, underline, strike, links, lists, checklists, code blocks (with their language), tables, quotes and images. Fonts, sizes, colours and everything else are dropped, so it takes on the note's own look. In the Markdown and Split views it arrives as Markdown. A web address pasted **over selected text** turns that text into a link. Text copied from a code editor or a terminal has no such formatting and pastes as plain text with its exact spacing. Pasting inside a code block, and `Ctrl + Shift + V` anywhere, always paste plain text. Settings > Smart paste turns the whole thing off. Details: [Smart paste](#smart-paste-details).

### Organization
- **Notebooks**: separate spaces for notes; move, rename or delete them.
- **Pin, favorite, archive and trash** for every note.
- **Search** across titles and content.

### Capture and export
- **Web clipping**: select anything on a page, right-click, and save it to a "Web clips" note with the page link. The clip keeps its formatting like copy and paste does: headings, bold, italic, underline, strike, text colour, highlight, links, lists, checklists, tables, images, inline code and code blocks (with their language).
- **Import** `.md`, `.markdown` and `.txt` files by button, menu or drag and drop. Front matter `title`, `created`, `modified`, `pinned` and `tags` are read, and any other front matter keys (for example `aliases`) are kept and written back on export.
- **Export**: download a note as Markdown (named exactly like the note), copy it as Markdown from the note menu, or back up and restore all notes from Settings → Storage.
- **Full Markdown support**: headings 1 to 6, nested bullet / numbered / task lists, nested quotes, tables with column alignment, footnotes, `==highlight==`, images, `<u>`, `<sub>`, `<sup>`, `<kbd>` and coloured text. Markdown that comes out of a note goes back in unchanged (see [Markdown engine](#markdown-engine)).
- **Save folder**: connect a folder and each notebook becomes a subfolder of Markdown files.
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
5. Select the `flynn-notes` folder, the one that contains `manifest.json`.
6. Click the Flynn Notes icon in the toolbar to open the side panel.

### Update

1. Replace the project files with the new version.
2. Go to `chrome://extensions` and click the reload icon on **Flynn Notes**.
3. Reopen the side panel.

Notes live in Chrome extension storage and survive updates. Export a backup before removing the extension.

### Requirements

| Requirement | Why |
| --- | --- |
| Chrome 123 or newer | The theme uses the CSS `light-dark()` function, and the side panel API needs a recent Chrome. |
| Chrome 141 or newer (optional) | Lets the extension close the side panel itself when opening the full page from a shortcut or the right-click menu. |
| A Chromium browser with `showDirectoryPicker` | Needed only for the optional save-to-folder feature. |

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
| Storage | Save folder, export / import backups |
| About | Version and project information |

## Architecture

```text
                ┌──────────────────────────┐
                │  js/background.js        │  service worker
                │  commands · context menu │
                └────────────┬─────────────┘
                             │ chrome.storage.local  (cmd, notes)
┌──────────────────────┐     │     ┌──────────────────────┐
│ pages/sidepanel.html │◄────┴────►│ pages/options.html   │
│  js/app.js           │           │  js/options.js       │
│  (side panel / tab)  │           │  (settings)          │
└──────────┬───────────┘           └──────────┬───────────┘
           │            js/shared.js          │
           └─────► storage · prefs · folder ◄─┘
                   sync · import / export
                          │
                   js/markdown.js  (MD: Markdown ⇄ HTML)
           │
           └──► pages/print.html + js/print.js  (print view)
```

- **One interface, two containers.** `sidepanel.html` runs both in Chrome's side panel and in a normal tab. `app.js` uses `chrome.tabs.getCurrent()` to tell which one it is in.
- **Storage as the message bus.** The service worker never talks to the page directly. It writes a command (for example "new note" or a clipped note) to `chrome.storage.local`, and the page reacts to the storage change.
- **Shared module.** `shared.js` holds storage access, preferences, folder sync and Markdown conversion, and is loaded by every page.
- **HTML is the stored format, Markdown is a view.** Notes are saved as HTML. The Markdown view shows `MD.fromHtml(html)`; typing there rebuilds the HTML with `MD.toHtml(text)` (debounced, and always before a save). Split and Read draw their preview from the Markdown, so what you read is what the `.md` file contains.
- **No build step.** Plain scripts loaded with `<script>`. No bundler, transpiler or package manager.

### Script load order

Order matters because the files share globals, with no module system.

| Page | Scripts, in order |
| --- | --- |
| `sidepanel.html` | `sg-early.js` (in `<head>`) → `sg-motion.js` → `markdown.js` → `shared.js` → `app.js` → `spotlight.js` (deferred) |
| `options.html` | `sg-early.js` (in `<head>`) → `sg-motion.js` → `markdown.js` → `shared.js` → `options.js` → `spotlight.js` (deferred) |
| `print.html` | `markdown.js` → `shared.js` → `print.js` (always Ember, light) |

### Stylesheet load order

| Layer | File | Role |
| --- | --- | --- |
| 1 | `theme.css` | Design tokens, accent presets and the Ember skin. **Load first; owns all colors.** |
| 2 | `skin-stitch.css` | Stitch skin: token overrides, background patterns. Inert unless `data-skin="stitch"` is set |
| 3 | `sg-motion.css` | Motion kit (spinner, glide, collapse, pulse) |
| 4 | `fonts.css` + Font Awesome | Local fonts and icons |
| 5 | `base.css` | Shared base styles; aliases app tokens to the theme |
| 6 | `app.css` / `options.css` / `print.css` | Page-specific layout |
| 7 | `premium.css` | Gradients, glass, ambient effects, animation |
| 8 | `polish.css` | Final pass: flat toolbar, focus rings, contrast, forced-colors |
| 9 | `skin-stitch-app.css` | Maps Flynn's own classes onto the Stitch shapes. **Load last** |

## Project structure

```text
flynn-notes/
├── manifest.json            # Extension configuration (Manifest V3)
├── README.md
├── pages/                   # HTML screens
│   ├── sidepanel.html       # Main notes interface (side panel and full page)
│   ├── options.html         # Settings page
│   └── print.html           # Print view
├── js/                      # Scripts
│   ├── background.js        # Service worker: commands, context menus, full-page opener
│   ├── app.js               # Editor and note interactions
│   ├── markdown.js          # Markdown engine (MD.toHtml, MD.fromHtml, front matter, outline, section moves); no dependencies
│   ├── find.js              # Find and replace engine (FIND.compile, textMatches, domMatches, applyDom); no dependencies
│   ├── paste.js             # Smart paste (PASTE.clean turns clipboard HTML into editor HTML, PASTE.asUrl, PASTE.mdLink); no dependencies
│   ├── shared.js            # Storage, preferences, folder sync, import / export
│   ├── options.js           # Settings behavior
│   ├── print.js             # Print preparation
│   ├── sg-motion.js         # Controller for the motion kit (window.SGM)
│   ├── sg-early.js          # Sets skin / accent / mode before first paint
│   └── spotlight.js         # Cursor spotlight for the Stitch background pattern
├── css/                     # Styles
│   ├── theme.css            # Soft Glass tokens, accent presets, Ember skin
│   ├── skin-stitch.css      # Stitch skin (from SOFT-GLASS-DESIGN-SYSTEM.md §5)
│   ├── skin-stitch-app.css  # Stitch bridge for Flynn's own classes
│   ├── base.css             # Shared styles
│   ├── app.css              # Main interface
│   ├── options.css          # Settings page
│   ├── print.css            # Print layout
│   ├── premium.css          # Premium visual layer
│   ├── polish.css           # Final polish layer
│   ├── sg-motion.css        # Motion kit animations
│   └── fonts.css            # Local @font-face definitions
├── tests/                   # Markdown round-trip tests (open roundtrip.html, or run: node tests/run.mjs)
├── fonts/                   # Bundled .woff2 files
├── icons/                   # 16, 48 and 128 px extension icons
└── vendor/                  # Bundled third-party assets (Font Awesome)
```

**Size at a glance:** about 7,000 lines across 7 scripts, 9 stylesheets and 3 pages. The largest file is `js/app.js` (about 2,000 lines).

## Data and storage

All data stays in your browser. There is no account, server or cloud sync.

| Key | Contents |
| --- | --- |
| `note:<id>` | One entry per note: `id`, `title`, `html`, `created`, `modified`, plus flags `pinned`, `favorite`, `archived`, `trashed` and `clips`, and, from Markdown files, `tags` and `fmExtra` (front matter keys Flynn does not use). Code blocks are `<pre data-lang="js">`; the language header is drawn by the editor and is not stored |
| `prefs` | Appearance, typography, editor and shortcut preferences, the last `viewMode` and the Read mode `reader` settings |
| `activeSide` | The note currently open |
| `cmd` | A one-off command from the service worker to the page |

Storage area: `chrome.storage.local` with `unlimitedStorage`.

**Optional save folder.** When you connect a folder through the File System Access API, each note is also written as a Markdown file, and each notebook becomes a subfolder. Files are named exactly like the note (`Shopping list.md`); duplicate titles become `Title (2).md`. Code blocks are written as fenced blocks with their language (```` ```js ````) and read back the same way on import.

## Markdown engine

`js/markdown.js` is one self-contained file that converts in both directions. It is used by the editor views, import, export, the save folder and the tests.

| Function | Does |
| --- | --- |
| `MD.toHtml(text)` | Markdown to the HTML the editor stores. Output is escaped, and only a short list of tags (`u`, `mark`, `sub`, `sup`, `kbd`, coloured `span`) can come through from raw HTML, so a note can never run script. |
| `MD.fromHtml(htmlOrNode)` | Editor HTML to Markdown. Characters that would be read as formatting are escaped, and adjacent marks are merged. |
| `MD.parseFrontMatter(text)` / `MD.buildFrontMatter(note)` | Front matter with `title`, `created`, `modified`, `pinned`, `tags` and unknown keys kept as they were. |
| `MD.outline(text)` | The headings of a Markdown text with their line numbers (`quoted: true` for a heading inside a block quote). Fenced code is skipped. |
| `MD.moveSection(text, from, to)` | Moves the section of heading `from` in front of heading `to` (`to` = the heading count for the end). Returns `{ text, index }`, or `null` if the move would do nothing or is not allowed. Keeps one blank line around the moved block and leaves closing footnote definitions at the end. |
| `MD.moveSectionDom(root, els, from, to)` | The same move on the editor's blocks. `els[i]` is the element of heading `i`; only headings that sit directly in `root` can move. |
| `MD.canMove(levels, from, to)` / `MD.sectionEnd(levels, i)` / `MD.siblingTarget(levels, i, dir)` | The shared plan: which drops are legal, where a section ends, and the target for `Alt + ↑` / `Alt + ↓`. `levels` is the list of heading levels, with `0` for a heading that cannot move. |

**What does not survive in Markdown:** font family and font size (the file uses your Flynn font), and highlight colours other than the default yellow are written as `<mark style="background-color:#…">`. Editing a note in the Markdown view rebuilds it from the text, so these are dropped at that point; only viewing never changes the note.

### Find and replace details

`js/find.js` holds the search (`FIND`); `js/app.js` holds the find bar. Both are covered by `tests/`.

| Function | Purpose |
| --- | --- |
| `FIND.compile(query, { case, word, regex })` | Returns `{ re }`, `{ error }` (with the browser's message) or `{ empty: true }`. Plain text is escaped; whole word uses Unicode letter, mark, digit and underscore lookarounds, so it also works for `c++` and for Khmer; regex mode adds the `m` flag, so `^` and `$` match at every line (every block in the Rich view). |
| `FIND.textMatches(text, re, limit)` | Matches in a plain string (the Markdown view). Empty matches are skipped. |
| `FIND.domMatches(root, re, { limit, skip })` | Matches in the editor or reader. The text of all text nodes is joined, so a match can cross formatting such as `hel<b>lo</b>`, but never a paragraph, list item, table cell or `<br>`. |
| `FIND.expand(replacement, match, regex)` / `FIND.replaceAll(text, list, replacement, regex)` | The replacement for one match, and for a whole string. `$&`, `$1`, `$<name>`, `` $` ``, `$'` and `$$` behave like `String.replace`. |
| `FIND.applyDom(list, replacement, regex, root)` | Replaces matches from the last to the first. The replacement goes into the first text node of a match, so it keeps that text's formatting; inline elements left empty are removed. |

How it behaves:

- **Rich and Read** are searched in the rendered text; matches are painted with the browser's highlight layer, so searching never changes the note's HTML. **Markdown and Split** are searched in the Markdown text, so a word can be broken by formatting marks (`**ca**t` is not `cat`); matches are painted on a layer behind the text box. Split does not paint the preview.
- **Replace** is off in Read (the reader is a view) and for notes in the Trash; Find still works there.
- **Undo.** *Replace* is an ordinary edit, so the normal undo reverts it. *Replace all* is one undo step in the Markdown box (Redo works too); in Rich, and in the Markdown box for edits over about 24,000 characters, the browser's undo is too slow or cannot see the change, so a snapshot is kept instead: the toast's **Undo**, Back and `Ctrl+Z` restore it until you type something else, and there is no Redo.
- **Limits.** At most 5,000 matches are painted ("5000+" is shown); *Replace all* still replaces every match. A pattern with nested repetition such as `(a+)+$` can take a very long time on long notes, because the browser runs a regular expression without a time limit; close the bar or reload the panel if that happens.

### Smart paste details

`js/paste.js` holds the cleaning (`PASTE`); `js/app.js` holds the two paste handlers (the editor and the Markdown box). Both are covered by `tests/`.

| Function | Purpose |
| --- | --- |
| `PASTE.clean(html)` | Returns `{ rich, html, inline, fragment }`. `html` is the clipboard HTML rewritten as the HTML the editor itself makes, so `MD.fromHtml(html)` gives clean Markdown. `rich` is `false` when the clipboard has no real formatting; `inline` is `true` when the result is one paragraph, and `fragment` is then its content, to insert into the current line. |
| `PASTE.asUrl(text)` | The address for a clipboard that is exactly one web address (`http`, `https`, `mailto`, `tel`, or `www.…`), otherwise `null`. |
| `PASTE.mdLink(label, url)` | A Markdown link whose label and address cannot break out of the brackets (`[` `]` are escaped, spaces and parentheses in the address are encoded). |

What is kept and what is dropped:

- **Kept:** headings, paragraphs, bold / italic / underline / strike (as tags, or as styles such as Google Docs' `font-weight:700`), highlights, inline code, links, nested lists, checklists (GitHub's checkboxes and this editor's own), code blocks with their language, quotes, tables (the first row becomes the header; alignment is kept), horizontal rules, images.
- **Dropped:** scripts, styles, frames, forms, svg, media, comments, hidden elements, every `class`, `id`, `style` and event attribute, fonts, sizes and colours. Links that are not `http`, `https`, `mailto` or `tel` (so no `javascript:` links) or that only point inside the page (`#section`, citation markers like `[1]`) lose the link and keep their text. Images are kept only for `http(s)` addresses and small embedded pictures; tracking pixels are dropped. Spaces are moved out of bold, italic and links, and non-breaking spaces become spaces.
- **Not formatting, so pasted as plain text:** text copied from a code editor or terminal (the HTML only carries colours and fonts). A one-cell table is treated as text too.

How it behaves:

- **Rich view** inserts the cleaned HTML with the browser's own insert, so `Ctrl + Z` undoes it; a phrase goes into the current line and a block starts new blocks. **Markdown and Split** insert the Markdown at the cursor with a blank line around a block; a paste over about 24,000 characters skips the browser's undo (which would take seconds) and the toast's **Undo** restores a snapshot instead.
- **A web address over selected text:** Rich makes a link; the Markdown box writes `[selected text](address)`. It needs a selection on a single line, and only the schemes above (a `javascript:` address is pasted as ordinary text). Without a selection the address is pasted as text.
- **Plain text wins** inside a code block (a fenced block in the Markdown box), with `Ctrl + Shift + V` (used up by that one paste), and when Smart paste is off.
- **Limits.** `MD.fromHtml` removes zero-width spaces when it writes Markdown (a test in `tests/cases.js` pins that), so Khmer word-break marks survive in Rich view but not in the Markdown view. Word's list paragraphs (`MsoListParagraph`) arrive as ordinary paragraphs, not lists. Images are linked, not downloaded, so they disappear if the page removes them. A page over 2 MB is pasted as plain text. Pictures on the clipboard (screenshots) are not pasted.

**Round-trip rule:** `toHtml` and `fromHtml` are a pair. Text that comes out of `fromHtml` must go back through `toHtml` and out of `fromHtml` unchanged. `tests/cases.js` holds canonical Markdown, editor HTML and hostile input; run `node tests/run.mjs` (needs Playwright) or open `tests/roundtrip.html` in a browser. Change one direction, run the tests.

#### Undoing a section move
In Markdown and Split the move is one edit made with `execCommand`, so the textarea's own undo reverts it in a single step. In Rich and Read the editor's blocks are moved directly, which the browser's undo cannot see, so the move keeps a snapshot of the note; **Undo** in the toast, Back and `Ctrl+Z` restore it, but only while nothing else has been typed (after that, normal undo applies and the snapshot is dropped). There is no Redo for a snapshot undo; drag the section again.

## Permissions and privacy

| Permission | Used for |
| --- | --- |
| `storage`, `unlimitedStorage` | Saving notes and settings |
| `sidePanel` | Showing the notepad in Chrome's side panel |
| `contextMenus` | Right-click actions: open the side panel, open as full page, save selected text |
| `activeTab`, `scripting` | Read the selection (with its formatting) from the tab you right-clicked in, only at the moment you choose **Save selection** |

- No host permissions, no remote code, no analytics, no network requests.
- Fonts and icons are bundled, so the extension works offline.
- Notes are never sent anywhere by the extension.

## Theming

Flynn Notes follows `SOFT-GLASS-DESIGN-SYSTEM.md` (Ember + Stitch). Colors live only in `css/theme.css` (Ember) and `css/skin-stitch.css` (Stitch) as `light-dark()` design tokens. Application CSS must use `var(--token)` and never hard-coded colors.

- Switch skin with `data-skin="stitch"` on `<html>`; leave it off for Ember.
- Switch accent with `data-accent="terracotta | blue | lavender | teal"` (terracotta is Ink under Stitch).
- Switch mode with `data-theme="light | dark"`; leave it off to follow the system (**Auto**).
- White text sits on `--accent-fill` (Ember) or `--accent` with `--on-accent` (Stitch), never on a raw light accent.
- Stitch background: `data-bg="dots | grid | rects | cubes | hex | crosses | lines | none"`, `--dot-size` (12 to 64 px), `data-bg-strength="soft | normal | bold"` and `data-bg-spot="on | off"` on `<html>`. Each pattern is one `[data-bg="x"]` rule in `skin-stitch.css` (an SVG mask shape painted with `--bg-ink`). To add one, add that rule, its key to `BGS` in `shared.js` and `BG_LIST` in `options.js`, and to the `sg-early.js` allow-list if needed. Draw lines with `vector-effect="non-scaling-stroke"` so they stay 1 px at every size.
- Preferences are saved in `chrome.storage.local` (`prefs.skin`, `prefs.accent`, `prefs.theme`, `prefs.bg`, `prefs.bgSize`, `prefs.bgStrength`, `prefs.bgSpot`). `shared.js` also mirrors them to `localStorage["sg-appearance"]`, and `js/sg-early.js` reads that mirror in `<head>` so the first paint has the right look. It is an external file because Manifest V3 forbids inline scripts.
- To add an accent, copy any accent block in `theme.css` (Ember) **and** in `skin-stitch.css` (Stitch, including its `data-accent-preview` block) and change the values.
- Anime Night keeps its own palette in `premium.css`. It ignores the skin and accent, and `shared.js` removes `data-skin` while it is active.
- The print sheet is always Ember and light, and never writes the saved look.

## Code style

The project has no linter or formatter configured. Follow the existing conventions:

**General**
- 2-space indentation, semicolons, `const` by default, `let` only when reassigned, no `var`.
- Plain browser JavaScript (ES2020+). No frameworks, no bundler, no `npm` dependencies.
- Small arrow-function helpers for one-liners, `async` / `await` instead of promise chains.
- Keep shared logic in `shared.js`; keep page logic in that page's script.
- Comment *why*, not *what*. Short header comments at the top of a file or section are welcome.

**JavaScript**
- Double quotes in `app.js` and `options.js`; single quotes in `background.js` and `shared.js`. Keep a file consistent with itself.
- Use `chrome.*` APIs with `await`. Wrap calls that may fail on older Chrome versions in `.catch(() => {})` or a feature check, as in `chrome.sidePanel.close`.
- Never use `innerHTML` with unescaped text. Use the existing `esc()` helper in `background.js` or `textContent`.
- Save through the shared `flush()` before doing anything that closes the page.

**CSS**
- Use tokens from `theme.css` (`var(--surface)`, `var(--text)`, `var(--accent)`), never raw hex values.
- Page rules go in the page's own stylesheet; cross-page rules go in `base.css`.
- Respect the Animation setting and `prefers-reduced-motion`; add motion through `sg-motion.css`.
- Keep a visible focus ring and support forced-colors (see `polish.css`).

**HTML**
- Semantic elements and `aria-label` / `title` on icon-only buttons.
- Paths in `pages/*.html` are relative to the page, so they start with `../`.

**Naming**
- Files: lowercase, kebab-case (`sg-motion.js`).
- DOM ids: camelCase (`#saveBtn`, `#tabBtn`). CSS classes: short, lowercase (`.act`, `.ib`).
- Storage keys: lowercase, with a `prefix:` for collections (`note:<id>`).

## Development workflow

1. Edit files in place. There is nothing to compile.
2. Reload the extension at `chrome://extensions`.
3. Reopen the side panel or tab to see changes.
4. Debug the side panel or full page: right-click → **Inspect**. Debug the service worker: click **service worker** on the extension card.
5. Check script syntax quickly:

   ```bash
   for f in js/*.js; do node --check "$f"; done
   node -e "JSON.parse(require('fs').readFileSync('manifest.json'))"
   ```

### Pre-release checklist

- [ ] Version bumped in `manifest.json` **and** the README header and badge
- [ ] Changelog entry added
- [ ] Every path in `manifest.json` and `pages/*.html` resolves
- [ ] Side panel, full page, Settings and print view all open
- [ ] New note, save, undo / redo, import and export all work
- [ ] `tests/roundtrip.html` shows all tests passing
- [ ] Rich, Markdown, Split and Read all open, edits in Markdown are saved, and the outline jumps to a heading
- [ ] In every view, dragging a heading in the outline moves its section (sub-headings along), the note saves, and Undo puts it back; `Alt + ↑` / `Alt + ↓` work; a Trash note shows no grips
- [ ] Smart paste: copy a web page section and a Google Docs snippet into Rich and into the Markdown box (clean headings, bold, links, lists, table; no fonts or colours); a URL over selected text makes a link; `Ctrl + Shift + V` and a code block paste plain; `Ctrl + Z` undoes a paste
- [ ] `Ctrl + F` finds in Rich, Markdown, Split and Read (matches painted, count right, the three options work); `Ctrl + H` replaces one and all, with `$1` in regex mode; Undo restores a Replace all; Read and Trash notes cannot replace
- [ ] Light, dark, Auto and Anime Night themes checked, in both Ember and Stitch, with all 4 accents
- [ ] Stitch: every background pattern checked at 12, 24 and 64 px in light and dark; pattern None and spotlight Off work
- [ ] Notes survive a reload of the extension

## Contributing

1. Fork the repository and create a branch (`feature/short-description`).
2. Keep changes focused; one feature or fix per pull request.
3. Follow the [code style](#code-style) above.
4. Test manually using the pre-release checklist.
5. Describe what changed and why in the pull request, with a screenshot for any visual change.

Commit messages use a short imperative summary, for example `Add full-page button to the action bar`.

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

## Tech stack and credits

- HTML, CSS and JavaScript (no framework)
- Chrome Extensions Manifest V3: Side Panel, Storage, Context Menus, Commands APIs
- File System Access API for the optional save folder
- [Font Awesome Free](https://fontawesome.com) 7.3.1 (icons: CC BY 4.0, fonts: SIL OFL 1.1, code: MIT)
- Fonts bundled locally: Plus Jakarta Sans, Roboto, Open Sans, Battambang (for Khmer)

## License

No license file is currently included. Unless a license is added to this repository, all rights remain with the copyright holder. Add a `LICENSE` file before sharing or publishing the project, and update this section to match.

## Changelog

### 2.16.0

- **Smart paste.** Pasting from a web page, Google Docs, Word, a spreadsheet or another Flynn note keeps headings, bold, italic, underline, strike, links, lists, checklists, code blocks (with their language), tables, quotes and images, and drops fonts, colours, scripts and everything else; in the Markdown and Split views it arrives as Markdown. A web address pasted over selected text makes a link. Text from a code editor or terminal still pastes as plain text with its exact spacing; inside a code block, and with `Ctrl + Shift + V`, paste is always plain. New setting: **Settings > Smart paste** (on by default). Before this version every paste was plain text.
- Pasted HTML is untrusted: it is rebuilt from scratch rather than filtered, so only editor tags and attributes, and only `http(s)`, `mailto` and `tel` links, can come out. 19 hostile inputs are in the tests.
- Find now matches a non-breaking space with a normal space in Rich and Read (Chrome inserts these when you type or paste next to a space).
- New `js/paste.js` (`PASTE`).
- **Tests:** 69 new cases in `tests/` (238 in all): 39 realistic clipboards (Chrome, Google Docs, GitHub, Wikipedia, spreadsheets, VS Code, Word) with their cleaned HTML and Markdown checked by hand, address detection, a safety check that nothing but editor markup comes out of hostile input, idempotence, and the engine round trip of every result.

### 2.15.0

- **Find and replace** in every view (`Ctrl + F`, `Ctrl + H`, or the magnifier button): match case, whole word (any script, Khmer included) and regular expressions with `$1`, `$&` and `$<name>`; all matches painted, current match in orange, match count, previous / next, Replace and Replace all. Options are remembered. Matches can cross inline formatting in Rich view. Replace is off in Read and for notes in the Trash.
- **Undo for Replace all:** one native step in the Markdown box (with Redo); a snapshot with an **Undo** toast in Rich and for very large edits (the Back button and `Ctrl+Z` use it too).
- **Large notes:** edits over about 24,000 characters in the Markdown box no longer go through `execCommand`, which took 2.6 s for 100 KB and 24 s for 300 KB; they are written directly and undone from a snapshot. This also speeds up moving a section in a big note.
- New `js/find.js` (`FIND`), and shortcuts `Find in note` and `Find and replace`, which can be changed in Settings like the others.
- **Tests:** 47 new cases in `tests/` (169 in all): table-driven matches and replacements (case, whole word with accents and Khmer, regex, errors), `$`-expansion checked against `String.replace` in 375 combinations, and the editor path (matches across formatting, never across paragraphs, replace agrees with a plain string replace).

### 2.14.0

- **Reorder sections from the outline.** Drag a heading in the outline to move its whole section, sub-headings included, with a drop line showing where it lands. `Alt + ↑` / `Alt + ↓` swap a section with its neighbour from the keyboard. Works in Rich, Markdown, Split and Read.
- **Safe moves.** Footnote definitions at the end of a note stay at the end; headings inside a quote stay with their quote; text before the first heading stays on top; notes in the Trash cannot be reordered; dropping a section into itself or where it already is does nothing.
- **Undo for a move.** The toast has an **Undo** button, and Back and `Ctrl+Z` undo the move too (one step in the Markdown box; a snapshot in Rich and Read, kept until you type).
- Toasts can now carry an action button.
- `MD.outline` marks quoted headings; new `MD.moveSection`, `MD.moveSectionDom`, `MD.canMove`, `MD.sectionEnd` and `MD.siblingTarget`.
- **Tests:** 36 new cases in `tests/` (122 in all): table-driven moves and refusals, a sweep of every legal move of a messy note (no line lost, footnotes stay last), the editor path, and text and editor moves agreeing.

### 2.13.0

- **Markdown becomes a real view of every note.** A new switch under the Back / Next / Save bar shows the note as **Rich**, **Markdown** (source), **Split** (source and live preview, synced scrolling) or **Read**. Switching never changes the note; only typing in Markdown rebuilds it, and it is rebuilt before every save, draft and export.
- **New Markdown toolbar** in the Markdown and Split views, plus list continuation on `Enter`, `Tab` / `Shift+Tab` indent, and `Ctrl+B` / `Ctrl+I` / `Ctrl+K` / `Ctrl+Shift+X`.
- **Reader mode** with a title block, reading time, adjustable text size, line spacing, width and font, clickable task boxes, code Copy buttons and footnote jumps.
- **Outline** of the note's headings in every view, with the current section marked and click-to-jump.
- **New Markdown engine** (`js/markdown.js`) replaces the old converters. Headings 1 to 6 (they used to collapse to two levels), nested lists, nested quotes, tables with alignment, images, footnotes, `==highlight==`, `<u>`, `<sub>`, `<sup>`, `<kbd>`, setext headings, autolinks, task lists and coloured text now round-trip. Text characters that Markdown would read as formatting are escaped on export, and code blocks keep blank lines (export used to collapse them).
- **Front matter** `tags` are imported and exported, and unknown keys such as `aliases` are kept and written back.
- **Heading 3** button and `Ctrl+Alt+3`, `###` + Space makes a Heading 3, and Heading 4 to 6 display properly.
- **Copy as Markdown** in the note menu. New shortcuts `Ctrl+Alt+M` (switch view) and `Ctrl+Alt+O` (outline), both changeable in Settings → Shortcuts.
- **Round-trip tests** in `tests/` (86 cases: canonical Markdown, editor HTML, hostile input, front matter, outline, speed).

### 2.12.0

- **New Background settings (Stitch).** Settings → Appearance has a **Background** card with eight patterns (Dots, Grid, Rectangles, Cubes, Hexagons, Crosses, Diagonal, None), a **Size** slider (12 to 64 px), a **Strength** control (Soft, Normal, Bold) and a **Cursor spotlight** switch. Changes apply instantly to the side panel and the full page, survive a restart and are included in **Reset appearance**.
- The saved pattern applies before the first paint (`sg-early.js`), so the panel never flashes the old dots.
- Under Ember the card offers a **Switch to Stitch** button. Anime Night is unchanged.
- Patterns are SVG masks painted with design tokens, so they follow light, dark and Auto automatically. Print still hides them.

### 2.11.0

- **Soft Glass design system update.** Flynn Notes now follows the two-skin system: **Ember** (the existing look) and the new **Stitch** skin, a cool grey canvas with a dot grid that follows the cursor, a white writing panel, flat ink buttons, pill shapes and neutral shadows.
- **Settings → Appearance** has a new **Style** card (Ember / Stitch), an **Auto** theme that follows the system, **Ink** as the Stitch name for the default accent, and a **Reset appearance** button. Changes apply instantly.
- **Saved look applies before the first paint** (`sg-early.js`), so the panel no longer flashes the wrong theme or skin when it opens.
- **Contrast fix.** Primary buttons, the dirty Save button and selected tiles now use the darker `--accent-fill` family under Ember, so white text reaches 4.5:1. The accent text colors were adjusted for the same reason.
- Theme tokens now match the design-system contract: `--accent-fill*`, `--on-accent`, `--ok-fill`, `--on-ok`, fixed-color tokens (`--knob`, `--gloss`, `--sheen`, ...), shape tokens and the motion tokens (`--ease`, `--t-state`, `--t-enter`, `--t-collapse`, `--t-progress`). `--spring` still works.
- Anime Night is unchanged. It ignores the skin and accent.
- The print sheet is always Ember and light, and printing never changes your saved look.

### 2.10.0

- **Clips no longer sit in a quote bar.** Each clip starts with a small chip (scissors icon, "Web clip", the page link and the time) and ends with an "End of web clip" chip, so you can see where it begins and ends without changing how the text looks.
- **Web clips keep the original formatting**, as if you had copied and pasted. Headings, bold, italic, underline, strike, coloured text, highlights, links, bullet / numbered lists (with the right start number), checklists, tables, images, inline code and code blocks (with language) are all kept; before, a clip was flattened to plain text.
- Clips are rebuilt from a short list of safe tags, never copied as raw page HTML, so scripts and tracking attributes cannot get into a note. Font family and size are not copied: the clip uses your Flynn Notes font. Plain black, white and grey text follows your note theme, while real colours (red, blue...) are kept.
- Code boxes on sites such as ChatGPT (drawn as a styled `<code>` rather than a real `<pre>`) now clip as proper code blocks with every line break, and the box's label (for example "Python") sets the block's language instead of showing up as a stray line.
- Inline code is recognised by its monospace font, so it is kept as inline code even when a site does not use a `<code>` tag for it.
- The page link in the "Web clip" start chip opens with a normal click (other links still use Ctrl/Cmd + click).
- Small emoji pictures become real emoji text, and buttons and hidden parts of the page (for example "Copy" buttons) are left out.
- Pages that block scripts (such as `chrome://` pages, the PDF viewer and text boxes) still clip as plain text.
- The editor now shows tables, images, small headings and inline code properly; Markdown export writes inline code, `###` headings, images and tables.
- New permission: `scripting` (used only when you choose **Save selection to Flynn Notes**).

### 2.9.0

- **Code blocks now have a header.** Every code block shows a bar at the top: the language on the left (click it to change it: text, md, js, ts, py, c, cpp, cs, java, go, rs, php, sql, json, yaml, html, css, bash) and **Copy** and **Download** on the right. Download saves the block as `code.<ext>` (for example `code.py`). The header is drawn above the editor, so it is never saved into the note. The header uses a thin `</>` icon and follows the light, dark and Anime Night themes. The language also shows as a small label in the print view.
- Type ```` ```js ```` and press Space to start a code block in that language (a bare ```` ``` ```` + Space gives a plain code block).
- Markdown export writes the language on the fence (```` ```js ````) and import reads it back, so languages survive a round trip.
- **Tab** inside a code block inserts two spaces instead of moving focus.
- **Copy** puts both plain text and a `<pre><code>` version on the clipboard, so rich inputs (such as a chat box) paste it as a code block and plain fields get clean text.
- Copy, Download and Markdown export keep every line break of a code block, the same as selecting and copying by hand.

### 2.8.0

- Added **Open as full page**: a button at the right end of the Back / Next / Save bar, the `Alt + Shift + F` shortcut, and an "Open Flynn Notes as full page" right-click item.
- Opening the full page saves the current note and closes the side panel (on Chrome versions that support it). The button inside the full page does not close it.
- Reorganized the project into `pages/`, `js/` and `css/` folders, with all paths updated.
- Rewrote the README with badges, architecture, storage, code style and contributing guides.

### 2.7.0

- Added the **Soft Glass Motion** kit (`sg-motion.css` / `sg-motion.js`).
- Save button: ring spinner while saving, ring pulse and popping icon when saved; labels slide when they change ("Save" ↔ "Saved"). The footer status text slides in too.
- Import button shows a spinner while files are importing.
- Settings: Animation, Font style and Saving are gliding segmented controls, and the "Save after N minutes" row opens and closes smoothly.
- The Animation setting rules everything: **Lively** plays all motion, **Subtle** keeps quick fades and state changes, **Off** removes movement (loading spinners stay visible).

### 2.6.0

- New **Soft Glass** theme (`theme.css`): warm ivory in light mode, warm charcoal in dark mode, brown-tinted layered shadows, frosted-glass bars and menus, and Plus Jakarta Sans for the interface (Khmer falls back to Battambang).
- New **Accent** picker in Settings → Appearance: terracotta (default), blue, lavender or teal.
- All colors in the app CSS now come from theme tokens, so light / dark and every accent stay consistent. Anime Night keeps its own palette.
- The Light and Dark tiles in Settings preview the real theme colors.

### 2.5.0

- Cleaner look: the formatting toolbar is a flat strip under the header, Back / Next are quiet buttons and Save is the single highlighted action.
- Easier-to-read footer: plain "words · chars · min read" text, one colored status icon, and "Edited" text hides in narrow panels.
- Notes list: the selected note uses a calm tinted highlight; hover no longer moves cards.
- Buttons and menus no longer jump on hover; popovers open without the bounce.
- One consistent keyboard focus ring, plus high-contrast and forced-colors support.
- Shorter empty-notebooks hint.

### 2.4.5

- Fixed a file-name clash on Windows and macOS: changing only the capitalization of a title (`note` → `Note`) no longer creates `Note (2).md`.
- Removed an unused leftover page (`popup.html`) and a duplicated list-marker rule.
- README corrections: notes are organized in notebooks (not folders), and the Anime Night description matches the code.

### 2.4.4

- Markdown files are named exactly like the note (for example `Shopping list.md`) instead of ending in an `[xxxx]` ID tag, both for "Download as Markdown" and in the save folder. Notes with the same title get `Title (2).md`, and existing files are renamed the next time the note is saved.
- Fixed the "No highlight" / "Default text color" button in the color picker so it spans the full width above the 6 × 2 grid.
- Fixed bullets and numbers not following the text when the first words of a list item are bold, italic, colored or a different size or font.
- Menus, pickers and the notes drawer use a 97% opaque background so note text no longer shows through.

### 2.4.3

- Fixed notebooks not being created as subfolders in the save folder: new notebooks (even empty ones) get a folder immediately, notes are saved inside their notebook folder, and renaming, moving or deleting a notebook updates the folders.

### 2.4.2

- Fixed the highlight and text-color pickers opening partly off-screen in narrow panels; they now center under their button and stay inside the panel (opening upward if there is no room below).
- Tidied the picker layout: a clearly labeled "No highlight" / "Default text color" button on top and a neat 6 × 2 grid of colors, instead of a lone extra swatch on a third row.
- Menus and pickers are now nearly opaque so note text no longer shows through them.

### 2.4.1

- Fixed the formatting toolbar overflowing in narrow side panels (the "A+" button was cut off and the last buttons wrapped onto an extra row).
- Added a compact toolbar layout for small widths: smaller controls, a font selector that shrinks to fit, and buttons that pack into two tidy rows down to about 300px wide.
- Long note titles now end with an ellipsis instead of being cut off.

### 2.4.0

- New premium visual design across the side panel and settings: gradient accents, frosted-glass drawer, toolbar and menus, softly moving ambient light, refined typography and spacing.
- Note cards, notebooks and navigation have gradient outlines, glows and springy hover motion; the New note button gets a gloss sweep and the Save button pulses while there are unsaved changes.
- Anime Night is now more immersive: falling sakura petals, a drifting aurora, a shooting star, glowing links and favorites, and a gradient brand mark.
- Settings page redesigned with glass cards, hairline gradient borders and a gradient navigation highlight.
- All motion follows the Animation setting: **Lively** shows everything, **Subtle** keeps quick fades, **Off** disables it, and your system's "reduce motion" setting is respected.
- Fixed the right-click "Move to notebook…" menu closing before you could pick a notebook.

### 2.3.1

- Fixed notes with the same title overwriting each other's Markdown file in the save folder; they now get `Title (2).md`, and no note's file is deleted by another.
- Fixed web clips being lost when the clip note was open in the panel; changes made elsewhere now appear and are no longer overwritten.
- Fixed the settings page exporting an out-of-date backup; it now reads the latest notes, and the note count stays current.
- Fixed Quote, Code and Horizontal line formatting (block formatting was applied twice, and a line could be inserted after the wrong divider).
- Markdown import no longer breaks links containing underscores; Markdown export keeps links with spaces or brackets valid.
- Deleting a notebook from the right-click menu no longer jumps away from the notebook you are viewing.
- Importing a backup no longer carries over folder paths from another computer.

### 2.3.0

- Fixed highlight and text color: choosing "no color" no longer leaves black text, and highlighted text is always readable (including in dark themes).
- Numbered and bulleted lists now follow the text: bold, italic, color and size of the first words carry over to the number or bullet.
- Numbered lists work more like Word: nested levels use 1. / a. / i., typing `3.` + Space starts a list at 3, and a Numbering box lets you set the start number, restart at 1, or continue from the list above.
- Fixed H1 / H2 leaving oversized text behind when applied or removed.
- Added Back (undo), Next (redo) and Save buttons, and `Ctrl + S`.
- Added a saving setting: instantly, after N minutes of writing, or manual only, with draft recovery.
- Added notebooks (spaces for notes), a "Move to notebook" menu and notebook subfolders in the save folder.

### 2.2.0

- Added importing `.md`, `.markdown`, and `.txt` files as notes, including drag-and-drop import.
- Added A4 print layout and PDF export through the browser print dialog.
- Added editor color customization with a live preview.
- Added font-size increase and decrease controls and keyboard shortcuts.
- Added toolbar hide/show and pin/unpin controls.
- Added Lively, Subtle, and Off animation settings.
- Removed tags.

### 2.1

- Improved font and font-size controls to reflect the current selection, including mixed formatting and an empty caret.
- Redesigned the full-screen Settings page with a live preview.
