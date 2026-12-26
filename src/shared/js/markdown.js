'use strict';
/* Flynn Notes – Markdown engine
   One self-contained file (no imports) so the side panel, settings, print page and the tests all use the same code.

     MD.toHtml(src)            Markdown text  -> the HTML the editor stores
     MD.fromHtml(htmlOrNode)   editor HTML    -> Markdown text
     MD.parseFrontMatter(text) { meta, body }
     MD.buildFrontMatter(note) "---\n…\n---\n"
     MD.outline(src)           [{ level, text, line, quoted }] for the outline panel
     MD.moveSection(src, from, to)        move a heading and everything under it, in Markdown text
     MD.moveSectionDom(root, els, from, to)  the same on the editor's blocks
     MD.sectionEnd(levels, i) / MD.canMove(levels, from, to) / MD.siblingTarget(levels, i, dir)  the shared plan

   Supported: headings 1-6 (ATX + setext), paragraphs, bold, italic, strike, ==highlight==, <u>, <sub>, <sup>, <kbd>,
   coloured text (<span style="color:…">), inline code, links (+ autolinks), images, nested bullet / numbered / task
   lists, block quotes (nested), fenced code with a language, tables with alignment, footnotes, horizontal rules,
   front matter with tags. Everything the engine writes back to HTML is escaped, and only a short list of tags passes
   through, so a note can never run script.

   Design rule: toHtml and fromHtml are a pair. Text that came out of fromHtml must go back through toHtml and out of
   fromHtml unchanged (see tests/roundtrip.html). Change one, run the tests. */
const MD = (() => {
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cleanLang = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9+#.-]/g, '').slice(0, 20);
  const BAD_URL = /^\s*(javascript|vbscript|file|blob):/i;
  const safeHref = u => !BAD_URL.test(u) && !/^\s*data:/i.test(u);
  const safeSrc = u => !BAD_URL.test(u) && (!/^\s*data:/i.test(u) || /^\s*data:image\/(png|jpe?g|gif|webp|avif);/i.test(u));
  const DEFAULT_MARK = '#fff3a3';

  /* ---------- colours ---------- */
  // '#abc' | '#aabbcc' | 'rgb(1,2,3)' | 'rgba(1,2,3,1)' -> '#aabbcc'; anything else (or fully transparent) -> ''
  function hexColor(v) {
    v = String(v || '').trim().toLowerCase();
    let m = /^#([0-9a-f]{3})$/.exec(v);
    if (m) return '#' + [...m[1]].map(c => c + c).join('');
    if (/^#[0-9a-f]{6}$/.test(v)) return v;
    m = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(v);
    if (!m) return '';
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return '';
    return '#' + [m[1], m[2], m[3]].map(x => Math.min(255, +x).toString(16).padStart(2, '0')).join('');
  }
  // the editor uses #010203 as its "no colour" marker
  const realColor = v => { const h = hexColor(v); return h && h !== '#010203' ? h : ''; };

  /* =====================================================================
     Markdown -> HTML
     ===================================================================== */

  /* ---------- inline ---------- */
  const IMG = /!\[((?:[^\]\\]|\\.)*)\]\(\s*(<[^>]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+"((?:[^"\\]|\\.)*)")?\s*\)/g;
  const LINK = /\[((?:[^\[\]\\]|\\.|\[[^\]]*\])*)\]\(\s*(<[^>]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+"((?:[^"\\]|\\.)*)")?\s*\)/g;
  const unesc = s => String(s).replace(/\\([!-\/:-@\[-`{-~])/g, '$1');
  const urlOf = u => (u[0] === '<' ? u.slice(1, -1) : u).trim();

  function emph(t) {
    return t
      .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)/g, '<b>$1</b>')
      .replace(/(?<![\p{L}\p{N}_])__(?=\S)([\s\S]*?\S)__(?![\p{L}\p{N}_])/gu, '<b>$1</b>')
      .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<s>$1</s>')
      .replace(/==(?=\S)([\s\S]*?\S)==/g, '<mark>$1</mark>')
      .replace(/(?<!\*)\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/g, '<i>$1</i>')
      .replace(/(?<![\p{L}\p{N}_])_(?=[^\s_])([\s\S]*?[^\s_])_(?![\p{L}\p{N}_])/gu, '<i>$1</i>');
  }

  // the few HTML tags a note may contain; tags only pass when they come in matched pairs, so nothing can leak out of a block
  const TAG = /<(\/?)(u|mark|sub|sup|kbd|span)((?:\s+style="[^"<>]*")?)\s*>/gi;
  function cleanStyle(style, allowBg) {
    const out = [];
    for (const part of String(style || '').split(';')) {
      const kv = /^\s*(color|background-color|background)\s*:\s*(.+?)\s*$/i.exec(part);
      if (!kv) continue;
      const prop = kv[1].toLowerCase(), c = realColor(kv[2]);
      if (!c) continue;
      if (prop === 'color') out.push('color:' + c);
      else if (allowBg) out.push('background-color:' + c);
    }
    return out.join(';');
  }
  function pairTags(s, hold) {
    const toks = [];
    let m;
    TAG.lastIndex = 0;
    while ((m = TAG.exec(s))) toks.push({ i: m.index, len: m[0].length, close: !!m[1], name: m[2].toLowerCase(), attr: m[3] });
    if (!toks.length) return s;
    const stack = [];
    for (const t of toks) {
      if (!t.close) stack.push(t);
      else {
        for (let k = stack.length - 1; k >= 0; k--) {
          if (stack[k].name === t.name) { stack[k].pair = t; t.pair = stack[k]; stack.length = k; break; }
        }
      }
    }
    let out = '', at = 0;
    for (const t of toks) {
      if (!t.pair) continue;
      out += s.slice(at, t.i);
      at = t.i + t.len;
      if (t.close) { out += hold(t.pair.html === '' ? '' : `</${t.name}>`); continue; }
      let attr = '';
      if (t.name === 'span' || t.name === 'mark') {
        const st = cleanStyle((/style="([^"]*)"/i.exec(t.attr) || [])[1], true);
        if (st) attr = ` style="${st}"`;
        else if (t.name === 'span') { t.html = ''; out += hold(''); continue; } // a span with nothing useful in it: drop the tags, keep the text
      }
      t.html = `<${t.name}${attr}>`;
      out += hold(t.html);
    }
    return out + s.slice(at);
  }

  function inline(src) {
    const held = [];
    const hold = h => `\u0000${held.push(h) - 1}\u0000`;
    let s = String(src).replace(/\u0000/g, '');
    // code spans first: nothing inside them is Markdown
    s = s.replace(/(?<!`)(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, (m, f, c) => {
      c = c.replace(/\n/g, ' ');
      if (/^ .* $/.test(c) && /\S/.test(c)) c = c.slice(1, -1);
      return hold(`<code>${esc(c)}</code>`);
    });
    s = s.replace(/\\([!-\/:-@\[-`{-~])/g, (m, c) => hold(esc(c)));
    s = s.replace(/<br\s*\/?>/gi, () => hold('<br>'));
    s = pairTags(s, hold);
    s = s.replace(IMG, (m, alt, url, title) => {
      url = urlOf(url);
      if (!safeSrc(url)) return hold(esc(unesc(alt)));
      return hold(`<img src="${esc(url)}" alt="${esc(unesc(alt))}"${title ? ` title="${esc(unesc(title))}"` : ''}>`);
    });
    s = s.replace(/\[\^([^\]\s]+)\]/g, (m, id) => hold(`<sup class="fnref" data-fn="${esc(id)}">${esc(id)}</sup>`));
    // links: run until nothing changes so [![img](a)](b) and links inside links' brackets resolve
    for (let guard = 0; guard < 4; guard++) {
      const before = s;
      s = s.replace(LINK, (m, text, url, title) => {
        url = urlOf(url);
        if (!safeHref(url)) return text;
        return hold(`<a href="${esc(url)}"${title ? ` title="${esc(unesc(title))}"` : ''}>${emph(esc(text))}</a>`);
      });
      if (s === before) break;
    }
    s = s.replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/gi, (m, u) => hold(`<a href="${esc(u)}">${esc(u)}</a>`));
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<>]*[^\s<>.,;:!?'")\]])/g, (m, pre, u) => pre + hold(`<a href="${esc(u)}">${esc(u)}</a>`));
    s = emph(esc(s)).replace(/[ \t]*\n/g, '<br>');
    for (let guard = 0; guard < 8 && /\u0000\d+\u0000/.test(s); guard++) s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => held[i]);
    return s;
  }

  /* ---------- blocks ---------- */
  const FENCE = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
  const ATX = /^ {0,3}(#{1,6})[ \t]+(\S.*?)(?:[ \t]+#+)?[ \t]*$/;
  const HR = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
  const QUOTE = /^ {0,3}>/;
  const ITEM = /^( *)([-+*]|\d{1,9}[.)])(?:([ \t]+)(.*))?$/;
  const TBL_SEP = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
  const FNDEF = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]*(.*)$/;
  const lead = l => /^ */.exec(l)[0].length;

  function splitRow(l) {
    l = l.trim();
    if (l.startsWith('|')) l = l.slice(1);
    if (l.endsWith('|') && !l.endsWith('\\|')) l = l.slice(0, -1);
    const cells = [];
    let cur = '';
    for (let i = 0; i < l.length; i++) {
      if (l[i] === '\\' && l[i + 1] === '|') { cur += '|'; i++; }
      else if (l[i] === '|') { cells.push(cur.trim()); cur = ''; }
      else cur += l[i];
    }
    cells.push(cur.trim());
    return cells;
  }
  const isTableAt = (lines, i) => i + 1 < lines.length && lines[i].includes('|') && TBL_SEP.test(lines[i + 1]) && lines[i + 1].includes('-') &&
    splitRow(lines[i]).length === splitRow(lines[i + 1]).length;

  /* ---------- raw HTML blocks (Read and Split previews only) ----------
     README-style notes use <div align="center">, <img>, <a>, <h3>... GitHub shows them; the editor never stores them
     (toHtml leaves them as text so the note round-trips). toPreviewHtml turns them on for the preview only, through an
     allow-list: known tags, known attributes, http(s)/relative URLs, no scripts, no styles, no event handlers. */
  let RAW = false;
  const HTML_START = /^ {0,3}<\/?(div|p|center|details|summary|h[1-6]|a|img|br|hr|table|picture|ul|ol|blockquote)(?=[\s/>]|$)/i;
  const OK_TAGS = new Set(['div', 'p', 'center', 'details', 'summary', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'img', 'br', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'ul', 'ol', 'li', 'blockquote', 'picture', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'sub', 'sup', 'kbd', 'code', 'small', 'span', 'mark']);
  const VOID = new Set(['img', 'br', 'hr']);
  const HTML_TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^<>"'])*)>/g;
  const HTML_ATTR = /([a-zA-Z][\w:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  const unent = s => String(s).replace(/&(amp|lt|gt|quot|#39|nbsp|#\d{1,6}|#x[0-9a-f]{1,6});/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k === 'amp') return '&'; if (k === 'lt') return '<'; if (k === 'gt') return '>'; if (k === 'quot') return '"'; if (k === 'nbsp') return '\u00a0';
    const n = k[0] === '#' ? (k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10)) : 0;
    return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : m;
  });
  function cleanAttrs(tag, raw) {
    const keep = [];
    let a;
    HTML_ATTR.lastIndex = 0;
    while ((a = HTML_ATTR.exec(raw))) {
      const k = a[1].toLowerCase(), v = unent(a[2] ?? a[3] ?? a[4] ?? '').trim();
      if (k === 'align' && /^(left|center|right)$/i.test(v)) keep.push(`align="${v.toLowerCase()}"`);
      else if ((k === 'width' || k === 'height') && /^\d{1,4}(px|%)?$/.test(v) && (tag === 'img' || tag === 'table' || tag === 'td' || tag === 'th')) keep.push(`${k}="${v}"`);
      else if ((k === 'alt' || k === 'title') && (tag === 'img' || tag === 'a')) keep.push(`${k}="${esc(v)}"`);
      else if (k === 'src' && tag === 'img' && safeSrc(v) && /^(https?:|\/|\.|[\w-]+\/|data:image)/i.test(v)) keep.push(`src="${esc(v)}"`, 'referrerpolicy="no-referrer"');
      else if (k === 'href' && tag === 'a' && safeHref(v) && /^(https?:|mailto:|#|\/|\.|[\w-]+\/)/i.test(v)) keep.push(`href="${esc(v)}"`);
      else if (k === 'open' && tag === 'details') keep.push('open');
      else if ((k === 'colspan' || k === 'rowspan') && /^\d{1,2}$/.test(v)) keep.push(`${k}="${v}"`);
    }
    return keep.length ? ' ' + keep.join(' ') : '';
  }
  function cleanHtml(src) {
    let out = '', at = 0, m;
    const text = t => esc(unent(t));
    HTML_TAG.lastIndex = 0;
    while ((m = HTML_TAG.exec(src))) {
      out += text(src.slice(at, m.index));
      at = m.index + m[0].length;
      const name = m[2].toLowerCase();
      if (!OK_TAGS.has(name)) { out += esc(m[0]); continue; }
      if (m[1]) { if (!VOID.has(name)) out += `</${name}>`; continue; }
      out += `<${name}${cleanAttrs(name, m[3])}>`;
    }
    return out + text(src.slice(at));
  }

  // can this line interrupt a paragraph?
  function startsBlock(lines, i) {
    const l = lines[i];
    if (RAW && HTML_START.test(l)) return true;
    if (FENCE.test(l) || ATX.test(l) || HR.test(l) || QUOTE.test(l) || FNDEF.test(l)) return true;
    const m = ITEM.exec(l);
    if (m && m[4] !== undefined && m[4].trim() && (/^[-+*]$/.test(m[2]) || parseInt(m[2], 10) === 1)) return true;
    return isTableAt(lines, i);
  }

  function parseBlocks(lines) {
    const out = [];
    const P = inl => out.push({ type: 'p', inline: inl, html: `<p>${inl}</p>` });
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      let m;
      if (!l.trim()) { i++; continue; }

      if (RAW && HTML_START.test(l)) {
        const buf = [];
        while (i < lines.length && lines[i].trim()) buf.push(lines[i++]);
        out.push({ type: 'html', html: cleanHtml(buf.join('\n')) });
        continue;
      }

      if ((m = FENCE.exec(l))) {
        const fence = m[2], lang = cleanLang(m[3]), buf = [];
        const close = new RegExp('^ {0,3}' + fence[0] + '{' + fence.length + ',}\\s*$');
        const strip = m[1].length;
        i++;
        while (i < lines.length && !close.test(lines[i])) buf.push(lines[i++].replace(new RegExp('^ {0,' + strip + '}'), ''));
        i++;
        out.push({ type: 'pre', html: `<pre${lang ? ` data-lang="${lang}"` : ''}>${esc(buf.join('\n'))}</pre>` });
        continue;
      }
      if ((m = ATX.exec(l))) {
        const n = m[1].length;
        out.push({ type: 'h', html: `<h${n}>${inline(m[2])}</h${n}>` });
        i++;
        continue;
      }
      if (HR.test(l)) { out.push({ type: 'hr', html: '<hr>' }); i++; continue; }

      if (QUOTE.test(l)) {
        const buf = [];
        while (i < lines.length) {
          const L = lines[i];
          if (QUOTE.test(L)) { buf.push(L.replace(/^ {0,3}> ?/, '')); i++; }
          else if (L.trim() && buf.length && buf[buf.length - 1].trim() && !startsBlock(lines, i)) { buf.push(L); i++; }
          else break;
        }
        const inner = parseBlocks(buf);
        out.push({ type: 'q', html: '<blockquote>' + (inner.length === 1 && inner[0].type === 'p' ? inner[0].inline : inner.map(b => b.html).join('')) + '</blockquote>' });
        continue;
      }
      if ((m = FNDEF.exec(l))) {
        const id = m[1], buf = [m[2]];
        i++;
        while (i < lines.length && lines[i].trim() && lead(lines[i]) >= 2 && !FNDEF.test(lines[i])) buf.push(lines[i++].trim());
        out.push({ type: 'fn', html: `<p class="fndef" data-fn="${esc(id)}">${inline(buf.join('\n'))}</p>` });
        continue;
      }
      if (ITEM.test(l) && !HR.test(l)) { i = parseList(lines, i, out); continue; }

      if (isTableAt(lines, i)) {
        const head = splitRow(l);
        const al = splitRow(lines[i + 1]).map(c => (/^:-+:$/.test(c) ? 'center' : /^-+:$/.test(c) ? 'right' : /^:-+$/.test(c) ? 'left' : ''));
        const style = k => (al[k] ? ` style="text-align:${al[k]}"` : '');
        const cell = (tag, t, k) => `<${tag}${style(k)}>${inline(t)}</${tag}>`;
        let html = '<table><thead><tr>' + head.map((c, k) => cell('th', c, k)).join('') + '</tr></thead>';
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].includes('|') && !FENCE.test(lines[i]) && !QUOTE.test(lines[i])) {
          const cells = splitRow(lines[i++]);
          rows.push('<tr>' + head.map((_, k) => cell('td', cells[k] || '', k)).join('') + '</tr>');
        }
        html += (rows.length ? '<tbody>' + rows.join('') + '</tbody>' : '') + '</table>';
        out.push({ type: 'table', html });
        continue;
      }

      // paragraph (or a setext heading)
      const buf = [l];
      i++;
      let level = 0;
      while (i < lines.length && lines[i].trim()) {
        const L = lines[i];
        if (/^ {0,3}=+[ \t]*$/.test(L)) { level = 1; i++; break; }
        if (/^ {0,3}-+[ \t]*$/.test(L)) { level = 2; i++; break; }
        if (startsBlock(lines, i)) break;
        buf.push(L);
        i++;
      }
      const text = buf.map(x => x.trim()).join('\n');
      if (level) out.push({ type: 'h', html: `<h${level}>${inline(text)}</h${level}>` });
      else P(inline(text));
    }
    return out;
  }

  function parseList(lines, i, out) {
    const first = ITEM.exec(lines[i]);
    const ordered = /\d/.test(first[2]);
    const start = ordered ? parseInt(first[2], 10) : 1;
    const items = [];
    while (i < lines.length) {
      const m = ITEM.exec(lines[i]);
      if (!m || HR.test(lines[i]) || /\d/.test(m[2]) !== ordered) break;
      const indent = m[1].length;
      const spaces = m[3] ? Math.min(m[3].length, 4) : 1;
      const contentIndent = indent + m[2].length + spaces;
      const body = [m[4] || ''];
      let j = i + 1;
      while (j < lines.length) {
        const L = lines[j];
        if (!L.trim()) {
          let k = j + 1;
          while (k < lines.length && !lines[k].trim()) k++;
          if (k < lines.length && lead(lines[k]) > indent) { for (; j < k; j++) body.push(''); continue; }
          break;
        }
        const ind = lead(L);
        if (ind > indent) { body.push(L.slice(Math.min(ind, contentIndent))); j++; continue; }
        // a line that is not indented but continues the paragraph above ("lazy" continuation)
        if (!ITEM.test(L) && lines[j - 1].trim() && !startsBlock(lines, j)) { body.push(L.trim()); j++; continue; }
        break;
      }
      items.push(body);
      i = j;
      // blank lines between two items of the same list
      let k = i;
      while (k < lines.length && !lines[k].trim()) k++;
      if (k > i && k < lines.length) {
        const n = ITEM.exec(lines[k]);
        if (n && !HR.test(lines[k]) && /\d/.test(n[2]) === ordered && lead(lines[k]) <= indent + 1) i = k;
      }
    }
    const TASK = /^\[([ xX])\](?:[ \t]+|$)/;
    const allTask = items.every(b => TASK.test(b[0]));
    const lis = items.map(body => {
      let done = false;
      if (allTask) { const t = TASK.exec(body[0]); done = t[1] !== ' '; body[0] = body[0].slice(t[0].length); }
      const bl = parseBlocks(body);
      let html = '', k = 0;
      if (bl[0] && bl[0].type === 'p') { html = bl[0].inline; k = 1; }
      for (; k < bl.length; k++) html += bl[k].html;
      return `<li${done ? ' class="done"' : ''}>${html}</li>`;
    });
    const tag = ordered ? 'ol' : 'ul';
    const attrs = ordered ? (start !== 1 ? ` start="${start}"` : '') : allTask ? ' class="check"' : '';
    out.push({ type: 'list', html: `<${tag}${attrs}>${lis.join('')}</${tag}>` });
    return i;
  }

  function toHtml(src) {
    let lines = String(src ?? '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
    // leading tabs count as 4 spaces, except inside code fences
    let fence = null;
    lines = lines.map(l => {
      const f = /^ {0,3}(`{3,}|~{3,})/.exec(l);
      if (fence) { if (f && f[1][0] === fence[0] && f[1].length >= fence.length && !l.replace(/^ {0,3}(`+|~+)/, '').trim()) fence = null; return l; }
      if (f) { fence = f[1]; return l; }
      return l.replace(/^[ \t]*\t[ \t]*/, ws => ws.replace(/\t/g, '    '));
    });
    return parseBlocks(lines).map(b => b.html).join('');
  }

  /* =====================================================================
     HTML -> Markdown
     ===================================================================== */
  const BLOCK = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'HR', 'TABLE', 'SECTION',
    'ARTICLE', 'ASIDE', 'MAIN', 'HEADER', 'FOOTER', 'NAV', 'FIGURE', 'FIGCAPTION', 'DETAILS', 'SUMMARY', 'DL', 'DT', 'DD', 'FORM', 'FIELDSET', 'ADDRESS', 'CENTER']);
  const CONTAINER = new Set(['DIV', 'SECTION', 'ARTICLE', 'ASIDE', 'MAIN', 'HEADER', 'FOOTER', 'NAV', 'FIGURE', 'FIGCAPTION', 'DETAILS', 'SUMMARY', 'DL', 'DT', 'DD', 'FORM', 'FIELDSET', 'ADDRESS', 'CENTER', 'BODY']);
  const isAN = c => !!c && /[\p{L}\p{N}]/u.test(c);

  // escape the characters of a plain text run that Markdown would otherwise read as formatting
  function escText(t, ls, cell) {
    const hasLink = /\]\(|\]\[|\]:|\[\^/.test(t);
    let o = '';
    for (let i = 0; i < t.length; i++) {
      const c = t[i], p = t[i - 1], n = t[i + 1];
      let e = false;
      if (c === '\\') e = !n || /[!-\/:-@\[-`{-~]/.test(n);
      else if (c === '*') e = !((!p || /\s/.test(p)) && (!n || /\s/.test(n))) || (ls && i === 0);
      else if (c === '_') e = !(isAN(p) && isAN(n));
      else if (c === '`') e = true;
      else if (c === '~') e = n === '~' || p === '~';
      else if (c === '=') e = n === '=' || p === '=';
      else if (c === '[' || c === ']') e = hasLink;
      else if (c === '<') e = /^<(?:\/?(?:u|mark|sub|sup|kbd|span|br)(?=[\s/>])|(?:https?:|mailto:)|[!?])/i.test(t.slice(i, i + 12)); // only what toHtml would read as a tag or autolink; <div>, <img>, <a> stay plain text, so pasted README HTML is not littered with backslashes
      else if (c === '|') e = !!cell;
      else if (ls && i === 0 && c === '#') e = /^#{1,6}(\s|$)/.test(t);
      else if (ls && i === 0 && c === '>') e = true;
      else if (ls && i === 0 && (c === '-' || c === '+')) e = !n || /\s/.test(n) || /^-{3,}\s*$/.test(t);
      else if (ls && /^\d{1,9}$/.test(t.slice(0, i)) && (c === '.' || c === ')') && (!n || /\s/.test(n))) e = true;
      if (!e && ls && i === 0 && /^[=]{3,}\s*$/.test(t)) e = true;
      o += e ? '\\' + c : c;
    }
    return o;
  }

  function wrap(open, close, inner) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
    if (!m[2]) return inner;
    return m[1] + open + m[2] + close + m[3];
  }
  function codeSpan(text) {
    text = text.replace(/\n/g, ' ');
    const runs = text.match(/`+/g) || [];
    let n = 1;
    while (runs.some(r => r.length === n)) n++;
    const f = '`'.repeat(n);
    return f + (/^`|`$|^ .* $/.test(text) ? ' ' + text + ' ' : text) + f;
  }
  function urlText(u) {
    u = String(u || '');
    return /[\s()<>]/.test(u) ? '<' + u.replace(/>/g, '%3E') + '>' : u;
  }
  const titleText = t => (t ? ` "${String(t).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : '');

  function normalize(root) {
    root.querySelectorAll('script,style,template,noscript').forEach(e => e.remove());
    const key = el => {
      const t = el.tagName;
      if (t === 'B' || t === 'STRONG') return 'b';
      if (t === 'I' || t === 'EM') return 'i';
      if (t === 'U') return 'u';
      if (t === 'S' || t === 'STRIKE' || t === 'DEL') return 's';
      if (t === 'MARK' || t === 'SPAN') return t + '|' + (el.getAttribute('style') || '').replace(/\s+/g, '').toLowerCase() + '|' + (el.className || '');
      if (t === 'CODE' && !el.closest('pre')) return 'code';
      return '';
    };
    const walk = el => {
      let c = el.firstChild;
      while (c) {
        const next = c.nextSibling;
        if (c.nodeType === 1) {
          walk(c);
          const k = key(c);
          const prev = c.previousSibling;
          if (k && prev && prev.nodeType === 1 && key(prev) === k) { while (c.firstChild) prev.appendChild(c.firstChild); c.remove(); }
        }
        c = next;
      }
    };
    walk(root);
  }

  function fromHtml(input) {
    let root;
    if (typeof input === 'string') root = new DOMParser().parseFromString('<!doctype html><body>' + input, 'text/html').body;
    else root = input.cloneNode(true);
    normalize(root);
    return blocksOf(root).join('\n\n');
  }

  /* ----- inline ----- */
  function inlineMd(nodes, opt, st) {
    const o = { ls: !!(opt && opt.ls), cell: !!(opt && opt.cell) };
    st = st || {};
    let out = '';
    const atLine = () => out === '' || out.endsWith('\n');
    const sub = (el, st2, ls) => inlineMd(el.childNodes, { ls: !!ls, cell: o.cell }, st2);
    for (const n of nodes) {
      if (n.nodeType === 3) {
        let t = n.data.replace(/[​﻿]/g, '').replace(/[ \t\r\n\f]+/g, ' ').replace(/ /g, ' ');
        if (atLine()) t = t.replace(/^ /, '');
        if (!t) continue;
        out += escText(t, o.ls && atLine(), o.cell);
        continue;
      }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      switch (tag) {
        case 'B': case 'STRONG': out += st.b ? sub(n, st) : wrap('**', '**', sub(n, { ...st, b: 1 })); break;
        case 'I': case 'EM': out += st.i ? sub(n, st) : wrap('*', '*', sub(n, { ...st, i: 1 })); break;
        case 'U': out += wrap('<u>', '</u>', sub(n, st)); break;
        case 'S': case 'STRIKE': case 'DEL': out += wrap('~~', '~~', sub(n, st)); break;
        case 'KBD': out += wrap('<kbd>', '</kbd>', sub(n, st)); break;
        case 'SUB': out += wrap('<sub>', '</sub>', sub(n, st)); break;
        case 'SUP':
          if (n.classList.contains('fnref') && n.dataset.fn) out += `[^${n.dataset.fn}]`;
          else out += wrap('<sup>', '</sup>', sub(n, st));
          break;
        case 'BR': out += '\n'; break;
        case 'CODE': out += codeSpan(n.textContent); break;
        case 'IMG': {
          const src = n.getAttribute('src');
          if (src) out += `![${(n.getAttribute('alt') || '').replace(/[\[\]]/g, '\\$&')}](${urlText(src)}${titleText(n.getAttribute('title'))})`;
          break;
        }
        case 'A': {
          const href = n.getAttribute('href');
          const text = sub(n, st);
          if (!href || !text.trim()) { out += text; break; }
          if (/^(https?:\/\/|mailto:)/i.test(href) && n.textContent.trim() === href && !n.getAttribute('title') && !/[\s<>]/.test(href)) out += `<${href}>`;
          else out += wrap('[', `](${urlText(href)}${titleText(n.getAttribute('title'))})`, text);
          break;
        }
        case 'MARK': case 'SPAN': case 'FONT': {
          let color = realColor(n.style && n.style.color) || (tag === 'FONT' ? realColor(n.getAttribute('color')) : '');
          const bg = realColor(n.style && (n.style.backgroundColor || n.style.background));
          let inner = sub(n, st);
          if (tag === 'MARK' || bg) {
            inner = !bg || bg === DEFAULT_MARK ? wrap('==', '==', inner) : wrap(`<mark style="background-color:${bg}">`, '</mark>', inner);
          }
          out += color ? wrap(`<span style="color:${color}">`, '</span>', inner) : inner;
          break;
        }
        default: out += sub(n, st); // unknown or block tag inside a text run: keep its text
      }
    }
    return out;
  }
  // a run of inline nodes -> one paragraph of Markdown ('' when it holds only blanks)
  function paragraph(nodes, opt) {
    const lines = inlineMd(nodes, opt).split('\n').map(l => l.replace(/[ \t]+$/, '').replace(/^ +/, ''));
    while (lines.length && !lines[0]) lines.shift();
    while (lines.length && !lines[lines.length - 1]) lines.pop();
    return lines.join('\n');
  }

  /* ----- blocks ----- */
  function hasBlock(el) {
    for (const c of el.children) if (BLOCK.has(c.tagName)) return true;
    return false;
  }
  function blocksOf(parent) {
    const out = [];
    let run = [];
    const flush = () => {
      if (!run.length) return;
      const t = paragraph(run, { ls: true });
      if (t) out.push(t);
      run = [];
    };
    for (const n of parent.childNodes) {
      if (n.nodeType !== 1 || !BLOCK.has(n.tagName)) { run.push(n); continue; }
      flush();
      const tag = n.tagName;
      if (/^H[1-6]$/.test(tag)) {
        const t = paragraph(n.childNodes, { ls: false }).replace(/\s*\n\s*/g, ' ');
        if (t) out.push('#'.repeat(+tag[1]) + ' ' + t);
      } else if (tag === 'P' && n.classList.contains('fndef') && n.dataset.fn) {
        const t = paragraph(n.childNodes, { ls: false });
        out.push(`[^${n.dataset.fn}]: ` + t.replace(/\n/g, '\n  '));
      } else if (tag === 'P' || (tag === 'DIV' && !hasBlock(n))) {
        const t = paragraph(n.childNodes, { ls: true });
        if (t) out.push(t);
      } else if (tag === 'PRE') {
        const code = preText(n);
        const lang = cleanLang(n.dataset.lang || ((n.querySelector('code') || {}).className || '').replace(/^.*language-([\w+#.-]+).*$/, '$1').replace(/^[^\w]*$/, ''));
        const runs = code.match(/`{3,}/g) || [];
        let fenceLen = 3;
        while (runs.some(r => r.length >= fenceLen)) fenceLen++;
        const f = '`'.repeat(fenceLen);
        out.push(f + lang + '\n' + code + '\n' + f);
      } else if (tag === 'HR') {
        out.push('---');
      } else if (tag === 'BLOCKQUOTE') {
        const t = blocksOf(n).join('\n\n');
        if (t) out.push(t.split('\n').map(l => (l ? '> ' + l : '>')).join('\n'));
      } else if (tag === 'UL' || tag === 'OL') {
        const t = listMd(n);
        if (t) out.push(t);
      } else if (tag === 'TABLE') {
        const t = tableMd(n);
        if (t) out.push(t);
      } else if (tag === 'LI') {
        const t = blocksOf(n).join('\n\n');
        if (t) out.push(t);
      } else {
        out.push(...blocksOf(n)); // divs with blocks, sections, figures …
      }
    }
    flush();
    return out;
  }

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
    return out.replace(/ /g, ' ').replace(/[​﻿]/g, '').replace(/\n$/, '');
  }

  function listMd(list) {
    const ordered = list.tagName === 'OL', check = list.classList.contains('check');
    let num = parseInt(list.getAttribute('start') || '1', 10);
    if (!(num >= 0)) num = 1;
    const items = [];
    let loose = false;
    for (const li of list.children) {
      if (li.tagName !== 'LI') continue;
      const bl = blocksOf(li);
      const marker = ordered ? `${num++}. ` : '- ';
      const pad = ' '.repeat(marker.length);
      const task = check ? (li.classList.contains('done') ? '[x] ' : '[ ] ') : '';
      let text = '';
      bl.forEach((b, k) => {
        const isList = /^(?:[-+*] |\d+[.)] )/.test(b) && k > 0;
        if (k > 0) { text += isList && !/\n\n/.test(b) ? '\n' : '\n\n'; if (!isList) loose = true; }
        text += b;
      });
      const lines = (task + text).split('\n').map((l, k) => (k === 0 ? l : l ? pad + l : ''));
      items.push((marker + lines.join('\n')).replace(/[ \t]+$/, ''));
    }
    return items.join(loose ? '\n\n' : '\n');
  }

  function tableMd(table) {
    const rows = [...table.querySelectorAll('tr')].filter(r => r.closest('table') === table);
    if (!rows.length) return '';
    const cellsOf = r => [...r.children].filter(c => c.tagName === 'TD' || c.tagName === 'TH');
    const head = cellsOf(rows[0]);
    const cols = Math.max(1, head.length, ...rows.map(r => cellsOf(r).length));
    const txt = c => (c ? paragraph(c.childNodes, { ls: false, cell: true }).replace(/\n/g, '<br>') : '');
    const line = cells => '| ' + cells.join(' | ') + ' |';
    const pad = r => { const c = cellsOf(r).map(txt); while (c.length < cols) c.push(''); return c; };
    const align = k => {
      const c = head[k];
      const a = c && ((c.style && c.style.textAlign) || c.getAttribute('align') || '').toLowerCase();
      return a === 'center' ? ' :---: |' : a === 'right' ? ' ---: |' : a === 'left' ? ' :--- |' : ' --- |';
    };
    const sep = '|' + Array.from({ length: cols }, (_, k) => align(k)).join('');
    return [line(pad(rows[0])), sep, ...rows.slice(1).map(r => line(pad(r)))].join('\n');
  }

  /* =====================================================================
     Front matter and outline
     ===================================================================== */
  const unquote = v => { v = String(v).trim(); try { if (v[0] === '"') return JSON.parse(v); } catch { /* fall through */ } return v.replace(/^["']|["']$/g, ''); };
  const tagList = a => [...new Set(a.map(t => unquote(t).replace(/^#/, '').trim()).filter(Boolean))];

  function parseFrontMatter(text) {
    text = String(text ?? '').replace(/^﻿/, '');
    const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(text);
    if (!m) return { meta: null, body: text };
    const entries = [];
    for (const line of m[1].split(/\r?\n/)) {
      const kv = /^([A-Za-z_][\w-]*):[ \t]*(.*)$/.exec(line);
      if (kv) entries.push({ key: kv[1], value: kv[2], lines: [line] });
      else if (entries.length) entries[entries.length - 1].lines.push(line);
    }
    const meta = { tags: [], extra: '' };
    const extra = [];
    for (const e of entries) {
      const k = e.key.toLowerCase(), v = e.value.trim();
      const block = e.lines.slice(1).map(l => /^\s*-\s+(.*)$/.exec(l)).filter(Boolean).map(x => x[1]);
      if (k === 'title') meta.title = unquote(v);
      else if ((k === 'created' || k === 'modified') && !isNaN(Date.parse(unquote(v)))) meta[k] = Date.parse(unquote(v));
      else if (k === 'pinned') meta.pinned = v === 'true';
      else if (k === 'tags' || k === 'tag') {
        if (v.startsWith('[')) meta.tags.push(...tagList(v.replace(/^\[|\]$/g, '').split(',')));
        else if (v) meta.tags.push(...tagList(v.split(',')));
        else meta.tags.push(...tagList(block));
        meta.tags = tagList(meta.tags);
      } else extra.push(...e.lines);
    }
    meta.extra = extra.join('\n').trim();
    return { meta, body: text.slice(m[0].length) };
  }

  function buildFrontMatter(n, titleFallback) {
    const iso = t => new Date(t).toISOString();
    const head = ['---', `title: ${JSON.stringify(n.title || titleFallback || 'Untitled note')}`, `created: ${iso(n.created)}`, `modified: ${iso(n.modified)}`];
    if (n.tags && n.tags.length) head.push(`tags: [${n.tags.map(t => (/^[\w .\/-]+$/.test(t) && !/^[\s]|[\s]$/.test(t) ? t : JSON.stringify(t))).join(', ')}]`);
    if (n.pinned) head.push('pinned: true');
    if (n.fmExtra && String(n.fmExtra).trim()) head.push(String(n.fmExtra).trim());
    head.push('---', '');
    return head.join('\n');
  }

  // headings in order, with their 0-based line in the Markdown (fenced code and front matter are skipped)
  function outline(src) {
    const out = [];
    const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
    let fence = null;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].replace(/^(?:[ \t]*>)+/, '').replace(/^\s+/, m => (m.length > 3 ? '' : m));
      const f = /^ {0,3}(`{3,}|~{3,})/.exec(l);
      if (fence) { if (f && f[1][0] === fence[0] && f[1].length >= fence.length) fence = null; continue; }
      if (f) { fence = f[1]; continue; }
      let m = ATX.exec(l);
      if (m) { out.push({ level: m[1].length, text: m[2].replace(/[*_`~=]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim(), line: i, quoted: /^\s*>/.test(lines[i]) }); continue; }
      if (i + 1 < lines.length && l.trim() && !/^\s*([-+*>]|\d+[.)])\s/.test(l) && !HR.test(l) && !/^\s*[|]/.test(l)) {
        const u = /^ {0,3}(=+|-+)[ \t]*$/.exec(lines[i + 1]);
        if (u && (i === 0 || !lines[i - 1].trim())) out.push({ level: u[1][0] === '=' ? 1 : 2, text: l.replace(/[*_`~=]/g, '').trim(), line: i, quoted: /^\s*>/.test(lines[i]) });
      }
    }
    return out;
  }

  /* =====================================================================
     Moving sections (outline drag and drop)
     A section is a heading plus everything under it, sub-headings included, up to the next heading of the same or a
     higher level. `levels` lists the heading levels in order; 0 marks a heading that cannot be moved (inside a quote
     or a list), which then stays inside whatever section it sits in. `to` is the index of the heading the section
     goes in front of, or levels.length for the end of the note.
     ===================================================================== */
  function sectionEnd(levels, i) {
    for (let j = i + 1; j < levels.length; j++) if (levels[j] && levels[j] <= levels[i]) return j;
    return levels.length;
  }
  function canMove(levels, from, to) {
    const n = levels.length;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= n || to < 0 || to > n) return false;
    if (!levels[from] || (to < n && !levels[to])) return false;
    return to < from || to > sectionEnd(levels, from);   // dropping into its own body, or where it already is, does nothing
  }
  // Alt+Up / Alt+Down: swap with the neighbouring section of the same level. Returns `to` or -1.
  function siblingTarget(levels, i, dir) {
    const n = levels.length;
    if (!levels[i]) return -1;
    if (dir < 0) {
      for (let j = i - 1; j >= 0; j--) {
        if (!levels[j] || levels[j] > levels[i]) continue;
        return levels[j] === levels[i] ? j : -1;
      }
      return -1;
    }
    const e = sectionEnd(levels, i);
    return e < n && levels[e] === levels[i] ? sectionEnd(levels, e) : -1;
  }

  // Markdown text version. Returns { text, index } (index = the moved heading's place in the new outline) or null.
  function moveSection(src, from, to) {
    const text = String(src ?? '').replace(/\r\n?/g, '\n');
    const hs = outline(text);
    const n = hs.length, levels = hs.map(h => (h.quoted ? 0 : h.level));
    if (!canMove(levels, from, to)) return null;
    const lines = text.split('\n');
    // footnote definitions closing the note stay at the end, whichever section is last
    let tail = lines.length;
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i];
      if (!l.trim()) continue;
      if (FNDEF.test(l)) { tail = i; continue; }
      if (/^(?: {2,}|\t)\S/.test(l)) continue;
      break;
    }
    const pos = k => (k < n ? hs[k].line : tail);
    const a = pos(from), b = pos(sectionEnd(levels, from));
    const chunk = lines.slice(a, b);
    while (chunk.length && !chunk[chunk.length - 1].trim()) chunk.pop();
    const rest = lines.slice(0, a).concat(lines.slice(b));
    let d = pos(to);
    if (d > a) d -= b - a;
    // keep a blank line on both sides so a moved setext heading cannot be read as part of the paragraph above it
    const gapBefore = d > 0 && rest[d - 1].trim() ? [''] : [];
    const gapAfter = d < rest.length && rest[d].trim() ? [''] : [];
    const out = rest.slice(0, d).concat(gapBefore, chunk, gapAfter, rest.slice(d));
    const endsBlank = !lines[lines.length - 1].trim();
    while (out.length && !out[out.length - 1].trim()) out.pop();
    if (endsBlank) out.push('');
    const result = out.join('\n');
    const movedLine = d + gapBefore.length;
    return { text: result, index: Math.max(0, outline(result).findIndex(h => h.line === movedLine)) };
  }

  // Editor version. `els[i]` is heading i's element (null if it has none). Only blocks that sit directly in `root` move.
  // Returns { element } or null.
  function moveSectionDom(root, els, from, to) {
    const n = els.length, kids = [...root.children];
    const at = els.map(el => (el && el.parentNode === root ? kids.indexOf(el) : -1));
    const levels = els.map((el, i) => (at[i] >= 0 ? +el.tagName[1] : 0));
    if (!canMove(levels, from, to)) return null;
    const blank = el => el.tagName === 'P' && !el.textContent.trim() && !el.querySelector('img');
    let tail = kids.length;   // footnote definitions closing the note stay at the end
    for (let i = kids.length - 1; i >= 0; i--) {
      if (kids[i].matches('p.fndef')) tail = i;
      else if (!blank(kids[i])) break;
    }
    const pos = k => (k < n ? at[k] : tail);
    const nodes = kids.slice(pos(from), pos(sectionEnd(levels, from)));
    const ref = to < n ? kids[at[to]] : tail < kids.length ? kids[tail] : null;
    const frag = root.ownerDocument.createDocumentFragment();
    for (const node of nodes) frag.append(node);
    root.insertBefore(frag, ref);
    return { element: els[from] };
  }

  /* Note HTML that did not come from typing here (a JSON backup, cloud sync) or is about to be shown:
     keeps the formatting, drops anything that runs, embeds another page, submits, or covers the app. */
  function cleanNoteHtml(src) {
    const doc = new DOMParser().parseFromString('<!doctype html><body>' + String(src ?? ''), 'text/html');   // inert
    doc.querySelectorAll('script,style,iframe,frame,object,embed,link,meta,base,form,input,button,textarea,select,template,noscript,svg,math,dialog').forEach(e => e.remove());
    doc.body.querySelectorAll('*').forEach(el => {
      for (const a of [...el.attributes]) {
        const v = a.value.replace(/[\u0000-\u0020]/g, '');
        if (/^on|^(srcdoc|formaction|action|autofocus|popover)$/i.test(a.name) || /^(javascript|vbscript):/i.test(v) || (a.name === 'href' && /^data:/i.test(v))) el.removeAttribute(a.name);
      }
      if (el.hasAttribute('style')) {
        for (const p of [...el.style]) if (p === 'position' || p === 'z-index' || /url\(/i.test(el.style.getPropertyValue(p))) el.style.removeProperty(p);
      }
    });
    return doc.body.innerHTML;
  }

  // the same as toHtml, but README-style HTML blocks are drawn instead of shown as text. For previews only.
  function toPreviewHtml(src) {
    RAW = true;
    let html;
    try { html = toHtml(src); } finally { RAW = false; }
    if (!/<(div|center|details|table|ul|ol|blockquote|a|picture)[\s>]/.test(html)) return html;
    // unbalanced tags from separate HTML blocks (<div> ... </div> with Markdown between them) are balanced by the parser
    return new DOMParser().parseFromString('<!doctype html><body>' + html, 'text/html').body.innerHTML;
  }

  return { toHtml, toPreviewHtml, cleanNoteHtml, fromHtml, parseFrontMatter, buildFrontMatter, outline, moveSection, moveSectionDom, sectionEnd, canMove, siblingTarget, inline, hexColor, version: 1 };
})();
