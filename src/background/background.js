// Flynn Notes – service worker: open the side panel, global shortcuts, web clipper
const esc = (s = '') => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const setup = () => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
chrome.runtime.onStartup.addListener(setup);
chrome.runtime.onInstalled.addListener(() => {
  setup();
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'flynn-clip', title: 'Save selection to Flynn Notes', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'flynn-open', title: 'Open Flynn Notes', contexts: ['page', 'action'] });
    chrome.contextMenus.create({ id: 'flynn-fullpage', title: 'Open Flynn Notes as full page', contexts: ['page', 'action'] });
  });
});

const openFullPage = async (windowId) => {
  await chrome.tabs.create({ url: new URL('../sidepanel/sidepanel.html', self.location.href).href });
  // Hide the side panel so the same notes are not open twice
  if (windowId != null && chrome.sidePanel.close) chrome.sidePanel.close({ windowId }).catch(() => {});
};

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'open-full-page') return openFullPage(tab && tab.windowId);
  if (!tab) return;
  chrome.sidePanel.open({ windowId: tab.windowId }); // first, while the shortcut still counts as a user gesture
  if (command === 'new-note') chrome.storage.local.set({ cmd: { type: 'new', t: Date.now() } });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'flynn-fullpage') return openFullPage(tab && tab.windowId);
  if (!tab) return;
  chrome.sidePanel.open({ windowId: tab.windowId });
  if (info.menuItemId !== 'flynn-clip' || !info.selectionText) return;

  const rich = await grabSelection(tab, info.frameId);
  const body = rich && rich.html
    ? rich.html
    : `<p>${esc(info.selectionText).replace(/\n+/g, '<br>')}</p>`; // pages that block scripts (chrome://, PDF viewer, text fields)

  const all = await chrome.storage.local.get(null);
  let note = Object.entries(all).find(([k, v]) => k.startsWith('note:') && v.clips && !v.trashed)?.[1];
  const now = Date.now();
  if (!note) {
    note = { id: uid(), title: 'Web clips', html: '', created: now, modified: now, pinned: false,
             favorite: false, archived: false, trashed: false, clips: true };
  }
  const url = info.pageUrl || tab.url || '';
  // No quote bar: the clip sits between a small "start" chip (source + date) and an "end" chip
  note.html += `<p class="clip-start" contenteditable="false">Web clip · <a href="${esc(url)}">${esc(tab.title || url)}</a> · ${esc(new Date(now).toLocaleString())}</p>` +
               body +
               `<p class="clip-end" contenteditable="false">End of web clip</p><p><br></p>`;
  note.modified = now;
  await chrome.storage.local.set({ ['note:' + note.id]: note, activeSide: note.id });
});

/* Reads the selected text from the page WITH its formatting (like copy and paste does).
   null means "use the plain text instead". */
async function grabSelection(tab, frameId) {
  try {
    const target = { tabId: tab.id };
    if (frameId) target.frameIds = [frameId];
    const [res] = await chrome.scripting.executeScript({ target, func: flynnGrabSelection });
    return res && res.result;
  } catch { return null; }
}

/* Runs INSIDE the web page, so it must not use anything from outside this function.
   It walks the live selection (so it can read the real computed styles) and builds a clean copy
   from a short list of allowed tags: headings, lists, links, tables, code blocks, bold / italic /
   underline / strike, text colour and highlight. Nothing is copied from the page as raw HTML, so
   scripts, event handlers and tracking attributes can never reach the note. */
function flynnGrabSelection() {
  try {
    const sel = getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
    const range = sel.getRangeAt(0);
    const D = document.implementation.createHTMLDocument(''); // inert document: images are never fetched
    const mk = (t) => D.createElement(t);
    const frag = () => D.createDocumentFragment();
    const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'BUTTON', 'SVG', 'SELECT', 'TEXTAREA', 'INPUT',
      'IFRAME', 'CANVAS', 'VIDEO', 'AUDIO', 'OBJECT', 'EMBED', 'HEAD', 'LINK', 'META', 'DIALOG']);
    const BLOCK = new Set(['P', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'PRE', 'BLOCKQUOTE', 'TABLE', 'HR', 'TR', 'TD', 'TH']);
    const HEADISH = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TH']);
    const LANG = { javascript: 'js', typescript: 'ts', python: 'py', shell: 'bash', sh: 'bash', zsh: 'bash', console: 'bash',
      'c++': 'cpp', csharp: 'cs', 'c#': 'cs', rust: 'rs', golang: 'go', markdown: 'md', yml: 'yaml',
      plaintext: '', text: '', none: '', plain: '', txt: '', nohighlight: '' };

    let pendingLang = '';
    const overlaps = (n) => {
      const r = document.createRange(); r.selectNode(n);
      return range.compareBoundaryPoints(Range.START_TO_END, r) > 0 && range.compareBoundaryPoints(Range.END_TO_START, r) < 0;
    };
    const sliceText = (n) => {
      if (n !== range.startContainer && n !== range.endContainer && !overlaps(n)) return '';
      let a = 0, b = n.data.length;
      if (n === range.startContainer) a = range.startOffset;
      if (n === range.endContainer) b = range.endOffset;
      return n.data.slice(a, b);
    };
    const isBlockOut = (n) => n.nodeType === 1 && BLOCK.has(n.tagName);
    const blank = (f) => !f.textContent.replace(/[\s\u200b\ufeff]/g, '') && !f.querySelector('img,hr,table');

    // colours (any CSS colour format -> [r, g, b, a])
    const cc = new Map();
    let ctx2d = null;
    const col = (s) => {
      if (!s) return null;
      if (cc.has(s)) return cc.get(s);
      let v = null;
      const m = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,/]+([\d.]+%?))?\s*\)$/.exec(s);
      if (m) {
        const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        v = [+m[1], +m[2], +m[3], a];
      } else {
        try {
          ctx2d = ctx2d || document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          ctx2d.clearRect(0, 0, 1, 1); ctx2d.fillStyle = '#000'; ctx2d.fillStyle = s; ctx2d.fillRect(0, 0, 1, 1);
          const d = ctx2d.getImageData(0, 0, 1, 1).data; v = [d[0], d[1], d[2], d[3] / 255];
        } catch { v = null; }
      }
      cc.set(s, v); return v;
    };
    const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
    const colored = (c) => c[3] > 0.5 && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) >= 40; // black / white / grey text follows the note theme
    const rgbStr = (c) => (c[3] >= 0.99 ? `rgb(${c[0]}, ${c[1]}, ${c[2]})` : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${Math.round(c[3] * 100) / 100})`);

    const baseCs = getComputedStyle(document.body || document.documentElement);
    const safeUrl = (u, protos) => { try { const x = new URL(u, location.href); return protos.includes(x.protocol) ? x.href : ''; } catch { return ''; } };

    // what is different about this element compared with the one around it
    function fmt(node, cs, isRoot, kind) {
      const pcs = isRoot || !node.parentElement ? baseCs : getComputedStyle(node.parentElement);
      const f = { css: {}, bold: false, italic: false, under: false, strike: false };
      const tag = node.tagName;
      if (!HEADISH.has(tag) && (parseInt(cs.fontWeight) || 400) >= 600 && (parseInt(pcs.fontWeight) || 400) < 600) f.bold = true;
      if (/italic|oblique/.test(cs.fontStyle) && !/italic|oblique/.test(pcs.fontStyle)) f.italic = true;
      if (tag !== 'A') {
        if (cs.textDecorationLine.includes('underline') && !pcs.textDecorationLine.includes('underline')) f.under = true;
        if (cs.textDecorationLine.includes('line-through') && !pcs.textDecorationLine.includes('line-through')) f.strike = true;
      }
      if (kind !== 'plain') {
        const c = col(cs.color), pc = col(pcs.color);
        if (c && colored(c) && !same(c, pc)) f.css.color = rgbStr(c);
      }
      if (kind === 'inline') {
        const b = col(cs.backgroundColor), pb = col(pcs.backgroundColor);
        if (b && b[3] > 0.15 && !(pb && same(b, pb) && pb[3] > 0.15)) f.css['background-color'] = rgbStr(b);
      }
      if (kind === 'block' && /^(center|right|justify)$/.test(cs.textAlign) && cs.textAlign !== pcs.textAlign) f.css['text-align'] = cs.textAlign;
      return f;
    }
    const wrapIn = (t, inner, css) => {
      const e = mk(t);
      if (css) for (const k in css) e.style.setProperty(k, css[k]);
      e.append(inner); const f = frag(); f.append(e); return f;
    };
    function inlineWrap(inner, f, withCss) {
      if (blank(inner)) return inner;
      let cur = inner;
      if (f.bold) cur = wrapIn('strong', cur);
      if (f.italic) cur = wrapIn('em', cur);
      if (f.under) cur = wrapIn('u', cur);
      if (f.strike) cur = wrapIn('s', cur);
      if (withCss && Object.keys(f.css).length) cur = wrapIn('span', cur, f.css);
      return cur;
    }
    function trimEdges(root) {
      const first = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) return c; if (c.nodeType === 1 && !/^(IMG|BR|HR)$/.test(c.tagName)) { const r = first(c); if (r) return r; } else if (c.nodeType === 1) return null; } return null; };
      const last = (n) => { for (let i = n.childNodes.length - 1; i >= 0; i--) { const c = n.childNodes[i]; if (c.nodeType === 3) return c; if (c.nodeType === 1 && !/^(IMG|BR|HR)$/.test(c.tagName)) { const r = last(c); if (r) return r; } else if (c.nodeType === 1) return null; } return null; };
      const a = first(root); if (a) a.data = a.data.replace(/^[ \t\r\n\f]+/, '');
      const b = last(root); if (b) b.data = b.data.replace(/[ \t\r\n\f]+$/, '');
    }
    // loose inline pieces become paragraphs, empty gaps between blocks are dropped
    function normalize(f) {
      const out = frag(); let run = frag();
      const flush = () => {
        if (!blank(run)) { const p = mk('p'); p.append(run); trimEdges(p); out.append(p); }
        run = frag();
      };
      [...f.childNodes].forEach((c) => { if (isBlockOut(c)) { flush(); out.append(c); } else run.append(c); });
      flush(); return out;
    }
    function unwrapPs(el) {
      [...el.children].forEach((c) => {
        if (c.tagName !== 'P') return;
        const more = c.nextElementSibling && !/^(UL|OL)$/.test(c.nextElementSibling.tagName);
        const inner = frag(); inner.append(...c.childNodes);
        if (more) inner.append(mk('br'));
        c.replaceWith(inner);
      });
      trimEdges(el);
    }
    // inline code keeps its text and its line breaks, nothing else
    const codeOf = (kids) => {
      const c = mk('code');
      const add = (n) => n.childNodes.forEach((x) => {
        if (x.nodeType === 3) c.append(D.createTextNode(x.data.replace(/\u00a0/g, ' ')));
        else if (x.nodeName === 'BR') c.append(mk('br'));
        else if (x.nodeType === 1) add(x);
      });
      add(kids); return c;
    };
    const dropText = (f) => [...f.childNodes].forEach((c) => { if (c.nodeType === 3) c.remove(); });
    function inlineify(f) { // headings must not hold blocks
      const out = frag();
      [...f.childNodes].forEach((c) => {
        if (c.nodeType === 1 && /^(P|LI)$/.test(c.tagName)) { out.append(...c.childNodes); out.append(mk('br')); }
        else out.append(c);
      });
      if (out.lastChild && out.lastChild.nodeName === 'BR') out.lastChild.remove();
      return out;
    }

    // code blocks
    function textOf(n) {
      let s = '';
      n.childNodes.forEach((c) => {
        if (c.nodeType === 3) { s += sliceText(c); return; }
        if (c.nodeType !== 1 || SKIP.has(c.tagName.toUpperCase()) || !overlaps(c)) return;
        if (c.tagName === 'BR') { s += '\n'; return; }
        const cs = getComputedStyle(c);
        if (cs.display === 'none') return;
        const blk = !/^(inline|contents)/.test(cs.display);
        if (blk && s && !s.endsWith('\n')) s += '\n';
        s += textOf(c);
        if (blk && !s.endsWith('\n')) s += '\n';
      });
      return s;
    }
    function makePre(node) {
      const t = textOf(node).replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').replace(/^\n+/, '').replace(/\n+$/, '');
      if (!t.trim()) return null;
      const code = node.querySelector('code');
      const hay = [node.className, code && code.className, node.getAttribute('data-language'), node.getAttribute('data-lang'),
        code && code.getAttribute('data-language')].filter((x) => typeof x === 'string').join(' ');
      const m = /(?:^|[\s_-])lang(?:uage)?[-_]([a-z0-9+#.-]+)/i.exec(hay);
      const label = pendingLang.replace(/\s+/g, ''); pendingLang = '';
      const attr = node.getAttribute('data-language') || (code && code.getAttribute('data-language')) || '';
      let lang = (m && !/^(plaintext|text|none)$/i.test(m[1]) ? m[1] : /^[a-z0-9+#.-]+$/i.test(attr) ? attr : label).toLowerCase();
      if (lang in LANG) lang = LANG[lang];
      lang = lang.replace(/[^a-z0-9+#.-]/g, '').slice(0, 20);
      const pre = mk('pre'); if (lang) pre.setAttribute('data-lang', lang); pre.textContent = t; return pre;
    }

    function conv(node) {
      const out = frag();
      if (node.nodeType === 3) {
        let t = sliceText(node).replace(/[\u200b\ufeff]/g, '');
        if (!t) return out;
        const ws = node.parentElement ? getComputedStyle(node.parentElement).whiteSpace : 'normal';
        if (/^(pre|break-spaces)/.test(ws) || ws === 'pre-line') {
          t.split(/\r?\n/).forEach((line, i) => { if (i) out.append(mk('br')); if (line) out.append(D.createTextNode(line)); });
        } else out.append(D.createTextNode(t.replace(/[ \t\r\n\f]+/g, ' ')));
        return out;
      }
      if (node.nodeType !== 1) return out;
      const tag = node.tagName.toUpperCase();
      if (SKIP.has(tag) || node.hidden) return out;
      if (!overlaps(node)) return out;
      const cs = getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return out;
      if (tag === 'BR') { out.append(mk('br')); return out; }
      if (tag === 'HR') { out.append(mk('hr')); return out; }
      if (tag === 'PRE') { const p = makePre(node); if (p) out.append(p); return out; }
      if (tag === 'IMG') {
        const r = node.getBoundingClientRect(), alt = node.alt || '';
        if (alt && alt.length <= 8 && r.width <= 48) { out.append(D.createTextNode(alt)); return out; } // emoji pictures -> real emoji
        const src = safeUrl(node.currentSrc || node.src, ['http:', 'https:']);
        if (src && (r.width >= 8 || r.height >= 8)) { const i = mk('img'); i.setAttribute('src', src); if (alt) i.setAttribute('alt', alt); out.append(i); }
        return out;
      }

      const isRoot = node === root;
      let kids = frag();
      node.childNodes.forEach((c) => kids.append(conv(c)));

      const display = cs.display;
      const inlineLike = /^(inline|contents)/.test(display) && !/^inline-(block|flex|grid)$/.test(display) || display === 'inline';

      switch (tag) {
        case 'TABLE': {
          if (!kids.querySelector('tr')) return normalize(kids);
          dropText(kids); const t = mk('table'); t.append(kids); out.append(t); return out;
        }
        case 'THEAD': case 'TBODY': case 'TFOOT': case 'COLGROUP': case 'COL': return tag.startsWith('COL') ? out : kids;
        case 'TR': { if (blank(kids)) return out; dropText(kids); const r = mk('tr'); r.append(kids); out.append(r); return out; }
        case 'TD': case 'TH': {
          if (isRoot || !node.closest('table')) return normalize(kids);
          const c = mk(tag.toLowerCase());
          const cs2 = parseInt(node.getAttribute('colspan')), rs = parseInt(node.getAttribute('rowspan'));
          if (cs2 > 1) c.setAttribute('colspan', Math.min(cs2, 50)); if (rs > 1) c.setAttribute('rowspan', Math.min(rs, 50));
          const f = fmt(node, cs, false, 'block');
          if (f.css.color) c.style.color = f.css.color;
          c.append(inlineWrap(kids, f, false)); unwrapPs(c); out.append(c); return out;
        }
        case 'UL': case 'OL': {
          if (!kids.querySelector('li')) return normalize(kids);
          const l = mk(tag.toLowerCase());
          if (tag === 'OL') {
            let skipped = 0;
            for (const li of node.children) { if (overlaps(li)) break; if (li.tagName === 'LI') skipped++; }
            const start = (node.start || 1) + skipped; if (start !== 1) l.setAttribute('start', start);
          } else if ([...kids.children].some((li) => li.classList.contains('task'))) l.setAttribute('class', 'check');
          [...kids.children].forEach((li) => { li.classList.remove('task'); if (!li.getAttribute('class')) li.removeAttribute('class'); });
          dropText(kids); l.append(kids); out.append(l); return out;
        }
        case 'LI': {
          const li = mk('li');
          const cb = node.querySelector('input[type=checkbox]');
          if (cb && cb.closest('li') === node) { li.setAttribute('class', 'task' + (cb.checked ? ' done' : '')); }
          const f = fmt(node, cs, false, 'block');
          if (f.css.color) li.style.color = f.css.color;
          li.append(inlineWrap(kids, f, false)); unwrapPs(li);
          out.append(li); return out;
        }
        case 'BLOCKQUOTE': {
          const b = mk('blockquote'); b.append(normalize(inlineWrap(kids, fmt(node, cs, isRoot, 'plain'), false))); out.append(b); return out;
        }
        case 'A': {
          const href = safeUrl(node.getAttribute('href') ? node.href : '', ['http:', 'https:', 'mailto:', 'tel:']);
          const f = fmt(node, cs, isRoot, 'plain');
          if (!href) return inlineWrap(kids, f, false);
          const a = mk('a'); a.setAttribute('href', href); a.append(inlineWrap(kids, f, false)); out.append(a); return out;
        }
        case 'CODE': case 'KBD': case 'SAMP': case 'TT': {
          if (blank(kids)) return out;
          // many sites (ChatGPT, docs...) draw code blocks as a <code> that only LOOKS like a block: several lines, block display, or the only thing in its box
          const par = node.parentElement, wsPre = /^pre/.test(cs.whiteSpace);
          const alone = par && !/^inline/.test(getComputedStyle(par).display) && par.textContent.trim() === node.textContent.trim();
          if (tag === 'CODE' && (!/^inline/.test(display) || (wsPre && (/\n./.test(node.textContent.trim()) || alone)))) {
            const pre = makePre(node); if (pre) out.append(pre); return out;
          }
          out.append(codeOf(kids)); return out;
        }
        case 'SUB': case 'SUP': return wrapIn(tag.toLowerCase(), inlineWrap(kids, fmt(node, cs, isRoot, 'plain'), false));
        case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6': {
          const h = mk('h' + Math.min(+tag[1], 3));
          if (blank(kids)) return out;
          const f = fmt(node, cs, isRoot, 'block');
          kids = inlineify(kids);
          if (f.css.color) h.style.color = f.css.color;
          if (f.css['text-align']) h.style.textAlign = f.css['text-align'];
          h.append(inlineWrap(kids, f, false)); trimEdges(h); out.append(h); return out;
        }
      }

      // anything set in a monospace font that its surroundings are not is code, whatever tag the site used for it
      const mono = (c) => /mono|courier|consolas|menlo|monaco|source code|fira code|jetbrains|cascadia|ui-monospace/i.test(c.fontFamily);
      if (mono(cs) && !(node.parentElement && mono(getComputedStyle(node.parentElement))) && !blank(kids)) {
        if (inlineLike || /^inline/.test(display)) {
          out.append(codeOf(kids)); return out;
        }
        if (/^pre/.test(cs.whiteSpace) && /\n./.test(node.textContent.trim())) { const pre = makePre(node); if (pre) out.append(pre); return out; }
      }

      // everything else: paragraphs, divs, spans, custom elements...
      const f = fmt(node, cs, isRoot, inlineLike ? 'inline' : 'block');
      if (tag === 'MARK' && !f.css['background-color']) f.css['background-color'] = 'rgb(255, 255, 0)';
      if (inlineLike) return inlineWrap(kids, f, true);

      if (blank(kids)) return out;
      const hasBlock = [...kids.childNodes].some(isBlockOut);
      // the bar above a code box ("Python  [Copy]") is not content: its label becomes the code block's language instead
      const label = kids.textContent.trim();
      if (label.length <= 24 && node.querySelector('button') && node.nextElementSibling && node.nextElementSibling.querySelector('code, pre')) {
        pendingLang = label; return out;
      }
      if (!hasBlock) {
        const p = mk('p');
        if (f.css.color) p.style.color = f.css.color;
        if (f.css['text-align']) p.style.textAlign = f.css['text-align'];
        p.append(inlineWrap(kids, f, false)); trimEdges(p); out.append(p); return out;
      }
      const flat = normalize(kids);
      [...flat.childNodes].forEach((b) => { // colour set on the container reaches its blocks
        if (f.css.color && b.nodeType === 1 && b.tagName !== 'HR' && !b.style.color) b.style.color = f.css.color;
      });
      return flat;
    }

    // start from the smallest element that holds the whole selection
    const cac = range.commonAncestorContainer;
    let root = cac.nodeType === 1 ? cac : cac.parentElement;
    if (!root) return null;
    const pre = root.closest('pre');
    if (pre) root = pre;
    else if (cac.nodeType === 1) { // the selection spans several children of a list item / table row: keep the list / table around them
      if (root.localName === 'li') root = root.parentElement || root;
      if (/^(tr|thead|tbody|tfoot)$/.test(root.localName)) root = root.closest('table') || root;
    }
    const result = normalize(conv(root));
    if (blank(result)) return null;
    const holder = mk('div'); holder.append(result);
    return { html: holder.innerHTML, text: sel.toString() };
  } catch (e) { return null; }
}
