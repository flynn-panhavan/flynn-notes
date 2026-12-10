# Markdown engine, find and Smart paste

`src/shared/js/markdown.js` is one self-contained file that converts in both directions. It is used by the editor views, import, export, the save folder and the tests.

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

## Find and replace details

`src/sidepanel/find.js` holds the search (`FIND`); `src/sidepanel/sidepanel.js` holds the find bar. Both are covered by `tests/`.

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

## Smart paste details

`src/sidepanel/paste.js` holds the cleaning (`PASTE`); `src/sidepanel/sidepanel.js` holds the two paste handlers (the editor and the Markdown box). Both are covered by `tests/`.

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
