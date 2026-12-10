# Development

## Code style

The project has no linter or formatter configured. Follow the existing conventions:

**General**
- 2-space indentation, semicolons, `const` by default, `let` only when reassigned, no `var`.
- Plain browser JavaScript (ES2020+). No frameworks, no bundler, no runtime dependencies. `package.json` only holds dev tooling (the tests use Playwright).
- Small arrow-function helpers for one-liners, `async` / `await` instead of promise chains.
- Keep shared logic in `src/shared/js/shared.js`; keep page logic in that page's script.
- A file used by one page lives in that page's folder (`src/sidepanel/`). A file used by several pages goes in `src/shared/` (logic, base styles) or `src/theme/` (the look and motion). New folders only when a new page or feature needs one.
- Comment *why*, not *what*. Short header comments at the top of a file or section are welcome.

**JavaScript**
- Double quotes in `sidepanel.js` and `options.js`; single quotes in `background.js` and `shared.js`. Keep a file consistent with itself.
- Use `chrome.*` APIs with `await`. Wrap calls that may fail on older Chrome versions in `.catch(() => {})` or a feature check, as in `chrome.sidePanel.close`.
- Never use `innerHTML` with unescaped text. Use the existing `esc()` helper in `background.js` or `textContent`.
- Save through the shared `flush()` before doing anything that closes the page.

**CSS**
- Use tokens from the Soft Glass kit, `src/theme/soft-glass/soft-glass.css` (`var(--surface)`, `var(--text)`, `var(--accent)`), never raw hex values.
- Page rules go in the page's own stylesheet; cross-page rules go in `src/shared/css/base.css`.
- Respect the Animation setting and `prefers-reduced-motion`; add motion through `src/theme/sg-motion.css`.
- Keep a visible focus ring and support forced-colors (see `src/shared/css/polish.css`).

**HTML**
- Semantic elements and `aria-label` / `title` on icon-only buttons.
- Paths in a page's HTML are relative to that page: a file in its own folder is just `sidepanel.css`, a shared one is `../shared/css/base.css`.

**Naming**
- Files: lowercase, kebab-case (`sg-motion.js`).
- DOM ids: camelCase (`#saveBtn`, `#tabBtn`). CSS classes: short, lowercase (`.act`, `.ib`).
- Storage keys: lowercase, with a `prefix:` for collections (`note:<id>`).

## Development workflow

1. Edit files in `src/`. There is nothing to compile.
2. Load the project folder (the one with `manifest.json`) unpacked at `chrome://extensions` (Developer mode → **Load unpacked**), then click the reload icon after each change. If you run `npm install` for the tests and Chrome complains about a name starting with `_`, delete `node_modules` first.
3. Reopen the side panel or tab to see changes.
4. Debug the side panel or full page: right-click → **Inspect**. Debug the service worker: click **service worker** on the extension card.
5. Run the checks:

   ```bash
   npm run check     # scripts parse, manifest and every page path resolve, version is the same everywhere
   npm test          # Markdown, paste, find and folder sync tests in headless Chromium (needs: npm install, then npx playwright install chromium)
   npm run package   # dist/flynn-notes-<version>.zip, ready for the Chrome Web Store
   ```

   `npm run check` and `npm run package` need only Node. Only the tests need Playwright.

### Pre-release checklist

- [ ] Version bumped in `manifest.json`, `package.json` **and** the README badge and "Current version" row
- [ ] Changelog entry added at the top of `CHANGELOG.md`
- [ ] `npm run check` passes (paths, syntax and versions)
- [ ] `npm test` passes (or open `tests/roundtrip.html` and see every test passing)
- [ ] Side panel, full page, Settings and print view all open
- [ ] New note, save, undo / redo, import and export all work
- [ ] Rich, Markdown, Split and Read all open, edits in Markdown are saved, and the outline jumps to a heading
- [ ] In every view, dragging a heading in the outline moves its section (sub-headings along), the note saves, and Undo puts it back; `Alt + ↑` / `Alt + ↓` work; a Trash note shows no grips
- [ ] Smart paste: copy a web page section and a Google Docs snippet into Rich and into the Markdown box (clean headings, bold, links, lists, table; no fonts or colours); a URL over selected text makes a link; `Ctrl + Shift + V` and a code block paste plain; `Ctrl + Z` undoes a paste
- [ ] `Ctrl + F` finds in Rich, Markdown, Split and Read (matches painted, count right, the three options work); `Ctrl + H` replaces one and all, with `$1` in regex mode; Undo restores a Replace all; Read and Trash notes cannot replace
- [ ] Light, dark, Auto and Anime Night themes checked, in both Ember and Stitch, with all 4 accents
- [ ] Stitch: every background pattern checked at 12, 24 and 64 px in light and dark; pattern None and spotlight Off work
- [ ] Folder sync: with a folder connected, a `.md` dropped into it appears as a note within 15 s (or at **Sync now**), a file in a subfolder creates a notebook, an edit outside updates the open note, a deleted file sends its note to the Trash, and the files you did not edit in Flynn are byte-for-byte unchanged
- [ ] Notes survive a reload of the extension

## Contributing

1. Fork the repository and create a branch (`feature/short-description`).
2. Keep changes focused; one feature or fix per pull request.
3. Follow the [code style](#code-style) above.
4. Run `npm run check` and `npm test`, then test manually using the pre-release checklist.
5. Describe what changed and why in the pull request, with a screenshot for any visual change.

Commit messages use a short imperative summary, for example `Add full-page button to the action bar`.
