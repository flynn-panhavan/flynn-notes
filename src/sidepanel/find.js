'use strict';
/* Flynn Notes – find and replace engine
   One self-contained file (no imports) so the side panel and the tests share the same code.

     FIND.compile(query, { case, word, regex })   { re } | { error } | { empty: true }
     FIND.textMatches(text, re, limit)            { list, truncated }          matches in a plain string (Markdown view)
     FIND.domMatches(root, re, { limit, skip })   { list, truncated, text, segs }   matches in the editor / reader
     FIND.expand(replacement, match, regex)       the replacement for one match ($1, $&, $<name> in regex mode only)
     FIND.replaceAll(text, list, replacement, regex)   new string for a text search
     FIND.applyDom(list, replacement, regex, root)     replace every match in the DOM, from the last to the first
     FIND.range(match)                            a live DOM Range around a match (selection, measuring)
     FIND.staticRange(match)                      a StaticRange, for painting many matches cheaply
     FIND.offsetAt(segs, node, offset)            where a DOM position sits in the flattened text, or -1

   Rules
   - A match is never empty (a pattern such as a* skips the empty hits).
   - "Whole word" means no letter, mark, digit or underscore (any script) touches either end, so it works for
     Khmer and Latin alike and for words that start or end with a symbol, such as c++.
   - In the DOM a non-breaking space is searched as a normal space. The text of all text nodes is joined, so a match may cross inline formatting (hel<b>lo</b>).
     A paragraph, list item, table cell or <br> counts as a line break, and a match never crosses one.
   - In regex mode ^ and $ match at the start and end of every line (every block in the DOM). */
const FIND = (() => {
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const WORD_U = '[\\p{L}\\p{M}\\p{N}_]';
  const WORD_ASCII = '[\\w\\u00C0-\\u024F\\u0300-\\u036F\\u0370-\\u052F\\u1780-\\u17FF]';   // fallback when the pattern cannot be compiled with the u flag
  const BLOCK = /^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE|PRE|TABLE|THEAD|TBODY|TR|TD|TH|HR|SECTION|ARTICLE|HEADER|FOOTER)$/;

  function compile(query, o = {}) {
    query = String(query ?? '');
    if (!query) return { empty: true };
    const base = o.regex ? query : esc(query);
    const flags = 'g' + (o.case ? '' : 'i') + (o.regex ? 'm' : '');
    const wrap = (cls, s) => (o.word ? `(?<!${cls})(?:${s})(?!${cls})` : s);
    try { return { re: new RegExp(wrap(WORD_U, base), flags + 'u') }; }
    catch (e) {
      if (o.regex) {
        // old-style patterns (such as \- outside a class) are rejected by the u flag; retry without it
        try { return { re: new RegExp(wrap(WORD_ASCII, base), flags) }; } catch (e2) { e = e2; }
      }
      return { error: String(e.message).replace(/^Invalid regular expression: \/[\s\S]*\/[a-z]*: /, '') };
    }
  }

  /* ---------- replacement text ---------- */
  function expand(repl, m, regex) {
    if (!regex || repl.indexOf('$') < 0) return repl;
    const groups = m.length - 1;
    return repl.replace(/\$(\$|&|`|'|<([^>]*)>|(\d{1,2}))/g, (all, t, name, num) => {
      if (t === '$') return '$';
      if (t === '&') return m[0];
      if (t === '`') return m.input.slice(0, m.index);
      if (t === "'") return m.input.slice(m.index + m[0].length);
      if (name !== undefined) return m.groups ? (m.groups[name] ?? '') : all;
      let n = +num, rest = '';
      if (num.length === 2 && (n > groups || n === 0)) { n = +num[0]; rest = num[1]; }
      if (n < 1 || n > groups) return all;
      return (m[n] ?? '') + rest;
    });
  }

  /* ---------- plain text (Markdown view) ---------- */
  function textMatches(text, re, limit = 5000) {
    const list = [];
    let truncated = false, m;
    re.lastIndex = 0;
    while ((m = re.exec(text))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      if (list.length >= limit) { truncated = true; break; }
      list.push({ start: m.index, end: m.index + m[0].length, m });
    }
    re.lastIndex = 0;
    return { list, truncated };
  }
  function replaceAll(text, list, repl, regex) {
    let out = '', last = 0;
    for (const x of list) { out += text.slice(last, x.start) + expand(repl, x.m, regex); last = x.end; }
    return out + text.slice(last);
  }

  /* ---------- the DOM (rich editor, reader) ---------- */
  function collect(root, skip) {
    let text = '', pending = false;
    const segs = [], virt = [];   // virt: where a line break was added that is not in any text node
    (function walk(n) {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          if (!c.data) continue;
          if (pending && text) { virt.push(text.length); text += '\n'; }
          pending = false;
          segs.push({ node: c, start: text.length, end: text.length + c.data.length });
          text += c.data.replace(/\u00a0/g, ' ');   // a non-breaking space (Chrome makes them when typing and pasting) matches a space; same length, so positions still line up
        } else if (c.nodeType === 1) {
          if (skip && skip(c)) continue;
          if (c.tagName === 'BR') { pending = true; continue; }
          const blk = BLOCK.test(c.tagName);
          if (blk) pending = true;
          walk(c);
          if (blk) pending = true;
        }
      }
    })(root);
    return { text, segs, virt };
  }
  // index of the segment holding position `pos` (as a start, or as an end), or -1 when it is a line break
  function locate(segs, pos, atEnd) {
    let lo = 0, hi = segs.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, s = segs[mid];
      if (atEnd ? pos <= s.start : pos < s.start) hi = mid - 1;
      else if (atEnd ? pos > s.end : pos >= s.end) lo = mid + 1;
      else return mid;
    }
    return -1;
  }
  function domMatches(root, re, opt = {}) {
    const { text, segs, virt } = collect(root, opt.skip);
    const limit = opt.limit ?? 5000, list = [];
    let truncated = false, vi = 0;
    for (const x of textMatches(text, re, Infinity).list) {
      while (vi < virt.length && virt[vi] < x.start) vi++;
      if (vi < virt.length && virt[vi] < x.end) continue;   // would cross a paragraph or line break
      const ia = locate(segs, x.start, false), ib = locate(segs, x.end, true);
      if (ia < 0 || ib < 0) continue;
      if (list.length >= limit) { truncated = true; break; }
      x.ia = ia; x.ib = ib; x.segs = segs;
      x.a = { node: segs[ia].node, off: x.start - segs[ia].start };
      x.b = { node: segs[ib].node, off: x.end - segs[ib].start };
      list.push(x);
    }
    return { list, truncated, text, segs };
  }
  function range(x) {
    const r = document.createRange();
    r.setStart(x.a.node, x.a.off);
    r.setEnd(x.b.node, x.b.off);
    return r;
  }
  // For painting only: a StaticRange is not tracked by the DOM, so thousands of them do not slow down edits the way
  // live Ranges do. The search is re-run after every edit, so they never need to follow the text.
  function staticRange(x) {
    return new StaticRange({ startContainer: x.a.node, startOffset: x.a.off, endContainer: x.b.node, endOffset: x.b.off });
  }
  function offsetAt(segs, node, offset) {
    if (!node) return -1;
    if (node.nodeType === 3) { const s = segs.find(g => g.node === node); return s ? s.start + offset : -1; }
    const child = node.childNodes[offset] || null;
    for (const s of segs) {
      if (child ? (child === s.node || child.contains(s.node) || !!(child.compareDocumentPosition(s.node) & 4)) : false) return s.start;
    }
    return child ? -1 : segs.length ? segs[segs.length - 1].end : 0;
  }
  function dropEmpty(node, root) {
    let n = node;
    while (n && n !== root && n.parentNode) {
      const empty = n.nodeType === 3 ? n.data === '' : !n.firstChild;
      if (!empty || (n.nodeType === 1 && BLOCK.test(n.tagName))) break;
      const p = n.parentNode;
      p.removeChild(n);
      n = p;
    }
  }
  // The replacement goes into the first text node of a match (so it keeps that node's formatting); the rest of the
  // match is cut out of the nodes it covered, and inline elements left empty are removed.
  function applyDom(list, repl, regex, root) {
    for (let k = list.length - 1; k >= 0; k--) {
      const x = list[k], r = expand(repl, x.m, regex);
      if (x.a.node === x.b.node) { x.a.node.replaceData(x.a.off, x.b.off - x.a.off, r); dropEmpty(x.a.node, root); continue; }
      const first = x.a.node, last = x.b.node, mid = [];
      for (let i = x.ia + 1; i < x.ib; i++) mid.push(x.segs[i].node);
      first.replaceData(x.a.off, first.data.length - x.a.off, r);
      for (const n of mid) n.data = '';
      last.deleteData(0, x.b.off);
      for (const n of [...mid, last]) dropEmpty(n, root);
      dropEmpty(first, root);
    }
    return list.length;
  }

  return { compile, textMatches, domMatches, expand, replaceAll, applyDom, range, staticRange, offsetAt, esc, version: 1 };
})();
