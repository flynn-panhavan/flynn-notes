'use strict';
/* Flynn Notes – smart paste
   One self-contained file (no imports) so the side panel and the tests share the same code.

     PASTE.clean(html)       { rich, html, inline, fragment }
         html    the clipboard HTML rewritten as the HTML the editor itself produces (headings, <b> <i> <u> <s>, links,
                 lists, <ul class="check">, <pre data-lang>, tables with a header row, images), with everything else
                 removed. MD.fromHtml(html) then gives clean Markdown.
         rich    false when the clipboard HTML carries no real formatting (text copied from a code editor, a terminal,
                 a plain page): the caller then pastes the plain text, which keeps its exact line breaks and spaces.
         inline  true when the result is a single paragraph (a phrase or a sentence): insert `fragment` (the paragraph's
                 content) into the current line instead of starting a new block. Otherwise fragment equals html.
     PASTE.asUrl(text)       the link for a clipboard that is one web address (http, https, mailto, tel, www.), or null
     PASTE.mdLink(label, url) a Markdown link whose label and address cannot break out of the brackets
     PASTE.looksLikeMarkdown(text)  true when plain clipboard text is Markdown (headings, lists, tables, code fences, **bold**, links)

   What is dropped: scripts, styles, frames, forms, svg, media, comments, hidden elements, every class / id / style /
   event attribute, links that are not http(s) / mailto / tel (so no javascript: links) or that only point inside the
   page (#section, footnote markers), images that are not http(s) or a small embedded picture. Fonts, sizes and colours
   are never kept: pasted text takes the note's own look. Bold, italic, underline and strike are kept when they come
   as tags or as styles (Google Docs writes <span style="font-weight:700">).
   Zero-width spaces (Khmer word breaks) are kept in the HTML; non-breaking spaces become ordinary spaces. Note that
   MD.fromHtml removes zero-width spaces when it writes Markdown (a test in tests/cases.js pins that). */
const PASTE = (() => {
  const DROP = new Set('SCRIPT STYLE NOSCRIPT TEMPLATE IFRAME FRAME FRAMESET OBJECT EMBED APPLET SVG MATH CANVAS AUDIO VIDEO SOURCE TRACK MAP AREA HEAD META LINK TITLE BASE SELECT OPTION DATALIST TEXTAREA BUTTON DIALOG INPUT'.split(' '));
  const BLOCKS = new Set('P DIV H1 H2 H3 H4 H5 H6 UL OL LI DL DT DD BLOCKQUOTE PRE TABLE THEAD TBODY TFOOT TR TD TH HR ADDRESS ARTICLE ASIDE DETAILS FIELDSET FIGCAPTION FIGURE FOOTER HEADER HGROUP MAIN NAV SECTION SUMMARY CENTER FORM'.split(' '));
  const BLOCK_SEL = 'p,div,h1,h2,h3,h4,h5,h6,ul,ol,li,dl,dt,dd,blockquote,pre,table,hr,address,article,aside,details,fieldset,figcaption,figure,footer,header,hgroup,main,nav,section,summary,center,form';
  const MAX_HTML = 2000000;
  let D, rich;   // the inert document being built into, and whether anything worth keeping was seen

  const isBold = w => { w = String(w || '').toLowerCase(); return w === 'bold' || w === 'bolder' || +w >= 600; };
  const hidden = el => el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true' || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(el.getAttribute('style') || '');
  const mk = (tag, attrs) => { const e = D.createElement(tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
  const hasBlock = el => !!el.querySelector(BLOCK_SEL);
  const hasContent = el => !!el.textContent.trim() || !!el.querySelector('img');

  function safeHref(h) {
    h = String(h || '').trim();
    const probe = h.replace(/[\u0000-\u0020\u007f-\u009f]/g, '');   // "java\nscript:" must not slip through
    if (!probe || probe[0] === '#') return '';
    if (probe.startsWith('//')) return 'https:' + probe;
    return /^(https?:|mailto:|tel:)/i.test(probe) ? h : '';
  }
  function safeSrc(s) {
    s = String(s || '').trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (/^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(s) && s.length <= 200000) return s;
    return '';
  }
  function makeImg(n) {
    const w = parseInt(n.getAttribute('width'), 10), h = parseInt(n.getAttribute('height'), 10);
    if (w <= 2 || h <= 2) return null;   // tracking pixels
    let src = '';
    for (const k of ['data-src', 'data-original', 'data-lazy-src', 'src']) if ((src = safeSrc(n.getAttribute(k)))) break;   // lazy loaders keep a 1x1 placeholder in src
    if (!src) return null;
    rich = true;
    const img = mk('img', { src });
    const alt = (n.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
    if (alt) img.setAttribute('alt', alt);
    return img;
  }
  function fmt(el) {
    const s = el.style || {}, deco = String(s.textDecorationLine || s.textDecoration || '');
    return { b: isBold(s.fontWeight), i: /italic|oblique/.test(s.fontStyle || ''), u: /underline/.test(deco), s: /line-through/.test(deco) };
  }
  function addText(out, data) {
    const t = data.replace(/\u00a0/g, ' ').replace(/[ \t\r\n\f]+/g, ' ');
    if (t) out.appendChild(D.createTextNode(t));
  }

  /* ---------- inline content ---------- */
  function inline(node, out, ctx) {
    if (node.nodeType === 3) return addText(out, node.data);
    if (node.nodeType !== 1) return;
    const tag = node.tagName;
    if (DROP.has(tag) || hidden(node)) return;
    if (tag === 'BR') return void out.appendChild(mk('br'));
    if (tag === 'IMG') { const i = makeImg(node); if (i) out.appendChild(i); return; }
    if (BLOCKS.has(tag)) {   // a block met inside inline content (a heading, a table cell, a list item): keep its text, with a space around it
      out.appendChild(D.createTextNode(' '));
      for (const c of node.childNodes) inline(c, out, ctx);
      out.appendChild(D.createTextNode(' '));
      return;
    }
    const f = fmt(node), fw = node.style && node.style.fontWeight, fs = node.style && node.style.fontStyle;
    let bold = f.b, ital = f.i, und = f.u, str = f.s, el = null, flat = false;
    switch (tag) {
      case 'B': case 'STRONG': bold = !fw || isBold(fw); break;   // Google Docs wraps everything in <b style="font-weight:normal">
      case 'I': case 'EM': case 'CITE': case 'DFN': case 'VAR': ital = !fs || /italic|oblique/.test(fs); break;
      case 'U': case 'INS': und = true; break;
      case 'S': case 'STRIKE': case 'DEL': str = true; break;
      case 'MARK': el = mk('mark'); break;
      case 'KBD': el = mk('kbd'); flat = true; break;
      case 'CODE': case 'TT': case 'SAMP': el = mk('code'); flat = true; break;
      case 'SUB': el = mk('sub'); break;
      case 'SUP': {
        const a = node.querySelector('a');
        if (a && !safeHref(a.getAttribute('href')) && !node.textContent.replace(/[\s\[\]()0-9a-z]/gi, '')) return;   // a citation marker such as [1]
        el = mk('sup');
        break;
      }
      case 'A': {
        const href = ctx.a ? '' : safeHref(node.getAttribute('href'));
        if (href) el = mk('a', { href });
        break;
      }
    }
    const wraps = [];
    if (bold && !ctx.b && !ctx.h) wraps.push(mk('b'));
    if (ital && !ctx.i) wraps.push(mk('i'));
    if (und && !ctx.u && !ctx.a && tag !== 'A') wraps.push(mk('u'));
    if (str && !ctx.s) wraps.push(mk('s'));
    if (el) wraps.push(el);
    if (wraps.length) rich = true;
    let inner = out;
    for (const w of wraps) { inner.appendChild(w); inner = w; }
    if (flat) { const t = node.textContent.replace(/\u00a0/g, ' ').replace(/\s+/g, ' '); if (t.trim()) inner.appendChild(D.createTextNode(t)); return; }
    const c2 = { ...ctx, b: ctx.b || (bold && !ctx.h), i: ctx.i || ital, u: ctx.u || und, s: ctx.s || str, a: ctx.a || (tag === 'A' && !!el) };
    for (const c of node.childNodes) inline(c, inner, c2);
  }

  /* ---------- cleaning up a built paragraph ---------- */
  // Spaces belong outside bold, italic, links and the like: "x<b> y</b>" becomes "x <b>y</b>". Markdown cannot write
  // a space just inside ** ... **, and Markdown converters that trim it would glue the words together.
  const edge = (e, side) => { let n = e[side]; while (n && n.nodeType === 1 && n[side]) n = n[side]; return n && n.nodeType === 3 ? n : null; };
  function hoistSpaces(el) {
    for (const e of [...el.querySelectorAll('b,i,u,s,mark,sub,sup,a,kbd,code')].reverse()) {   // inner elements first
      const a = edge(e, 'firstChild');
      if (a && a.data.startsWith(' ')) { a.data = a.data.replace(/^ +/, ''); e.parentNode.insertBefore(D.createTextNode(' '), e); }
      const z = edge(e, 'lastChild');
      if (z && z.data.endsWith(' ')) { z.data = z.data.replace(/ +$/, ''); e.parentNode.insertBefore(D.createTextNode(' '), e.nextSibling); }
    }
  }
  function tidy(el) {
    const prune = () => { for (const e of [...el.querySelectorAll('*')].reverse()) if (!/^(BR|IMG)$/.test(e.tagName) && !e.textContent && !e.querySelector('img,br')) e.remove(); };
    prune();
    el.normalize();
    hoistSpaces(el);
    el.normalize();
    let last = null, bol = true;   // the last text node seen, and whether we are at the start of a line
    const w = D.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) {
        n.data = n.data.replace(/ {2,}/g, ' ');
        if (bol || (last && last.data.endsWith(' '))) n.data = n.data.replace(/^ +/, '');
        if (n.data) { last = n; bol = false; }
      } else if (n.tagName === 'BR') {
        if (last) last.data = last.data.replace(/ +$/, '');
        last = null; bol = true;
      } else if (n.tagName === 'IMG') { bol = false; last = null; }
    }
    if (last) last.data = last.data.replace(/ +$/, '');
    for (const t of [...el.querySelectorAll('*')].flatMap(e => [...e.childNodes]).concat([...el.childNodes])) if (t.nodeType === 3 && !t.data) t.remove();
    prune();
  }
  // a paragraph of inline nodes -> one or more <p>; two or more <br> in a row start a new paragraph
  function finishPara(p, out, tag = 'p') {
    tidy(p);
    if (!hasContent(p)) return;
    const parts = [mk(tag)];
    let run = [], brs = 0;
    for (const c of [...p.childNodes]) {
      const blank = c.nodeType === 3 && !c.data.trim();
      if (c.nodeName === 'BR' || (blank && brs)) { if (c.nodeName === 'BR') brs++; run.push(c); continue; }
      const cur = parts[parts.length - 1];
      if (brs >= 2 && cur.childNodes.length) parts.push(mk(tag));
      else if (cur.childNodes.length) for (const r of run) cur.appendChild(r);
      run = []; brs = 0;
      parts[parts.length - 1].appendChild(c);
    }
    for (const part of parts) { tidy(part); if (hasContent(part)) out.appendChild(part); }
  }

  /* ---------- blocks ---------- */
  function blocks(parent, out, ctx) {
    let cur = null;
    const flush = () => { if (cur) { finishPara(cur, out); cur = null; } };
    for (const n of parent.childNodes) {
      if (n.nodeType === 3) {
        if (!cur && !n.data.trim()) continue;
        addText(cur || (cur = mk('p')), n.data);
      } else if (n.nodeType === 1) {
        if (DROP.has(n.tagName) || hidden(n)) continue;
        if (BLOCKS.has(n.tagName) || hasBlock(n)) { flush(); block(n, out, ctx); }
        else inline(n, cur || (cur = mk('p')), ctx);
      }
    }
    flush();
  }
  function block(n, out, ctx) {
    const tag = n.tagName;
    if (/^H[1-6]$/.test(tag)) {
      const h = mk(tag.toLowerCase()), c2 = { ...ctx, h: true };
      for (const c of n.childNodes) inline(c, h, c2);
      const before = out.childNodes.length;
      finishPara(h, out, tag.toLowerCase());
      if (out.childNodes.length > before) rich = true;
    } else if (tag === 'P') {
      const p = mk('p');
      for (const c of n.childNodes) inline(c, p, ctx);
      finishPara(p, out);
    } else if (tag === 'UL' || tag === 'OL') list(n, out, ctx);
    else if (tag === 'BLOCKQUOTE') {
      const q = mk('blockquote');
      blocks(n, q, ctx);
      if (q.childNodes.length) { rich = true; out.appendChild(q); }
    } else if (tag === 'PRE') pre(n, out);
    else if (tag === 'TABLE') table(n, out, ctx);
    else if (tag === 'HR') { rich = true; out.appendChild(mk('hr')); }
    else blocks(n, out, ctx);   // div, section, article, an unknown element holding blocks, ...
  }
  function list(n, out, ctx) {
    const ordered = n.tagName === 'OL', ul = mk(ordered ? 'ol' : 'ul');
    const st = parseInt(n.getAttribute('start'), 10);
    if (ordered && st > 1 && st < 10000) ul.setAttribute('start', String(st));
    let anyCheck = false;
    for (const li of n.children) {
      if (DROP.has(li.tagName) || hidden(li)) continue;
      const item = mk('li');
      if (li.tagName === 'UL' || li.tagName === 'OL') {   // a list placed straight inside a list: it belongs to the item before
        list(li, ul.lastElementChild || ul.appendChild(mk('li')), ctx);
        continue;
      }
      // a checklist is either GitHub / web style (checkbox inputs) or this editor's own (ul.check, li.done)
      const box = [...li.querySelectorAll('input[type=checkbox]')].find(i => i.closest('li') === li);
      if (!ordered && (box || n.classList.contains('check'))) { anyCheck = true; if ((box && box.hasAttribute('checked')) || li.classList.contains('done')) item.className = 'done'; }
      const text = mk('span');
      for (const c of li.childNodes) {
        if (c.nodeType === 1 && (c.tagName === 'UL' || c.tagName === 'OL')) { list(c, item, ctx); continue; }
        if (c.nodeType === 1 && BLOCKS.has(c.tagName) && !DROP.has(c.tagName) && !hidden(c) && text.lastChild && text.lastChild.nodeName !== 'BR') text.appendChild(mk('br'));
        inline(c, text, ctx);
      }
      tidy(text);
      while (text.firstChild) item.insertBefore(text.firstChild, item.querySelector('ul,ol'));
      if (hasContent(item) || item.querySelector('li')) ul.appendChild(item);
    }
    if (!ul.childNodes.length) return;
    if (anyCheck) ul.className = 'check';
    rich = true;
    out.appendChild(ul);
  }
  function preText(n) {
    let s = '';
    (function walk(el) {
      for (const c of el.childNodes) {
        if (c.nodeType === 3) s += c.data;
        else if (c.nodeType === 1) {
          if (DROP.has(c.tagName) || hidden(c)) continue;
          if (c.tagName === 'BR') { s += '\n'; continue; }
          const blk = BLOCKS.has(c.tagName);
          if (blk && s && !s.endsWith('\n')) s += '\n';
          walk(c);
          if (blk && s && !s.endsWith('\n')) s += '\n';
        }
      }
    })(n);
    return s.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  }
  function langOf(n) {
    for (let el = n, i = 0; el && i < 3; el = el.parentElement, i++) {
      for (const e of [el, el.querySelector('code')]) {
        if (!e) continue;
        const m = (e.getAttribute('class') || '').match(/(?:language|lang|highlight-source)-([\w+#.-]+)/) || [null, e.getAttribute('data-lang') || e.getAttribute('data-language')];
        if (m[1] && /^[\w+#.-]{1,20}$/.test(m[1])) return m[1].toLowerCase();
      }
    }
    return '';
  }
  function pre(n, out) {
    const text = preText(n).replace(/^\n+|\n+$/g, '');
    if (!text.trim()) return;
    const lang = langOf(n), p = mk('pre', lang ? { 'data-lang': lang } : {});
    p.textContent = text;
    rich = true;
    out.appendChild(p);
  }
  function table(n, out, ctx) {
    const rows = [...n.querySelectorAll('tr')].filter(r => r.closest('table') === n && !hidden(r));
    if (!rows.length) return;
    const cellsOf = r => [...r.children].filter(c => (c.tagName === 'TD' || c.tagName === 'TH') && !hidden(c));
    if (rows.length === 1 && cellsOf(rows[0]).length === 1) return void blocks(cellsOf(rows[0])[0], out, ctx);   // one cell (copied from a spreadsheet) is just text
    const cols = Math.max(...rows.map(r => cellsOf(r).length));
    if (!cols) return;
    const cell = (c, tag, align) => {
      const e = mk(tag), tmp = mk('span');
      if (c) for (const k of c.childNodes) inline(k, tmp, { ...ctx, h: false });
      tidy(tmp);
      while (tmp.firstChild) e.appendChild(tmp.firstChild);
      if (align && /^(left|center|right)$/.test(align)) e.setAttribute('align', align);
      return e;
    };
    const first = cellsOf(rows[0]), headed = rows[0].parentElement.tagName === 'THEAD' || first.every(c => c.tagName === 'TH');
    const table = mk('table'), thead = mk('thead'), tbody = mk('tbody');
    rows.forEach((r, ri) => {
      const tr = mk('tr'), cs = cellsOf(r);
      for (let k = 0; k < cols; k++) {
        const c = cs[k], al = ri === 0 && c ? (c.getAttribute('align') || (c.style && c.style.textAlign) || '').toLowerCase() : '';
        tr.appendChild(cell(c, ri === 0 && headed ? 'th' : 'td', al));
      }
      (ri === 0 && headed ? thead : tbody).appendChild(tr);
    });
    if (thead.childNodes.length) table.appendChild(thead);
    if (tbody.childNodes.length) table.appendChild(tbody);
    rich = true;
    out.appendChild(table);
  }

  /* ---------- entry points ---------- */
  function clean(html) {
    html = String(html ?? '');
    if (!html.trim() || html.length > MAX_HTML) return { rich: false, html: '', inline: false };
    D = new DOMParser().parseFromString(html, 'text/html');   // inert: nothing runs and no image is fetched
    rich = false;
    const out = D.createElement('div');
    blocks(D.body, out, {});
    const kids = [...out.children], only = kids.length === 1 && kids[0].tagName === 'P' ? kids[0] : null;
    const result = { rich: rich && hasContent(out), html: out.innerHTML, inline: !!only, fragment: only ? only.innerHTML : out.innerHTML };
    D = null;
    return result;
  }
  function asUrl(text) {
    const t = String(text ?? '').trim();
    if (!t || t.length > 2048 || /\s/.test(t)) return null;
    if (/^www\.[^\s.\/]+\.\S+$/i.test(t)) return 'https://' + t;
    if (!/^(https?:\/\/[^\s/?#]+|mailto:[^\s@]+@[^\s@]+|tel:\+?[\d().-]+)/i.test(t)) return null;
    try { new URL(t); } catch (e) { return null; }
    return t;
  }
  function mdLink(label, url) {
    const l = String(label).replace(/\\/g, '\\\\').replace(/([\[\]])/g, '\\$1');
    const u = String(url).replace(/ /g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');
    return `[${l}](${u})`;
  }

  /* Text that is Markdown (a chat answer copied with its Copy button, a README, notes from another app).
     Cautious on purpose: a shell comment ("# install") or a few lines of code must stay plain text.
     Needs a code fence pair, a table, two headings, two list lines, or two inline marks (**bold**, `code`, [link](https://...)),
     or one heading together with a list, quote or inline mark. */
  function looksLikeMarkdown(text) {
    const t = String(text == null ? '' : text);
    if (t.length < 6 || t.length > MAX_HTML || !/\S[\s\S]*\n[\s\S]*\S|\*\*|`|\]\(/.test(t)) return false;
    let heading = 0, list = 0, quote = 0, fence = 0, table = 0, codeish = 0;
    for (const l of t.split(/\r?\n/)) {
      if (/^ {0,3}(?:```|~~~)/.test(l)) fence++;
      else if (/^ {0,3}#{1,6} +\S/.test(l)) heading++;
      else if (/^ {0,3}(?:[-*+]|\d{1,9}[.)]) +\S/.test(l)) list++;
      else if (/^ {0,3}> ?\S/.test(l)) quote++;
      else if (/^ {0,3}\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(l)) table++;
      if (/[;{}]\s*$/.test(l)) codeish++;
    }
    const inline = (t.match(/\*\*[^\s*][^*\n]*\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\)/g) || []).length;
    if (fence >= 2) return true;
    if (codeish >= 2) return false;
    return table > 0 || heading >= 2 || list >= 2 || inline >= 2 || (heading === 1 && list + quote + inline >= 1);
  }

  return { clean, asUrl, mdLink, looksLikeMarkdown, version: 2 };
})();
