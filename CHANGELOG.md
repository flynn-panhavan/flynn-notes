# Changelog

All notable changes to Flynn Notes, newest first. Paths in older entries are the ones used at that version (before 2.19.0 the extension sat in the project root).

### 2.29.0
- Notebooks: the sidebar list is now one switcher row that opens a searchable list, so notes get the space. Notebooks can be pinned to the top, and each has a menu to rename, pin or delete.

### 2.28.0
- Safety: notes coming from a JSON backup or cloud sync are cleaned before they are shown, edited or printed, and imported IDs are checked. Extension pages can no longer submit forms elsewhere or embed frames.

### 2.27.0
- Pop-up menus (more menu, right-click menu, notebook list, colour picker, outline and reader settings) now match the dropdowns. Trash is shown in red and the current notebook is highlighted.

### 2.26.0
- Every dropdown (font, font size, code language, reader font, auto-save interval, print margins) now uses the Soft Glass list: rounded floating menu, tick on the current choice, keyboard and type-ahead support.

### 2.25.1

- Balanced Cloud sync layout with no empty column.

### 2.25.0

- Storage page: summary numbers and a full-width Cloud sync layout.
- New Database usage card: data size, note and notebook counts, share of the free 1 GB and largest notes.

### 2.24.1

- Cleaner Cloud sync card: detail rows, security section and database rules panel.
- Fixed: the Security block was pushed to the middle of the card.

### 2.24.0

- Redesigned Cloud sync card with status, last sync time and a security check.
- Network access limited to Google and Firebase addresses; stricter cleaning of synced links; disconnect asks to confirm.

### 2.23.1

- Cloud sync card shows your UID, database address and the matching rules when access is denied.
- Fixed: two syncs in the same millisecond could hide a change from another device.

### 2.23.0

- **Cloud sync (optional).** Settings → Storage: connect your own Firebase Realtime Database. Off until you connect.

### 2.22.0

- **New icon.** The toolbar/extension icon and the browser-tab icon are now the teal feather logo used inside the app (16, 32, 48 and 128 px), replacing the generic blue document icon. The side panel, settings and print pages declare it as their tab icon.

- **Leave a code block.** Every code block now keeps an ordinary paragraph after it, so you can always type normal text below it. Press **Enter on an empty last line** (Enter twice), **Ctrl/Cmd + Enter**, or **Arrow Down** at the end of the block to step out. Enter inside the block still adds lines as before.

### 2.21.0

- **Hide the sidebar.** On a wide panel or the full-page tab, the **double-arrow** button in the note header or **Alt + B** collapses the notes sidebar so the editor uses the full width. The same button (or Alt + B again) brings it back, and Search (Ctrl + K style shortcut) reopens it too. The choice is remembered. The note now uses the full width of the panel (it used to stop at 780 px) with a small side margin. The sidebar is also wider (360 px), and the import icon is now a labelled **Open file** button at the bottom (opens or imports `.md` / `.txt` files). In a narrow panel the sidebar is still a slide-over, as before. The shortcut can be changed in Settings.

- **README-style HTML in Read and Split.** Notes that use GitHub profile HTML (`<div align="center">`, `<img>`, `<a>`, `<h3>`, `<br>`, tables, `<details>`) now draw as a page in the Read and Split previews instead of showing the tags as text. Only a safe list of tags and attributes is drawn (http(s) and relative links and images, `align`, `width`, `height`, `alt`, `title`); scripts, styles, event handlers and `javascript:` links are dropped. The note text is never changed, and Rich and Markdown still treat the tags as plain text (`MD.toPreviewHtml`).

- **Line numbers in Markdown.** The Markdown and Split views show a number beside every line. A line that wraps keeps one number, and the numbers scroll with the text. Rich and Read are unchanged. Turn it off in the **⋯** menu (Line numbers) or Settings → Editor.

- **No more `\<div>` after Rich → Markdown.** Text such as `<div align="center">` or `<img ...>` that went through Rich used to come back in Markdown as `\<div ...>`. Only the tags the editor itself reads (`<u>`, `<mark>`, `<sub>`, `<sup>`, `<kbd>`, `<span>`, `<br>`, autolinks) are escaped now; other HTML stays as typed. Tests: 262 cases.

### 2.20.0

- **Two-way folder sync.** Saving already wrote every note to the chosen folder; now the folder is read back too. A `.md` or `.markdown` file you add, edit or delete outside Flynn (File Explorer, VS Code, Obsidian, a sync app) is picked up when Flynn opens, when the panel is focused or shown again, and every 15 seconds while it is visible. A new file becomes a note (a subfolder becomes a notebook, one level deep; hidden folders such as `.git` and `.obsidian` are skipped), an edited file updates its note, and a deleted file moves its note to the Trash, so nothing is ever erased by a read. Files are never rewritten just because they were read; a file only changes when you edit that note in Flynn.
- **Nothing is lost in a clash.** A note you are typing in is never replaced under the cursor. If you save over a file that was edited outside since Flynn last touched it, the outside version is kept as its own note called "… (folder copy)". When the folder is paused (Chrome asks for permission again after a restart), saves are remembered and written once access is back, and a note you delete in that time is deleted from the folder later instead of coming back. If most of the files vanish at once (an unplugged drive, the wrong folder), Flynn writes them back instead of trashing the notes.
- **Settings > Storage:** new **Two-way sync** switch (on by default) and a **Sync now** button. Choosing a folder reads what is already in it first and does not rewrite those files. Choosing the same folder again keeps every link; a different folder starts clean.
- **Load the project folder itself.** `manifest.json` is now in the project root, so at `chrome://extensions` > **Load unpacked** you select the `flynn-notes` folder. The extension files stay in `src/`. `npm run package` still builds the store ZIP.
- Notes gain `fmtime` (the file's modified time when Flynn last wrote or read it) and `fpending` (waiting to be written); the storage gains `fsTomb`. All three are internal, and backups leave them out.
- **Tests:** `tests/sync.html` (20 cases, run by `node tests/run.mjs` against a real directory handle): new, edited, deleted and touched files, notebooks, hidden and deeper folders, Khmer and accented names, the clash copy, paused access, mass deletion, re-linking, and two reads at once. 280 cases in all.

### 2.19.0

- **Project restructure.** The extension now lives in `src/` and is organised by page and role instead of by file type: `sidepanel/`, `options/`, `print/`, `background/`, `shared/` (logic and base styles used by several pages), `theme/` (tokens, skins, motion; contains the Soft Glass kit) and `assets/` (icons, fonts, vendor). **Load the `src` folder** at `chrome://extensions`, not the project root.
- Renamed `app.js` to `sidepanel/sidepanel.js` and `app.css` to `sidepanel/sidepanel.css`. Nothing else was renamed.
- Added `package.json`, `scripts/check.mjs` (syntax, path and version checks), `scripts/package.mjs` (builds the Chrome Web Store zip from `src/` with no dependencies) and `.gitignore`.
- The README was split: `docs/ARCHITECTURE.md`, `docs/MARKDOWN-ENGINE.md`, `docs/THEMING.md`, `docs/DEVELOPMENT.md`, and this changelog.
- No behaviour change. Settings and notes are untouched.

### 2.18.0

- **Markdown text pasted into Rich is formatted.** Text copied from a chat answer with its Copy button (or a README) is Markdown in the clipboard's plain text, so it used to paste as `**bold**` and `##` characters. `PASTE.looksLikeMarkdown` now recognises it (a code fence pair, a table, two headings, two list lines, two inline marks, or a heading with a list, quote or mark) and Rich shows headings, lists, bold, links, tables and code. Shell comments, a few lines of code and ordinary sentences stay plain. The Markdown box keeps the text as it is. `Ctrl + Shift + V` still pastes plain.
- **Copy as Markdown.** Copy and Cut from Rich, Read and Split put Markdown on the clipboard as plain text and the HTML beside it, so a chat box, Slack or GitHub shows the formatting, and another Flynn note still gets the HTML. Plain words and anything inside a code block copy the browser's own way. New switch in **Settings → Editor → Copy as Markdown** (on by default).
- **Tests:** 22 new cases (260 in all): which texts count as Markdown, the conversion, and that script tags, `javascript:` links and event handlers do not get through.

### 2.17.0

- **Soft Glass kit.** The look now comes from the Soft Glass kit in `soft-glass/` (tokens, accents, fonts, toasts, dialogs). `css/theme.css` shrank to a small bridge. The default accent for new installs is **teal**; saved settings keep their accent. The style is called **Soft Glass** in Settings (the saved value is still `ember`). Stitch stays as the alternate skin.
- **Kit toasts** replace the old toast bubble; an **Undo** toast stays until it times out.
- **Kit confirm dialogs** replace the browser's `confirm()` for deleting a note forever and deleting a notebook, and are new for Reset appearance, Reset colors, Reset all shortcuts and Disconnect folder. Cancel has focus.
- New `js/sg-sync.js` keeps the saved theme, accent and motion when the kit starts. The first-paint mirror now also stores motion.
- Removed the duplicate Plus Jakarta Sans font files (the kit loads that family).
- Not changed: rename prompts still use the browser's `prompt()` (the kit has no text-input dialog).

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
