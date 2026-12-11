'use strict';
/* Flynn Notes – code shared by the side panel and the settings page */

/* ---------- fonts ---------- */
const FONTS = {
  'battambang-roboto':   { label: 'Battambang + Roboto',   hint: 'Warm & friendly (default)', stack: '"Roboto","Battambang",system-ui,sans-serif' },
  'battambang-opensans': { label: 'Battambang + Open Sans', hint: 'Soft and rounded',          stack: '"Open Sans","Battambang",system-ui,sans-serif' },
  'battambang':          { label: 'Battambang',             hint: 'Khmer-first, hand-written feel', stack: '"Battambang","Roboto",system-ui,sans-serif' },
  'roboto':              { label: 'Roboto',                 hint: 'Clean and neutral',         stack: '"Roboto","Battambang",system-ui,sans-serif' },
  'opensans':            { label: 'Open Sans',              hint: 'Open and readable',         stack: '"Open Sans","Battambang",system-ui,sans-serif' },
  'serif':               { label: 'Serif',                  hint: 'Book-like',                 stack: '"Iowan Old Style",Georgia,"Battambang",serif' },
  'mono':                { label: 'Mono',                   hint: 'Code and logs',             stack: 'ui-monospace,"SF Mono",Menlo,Consolas,"Battambang",monospace' },
};
const firstFont = stack => stack.split(',')[0].replace(/["']/g, '').trim();

/* ---------- preferences ---------- */
const ACCENTS = ['teal', 'terracotta', 'blue', 'lavender'];
const SKINS = ['ember', 'stitch'];
const THEME_KEYS = ['auto', 'light', 'dark', 'anime'];
const BGS = ['dots', 'grid', 'rects', 'cubes', 'hex', 'crosses', 'lines', 'none'];   // Stitch canvas patterns
const BG_STRENGTHS = ['soft', 'normal', 'bold'];
const BG_SIZE = [12, 64];                                                            // pattern cell size, px
const DEFAULT_PREFS = {
  skin: 'ember',             // ember (= Soft Glass, the default look) | stitch (alternate cool skin); ignored by anime
  theme: 'light',            // auto (follow the system) | light | dark | anime
  accent: 'teal',            // teal | terracotta | blue | lavender (terracotta is Ink under Stitch; ignored by anime)
  bg: 'dots',                // dots | grid | rects | cubes | hex | crosses | lines | none (Stitch canvas pattern)
  bgSize: 24,                // pattern cell size in px, 12 to 64
  bgStrength: 'normal',      // soft | normal | bold
  bgSpot: true,              // cursor spotlight on the pattern
  pageColor: '',             // '' = theme default
  fontFamily: 'battambang-roboto',
  fontSize: 16,              // Battambang is clearest at 16px or larger
  lineHeight: 1.75,
  fontStyle: 'regular',      // regular | italic | bold
  spellcheck: true,
  autoFormat: true,          // "- " → bullet, "1. " → numbers, "[] " → checklist, "# " → heading
  copyMarkdown: true,        // Copy / Cut from Rich, Read and Split also puts Markdown on the clipboard as plain text, so a chat box shows the formatting
  smartPaste: true,          // paste web / Docs formatting as clean formatting (Markdown in the Markdown box); a URL pasted over selected text makes a link. Ctrl+Shift+V always pastes plain text
  shortcuts: {},             // overrides: { actionId: ['Ctrl+B', ...] }
  colors: {},                // editor colors: { text, bullet, check, quote, link, star, codeBg, codeInk, selection }
  motion: 'full',            // full | subtle | off
  folderSync: true,          // read the save folder back: files added, edited or deleted outside Flynn update the notes (two-way sync)
  autoSave: 'instant',       // instant | interval | manual
  autoSaveMin: 2,            // minutes, for interval saving
  toolbarHidden: false,
  sidebarHidden: false,
  lineNumbers: true,
  toolbarPinned: true,
  viewMode: 'rich',          // rich | source | split | read  (the last view you used)
  reader: {},                // Read mode: { size, lh, width, font } (see READER_DEFAULT in app.js)
};
async function getPrefs() {
  const { prefs } = await chrome.storage.local.get('prefs');
  return { ...DEFAULT_PREFS, ...(prefs || {}), shortcuts: { ...(prefs?.shortcuts || {}) } };
}
const savePrefs = prefs => chrome.storage.local.set({ prefs });

function luminance(hex) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); if (!m) return 1;
  const [r, g, b] = [1, 2, 3].map(i => parseInt(m[i], 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
// persist: false for pages that must not change the saved look (the print sheet)
function applyPrefsToRoot(prefs, { persist = true } = {}) {
  window.__sgLastPrefs = prefs;   // theme/sg-sync.js re-applies these if the Soft Glass kit starts after them
  const r = document.documentElement, f = FONTS[prefs.fontFamily] || FONTS['battambang-roboto'];
  const theme = THEME_KEYS.includes(prefs.theme) ? prefs.theme : 'light', anime = theme === 'anime';
  const skin = !anime && prefs.skin === 'stitch' ? 'stitch' : '';
  const accent = ACCENTS.includes(prefs.accent) ? prefs.accent : 'teal';
  const bg = BGS.includes(prefs.bg) ? prefs.bg : 'dots';
  const bgStrength = BG_STRENGTHS.includes(prefs.bgStrength) ? prefs.bgStrength : 'normal';
  const bgSize = Number.isFinite(+prefs.bgSize) && prefs.bgSize >= BG_SIZE[0] && prefs.bgSize <= BG_SIZE[1] ? Math.round(+prefs.bgSize) : 24;
  const bgSpot = prefs.bgSpot === false ? 'off' : 'on';
  if (theme === 'auto') delete r.dataset.theme; else r.dataset.theme = theme;   // no attribute = follow the system
  if (skin) r.dataset.skin = skin; else delete r.dataset.skin;                  // no attribute = Ember
  if (anime) delete r.dataset.accent; else r.dataset.accent = accent;
  r.dataset.bg = bg; r.dataset.bgStrength = bgStrength; r.dataset.bgSpot = bgSpot;   // only Stitch's CSS reads these
  r.style.setProperty('--dot-size', bgSize + 'px');
  if (persist) { // mirror for theme/sg-early.js, which sets these before the first paint
    try { localStorage.setItem('sg-appearance', JSON.stringify({ skin: skin || 'ember', accent, theme: theme === 'auto' ? '' : theme, bg, size: bgSize, strength: bgStrength, spot: bgSpot, motion: prefs.motion || 'full' })); } catch {}
  }
  r.dataset.motion = prefs.motion || 'full';
  for (const k of ['text', 'bullet', 'check', 'quote', 'link', 'star', 'codeBg', 'codeInk', 'selection']) {
    const v = prefs.colors?.[k];
    if (v) r.style.setProperty('--c-' + k, v); else r.style.removeProperty('--c-' + k);
  }
  r.style.setProperty('--f-family', f.stack);
  r.style.setProperty('--f-size', prefs.fontSize + 'px');
  r.style.setProperty('--f-lh', prefs.lineHeight);
  r.style.setProperty('--f-style', prefs.fontStyle === 'italic' ? 'italic' : 'normal');
  r.style.setProperty('--f-weight', prefs.fontStyle === 'bold' ? '700' : '400');
  if (prefs.pageColor) {
    r.style.setProperty('--page', prefs.pageColor);
    r.style.setProperty('--page-ink', luminance(prefs.pageColor) > 0.5 ? '#1c2233' : '#eef0f7');
  } else { r.style.removeProperty('--page'); r.style.removeProperty('--page-ink'); }
}

/* ---------- feedback: Soft Glass toasts and confirm dialogs (soft-glass/soft-glass.js) ---------- */
// One toast for the whole extension. A message that names a problem is shown as a warning or an error.
const TOAST_WARN = /already (exists|used)|not allowed|can't be moved|no section|there is no|not a flynn/i;
const TOAST_ERR = /could not|couldn't|failed/i;
function softToast(msg, action) {
  const type = TOAST_ERR.test(msg) ? 'danger' : TOAST_WARN.test(msg) ? 'warn' : 'ok';
  SGS.toast({
    type, title: String(msg),
    // plain toasts replace each other; a toast with Undo stays until it times out
    ...(action ? { action: { label: action.label, onClick: action.fn }, duration: 6500 } : { key: 'flynn' }),
  });
}
// Destructive actions ask first. Cancel has focus, so Enter never deletes anything.
const confirmPurge = () => SGS.confirm({
  title: 'Delete this note forever?', message: 'The note will be removed from the Trash for good.',
  details: ["This can't be undone."], tone: 'danger', confirmText: 'Delete forever',
});
const confirmDeleteNotebook = (name, noteCount) => SGS.confirm({
  title: `Delete the notebook “${name}”?`,
  message: noteCount ? `Its ${noteCount} ${noteCount === 1 ? 'note' : 'notes'} will be kept in All notes.` : 'It is empty.',
  details: ["This can't be undone."], tone: 'danger', confirmText: 'Delete notebook',
});

/* ---------- shortcuts (every tool can be re-bound in Settings) ---------- */
const ACTIONS = [
  { id: 'bold', label: 'Bold', group: 'Text', keys: ['Ctrl+B'] },
  { id: 'italic', label: 'Italic', group: 'Text', keys: ['Ctrl+I'] },
  { id: 'underline', label: 'Underline', group: 'Text', keys: ['Ctrl+U'] },
  { id: 'strike', label: 'Strikethrough', group: 'Text', keys: ['Ctrl+Shift+X'] },
  { id: 'textColor', label: 'Text color', group: 'Text', keys: [] },
  { id: 'highlight', label: 'Highlight', group: 'Text', keys: [] },
  { id: 'clear', label: 'Clear formatting', group: 'Text', keys: ['Ctrl+\\'] },
  { id: 'h1', label: 'Heading 1', group: 'Blocks', keys: ['Ctrl+Alt+1'] },
  { id: 'h2', label: 'Heading 2', group: 'Blocks', keys: ['Ctrl+Alt+2'] },
  { id: 'h3', label: 'Heading 3', group: 'Blocks', keys: ['Ctrl+Alt+3'] },
  { id: 'p', label: 'Paragraph', group: 'Blocks', keys: ['Ctrl+Alt+0'] },
  { id: 'quote', label: 'Quote', group: 'Blocks', keys: ['Ctrl+Shift+Q'] },
  { id: 'code', label: 'Code block', group: 'Blocks', keys: ['Ctrl+Alt+C'] },
  { id: 'ul', label: 'Bullet list', group: 'Lists', keys: ['Ctrl+.', 'Ctrl+-', 'Ctrl+Shift+8'] },
  { id: 'ol', label: 'Numbered list', group: 'Lists', keys: ['Ctrl+Shift+7'] },
  { id: 'check', label: 'Checklist', group: 'Lists', keys: ['Ctrl+Shift+9'] },
  { id: 'link', label: 'Insert link', group: 'Insert', keys: ['Ctrl+K'] },
  { id: 'hr', label: 'Horizontal line', group: 'Insert', keys: ['Ctrl+Alt+-'] },
  { id: 'undo', label: 'Undo', group: 'Edit', keys: ['Ctrl+Z'] },
  { id: 'redo', label: 'Redo', group: 'Edit', keys: ['Ctrl+Shift+Z', 'Ctrl+Y'] },
  { id: 'spell', label: 'Toggle spell check', group: 'Edit', keys: [] },
  { id: 'find', label: 'Find in note', group: 'Edit', keys: ['Ctrl+F'], global: true },
  { id: 'replace', label: 'Find and replace', group: 'Edit', keys: ['Ctrl+H'], global: true },
  { id: 'newNote', label: 'New note', group: 'Notes', keys: ['Alt+N', 'Ctrl+Shift+N'], global: true },
  { id: 'search', label: 'Search notes', group: 'Notes', keys: ['Ctrl+Alt+F'], global: true },
  { id: 'list', label: 'Show / hide notes list', group: 'Notes', keys: ['Ctrl+Alt+L'], global: true },
  { id: 'pin', label: 'Pin / unpin note', group: 'Notes', keys: [], global: true },
  { id: 'fav', label: 'Favorite note', group: 'Notes', keys: [], global: true },
  { id: 'settings', label: 'Open settings', group: 'Notes', keys: ['Ctrl+,'], global: true },
  { id: 'save', label: 'Save now', group: 'Notes', keys: ['Ctrl+S'], global: true },
  { id: 'sizeUp', label: 'Increase font size', group: 'Text', keys: ['Ctrl+Shift+.'] },
  { id: 'sizeDown', label: 'Decrease font size', group: 'Text', keys: ['Ctrl+Shift+,'] },
  { id: 'cycleView', label: 'Switch view (Rich / Markdown / Split / Read)', group: 'View', keys: ['Ctrl+Alt+M'], global: true },
  { id: 'outline', label: 'Show outline', group: 'View', keys: ['Ctrl+Alt+O'], global: true },
  { id: 'toggleTools', label: 'Hide / show toolbar', group: 'Notes', keys: ['Alt+T'], global: true },
  { id: 'toggleSidebar', label: 'Hide / show sidebar', group: 'View', keys: ['Alt+B'], global: true },
  { id: 'pinTools', label: 'Pin / unpin toolbar', group: 'Notes', keys: ['Alt+P'], global: true },
];
const ACTION_MAP = Object.fromEntries(ACTIONS.map(a => [a.id, a]));
const keysFor = (prefs, id) => (Array.isArray(prefs.shortcuts?.[id]) ? prefs.shortcuts[id] : ACTION_MAP[id].keys);
function buildKeymap(prefs) {
  const m = new Map();
  for (const a of ACTIONS) for (const k of keysFor(prefs, a.id)) m.set(k, a.id);
  return m;
}
const CODE_KEYS = { Minus: '-', Equal: '=', Period: '.', Comma: ',', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']',
  Semicolon: ';', Quote: "'", Backquote: '`', Space: 'Space', Enter: 'Enter', Tab: 'Tab', NumpadSubtract: '-', NumpadAdd: '=', NumpadDecimal: '.' };
function comboFromEvent(e) {
  const c = e.code || ''; let k;
  if (/^Key[A-Z]$/.test(c)) k = c[3];
  else if (/^Digit\d$/.test(c)) k = c[5];
  else if (/^F\d{1,2}$/.test(c)) k = c;
  else if (CODE_KEYS[c]) k = CODE_KEYS[c];
  else return null;
  const ctrl = e.ctrlKey || e.metaKey;
  if (!ctrl && !e.altKey && !/^F\d/.test(k)) return null;
  return [ctrl && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+');
}

/* ---------- notes helpers ---------- */
const plain = html => (html || '').replace(/<(br|\/p|\/div|\/li|\/h\d|\/blockquote)[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// code block language tag: letters, digits and + # - . only, e.g. js, py, cpp, c++, c#
const cleanLang = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9+#.-]/g, '').slice(0, 20);
// plain text of a code block with its line breaks kept: <br> and block children (div / p) become \n,
// which textContent would drop (everything would join into one line)
function preText(pre) {
  let out = '';
  const walk = n => n.childNodes.forEach(c => {
    if (c.nodeType === 3) { out += c.data; return; }
    if (c.nodeType !== 1) return;
    if (c.tagName === 'BR') { out += '\n'; return; }
    const blk = /^(DIV|P|LI)$/.test(c.tagName);
    if (blk && out && !out.endsWith('\n')) out += '\n';
    walk(c);
    if (blk && !out.endsWith('\n')) out += '\n';
  });
  walk(pre);
  return out.replace(/[\u00a0]/g, ' ').replace(/[\u200b\ufeff]/g, '').replace(/\n$/, '');
}
const mdEsc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- notebooks ---------- */
const NOTEBOOKS = {};   // id -> { id, name, created }, stored as 'nb:<id>'
async function loadNotebooks() {
  const all = await chrome.storage.local.get(null);
  for (const k of Object.keys(NOTEBOOKS)) delete NOTEBOOKS[k];
  for (const [k, v] of Object.entries(all)) if (k.startsWith('nb:') && v?.id) NOTEBOOKS[v.id] = v;
  return NOTEBOOKS;
}

/* ---------- import .md / .markdown / .txt ---------- */
// The Markdown engine lives in markdown.js (MD). Load that file before this one on every page.
const mdToHtml = src => MD.toHtml(src);
const textToHtml = src => src.replace(/\r\n?/g, '\n').split(/\n{2,}/).filter(p => p.trim()).map(p => `<p>${mdEsc(p).replace(/\n/g, '<br>')}</p>`).join('');

async function importTextFiles(files) {
  const added = [], skipped = [];
  for (const f of files) {
    const ext = (f.name.match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
    if (!['md', 'markdown', 'txt'].includes(ext)) { skipped.push(f.name); continue; }
    if (f.size > 5 * 1024 * 1024) { skipped.push(f.name); continue; }
    try {
      let text = await f.text(), title = '', created, modified, pinned = false, tags = [], fmExtra = '';
      text = text.replace(/^\uFEFF/, '');
      if (ext !== 'txt') {
        const fm = MD.parseFrontMatter(text);
        if (fm.meta) {
          text = fm.body;
          ({ title = '', created, modified, tags, extra: fmExtra } = { ...fm.meta, title: fm.meta.title || '' });
          pinned = !!fm.meta.pinned;
        }
      }
      const base = f.name.replace(/\.[^.]+$/, '').replace(/\s*\[[0-9a-z]{4}\]$/i, '');
      if (ext !== 'txt' && !title) { const h = /^\s*#\s+(.+)$/m.exec(text); if (h) { title = h[1].trim(); text = text.replace(h[0], ''); } }
      const now = Date.now();
      const n = {
        id: newId(), title: (title || base).slice(0, 200),
        html: ext === 'txt' ? textToHtml(text) : mdToHtml(text),
        created: created || now, modified: modified || now,
        pinned, favorite: false, archived: false, trashed: false,
      };
      if (tags.length) n.tags = tags;
      if (fmExtra) n.fmExtra = fmExtra;   // front matter keys Flynn does not use (aliases, cssclass …) are kept and written back
      await saveNote(n);
      added.push(n);
    } catch { skipped.push(f.name); }
  }
  return { added, skipped };
}
function importMessage(res) {
  const a = res.added.length, s = res.skipped.length;
  if (!a && !s) return 'No files selected';
  if (!a) return 'Nothing imported — only .md, .markdown and .txt files can be imported';
  return `Imported ${a} ${a === 1 ? 'note' : 'notes'}` + (s ? ` · skipped ${s} unsupported or unreadable ${s === 1 ? 'file' : 'files'}` : '');
}
const titleOf = n => n.title || plain(n.html).slice(0, 48) || 'Untitled note';
async function loadNotes() {
  const all = await chrome.storage.local.get(null), notes = {};
  for (const [k, v] of Object.entries(all)) if (k.startsWith('note:')) notes[v.id] = v;
  return notes;
}

/* ---------- save to a folder (File System Access API) ---------- */
// Chrome lets an extension use a folder only after you pick it. The pick is remembered in IndexedDB.
// The sync goes both ways: every save is written to the folder (FS.write), and FS.pull() reads the folder
// back, so a .md file you add, edit or delete outside Flynn shows up in Flynn too.
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open('flynn-fs', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const kv = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const q = fn(db.transaction('kv', mode).objectStore('kv')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };

// One writer at a time across the side panel, the full page and Settings, so a folder read never lands on top of a save.
const withStore = fn => (self.navigator?.locks ? navigator.locks.request('flynn-notes-store', fn) : fn());
const FS_EXT = /\.(md|markdown)$/i;                 // files that count as notes
const FS_MAX = 5 * 1024 * 1024;                     // larger files are left alone
const normText = s => String(s ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trimEnd();
// names are compared without case and in one Unicode form: macOS may hand back "é" decomposed, Windows ignores case
const fkey = (dir, name) => String(dir || '').normalize('NFC').toLowerCase() + '/' + String(name || '').normalize('NFC').toLowerCase();
const fileBase = name => name.replace(/\.[^.]+$/, '');

// Markdown file text -> the fields of a note. The first "# Heading" stays in the text, so the file reads back as it was written.
function noteFromMarkdown(text, base) {
  text = String(text ?? '').replace(/^\uFEFF/, '');
  const fm = MD.parseFrontMatter(text), m = fm.meta;
  return {
    hasFm: !!m,
    title: String((m && m.title) || base || '').slice(0, 200),
    html: MD.toHtml(m ? fm.body : text),
    created: m?.created, pinned: !!m?.pinned, tags: m?.tags || [], fmExtra: m?.extra || '',
  };
}

const FS = {
  dir: null, state: 'none', // none | ready | needs | unsupported
  async init() {
    if (!('showDirectoryPicker' in self)) { this.state = 'unsupported'; return; }
    try { this.dir = await kv('readonly', s => s.get('dir')); } catch { this.dir = null; }
    this.state = !this.dir ? 'none' : (await this.dir.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'ready' : 'needs';
  },
  // pick up a permission that was granted in another Flynn page since this one started
  async recheck() {
    if (this.dir && this.state === 'needs') {
      try { if ((await this.dir.queryPermission({ mode: 'readwrite' })) === 'granted') this.state = 'ready'; } catch { /* stays paused */ }
    }
    return this.state;
  },
  async choose() {
    const h = await showDirectoryPicker({ id: 'flynn-notes', mode: 'readwrite' });
    // Notes remember the file they live in. Another folder means those links are wrong, and would read as "file deleted".
    let same = false;
    try { const prev = this.dir || await kv('readonly', s => s.get('lastDir')); same = !!prev && await prev.isSameEntry(h); } catch { same = false; }
    this.dir = h; this.state = 'ready';
    await kv('readwrite', s => s.put(h, 'dir'));
    if (!same) await this.unlinkAll();
  },
  async reconnect() {
    this.state = (await this.dir.requestPermission({ mode: 'readwrite' })) === 'granted' ? 'ready' : 'needs';
  },
  async disconnect() {
    try { if (this.dir) await kv('readwrite', s => s.put(this.dir, 'lastDir')); } catch { /* optional */ }   // so choosing the same folder again keeps every link
    this.dir = null; this.state = 'none'; await kv('readwrite', s => s.delete('dir'));
  },
  // forget which file each note lives in (the folder changed)
  async unlinkAll() {
    const all = await chrome.storage.local.get(null), upd = {};
    for (const [k, v] of Object.entries(all)) if (k.startsWith('note:') && v && (v.file || v.fdir || v.fmtime || v.fpending)) upd[k] = { ...v, file: '', fdir: '', fmtime: 0, fpending: false };
    await chrome.storage.local.set({ ...upd, fsTomb: [] });
  },
  // File name = the note's own title (e.g. "Shopping list.md"). `copy` > 1 adds " (2)", " (3)" only when two notes share a title.
  fileName: (n, copy = 1) => (titleOf(n).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').replace(/[. ]+$/, '').trim().slice(0, 60) || 'Untitled') + (copy > 1 ? ` (${copy})` : '') + '.md',
  // pick a free name in this folder: keep our own file, otherwise skip names used by another note or an existing file
  async uniqueName(n, h, dname) {
    const others = Object.values(await loadNotes()).filter(m => m.id !== n.id && !m.trashed);
    for (let c = 1; c < 500; c++) {
      const name = this.fileName(n, c);
      if (n.file === name && (n.fdir || '') === dname) return name;
      // case-insensitive disks (Windows, macOS): "note.md" and "Note.md" are the same file, so keep our own file instead of making "Note (2).md"
      if (n.file && (n.fdir || '') === dname && n.file.toLowerCase() === name.toLowerCase()) return n.file;
      if (others.some(m => m.file === name && (m.fdir || '') === dname)) continue;
      try { await h.getFileHandle(name); } catch { return name; } // not found = free
    }
    return this.fileName(n, 1);
  },
  // Each notebook is a subfolder of the chosen folder; notes with no notebook live in the root.
  dirName: b => (String(b.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').trim().replace(/[. ]+$/, '').slice(0, 60) || 'Notebook'),
  async dirFor(n) {
    const b = n.nb && NOTEBOOKS[n.nb];
    if (!b) return { h: this.dir, name: '' };
    const name = this.dirName(b);
    return { h: await this.dir.getDirectoryHandle(name, { create: true }), name };
  },
  // create the notebook's folder right away (also for empty notebooks)
  async ensureNotebook(b) {
    if (this.state !== 'ready' || !b) return;
    try { await this.dir.getDirectoryHandle(this.dirName(b), { create: true }); } catch { this.state = 'needs'; }
  },
  // remove a notebook folder, only if it is empty (never deletes anything else)
  async removeNotebookDir(name) {
    if (this.state !== 'ready' || !name) return;
    try { await this.dir.removeEntry(name); } catch { /* not empty or already gone */ }
  },
  // Delete a note's file. If the folder is paused, remember it and delete it later, otherwise reading the
  // folder again would bring the deleted note back.
  async remove(n) {
    if (!n.file || !this.dir) return;
    if (this.state === 'ready') {
      try { const d = n.fdir ? await this.dir.getDirectoryHandle(n.fdir) : this.dir; await d.removeEntry(n.file); return; }
      catch (e) { if (e.name === 'NotFoundError') return; this.state = 'needs'; }
    }
    const { fsTomb = [] } = await chrome.storage.local.get('fsTomb');
    await chrome.storage.local.set({ fsTomb: [...fsTomb, { dir: n.fdir || '', file: n.file }].slice(-500) });
  },
  // returns the file name written, or undefined when nothing was written; also sets n.fdir (folder name),
  // n.fmtime (the file's modified time right after our write, so a later change by someone else can be told apart)
  async write(n) {
    if (!this.dir) return undefined;
    if (this.state !== 'ready') { if (!n.trashed) n.fpending = true; return undefined; }   // paused: push it when access is back
    try {
      if (n.trashed) { await this.remove(n); return undefined; }
      const { h, name: dname } = await this.dirFor(n);
      const name = await this.uniqueName(n, h, dname);
      const text = toMarkdown(n);
      const fh = await h.getFileHandle(name, { create: true });
      // The text goes to a temporary file and replaces the real one only on close(). Looking for an outside edit as late as
      // possible (just before close) leaves almost no time for one to slip in unseen.
      const w = await fh.createWritable();
      try { await w.write(text); await this.keepOutsideEdit(n, h, name, dname, text); await w.close(); }
      catch (e) { await w.abort().catch(() => {}); throw e; }
      n.fmtime = (await fh.getFile()).lastModified; n.fpending = false;
      if (n.file && (n.file !== name || (n.fdir || '') !== dname)) await this.remove(n); // moved or renamed: drop the old copy
      n.fdir = dname;
      return name;
    } catch { this.state = 'needs'; n.fpending = true; return undefined; }
  },
  // About to overwrite a file that was changed outside Flynn since we last touched it: keep that version as its own note.
  async keepOutsideEdit(n, h, name, dname, text) {
    if (!n.fmtime || n.file !== name || (n.fdir || '') !== dname) return;
    let f; try { f = await (await h.getFileHandle(name)).getFile(); } catch { return; }
    if (f.lastModified === n.fmtime || f.size > FS_MAX) return;
    const old = await f.text();
    if (normText(old) === normText(text)) return;
    const p = noteFromMarkdown(old, fileBase(name));
    const copy = {
      id: newId(), title: (p.title || titleOf(n)).slice(0, 180) + ' (folder copy)', html: p.html,
      created: p.created || f.lastModified, modified: Date.now(), pinned: false, favorite: false, archived: false, trashed: false,
    };
    if (n.nb) copy.nb = n.nb;
    if (p.tags.length) copy.tags = p.tags;
    await chrome.storage.local.set({ ['note:' + copy.id]: copy });
    await mirrorNote(copy);
  },

  /* ----- folder -> notes ----- */
  // Every .md / .markdown file in the folder, and in its subfolders one level down (the notebooks). Hidden names (.git, .obsidian) are skipped.
  async scan() {
    const out = [];
    const walk = async (d, dname) => {
      for await (const [name, h] of d.entries()) {
        if (name.startsWith('.')) continue;
        if (h.kind === 'file') { if (FS_EXT.test(name)) out.push({ h, dname, name }); }
        else if (!dname) await walk(h, name);
      }
    };
    await walk(this.dir, '');
    return out;
  },
  async exists(dname, name) {
    try { const d = dname ? await this.dir.getDirectoryHandle(dname) : this.dir; await d.getFileHandle(name); return true; }
    catch (e) { return e.name !== 'NotFoundError'; }   // a failure that is not "not found" is not proof that the file is gone
  },
  // Read the folder and bring Flynn up to date:
  //   a new file          -> a new note (a subfolder becomes a notebook)
  //   a file edited       -> the note takes the new text
  //   a file deleted      -> the note moves to the Trash (it is never erased)
  // `skip(id)` returns true for a note being typed in right now; it is left alone and saved over the file later
  // (an outside edit of the file is then kept as "… (folder copy)"). Returns the counts.
  pull(opts) { return this._pulling || (this._pulling = this._pull(opts || {}).finally(() => { this._pulling = null; })); },
  async _pull({ skip = () => false } = {}) {
    const r = { added: 0, updated: 0, trashed: 0, pushed: 0, ok: false };
    if (!this.dir || (await this.recheck()) !== 'ready') return r;
    try {
      const files = await this.scan();
      const notes = await loadNotes();
      const linked = Object.values(notes).filter(n => n.file);
      const byKey = new Map(linked.map(n => [fkey(n.fdir, n.file), n]));
      const live = new Set(linked.filter(n => !n.trashed).map(n => fkey(n.fdir, n.file)));

      // files we could not delete while access was paused
      const { fsTomb = [] } = await chrome.storage.local.get('fsTomb');
      if (fsTomb.length) {
        const keep = [];
        for (const t of fsTomb) {
          if (live.has(fkey(t.dir, t.file))) continue;   // a newer note now uses that name: not ours to delete
          try { const d = t.dir ? await this.dir.getDirectoryHandle(t.dir) : this.dir; await d.removeEntry(t.file); } catch (e) { if (e.name !== 'NotFoundError') keep.push(t); }
        }
        await chrome.storage.local.set({ fsTomb: keep });
        const gone = new Set(fsTomb.filter(t => !keep.includes(t)).map(t => fkey(t.dir, t.file)));
        for (let i = files.length - 1; i >= 0; i--) if (gone.has(fkey(files[i].dname, files[i].name))) files.splice(i, 1);
      }

      const seen = new Set(), fresh = [], changed = [], touched = [];
      // notes whose newest text never reached the folder (it was paused, or the write failed) go out first, whatever the file looks like
      const push = Object.values(notes).filter(n => n.fpending && !n.trashed && !skip(n.id)).map(n => n.id);
      for (const e of files) {
        const key = fkey(e.dname, e.name); seen.add(key);
        let f; try { f = await e.h.getFile(); } catch { continue; }
        if (f.size > FS_MAX) continue;
        const n = byKey.get(key);
        if (!n) { fresh.push({ e, f, text: await f.text() }); continue; }
        if (n.trashed || n.fpending || skip(n.id)) continue;
        if (n.fmtime && f.lastModified === n.fmtime) continue;           // not touched since Flynn last wrote or read it
        const text = await f.text();
        if (normText(text) === normText(toMarkdown(n))) { touched.push({ id: n.id, mtime: f.lastModified }); continue; }
        if (!n.fmtime && f.lastModified <= (n.modified || 0) + 2000) { push.push(n.id); continue; }   // linked before this version tracked file times: the note is the newer side
        changed.push({ n, e, f, text });
      }

      // files that vanished
      const missing = [];
      for (const n of linked) {
        if (n.trashed || n.fpending || skip(n.id) || seen.has(fkey(n.fdir, n.file))) continue;
        if (!(await this.exists(n.fdir || '', n.file))) missing.push(n.id);
      }
      // a whole folder disappearing (unplugged drive, wrong folder) must not empty the notes: write the files back instead
      const mass = missing.length > 3 && missing.length > linked.filter(n => !n.trashed).length / 2;

      await withStore(async () => {
        const cur = await loadNotes(); await loadNotebooks();
        const set = {};
        for (const t of touched) if (cur[t.id]?.file) set['note:' + t.id] = { ...cur[t.id], fmtime: t.mtime };

        for (const { n, e, f, text } of changed) {
          const c = cur[n.id];
          if (!c || c.trashed || c.modified !== n.modified || skip(n.id)) continue;   // changed while we were reading
          const p = noteFromMarkdown(text, fileBase(e.name));
          const next = { ...c, title: p.title, html: p.html, modified: Math.max(f.lastModified, (c.modified || 0) + 1), fmtime: f.lastModified, fpending: false };
          if (p.hasFm) {
            next.pinned = p.pinned;
            if (p.tags.length) next.tags = p.tags; else delete next.tags;
            if (p.fmExtra) next.fmExtra = p.fmExtra; else delete next.fmExtra;
          }
          set['note:' + n.id] = next; r.updated++;
        }

        for (const id of missing) {
          const c = cur[id];
          if (!c || c.trashed || skip(id)) continue;
          if (mass) { push.push(id); continue; }
          set['note:' + id] = { ...c, trashed: true, pinned: false, modified: Math.max(Date.now(), (c.modified || 0) + 1) }; r.trashed++;
        }

        // new files. A file that is exactly an existing unlinked note (the same folder picked again) is linked instead of copied.
        const have = new Set(Object.values(cur).filter(x => x.file).map(x => fkey(x.fdir, x.file)));
        const unlinked = new Map();
        if (fresh.length) for (const x of Object.values(cur)) if (!x.file && !x.trashed) unlinked.set(normText(toMarkdown(x)), x);
        const nbFor = name => {
          const want = name.normalize('NFC').toLowerCase();
          let b = Object.values(NOTEBOOKS).find(x => this.dirName(x).normalize('NFC').toLowerCase() === want);
          if (!b) { b = { id: newId(), name: name.slice(0, 60), created: Date.now() }; NOTEBOOKS[b.id] = b; set['nb:' + b.id] = b; }
          return b;
        };
        for (const { e, f, text } of fresh) {
          if (have.has(fkey(e.dname, e.name))) continue;
          const twin = unlinked.get(normText(text));
          if (twin) { unlinked.delete(normText(text)); set['note:' + twin.id] = { ...twin, file: e.name, fdir: e.dname, fmtime: f.lastModified, fpending: false }; continue; }
          const p = noteFromMarkdown(text, fileBase(e.name));
          const n = {
            id: newId(), title: p.title, html: p.html, created: p.created || f.lastModified, modified: Math.min(f.lastModified, Date.now()),
            pinned: p.pinned, favorite: false, archived: false, trashed: false, file: e.name, fdir: e.dname, fmtime: f.lastModified,
          };
          if (e.dname) n.nb = nbFor(e.dname).id;
          if (p.tags.length) n.tags = p.tags;
          if (p.fmExtra) n.fmExtra = p.fmExtra;
          set['note:' + n.id] = n; r.added++;
        }
        if (Object.keys(set).length) await chrome.storage.local.set(set);

        // Flynn's newer text goes to the file (a paused folder, or a file that is older than its note)
        for (const id of new Set(push)) {
          const c = (await chrome.storage.local.get('note:' + id))['note:' + id];
          if (!c || c.trashed || skip(id)) continue;
          await mirrorNote(c); r.pushed++;
        }
      });
      r.ok = true;
    } catch { /* the folder could not be read this time; nothing was removed */ }
    return r;
  },
};

// "2 new, 1 updated" for a toast; '' when nothing changed
function pullMessage(r) {
  const p = [];
  if (r.added) p.push(`${r.added} new`);
  if (r.updated) p.push(`${r.updated} updated`);
  if (r.trashed) p.push(`${r.trashed} moved to Trash`);
  return p.length ? 'Folder sync: ' + p.join(', ') : '';
}

// Write one note to the folder and save what that told us (file name, folder, file time).
async function mirrorNote(n) {
  const before = [n.file, n.fdir, n.fmtime, n.fpending].join('|');
  const f = await FS.write(n);
  if (f) n.file = f;
  if ([n.file, n.fdir, n.fmtime, n.fpending].join('|') !== before) await chrome.storage.local.set({ ['note:' + n.id]: n });
  return f;
}
// Save to extension storage and mirror to the chosen folder.
async function saveNote(n) {
  return withStore(async () => {
    await chrome.storage.local.set({ ['note:' + n.id]: n });
    await mirrorNote(n);
    return n;
  });
}

/* ---------- Markdown export ---------- */
function toMarkdown(n) {
  const body = MD.fromHtml(n.html || '');
  return MD.buildFrontMatter(n, titleOf(n)) + body + (body ? '\n' : '');
}
