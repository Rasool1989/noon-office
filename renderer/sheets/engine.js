/* Noon Sheets — formula engine: tokenizer, parser, evaluator, 130 worksheet functions, number formats, dates */
(function () {
  'use strict';
  const E = window.Calc = {};

  // ================================================================ errors and helpers
  class Err { constructor(code) { this.err = code; } toString() { return this.err; } }
  const ERR = {}; for (const c of ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#SPILL!', '#CALC!']) ERR[c] = new Err(c);
  E.Err = Err; E.ERR = ERR;
  E.isErr = (v) => v instanceof Err;
  const isErr = E.isErr;

  // column letters
  E.colName = (c) => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  E.colIndex = (s) => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  E.cellName = (r, c, ar, ac) => (ac ? '$' : '') + E.colName(c) + (ar ? '$' : '') + (r + 1);
  E.rangeName = (g) => (g.r1 === g.r2 && g.c1 === g.c2 ? E.cellName(g.r1, g.c1) : E.cellName(g.r1, g.c1) + ':' + E.cellName(g.r2, g.c2));
  E.parseRef = (s) => {
    const m = /^\$?([A-Za-z]{1,3})\$?(\d+)(?::\$?([A-Za-z]{1,3})\$?(\d+))?$/.exec(String(s).trim());
    if (!m) return null;
    const r1 = +m[2] - 1, c1 = E.colIndex(m[1]);
    const r2 = m[3] ? +m[4] - 1 : r1, c2 = m[3] ? E.colIndex(m[3]) : c1;
    return { r1: Math.min(r1, r2), c1: Math.min(c1, c2), r2: Math.max(r1, r2), c2: Math.max(c1, c2) };
  };
  E.quoteSheet = (n) => (/^[A-Za-z_][A-Za-z0-9_.]*$/.test(n) && !/^[A-Za-z]{1,3}\d+$/.test(n) ? n : "'" + String(n).replace(/'/g, "''") + "'");

  // ================================================================ dates (Excel serial numbers, 1900 system)
  const EPOCH = Date.UTC(1899, 11, 30);
  E.dateToSerial = (y, m, d) => { const t = Date.UTC(y, m - 1, d); let s = (t - EPOCH) / 86400000; if (s < 61) s -= 1; return s; };
  E.jsToSerial = (dt) => { const s = E.dateToSerial(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()); return s + (dt.getHours() * 3600 + dt.getMinutes() * 60 + dt.getSeconds()) / 86400; };
  E.serialToParts = (s) => {
    let n = Math.floor(s); const frac = s - n;
    if (n < 61) n += 1; // Excel's 29 Feb 1900
    const dt = new Date(EPOCH + n * 86400000);
    let secs = Math.round(frac * 86400); if (secs >= 86400) secs = 86399;
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), wd: dt.getUTCDay(), h: Math.floor(secs / 3600), mi: Math.floor(secs / 60) % 60, s: secs % 60, ms: 0 };
  };

  // ================================================================ tokenizer
  const OPS = ['<=', '>=', '<>', '+', '-', '*', '/', '^', '&', '=', '<', '>', '%'];
  E.tokenize = function (src) {
    const toks = []; let i = 0; const n = src.length;
    const push = (type, v, text) => toks.push({ type, v, text: text != null ? text : v, pos: i });
    while (i < n) {
      const ch = src[i];
      if (/\s/.test(ch)) { let j = i; while (j < n && /\s/.test(src[j])) j++; toks.push({ type: 'ws', text: src.slice(i, j), pos: i }); i = j; continue; }
      if (ch === '"') { let j = i + 1, s = ''; while (j < n) { if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; } s += src[j++]; } toks.push({ type: 'str', v: s, text: src.slice(i, j + 1), pos: i }); i = j + 1; continue; }
      if (ch === '#') { const m = /^#(NULL!|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A|SPILL!|CALC!)/i.exec(src.slice(i)); if (m) { toks.push({ type: 'err', v: m[0].toUpperCase(), text: m[0], pos: i }); i += m[0].length; continue; } }
      if (ch === '{') { toks.push({ type: '{', text: '{', pos: i }); i++; continue; }
      if (ch === '}') { toks.push({ type: '}', text: '}', pos: i }); i++; continue; }
      if (ch === '(' || ch === ')') { toks.push({ type: ch, text: ch, pos: i }); i++; continue; }
      if (ch === ',' || ch === ';' || ch === '؛' || ch === '،') { toks.push({ type: ',', text: ch, pos: i }); i++; continue; }
      // sheet-qualified reference
      let sheet = null, start = i, j = i;
      if (ch === "'") {
        let k = i + 1, s = ''; while (k < n) { if (src[k] === "'") { if (src[k + 1] === "'") { s += "'"; k += 2; continue; } break; } s += src[k++]; }
        if (src[k + 1] === '!') { sheet = s; j = k + 2; }
      } else {
        const m = /^([^\s!'"(),;:+\-*/^&=<>{}%#]+)!/.exec(src.slice(i));
        if (m) { sheet = m[1]; j = i + m[0].length; }
      }
      const rest = src.slice(j);
      let m;
      if ((m = /^(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?(?![A-Za-z0-9_(.])/.exec(rest))) {
        toks.push({ type: m[2] ? 'range' : 'ref', sheet, a: m[1], b: m[2] || null, text: src.slice(start, j + m[0].length), pos: start }); i = j + m[0].length; continue;
      }
      if ((m = /^(\$?[A-Za-z]{1,3}):(\$?[A-Za-z]{1,3})(?![A-Za-z0-9_(])/.exec(rest))) { toks.push({ type: 'range', sheet, a: m[1], b: m[2], cols: true, text: src.slice(start, j + m[0].length), pos: start }); i = j + m[0].length; continue; }
      if ((m = /^(\$?\d+):(\$?\d+)(?![0-9.])/.exec(rest)) && (sheet || !/^\d/.test(toks.length ? '' : ''))) {
        const prev = toks.filter(x => x.type !== 'ws').pop();
        if (sheet || !prev || ['(', ',', 'op'].includes(prev.type)) { toks.push({ type: 'range', sheet, a: m[1], b: m[2], rows: true, text: src.slice(start, j + m[0].length), pos: start }); i = j + m[0].length; continue; }
      }
      if (sheet) { toks.push({ type: 'name', v: rest.split(/[^A-Za-z0-9_.\u0600-\u06FF]/)[0], sheet, text: src.slice(start, j + rest.split(/[^A-Za-z0-9_.\u0600-\u06FF]/)[0].length), pos: start }); i = j + toks[toks.length - 1].v.length; continue; }
      if ((m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i)))) { toks.push({ type: 'num', v: parseFloat(m[0]), text: m[0], pos: i }); i += m[0].length; continue; }
      if ((m = /^[A-Za-z_\\\u0600-\u06FF][A-Za-z0-9_.\u0600-\u06FF]*/.exec(src.slice(i)))) {
        const w = m[0]; let k = i + w.length; while (k < n && src[k] === ' ') k++;
        if (src[k] === '(') { toks.push({ type: 'fn', v: w.toUpperCase().replace(/^_XLFN\./, '').replace(/^_XLWS\./, ''), text: w, pos: i }); i += w.length; continue; }
        if (/^(TRUE|FALSE)$/i.test(w)) { toks.push({ type: 'bool', v: /^TRUE$/i.test(w), text: w, pos: i }); i += w.length; continue; }
        toks.push({ type: 'name', v: w, text: w, pos: i }); i += w.length; continue;
      }
      const op = OPS.find(o => src.startsWith(o, i));
      if (op) { toks.push({ type: 'op', v: op, text: op, pos: i }); i += op.length; continue; }
      if (ch === ':') { toks.push({ type: 'op', v: ':', text: ':', pos: i }); i++; continue; }
      throw ERR['#NAME?'];
    }
    return toks;
  };

  // ================================================================ parser (precedence climbing)
  const refPart = (s) => {
    const m = /^(\$?)([A-Za-z]{1,3})?(\$?)(\d+)?$/.exec(s);
    return { ac: !!m[1] && !!m[2], c: m[2] ? E.colIndex(m[2]) : null, ar: m[2] ? !!m[3] : !!m[1], r: m[4] ? +m[4] - 1 : null };
  };
  E.parse = function (src) {
    const toks = E.tokenize(src).filter(t => t.type !== 'ws');
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    const expect = (type) => { const t = next(); if (!t || t.type !== type) throw ERR['#NAME?']; return t; };
    const PREC = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
    function primary() {
      const t = next(); if (!t) throw ERR['#NAME?'];
      if (t.type === 'num') return { t: 'num', v: t.v };
      if (t.type === 'str') return { t: 'str', v: t.v };
      if (t.type === 'bool') return { t: 'bool', v: t.v };
      if (t.type === 'err') return { t: 'err', v: t.v };
      if (t.type === 'op' && (t.v === '-' || t.v === '+')) { const a = unary(); return t.v === '-' ? { t: 'neg', a } : a; }
      if (t.type === '(') { const e = expr(0); expect(')'); return e; }
      if (t.type === 'ref') { const a = refPart(t.a); return { t: 'ref', sheet: t.sheet, r: a.r, c: a.c, ar: a.ar, ac: a.ac }; }
      if (t.type === 'range') {
        const a = refPart(t.a), b = refPart(t.b);
        return { t: 'range', sheet: t.sheet, r1: t.cols ? 0 : a.r, c1: t.rows ? 0 : a.c, r2: t.cols ? 1048575 : b.r, c2: t.rows ? 16383 : b.c, cols: !!t.cols, rows: !!t.rows };
      }
      if (t.type === 'fn') {
        expect('('); const args = [];
        if (peek() && peek().type === ')') { next(); return { t: 'fn', name: t.v, args }; }
        while (true) {
          if (peek() && (peek().type === ',' || peek().type === ')')) args.push({ t: 'missing' }); else args.push(expr(0));
          const s = next(); if (!s) throw ERR['#NAME?'];
          if (s.type === ')') break; if (s.type !== ',') throw ERR['#NAME?'];
        }
        return { t: 'fn', name: t.v, args };
      }
      if (t.type === '{') {
        const rows = [[]];
        while (true) {
          const v = primary(); rows[rows.length - 1].push(v.t === 'neg' ? -v.a.v : v.v);
          const s = next(); if (s.type === '}') break;
          if (s.type === ',' && s.text === ';') rows.push([]); else if (s.type !== ',') throw ERR['#NAME?'];
        }
        return { t: 'arr', v: rows };
      }
      if (t.type === 'name') return { t: 'name', v: t.v, sheet: t.sheet };
      throw ERR['#NAME?'];
    }
    function postfix() { let e = primary(); while (peek() && peek().type === 'op' && peek().v === '%') { next(); e = { t: 'pct', a: e }; } return e; }
    function unary() { const t = peek(); if (t && t.type === 'op' && (t.v === '-' || t.v === '+')) { next(); const a = unary(); return t.v === '-' ? { t: 'neg', a } : a; } return postfix(); }
    function rangeOp() { let e = unary(); while (peek() && peek().type === 'op' && peek().v === ':') { next(); const b = unary(); e = { t: 'union', a: e, b }; } return e; }
    function expr(minP) {
      let left = rangeOp();
      while (true) {
        const t = peek(); if (!t || t.type !== 'op' || !(t.v in PREC)) break;
        const pr = PREC[t.v]; if (pr < minP) break;
        next();
        const right = expr(t.v === '^' ? pr + 1 : pr + 1);
        left = { t: 'bin', op: t.v, a: left, b: right };
      }
      return left;
    }
    const e = expr(0);
    if (p < toks.length) throw ERR['#NAME?'];
    return e;
  };

  // ================================================================ reference adjusting (copy, fill, insert/delete)
  const colRe = /^(\$?)([A-Za-z]{1,3})$/, rowRe = /^(\$?)(\d+)$/;
  function moveRef(s, dr, dc, fn) {
    const m = /^(\$?)([A-Za-z]{1,3})?(\$?)(\d+)?$/.exec(s);
    let c = m[2] ? E.colIndex(m[2]) : null, r = m[4] ? +m[4] - 1 : null;
    const ac = !!m[1] && !!m[2], ar = m[2] ? !!m[3] : !!m[1];
    if (fn) { const o = fn(r, c, ar, ac); if (o === null) return null; r = o.r; c = o.c; }
    else { if (c != null && !ac) c += dc; if (r != null && !ar) r += dr; }
    if ((c != null && (c < 0 || c > 16383)) || (r != null && (r < 0 || r > 1048575))) return null;
    return (c != null ? (ac ? '$' : '') + E.colName(c) : '') + (r != null ? (ar ? '$' : '') + (r + 1) : '');
  }
  /** shift relative references by (dr, dc) — used when copying and filling */
  E.shiftFormula = function (f, dr, dc) {
    let toks; try { toks = E.tokenize(f); } catch { return f; }
    return toks.map(t => {
      if (t.type !== 'ref' && t.type !== 'range') return t.text;
      const pre = t.text.slice(0, t.text.length - (t.a.length + (t.b ? t.b.length + 1 : 0)));
      const a = moveRef(t.a, dr, dc), b = t.b ? moveRef(t.b, dr, dc) : null;
      if (a == null || (t.b && b == null)) return pre + '#REF!';
      return pre + a + (t.b ? ':' + b : '');
    }).join('');
  };
  /** rows/columns inserted (count > 0) or deleted (count < 0) at index `at` in sheet `sheetName` */
  E.adjustFormula = function (f, ownSheet, sheetName, axis, at, count) {
    let toks; try { toks = E.tokenize(f); } catch { return f; }
    return toks.map(t => {
      if (t.type !== 'ref' && t.type !== 'range') return t.text;
      const target = t.sheet || ownSheet;
      if (target !== sheetName) return t.text;
      const pre = t.text.slice(0, t.text.length - (t.a.length + (t.b ? t.b.length + 1 : 0)));
      const fix = (r, c, ar, ac) => {
        let v = axis === 'row' ? r : c; if (v == null) return { r, c };
        if (count > 0) { if (v >= at) v += count; }
        else { const del = -count; if (v >= at && v < at + del) return 'DEL'; if (v >= at + del) v -= del; }
        return axis === 'row' ? { r: v, c } : { r, c: v };
      };
      if (!t.b) { let dead = false; const a = moveRef(t.a, 0, 0, (r, c, ar, ac) => { const o = fix(r, c); if (o === 'DEL') { dead = true; return null; } return o; }); return dead || a == null ? pre + '#REF!' : pre + a; }
      // a range shrinks when part of it is deleted, and grows when rows are inserted inside it
      const A = refPart(t.a), B = refPart(t.b);
      let lo = axis === 'row' ? A.r : A.c, hi = axis === 'row' ? B.r : B.c;
      if (lo == null) return t.text;
      if (count > 0) { if (lo >= at) lo += count; if (hi >= at) hi += count; }
      else { const del = -count, end = at + del - 1; if (lo >= at && hi <= end) return pre + '#REF!'; if (lo > end) lo -= del; else if (lo >= at) lo = at; if (hi > end) hi -= del; else if (hi >= at) hi = at - 1; }
      const mk = (P, v) => { const r = axis === 'row' ? v : P.r, c = axis === 'row' ? P.c : v; return (c != null ? (P.ac ? '$' : '') + E.colName(c) : '') + (r != null ? (P.ar ? '$' : '') + (r + 1) : ''); };
      return pre + mk(A, lo) + ':' + mk(B, hi);
    }).join('');
  };
  E.renameSheetInFormula = function (f, oldName, newName) {
    let toks; try { toks = E.tokenize(f); } catch { return f; }
    return toks.map(t => ((t.type === 'ref' || t.type === 'range' || t.type === 'name') && t.sheet === oldName ? E.quoteSheet(newName) + '!' + t.text.slice(t.text.lastIndexOf('!') + 1) : t.text)).join('');
  };
  /** references in a formula, for highlighting while editing */
  E.refsIn = function (f) {
    let toks; try { toks = E.tokenize(f); } catch { return []; }
    return toks.filter(t => t.type === 'ref' || t.type === 'range').map(t => ({ text: t.text, pos: t.pos, sheet: t.sheet, g: E.parseRef(t.b ? t.a + ':' + t.b : t.a) })).filter(x => x.g);
  };

  // ================================================================ evaluation
  // A range value passed to functions
  class Range {
    constructor(book, si, r1, c1, r2, c2) { this.book = book; this.si = si; this.r1 = r1; this.c1 = c1; this.r2 = r2; this.c2 = c2; }
    get rows() { return this.r2 - this.r1 + 1; } get cols() { return this.c2 - this.c1 + 1; }
    clip() { const used = this.book.usedBounds(this.si); return new Range(this.book, this.si, this.r1, this.c1, Math.min(this.r2, Math.max(this.r1, used.r2)), Math.min(this.c2, Math.max(this.c1, used.c2))); }
    get(i, j) { return this.book.valueAt(this.si, this.r1 + i, this.c1 + j); }
    *values() { const c = this.clip(); for (let r = c.r1; r <= c.r2; r++) for (let k = c.c1; k <= c.c2; k++) yield this.book.valueAt(this.si, r, k); }
    toArray() { const c = this.clip(); const out = []; for (let r = c.r1; r <= c.r2; r++) { const row = []; for (let k = c.c1; k <= c.c2; k++) row.push(this.book.valueAt(this.si, r, k)); out.push(row); } return out; }
  }
  E.Range = Range;
  // array value: { arr: [[...]] }
  const isRange = (v) => v instanceof Range;
  const isArr = (v) => v && v.arr;
  const to2D = (v) => (isRange(v) ? v.toArray() : isArr(v) ? v.arr : [[v]]);
  const scalar = (v) => {
    if (isRange(v)) { if (v.rows === 1 && v.cols === 1) return v.get(0, 0); return v.get(0, 0); }
    if (isArr(v)) return v.arr[0][0];
    return v;
  };
  const toNum = (v) => {
    v = scalar(v);
    if (isErr(v)) throw v;
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    const n = E.parseNumber(String(v)); if (n != null) return n.v;
    throw ERR['#VALUE!'];
  };
  const toStr = (v) => { v = scalar(v); if (isErr(v)) throw v; if (v == null) return ''; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; if (typeof v === 'number') return E.generalNumber(v); return String(v); };
  const toBool = (v) => { v = scalar(v); if (isErr(v)) throw v; if (typeof v === 'boolean') return v; if (typeof v === 'number') return v !== 0; if (v == null || v === '') return false; if (/^true$/i.test(v)) return true; if (/^false$/i.test(v)) return false; throw ERR['#VALUE!']; };
  E.toNum = toNum; E.toStr = toStr;
  // flatten arguments for SUM-like functions: numbers in ranges only, direct args coerced
  function nums(args, opts = {}) {
    const out = [];
    for (const a of args) {
      if (a && a.t === 'missing') continue;
      if (isRange(a) || isArr(a)) {
        for (const v of (isRange(a) ? a.values() : a.arr.flat())) {
          if (isErr(v)) throw v;
          if (typeof v === 'number') out.push(v);
          else if (opts.a && typeof v === 'boolean') out.push(v ? 1 : 0);
          else if (opts.a && typeof v === 'string') out.push(0);
        }
      } else if (isErr(a)) throw a;
      else if (a == null) out.push(0);
      else out.push(toNum(a));
    }
    return out;
  }
  const flat = (args) => { const out = []; for (const a of args) { if (isRange(a)) for (const v of a.values()) out.push(v); else if (isArr(a)) out.push(...a.arr.flat()); else out.push(a); } return out; };

  // criteria for COUNTIF, SUMIF, …
  function criteria(c) {
    c = scalar(c);
    if (typeof c === 'number' || typeof c === 'boolean') return (v) => v === c || (typeof v === 'string' && E.parseNumber(v) && E.parseNumber(v).v === c);
    let s = String(c == null ? '' : c), op = '=';
    const m = /^(<=|>=|<>|=|<|>)(.*)$/s.exec(s); if (m) { op = m[1]; s = m[2]; }
    const n = E.parseNumber(s);
    if (n && s !== '') {
      const x = n.v;
      return (v) => { if (typeof v !== 'number') { if (op === '<>') return true; return false; } return op === '=' ? v === x : op === '<>' ? v !== x : op === '<' ? v < x : op === '>' ? v > x : op === '<=' ? v <= x : v >= x; };
    }
    if (s === '' && op === '=') return (v) => v == null || v === '';
    if (s === '' && op === '<>') return (v) => !(v == null || v === '');
    const re = new RegExp('^' + s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/~\*/g, '\u0001').replace(/~\?/g, '\u0002').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/\u0001/g, '\\*').replace(/\u0002/g, '\\?') + '$', 'is');
    const ls = s.toLowerCase();
    if (op === '=') return (v) => typeof v === 'string' ? re.test(v) : (typeof v === 'boolean' ? String(v).toUpperCase() === s.toUpperCase() : false);
    if (op === '<>') return (v) => !(typeof v === 'string' && re.test(v));
    return (v) => { if (typeof v !== 'string') return false; const cmp = v.toLowerCase().localeCompare(ls); return op === '<' ? cmp < 0 : op === '>' ? cmp > 0 : op === '<=' ? cmp <= 0 : cmp >= 0; };
  }
  function ifsPairs(args, start) {
    const pairs = [];
    for (let i = start; i + 1 < args.length; i += 2) { if (!isRange(args[i])) throw ERR['#VALUE!']; pairs.push([args[i], criteria(args[i + 1])]); }
    return pairs;
  }
  const matchAll = (pairs, i, j) => pairs.every(([rg, f]) => f(rg.get(i, j)));

  function compare(a, b) {
    // Excel ordering: numbers < text < logical; text comparisons are case-insensitive
    const rank = (v) => (v == null || v === '' ? 0 : typeof v === 'number' ? 1 : typeof v === 'string' ? 2 : typeof v === 'boolean' ? 3 : 4);
    if (a == null || a === '') a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
    if (b == null || b === '') b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (typeof a === 'string') return a.toLowerCase().localeCompare(b.toLowerCase());
    return a < b ? -1 : a > b ? 1 : 0;
  }
  E.compare = compare;

  // ------------------------------------------------ evaluator
  E.evaluate = function (ast, ctx) {
    try { return ev(ast, ctx); } catch (e) { if (isErr(e)) return e; console.warn(e); return ERR['#VALUE!']; }
  };
  function sheetIdx(ctx, name) { if (name == null) return ctx.si; const i = ctx.book.sheetIndex(name); if (i < 0) throw ERR['#REF!']; return i; }
  function ev(n, ctx) {
    switch (n.t) {
      case 'num': case 'str': case 'bool': return n.v;
      case 'err': return ERR[n.v] || new Err(n.v);
      case 'missing': return null;
      case 'arr': return { arr: n.v };
      case 'ref': return ctx.book.valueAt(sheetIdx(ctx, n.sheet), n.r, n.c);
      case 'range': return new Range(ctx.book, sheetIdx(ctx, n.sheet), n.r1, n.c1, n.r2, n.c2);
      case 'union': {
        const a = refOf(n.a, ctx), b = refOf(n.b, ctx); if (!a || !b) throw ERR['#VALUE!'];
        return new Range(ctx.book, a.si, Math.min(a.r1, b.r1), Math.min(a.c1, b.c1), Math.max(a.r2, b.r2), Math.max(a.c2, b.c2));
      }
      case 'name': {
        const d = ctx.book.resolveName(n.v, ctx.si);
        if (!d) throw ERR['#NAME?'];
        return ev(d, ctx);
      }
      case 'neg': return liftUn(ev(n.a, ctx), (x) => -toNum(x));
      case 'pct': return liftUn(ev(n.a, ctx), (x) => toNum(x) / 100);
      case 'bin': return liftBin(n.op, ev(n.a, ctx), ev(n.b, ctx), ctx);
      case 'fn': {
        const F = FN[n.name];
        if (!F) throw ERR['#NAME?'];
        if (F.lazy) return F(n.args, ctx);
        const args = n.args.map(a => (a.t === 'missing' ? { t: 'missing' } : ev(a, ctx)));
        ctx.fnName = n.name;
        return F(args, ctx);
      }
    }
    throw ERR['#VALUE!'];
  }
  function refOf(n, ctx) {
    if (n.t === 'ref') return { si: sheetIdx(ctx, n.sheet), r1: n.r, c1: n.c, r2: n.r, c2: n.c };
    if (n.t === 'range') return { si: sheetIdx(ctx, n.sheet), r1: n.r1, c1: n.c1, r2: n.r2, c2: n.c2 };
    const v = ev(n, ctx); if (isRange(v)) return { si: v.si, r1: v.r1, c1: v.c1, r2: v.r2, c2: v.c2 };
    return null;
  }
  E.refOf = refOf;
  const liftUn = (v, f) => { if (isRange(v) || isArr(v)) { const a = to2D(v); if (a.length === 1 && a[0].length === 1) return f(a[0][0]); return { arr: a.map(r => r.map(x => { try { return f(x); } catch (e) { if (isErr(e)) return e; throw e; } })) }; } return f(v); };
  function binScalar(op, a, b) {
    if (isErr(a)) return a; if (isErr(b)) return b;
    switch (op) {
      case '+': return toNum(a) + toNum(b);
      case '-': return toNum(a) - toNum(b);
      case '*': return toNum(a) * toNum(b);
      case '/': { const d = toNum(b); if (d === 0) throw ERR['#DIV/0!']; return toNum(a) / d; }
      case '^': { const r = Math.pow(toNum(a), toNum(b)); if (!isFinite(r) || isNaN(r)) throw ERR['#NUM!']; return r; }
      case '&': return toStr(a) + toStr(b);
      case '=': return compare(a, b) === 0;
      case '<>': return compare(a, b) !== 0;
      case '<': return compare(a, b) < 0;
      case '>': return compare(a, b) > 0;
      case '<=': return compare(a, b) <= 0;
      case '>=': return compare(a, b) >= 0;
    }
  }
  function liftBin(op, a, b, ctx) {
    const ma = isRange(a) || isArr(a), mb = isRange(b) || isArr(b);
    if (!ma && !mb) return binScalar(op, a, b);
    // in a single cell, a range is reduced to the value in the same row or column (implicit intersection) unless inside an array function
    if (!ctx.arrayMode) {
      const pick = (v) => { if (!isRange(v)) return isArr(v) ? v.arr[0][0] : v; if (v.rows === 1 && v.cols === 1) return v.get(0, 0); if (v.cols === 1 && ctx.r >= v.r1 && ctx.r <= v.r2 && v.si === ctx.si) return v.get(ctx.r - v.r1, 0); if (v.rows === 1 && ctx.c >= v.c1 && ctx.c <= v.c2 && v.si === ctx.si) return v.get(0, ctx.c - v.c1); return ERR['#VALUE!']; };
      return binScalar(op, pick(a), pick(b));
    }
    const A = to2D(a), B = to2D(b);
    const R = Math.max(A.length, B.length), C = Math.max(A[0].length, B[0].length);
    const out = [];
    for (let i = 0; i < R; i++) { const row = []; for (let j = 0; j < C; j++) { const x = A[A.length === 1 ? 0 : i] ? A[A.length === 1 ? 0 : i][A[0].length === 1 ? 0 : j] : ERR['#N/A']; const y = B[B.length === 1 ? 0 : i] ? B[B.length === 1 ? 0 : i][B[0].length === 1 ? 0 : j] : ERR['#N/A']; try { row.push(binScalar(op, x, y)); } catch (e) { row.push(isErr(e) ? e : ERR['#VALUE!']); } } out.push(row); }
    return { arr: out };
  }
  const arrayEval = (node, ctx) => { const was = ctx.arrayMode; ctx.arrayMode = true; try { return ev(node, ctx); } finally { ctx.arrayMode = was; } };

  // ================================================================ functions
  const FN = E.FN = {};
  const def = (names, f, meta) => { for (const n of names.split(' ')) { FN[n] = f; if (meta) FN[n].meta = meta; } };
  const num1 = (f) => (a) => f(toNum(a[0]));
  const checkNum = (x) => { if (!isFinite(x) || isNaN(x)) throw ERR['#NUM!']; return x; };
  const roundTo = (x, d, mode) => { const p = Math.pow(10, d); const y = x * p; const r = mode === 'up' ? Math.sign(y) * Math.ceil(Math.abs(y) - 1e-9) : mode === 'down' ? Math.trunc(y + Math.sign(y) * 1e-9) : Math.sign(y) * Math.round(Math.abs(y) + 1e-9); return r / p; };
  const argOr = (a, i, d) => (a[i] === undefined || (a[i] && a[i].t === 'missing') ? d : a[i]);

  // ---- math
  def('SUM', (a) => nums(a).reduce((s, x) => s + x, 0));
  def('PRODUCT', (a) => nums(a).reduce((s, x) => s * x, 1));
  def('AVERAGE', (a) => { const v = nums(a); if (!v.length) throw ERR['#DIV/0!']; return v.reduce((s, x) => s + x, 0) / v.length; });
  def('AVERAGEA', (a) => { const v = nums(a, { a: true }); if (!v.length) throw ERR['#DIV/0!']; return v.reduce((s, x) => s + x, 0) / v.length; });
  def('MIN', (a) => { const v = nums(a); return v.length ? Math.min(...v) : 0; });
  def('MAX', (a) => { const v = nums(a); return v.length ? Math.max(...v) : 0; });
  def('MINA', (a) => { const v = nums(a, { a: true }); return v.length ? Math.min(...v) : 0; });
  def('MAXA', (a) => { const v = nums(a, { a: true }); return v.length ? Math.max(...v) : 0; });
  def('COUNT', (a) => flat(a).filter(v => typeof v === 'number').length + a.filter(x => !isRange(x) && !isArr(x) && typeof x === 'string' && E.parseNumber(x)).length);
  def('COUNTA', (a) => flat(a.filter(x => !(x && x.t === 'missing'))).filter(v => v != null && v !== '').length);
  def('COUNTBLANK', (a) => flat(a).filter(v => v == null || v === '').length);
  def('COUNTIF', (a) => { const f = criteria(a[1]); return flat([a[0]]).filter(f).length; });
  def('COUNTIFS', (a) => { const P = ifsPairs(a, 0); const R = P[0][0]; let n = 0; for (let i = 0; i < R.rows; i++) for (let j = 0; j < R.cols; j++) if (matchAll(P, i, j)) n++; return n; });
  def('SUMIF', (a) => { const R = a[0], f = criteria(a[1]), S = argOr(a, 2, R); if (!isRange(R)) throw ERR['#VALUE!']; let s = 0; const c = R.clip(); for (let i = 0; i <= c.r2 - R.r1; i++) for (let j = 0; j <= c.c2 - R.c1; j++) if (f(R.get(i, j))) { const v = S.get(i, j); if (typeof v === 'number') s += v; } return s; });
  def('SUMIFS', (a) => { const S = a[0]; const P = ifsPairs(a, 1); let s = 0; const c = S.clip(); for (let i = 0; i <= c.r2 - S.r1; i++) for (let j = 0; j <= c.c2 - S.c1; j++) if (matchAll(P, i, j)) { const v = S.get(i, j); if (typeof v === 'number') s += v; } return s; });
  def('AVERAGEIF', (a) => { const R = a[0], f = criteria(a[1]), S = argOr(a, 2, R); let s = 0, n = 0; const c = R.clip(); for (let i = 0; i <= c.r2 - R.r1; i++) for (let j = 0; j <= c.c2 - R.c1; j++) if (f(R.get(i, j))) { const v = S.get(i, j); if (typeof v === 'number') { s += v; n++; } } if (!n) throw ERR['#DIV/0!']; return s / n; });
  def('AVERAGEIFS', (a) => { const S = a[0]; const P = ifsPairs(a, 1); let s = 0, n = 0; const c = S.clip(); for (let i = 0; i <= c.r2 - S.r1; i++) for (let j = 0; j <= c.c2 - S.c1; j++) if (matchAll(P, i, j)) { const v = S.get(i, j); if (typeof v === 'number') { s += v; n++; } } if (!n) throw ERR['#DIV/0!']; return s / n; });
  def('MAXIFS', (a) => { const S = a[0]; const P = ifsPairs(a, 1); const v = []; const c = S.clip(); for (let i = 0; i <= c.r2 - S.r1; i++) for (let j = 0; j <= c.c2 - S.c1; j++) if (matchAll(P, i, j) && typeof S.get(i, j) === 'number') v.push(S.get(i, j)); return v.length ? Math.max(...v) : 0; });
  def('MINIFS', (a) => { const S = a[0]; const P = ifsPairs(a, 1); const v = []; const c = S.clip(); for (let i = 0; i <= c.r2 - S.r1; i++) for (let j = 0; j <= c.c2 - S.c1; j++) if (matchAll(P, i, j) && typeof S.get(i, j) === 'number') v.push(S.get(i, j)); return v.length ? Math.min(...v) : 0; });
  def('SUMPRODUCT', (a) => { const A = a.map(to2D); const R = A[0].length, C = A[0][0].length; let s = 0; for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { let p = 1; for (const m of A) { const v = m[i] && m[i][j]; if (isErr(v)) throw v; p *= typeof v === 'number' ? v : 0; } s += p; } return s; });
  FN.SUMPRODUCT.lazy = false;
  def('SUMSQ', (a) => nums(a).reduce((s, x) => s + x * x, 0));
  def('ROUND', (a) => roundTo(toNum(a[0]), toNum(argOr(a, 1, 0)), 'n'));
  def('ROUNDUP', (a) => roundTo(toNum(a[0]), toNum(argOr(a, 1, 0)), 'up'));
  def('ROUNDDOWN', (a) => roundTo(toNum(a[0]), toNum(argOr(a, 1, 0)), 'down'));
  def('TRUNC', (a) => roundTo(toNum(a[0]), toNum(argOr(a, 1, 0)), 'down'));
  def('INT', num1(Math.floor));
  def('ABS', num1(Math.abs));
  def('SIGN', num1(Math.sign));
  def('SQRT', num1((x) => { if (x < 0) throw ERR['#NUM!']; return Math.sqrt(x); }));
  def('POWER', (a) => checkNum(Math.pow(toNum(a[0]), toNum(a[1]))));
  def('MOD', (a) => { const n = toNum(a[0]), d = toNum(a[1]); if (d === 0) throw ERR['#DIV/0!']; return n - d * Math.floor(n / d); });
  def('QUOTIENT', (a) => { const d = toNum(a[1]); if (d === 0) throw ERR['#DIV/0!']; return Math.trunc(toNum(a[0]) / d); });
  def('EXP', num1(Math.exp));
  def('LN', num1((x) => { if (x <= 0) throw ERR['#NUM!']; return Math.log(x); }));
  def('LOG10', num1((x) => { if (x <= 0) throw ERR['#NUM!']; return Math.log10(x); }));
  def('LOG', (a) => { const x = toNum(a[0]), b = toNum(argOr(a, 1, 10)); if (x <= 0 || b <= 0 || b === 1) throw ERR['#NUM!']; return Math.log(x) / Math.log(b); });
  def('PI', () => Math.PI);
  def('RAND', () => Math.random()); FN.RAND.volatile = true;
  def('RANDBETWEEN', (a) => { const lo = Math.ceil(toNum(a[0])), hi = Math.floor(toNum(a[1])); return lo + Math.floor(Math.random() * (hi - lo + 1)); }); FN.RANDBETWEEN.volatile = true;
  def('CEILING CEILING.MATH', (a) => { const x = toNum(a[0]), s = toNum(argOr(a, 1, 1)); if (s === 0) return 0; return Math.ceil(x / s - 1e-12) * s; });
  def('FLOOR FLOOR.MATH', (a) => { const x = toNum(a[0]), s = toNum(argOr(a, 1, 1)); if (s === 0) throw ERR['#DIV/0!']; return Math.floor(x / s + 1e-12) * s; });
  def('MROUND', (a) => { const x = toNum(a[0]), m = toNum(a[1]); if (m === 0) return 0; if (Math.sign(x) * Math.sign(m) < 0) throw ERR['#NUM!']; return Math.round(x / m) * m; });
  def('EVEN', num1((x) => { const y = Math.ceil(Math.abs(x) / 2) * 2; return x < 0 ? -y : y; }));
  def('ODD', num1((x) => { let y = Math.ceil(Math.abs(x)); if (y % 2 === 0) y++; return x < 0 ? -y : y; }));
  def('FACT', num1((x) => { if (x < 0) throw ERR['#NUM!']; let r = 1; for (let i = 2; i <= Math.floor(x); i++) r *= i; return r; }));
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  def('GCD', (a) => nums(a).map(Math.floor).reduce((s, x) => gcd(s, x), 0));
  def('LCM', (a) => nums(a).map(Math.floor).reduce((s, x) => (s && x ? (s * x) / gcd(s, x) : 0), 1));
  def('SIN', num1(Math.sin)); def('COS', num1(Math.cos)); def('TAN', num1(Math.tan));
  def('ASIN', num1(Math.asin)); def('ACOS', num1(Math.acos)); def('ATAN', num1(Math.atan)); def('ATAN2', (a) => Math.atan2(toNum(a[1]), toNum(a[0])));
  def('DEGREES', num1((x) => (x * 180) / Math.PI)); def('RADIANS', num1((x) => (x * Math.PI) / 180));
  const sorted = (a) => nums(a).sort((x, y) => x - y);
  def('MEDIAN', (a) => { const v = sorted(a); if (!v.length) throw ERR['#NUM!']; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; });
  def('MODE MODE.SNGL', (a) => { const v = nums(a); const c = new Map(); let best = null, bc = 1; for (const x of v) { const k = (c.get(x) || 0) + 1; c.set(x, k); if (k > bc) { bc = k; best = x; } } if (best == null) throw ERR['#N/A']; return best; });
  const variance = (v, pop) => { const n = v.length; if (n < (pop ? 1 : 2)) throw ERR['#DIV/0!']; const m = v.reduce((s, x) => s + x, 0) / n; return v.reduce((s, x) => s + (x - m) * (x - m), 0) / (n - (pop ? 0 : 1)); };
  def('VAR VAR.S', (a) => variance(nums(a), false)); def('VARP VAR.P', (a) => variance(nums(a), true));
  def('STDEV STDEV.S', (a) => Math.sqrt(variance(nums(a), false))); def('STDEVP STDEV.P', (a) => Math.sqrt(variance(nums(a), true)));
  def('LARGE', (a) => { const v = sorted([a[0]]).reverse(), k = toNum(a[1]); if (k < 1 || k > v.length) throw ERR['#NUM!']; return v[Math.ceil(k) - 1]; });
  def('SMALL', (a) => { const v = sorted([a[0]]), k = toNum(a[1]); if (k < 1 || k > v.length) throw ERR['#NUM!']; return v[Math.ceil(k) - 1]; });
  def('RANK RANK.EQ', (a) => { const x = toNum(a[0]); const v = nums([a[1]]); const asc = toNum(argOr(a, 2, 0)) !== 0; if (!v.includes(x)) throw ERR['#N/A']; return 1 + v.filter(y => (asc ? y < x : y > x)).length; });
  const pctl = (v, p) => { if (!v.length || p < 0 || p > 1) throw ERR['#NUM!']; const h = (v.length - 1) * p, lo = Math.floor(h); return v[lo] + (h - lo) * ((v[lo + 1] != null ? v[lo + 1] : v[lo]) - v[lo]); };
  def('PERCENTILE PERCENTILE.INC', (a) => pctl(sorted([a[0]]), toNum(a[1])));
  def('QUARTILE QUARTILE.INC', (a) => pctl(sorted([a[0]]), toNum(a[1]) / 4));
  def('CORREL', (a) => { const x = to2D(a[0]).flat(), y = to2D(a[1]).flat(); const P = []; x.forEach((v, i) => { if (typeof v === 'number' && typeof y[i] === 'number') P.push([v, y[i]]); }); const n = P.length; if (n < 2) throw ERR['#DIV/0!']; const mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n; let sxy = 0, sx = 0, sy = 0; for (const [u, w] of P) { sxy += (u - mx) * (w - my); sx += (u - mx) ** 2; sy += (w - my) ** 2; } return sxy / Math.sqrt(sx * sy); });
  // SUBTOTAL leaves out other SUBTOTAL results and rows hidden by a filter (function numbers 101-111 also leave out rows hidden by hand);
  // AGGREGATE's option says what to leave out
  def('SUBTOTAL AGGREGATE', (a, ctx) => {
    const agg = ctx.fnName === 'AGGREGATE'; const raw = toNum(a[0]); const code = raw % 100;
    const map = { 1: 'AVERAGE', 2: 'COUNT', 3: 'COUNTA', 4: 'MAX', 5: 'MIN', 6: 'PRODUCT', 7: 'STDEV', 8: 'STDEVP', 9: 'SUM', 10: 'VAR', 11: 'VARP', 12: 'MEDIAN', 13: 'MODE', 14: 'LARGE', 15: 'SMALL' };
    const f = FN[map[code]]; if (!f || (!agg && code > 11)) throw ERR['#VALUE!'];
    const opt = agg ? toNum(argOr(a, 1, 0)) : 0;
    const skipNested = !agg || opt <= 3, skipManual = agg ? [1, 3, 5, 7].includes(opt) : raw > 100, skipErr = agg && [2, 3, 6, 7].includes(opt);
    const nested = /\b(SUBTOTAL|AGGREGATE)\s*\(/i;
    const keep = (x) => {
      if (!isRange(x) || x.si >= 100000) return x;
      const sh = ctx.book.sheets[x.si]; if (!sh) return x;
      const fh = new Set([...(sh.filter && sh.filter.hidden) || [], ...(sh.advFilter && sh.advFilter.hidden) || []]);
      return { arr: x.toArray().map((row, i) => row.map((v, j) => {
        const r = x.r1 + i, c = x.c1 + j; const cell = sh.get(r, c);
        if (skipNested && cell && cell.f && nested.test(cell.f)) return null;
        if (sh.hiddenR.has(r) && (skipManual || fh.has(r))) return null;
        if (skipErr && isErr(v)) return null;
        return v;
      })) };
    };
    let rest = a.slice(agg ? 2 : 1);
    if (agg && code >= 14) rest = [keep(rest[0]), rest[1]]; else rest = rest.map(keep);
    return f(rest, ctx);
  });
  // What-If data tables: {=TABLE(row_input, column_input)} — worked out by the workbook
  FN.TABLE = (args, ctx) => (ctx.book.tableValue ? ctx.book.tableValue(ctx.si, ctx.r, ctx.c) : ERR['#N/A']); FN.TABLE.lazy = true;

  // ---- logical
  FN.IF = (args, ctx) => { const c = toBool(ev(args[0], ctx)); const n = c ? args[1] : args[2]; if (!n || n.t === 'missing') return c ? (args[1] ? 0 : true) : false; const v = ev(n, ctx); return v; };
  FN.IF.lazy = true;
  FN.IFS = (args, ctx) => { for (let i = 0; i + 1 < args.length; i += 2) if (toBool(ev(args[i], ctx))) return ev(args[i + 1], ctx); throw ERR['#N/A']; }; FN.IFS.lazy = true;
  FN.IFERROR = (args, ctx) => { let v; try { v = ev(args[0], ctx); v = isRange(v) ? scalar(v) : v; } catch (e) { if (isErr(e)) v = e; else throw e; } return isErr(v) ? ev(args[1], ctx) : v; }; FN.IFERROR.lazy = true;
  FN.IFNA = (args, ctx) => { let v; try { v = ev(args[0], ctx); v = isRange(v) ? scalar(v) : v; } catch (e) { if (isErr(e)) v = e; else throw e; } return isErr(v) && v.err === '#N/A' ? ev(args[1], ctx) : v; }; FN.IFNA.lazy = true;
  FN.SWITCH = (args, ctx) => { const v = scalar(ev(args[0], ctx)); for (let i = 1; i + 1 < args.length; i += 2) if (compare(v, scalar(ev(args[i], ctx))) === 0) return ev(args[i + 1], ctx); if (args.length % 2 === 0) return ev(args[args.length - 1], ctx); throw ERR['#N/A']; }; FN.SWITCH.lazy = true;
  FN.CHOOSE = (args, ctx) => { const i = Math.floor(toNum(ev(args[0], ctx))); if (i < 1 || i >= args.length) throw ERR['#VALUE!']; return ev(args[i], ctx); }; FN.CHOOSE.lazy = true;
  const bools = (a) => flat(a).filter(v => v != null && v !== '' && typeof v !== 'string').map(v => { if (isErr(v)) throw v; return !!v; });
  def('AND', (a) => { const v = bools(a); if (!v.length) throw ERR['#VALUE!']; return v.every(Boolean); });
  def('OR', (a) => { const v = bools(a); if (!v.length) throw ERR['#VALUE!']; return v.some(Boolean); });
  def('XOR', (a) => bools(a).filter(Boolean).length % 2 === 1);
  def('NOT', (a) => !toBool(a[0]));
  def('TRUE', () => true); def('FALSE', () => false);

  // ---- text
  def('CONCATENATE', (a) => a.map(toStr).join(''));
  def('CONCAT', (a) => flat(a).map(v => (isErr(v) ? (() => { throw v; })() : toStr(v))).join(''));
  def('TEXTJOIN', (a) => { const d = toStr(a[0]), skip = toBool(a[1]); return flat(a.slice(2)).map(toStr).filter(s => !(skip && s === '')).join(d); });
  def('LEFT', (a) => Array.from(toStr(a[0])).slice(0, toNum(argOr(a, 1, 1))).join(''));
  def('RIGHT', (a) => { const s = Array.from(toStr(a[0])), n = toNum(argOr(a, 1, 1)); return n <= 0 ? '' : s.slice(-n).join(''); });
  def('MID', (a) => { const s = Array.from(toStr(a[0])), st = toNum(a[1]), n = toNum(a[2]); if (st < 1 || n < 0) throw ERR['#VALUE!']; return s.slice(st - 1, st - 1 + n).join(''); });
  def('LEN', (a) => Array.from(toStr(a[0])).length);
  def('LOWER', (a) => toStr(a[0]).toLowerCase()); def('UPPER', (a) => toStr(a[0]).toUpperCase());
  def('PROPER', (a) => toStr(a[0]).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (m, p, c) => p + c.toUpperCase()));
  def('TRIM', (a) => toStr(a[0]).replace(/ +/g, ' ').trim());
  def('CLEAN', (a) => toStr(a[0]).replace(/[\x00-\x1F]/g, ''));
  def('SUBSTITUTE', (a) => { const s = toStr(a[0]), o = toStr(a[1]), nw = toStr(a[2]); if (!o) return s; const inst = argOr(a, 3, null); if (inst == null) return s.split(o).join(nw); let k = toNum(inst), idx = -1; while (k-- > 0) { idx = s.indexOf(o, idx + 1); if (idx < 0) return s; } return s.slice(0, idx) + nw + s.slice(idx + o.length); });
  def('REPLACE', (a) => { const s = toStr(a[0]), st = toNum(a[1]), n = toNum(a[2]); return s.slice(0, st - 1) + toStr(a[3]) + s.slice(st - 1 + n); });
  def('FIND', (a) => { const i = toStr(a[1]).indexOf(toStr(a[0]), toNum(argOr(a, 2, 1)) - 1); if (i < 0) throw ERR['#VALUE!']; return i + 1; });
  def('SEARCH', (a) => { const pat = toStr(a[0]); const re = new RegExp(pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.'), 'i'); const s = toStr(a[1]); const st = toNum(argOr(a, 2, 1)) - 1; const m = re.exec(s.slice(st)); if (!m) throw ERR['#VALUE!']; return m.index + st + 1; });
  def('REPT', (a) => { const n = toNum(a[1]); if (n < 0) throw ERR['#VALUE!']; return toStr(a[0]).repeat(Math.floor(n)); });
  def('EXACT', (a) => toStr(a[0]) === toStr(a[1]));
  def('CHAR UNICHAR', (a) => String.fromCodePoint(toNum(a[0])));
  def('CODE UNICODE', (a) => { const s = toStr(a[0]); if (!s) throw ERR['#VALUE!']; return s.codePointAt(0); });
  def('T', (a) => { const v = scalar(a[0]); return typeof v === 'string' ? v : ''; });
  def('N', (a) => { const v = scalar(a[0]); return typeof v === 'number' ? v : typeof v === 'boolean' ? +v : 0; });
  def('VALUE NUMBERVALUE', (a) => { const v = scalar(a[0]); if (typeof v === 'number') return v; const n = E.parseInput(FW.fromHindi(toStr(v))); if (n.t !== 'n') throw ERR['#VALUE!']; return n.v; });
  def('TEXT', (a) => E.formatValue(scalar(a[0]), toStr(a[1])).text);
  def('FIXED', (a) => { const d = toNum(argOr(a, 1, 2)); const x = roundTo(toNum(a[0]), d, 'n'); return toBool(argOr(a, 2, false)) ? x.toFixed(Math.max(0, d)) : x.toLocaleString('en-US', { minimumFractionDigits: Math.max(0, d), maximumFractionDigits: Math.max(0, d) }); });
  def('DOLLAR', (a) => E.formatValue(toNum(a[0]), '$#,##0.' + '0'.repeat(Math.max(0, toNum(argOr(a, 1, 2))))).text);

  // ---- information
  def('ISBLANK', (a) => { const v = scalar(a[0]); return v == null; });
  def('ISNUMBER', (a) => typeof scalar(a[0]) === 'number');
  def('ISTEXT', (a) => typeof scalar(a[0]) === 'string');
  def('ISNONTEXT', (a) => typeof scalar(a[0]) !== 'string');
  def('ISLOGICAL', (a) => typeof scalar(a[0]) === 'boolean');
  def('ISERROR', (a) => isErr(scalar(a[0])));
  def('ISERR', (a) => { const v = scalar(a[0]); return isErr(v) && v.err !== '#N/A'; });
  def('ISNA', (a) => { const v = scalar(a[0]); return isErr(v) && v.err === '#N/A'; });
  def('ISEVEN', (a) => Math.floor(Math.abs(toNum(a[0]))) % 2 === 0);
  def('ISODD', (a) => Math.floor(Math.abs(toNum(a[0]))) % 2 === 1);
  def('NA', () => ERR['#N/A']);
  def('ERROR.TYPE', (a) => { const v = scalar(a[0]); const L = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A']; if (!isErr(v)) throw ERR['#N/A']; return L.indexOf(v.err) + 1; });
  FN.ISFORMULA = (args, ctx) => { const r = refOf(args[0], ctx); return !!(r && ctx.book.formulaAt(r.si, r.r1, r.c1)); }; FN.ISFORMULA.lazy = true;
  FN.ISREF = (args, ctx) => { try { return !!refOf(args[0], ctx); } catch { return false; } }; FN.ISREF.lazy = true;
  for (const n of ['ISBLANK', 'ISNUMBER', 'ISTEXT', 'ISNONTEXT', 'ISLOGICAL', 'ISERROR', 'ISERR', 'ISNA']) { const f = FN[n]; FN[n] = (args, ctx) => { let v; try { v = ev(args[0], ctx); } catch (e) { if (!isErr(e)) throw e; v = e; } return f([v], ctx); }; FN[n].lazy = true; }

  // ---- lookup and reference
  function lookupIndex(vec, x, mode) {
    // mode 0: exact (wildcards for text); 1: largest <= x (sorted asc); -1: smallest >= x (sorted desc)
    if (mode === 0) {
      const f = typeof x === 'string' && /[*?~]/.test(x) ? criteria('=' + x) : null;
      for (let i = 0; i < vec.length; i++) { if (f ? f(vec[i]) : compare(vec[i], x) === 0 && (typeof vec[i] === typeof x || (vec[i] == null && x === ''))) return i; }
      return -1;
    }
    let best = -1;
    for (let i = 0; i < vec.length; i++) {
      const v = vec[i]; if (v == null || v === '' || (typeof v !== typeof x && !(typeof v === 'number' && typeof x === 'number'))) continue;
      const c = compare(v, x);
      if (mode === 1) { if (c <= 0) best = i; else break; } else { if (c >= 0) best = i; else break; }
    }
    return best;
  }
  def('VLOOKUP', (a) => { const x = scalar(a[0]), T = to2D(a[1]), col = toNum(a[2]), approx = toBool(argOr(a, 3, true)); if (col < 1 || col > (T[0] || []).length) throw ERR['#REF!']; const i = lookupIndex(T.map(r => r[0]), x, approx ? 1 : 0); if (i < 0) throw ERR['#N/A']; const v = T[i][col - 1]; return v == null ? 0 : v; });
  def('HLOOKUP', (a) => { const x = scalar(a[0]), T = to2D(a[1]), row = toNum(a[2]), approx = toBool(argOr(a, 3, true)); if (row < 1 || row > T.length) throw ERR['#REF!']; const i = lookupIndex(T[0], x, approx ? 1 : 0); if (i < 0) throw ERR['#N/A']; const v = T[row - 1][i]; return v == null ? 0 : v; });
  def('MATCH', (a) => { const x = scalar(a[0]), V = to2D(a[1]).flat(), m = toNum(argOr(a, 2, 1)); const i = lookupIndex(V, x, m > 0 ? 1 : m < 0 ? -1 : 0); if (i < 0) throw ERR['#N/A']; return i + 1; });
  def('XMATCH', (a) => { const x = scalar(a[0]), V = to2D(a[1]).flat(), m = toNum(argOr(a, 2, 0)); let i = lookupIndex(V, x, 0); if (i < 0 && m !== 0) { let best = -1; V.forEach((v, k) => { if (typeof v !== typeof x) return; const c = compare(v, x); if (m === -1 && c < 0 && (best < 0 || compare(v, V[best]) > 0)) best = k; if (m === 1 && c > 0 && (best < 0 || compare(v, V[best]) < 0)) best = k; }); i = best; } if (i < 0) throw ERR['#N/A']; return i + 1; });
  def('XLOOKUP', (a) => { const x = scalar(a[0]), L = to2D(a[1]), R = to2D(a[2]); const vert = L.length > 1 || L[0].length === 1; const V = vert ? L.map(r => r[0]) : L[0]; const m = toNum(argOr(a, 4, 0)); let i = lookupIndex(V, x, 0); if (i < 0 && m !== 0) { let best = -1; V.forEach((v, k) => { if (typeof v !== typeof x) return; const c = compare(v, x); if (m === -1 && c < 0 && (best < 0 || compare(v, V[best]) > 0)) best = k; if (m === 1 && c > 0 && (best < 0 || compare(v, V[best]) < 0)) best = k; }); i = best; } if (i < 0) { const nf = argOr(a, 3, null); if (nf != null) return scalar(nf); throw ERR['#N/A']; } const v = vert ? R[i][0] : R[0][i]; return v == null ? 0 : v; });
  def('LOOKUP', (a) => { const x = scalar(a[0]), V = to2D(a[1]); const vec = V.length === 1 ? V[0] : V.map(r => r[0]); const res = a[2] ? to2D(a[2]) : V; const out = a[2] ? (res.length === 1 ? res[0] : res.map(r => r[0])) : (V.length === 1 ? V[V.length - 1] : V.map(r => r[r.length - 1])); const i = lookupIndex(vec, x, 1); if (i < 0) throw ERR['#N/A']; return out[i]; });
  def('INDEX', (a) => { const v = a[0]; let r = toNum(argOr(a, 1, 0)), c = toNum(argOr(a, 2, 0)); if (isRange(v)) { if (v.rows === 1 && a.length === 2) { c = r; r = 1; } if (r === 0 && c === 0) return v; if (r === 0) return new Range(v.book, v.si, v.r1, v.c1 + c - 1, v.r2, v.c1 + c - 1); if (c === 0) { if (v.cols === 1) c = 1; else return new Range(v.book, v.si, v.r1 + r - 1, v.c1, v.r1 + r - 1, v.c2); } if (r > v.rows || c > v.cols) throw ERR['#REF!']; return new Range(v.book, v.si, v.r1 + r - 1, v.c1 + c - 1, v.r1 + r - 1, v.c1 + c - 1); } const T = to2D(v); if (T.length === 1 && a.length === 2) { c = r; r = 1; } return (T[(r || 1) - 1] || [])[(c || 1) - 1] ?? ERR['#REF!']; });
  FN.ROW = (args, ctx) => { if (!args.length || args[0].t === 'missing') return ctx.r + 1; const r = refOf(args[0], ctx); return r.r1 + 1; }; FN.ROW.lazy = true;
  FN.COLUMN = (args, ctx) => { if (!args.length || args[0].t === 'missing') return ctx.c + 1; const r = refOf(args[0], ctx); return r.c1 + 1; }; FN.COLUMN.lazy = true;
  def('ROWS', (a) => to2D(a[0]).length); def('COLUMNS', (a) => (to2D(a[0])[0] || []).length);
  FN.ROWS = (args, ctx) => { const r = args[0].t === 'range' || args[0].t === 'ref' ? refOf(args[0], ctx) : null; return r ? r.r2 - r.r1 + 1 : to2D(ev(args[0], ctx)).length; }; FN.ROWS.lazy = true;
  FN.COLUMNS = (args, ctx) => { const r = args[0].t === 'range' || args[0].t === 'ref' ? refOf(args[0], ctx) : null; return r ? r.c2 - r.c1 + 1 : (to2D(ev(args[0], ctx))[0] || []).length; }; FN.COLUMNS.lazy = true;
  FN.OFFSET = (args, ctx) => { const r = refOf(args[0], ctx); if (!r) throw ERR['#VALUE!']; const dr = toNum(ev(args[1], ctx)), dc = toNum(ev(args[2], ctx)); const h = args[3] && args[3].t !== 'missing' ? toNum(ev(args[3], ctx)) : r.r2 - r.r1 + 1, w = args[4] && args[4].t !== 'missing' ? toNum(ev(args[4], ctx)) : r.c2 - r.c1 + 1; const r1 = r.r1 + dr, c1 = r.c1 + dc; if (r1 < 0 || c1 < 0 || h < 1 || w < 1) throw ERR['#REF!']; return new Range(ctx.book, r.si, r1, c1, r1 + h - 1, c1 + w - 1); }; FN.OFFSET.lazy = true; FN.OFFSET.volatile = true;
  def('INDIRECT', (a, ctx) => { let s = toStr(a[0]); let si = ctx.si; const m = /^(?:'((?:[^']|'')+)'|([^!]+))!(.+)$/.exec(s); if (m) { si = ctx.book.sheetIndex((m[1] || m[2]).replace(/''/g, "'")); s = m[3]; if (si < 0) throw ERR['#REF!']; } const g = E.parseRef(s); if (!g) { const d = ctx.book.resolveName(s, ctx.si); if (d) return ev(d, ctx); throw ERR['#REF!']; } return new Range(ctx.book, si, g.r1, g.c1, g.r2, g.c2); }); FN.INDIRECT.volatile = true;
  def('ADDRESS', (a) => { const r = toNum(a[0]) - 1, c = toNum(a[1]) - 1, abs = toNum(argOr(a, 2, 1)); const s = E.cellName(r, c, abs === 1 || abs === 2, abs === 1 || abs === 3); const sh = argOr(a, 4, null); return (sh != null ? E.quoteSheet(toStr(sh)) + '!' : '') + s; });
  def('TRANSPOSE', (a) => { const T = to2D(a[0]); return { arr: T[0].map((_, j) => T.map(r => r[j])) }; });
  def('UNIQUE', (a) => { const T = to2D(a[0]); const seen = new Set(); return { arr: T.filter(r => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; }) }; });
  def('SORT', (a) => { const T = to2D(a[0]).slice(); const i = toNum(argOr(a, 1, 1)) - 1, o = toNum(argOr(a, 2, 1)); T.sort((x, y) => compare(x[i], y[i]) * (o < 0 ? -1 : 1)); return { arr: T }; });
  FN.FILTER = (args, ctx) => { const T = to2D(ev(args[0], ctx)); const inc = to2D(arrayEval(args[1], ctx)); const out = T.filter((r, i) => { const v = inc[i] ? inc[i][0] : inc[0][i]; return v === true || (typeof v === 'number' && v !== 0); }); if (!out.length) { if (args[2]) return ev(args[2], ctx); throw ERR['#CALC!']; } return { arr: out }; }; FN.FILTER.lazy = true;
  def('SEQUENCE', (a) => { const R = toNum(a[0]), C = toNum(argOr(a, 1, 1)), st = toNum(argOr(a, 2, 1)), sp = toNum(argOr(a, 3, 1)); const out = []; let v = st; for (let i = 0; i < R; i++) { const row = []; for (let j = 0; j < C; j++) { row.push(v); v += sp; } out.push(row); } return { arr: out }; });

  // ---- date and time
  const today = () => { const d = new Date(); return E.dateToSerial(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  def('TODAY', () => today()); FN.TODAY.volatile = true; FN.TODAY.fmt = 'dd/mm/yyyy';
  def('NOW', () => E.jsToSerial(new Date())); FN.NOW.volatile = true; FN.NOW.fmt = 'dd/mm/yyyy h:mm';
  def('DATE', (a) => { let y = Math.floor(toNum(a[0])); const m = Math.floor(toNum(a[1])), d = Math.floor(toNum(a[2])); if (y < 1900) y += 1900; const t = Date.UTC(y, m - 1, d); const dt = new Date(t); return E.dateToSerial(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()); }); FN.DATE.fmt = 'dd/mm/yyyy';
  def('TIME', (a) => ((toNum(a[0]) * 3600 + toNum(a[1]) * 60 + toNum(a[2])) / 86400) % 1); FN.TIME.fmt = 'h:mm AM/PM';
  const dateArg = (v) => { v = scalar(v); if (typeof v === 'string') { const p = E.parseInput(FW.fromHindi(v)); if (p.t !== 'n') throw ERR['#VALUE!']; return p.v; } return toNum(v); };
  def('YEAR', (a) => E.serialToParts(dateArg(a[0])).y); def('MONTH', (a) => E.serialToParts(dateArg(a[0])).m); def('DAY', (a) => E.serialToParts(dateArg(a[0])).d);
  def('HOUR', (a) => E.serialToParts(dateArg(a[0])).h); def('MINUTE', (a) => E.serialToParts(dateArg(a[0])).mi); def('SECOND', (a) => E.serialToParts(dateArg(a[0])).s);
  def('WEEKDAY', (a) => { const wd = E.serialToParts(dateArg(a[0])).wd; const t = toNum(argOr(a, 1, 1)); if (t === 2) return ((wd + 6) % 7) + 1; if (t === 3) return (wd + 6) % 7; if (t >= 11 && t <= 17) return ((wd - (t - 10) + 7) % 7) + 1; return wd + 1; });
  def('WEEKNUM', (a) => { const s = Math.floor(dateArg(a[0])); const p = E.serialToParts(s); const jan1 = E.dateToSerial(p.y, 1, 1); const wd1 = E.serialToParts(jan1).wd; const st = toNum(argOr(a, 1, 1)) === 2 ? 1 : 0; return Math.floor((s - jan1 + ((wd1 - st + 7) % 7)) / 7) + 1; });
  def('DAYS', (a) => Math.floor(dateArg(a[0])) - Math.floor(dateArg(a[1])));
  def('DATEVALUE', (a) => Math.floor(dateArg(a[0]))); def('TIMEVALUE', (a) => dateArg(a[0]) % 1);
  const addMonths = (s, n, eom) => { const p = E.serialToParts(s); const dt = new Date(Date.UTC(p.y, p.m - 1 + n + (eom ? 1 : 0), eom ? 0 : 1)); if (eom) return E.dateToSerial(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()); const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate(); return E.dateToSerial(dt.getUTCFullYear(), dt.getUTCMonth() + 1, Math.min(p.d, last)); };
  def('EDATE', (a) => addMonths(Math.floor(dateArg(a[0])), Math.trunc(toNum(a[1])), false)); FN.EDATE.fmt = 'dd/mm/yyyy';
  def('EOMONTH', (a) => addMonths(Math.floor(dateArg(a[0])), Math.trunc(toNum(a[1])), true)); FN.EOMONTH.fmt = 'dd/mm/yyyy';
  def('DATEDIF', (a) => { const s = Math.floor(dateArg(a[0])), e = Math.floor(dateArg(a[1])), u = toStr(a[2]).toUpperCase(); if (s > e) throw ERR['#NUM!']; const A = E.serialToParts(s), B = E.serialToParts(e); let months = (B.y - A.y) * 12 + (B.m - A.m); if (B.d < A.d) months--; if (u === 'D') return e - s; if (u === 'M') return months; if (u === 'Y') return Math.floor(months / 12); if (u === 'YM') return months % 12; if (u === 'MD') { let d = B.d - A.d; if (d < 0) d += new Date(Date.UTC(B.y, B.m - 1, 0)).getUTCDate(); return d; } if (u === 'YD') { let d = e - E.dateToSerial(B.y, A.m, A.d); if (d < 0) d = e - E.dateToSerial(B.y - 1, A.m, A.d); return d; } throw ERR['#NUM!']; });
  const holidaysOf = (v) => new Set(v ? to2D(v).flat().filter(x => typeof x === 'number').map(Math.floor) : []);
  // weekends: Saturday + Sunday by default; WORKDAY.INTL / NETWORKDAYS.INTL code 7 = Friday + Saturday (common in Iraq and the Gulf)
  const weekendSet = (code) => { const W = { 1: [6, 0], 2: [0, 1], 3: [1, 2], 4: [2, 3], 5: [3, 4], 6: [4, 5], 7: [5, 6], 11: [0], 12: [1], 13: [2], 14: [3], 15: [4], 16: [5], 17: [6] }; if (typeof code === 'string' && /^[01]{7}$/.test(code)) return new Set([...code].map((c, i) => (c === '1' ? (i + 1) % 7 : -1)).filter(x => x >= 0)); return new Set(W[code || 1] || W[1]); };
  const netdays = (s, e, we, hol) => { let n = 0; const st = Math.min(s, e), en = Math.max(s, e); for (let d = st; d <= en; d++) if (!we.has(E.serialToParts(d).wd) && !hol.has(d)) n++; return s <= e ? n : -n; };
  def('NETWORKDAYS', (a) => netdays(Math.floor(dateArg(a[0])), Math.floor(dateArg(a[1])), weekendSet(1), holidaysOf(a[2])));
  def('NETWORKDAYS.INTL', (a) => netdays(Math.floor(dateArg(a[0])), Math.floor(dateArg(a[1])), weekendSet(scalar(argOr(a, 2, 1))), holidaysOf(a[3])));
  const workday = (s, n, we, hol) => { let d = s; const step = n < 0 ? -1 : 1; let k = Math.abs(n); while (k > 0) { d += step; if (!we.has(E.serialToParts(d).wd) && !hol.has(d)) k--; } return d; };
  def('WORKDAY', (a) => workday(Math.floor(dateArg(a[0])), Math.trunc(toNum(a[1])), weekendSet(1), holidaysOf(a[2]))); FN.WORKDAY.fmt = 'dd/mm/yyyy';
  def('WORKDAY.INTL', (a) => workday(Math.floor(dateArg(a[0])), Math.trunc(toNum(a[1])), weekendSet(scalar(argOr(a, 2, 1))), holidaysOf(a[3]))); FN['WORKDAY.INTL'].fmt = 'dd/mm/yyyy';
  def('YEARFRAC', (a) => { const s = dateArg(a[0]), e = dateArg(a[1]); return Math.abs(e - s) / 365; });

  // ---- financial
  def('PMT', (a) => { const r = toNum(a[0]), n = toNum(a[1]), pv = toNum(a[2]), fv = toNum(argOr(a, 3, 0)), t = toNum(argOr(a, 4, 0)); if (r === 0) return -(pv + fv) / n; const f = Math.pow(1 + r, n); return -(r * (pv * f + fv)) / ((1 + r * t) * (f - 1)); }); FN.PMT.fmt = '#,##0.00';
  def('FV', (a) => { const r = toNum(a[0]), n = toNum(a[1]), p = toNum(a[2]), pv = toNum(argOr(a, 3, 0)), t = toNum(argOr(a, 4, 0)); if (r === 0) return -(pv + p * n); const f = Math.pow(1 + r, n); return -(pv * f + (p * (1 + r * t) * (f - 1)) / r); });
  def('PV', (a) => { const r = toNum(a[0]), n = toNum(a[1]), p = toNum(a[2]), fv = toNum(argOr(a, 3, 0)), t = toNum(argOr(a, 4, 0)); if (r === 0) return -(fv + p * n); const f = Math.pow(1 + r, n); return -(fv + (p * (1 + r * t) * (f - 1)) / r) / f; });
  def('NPER', (a) => { const r = toNum(a[0]), p = toNum(a[1]), pv = toNum(a[2]), fv = toNum(argOr(a, 3, 0)), t = toNum(argOr(a, 4, 0)); if (r === 0) return -(pv + fv) / p; const q = p * (1 + r * t) / r; return checkNum(Math.log((q - fv) / (pv + q)) / Math.log(1 + r)); });
  def('NPV', (a) => { const r = toNum(a[0]); return nums(a.slice(1)).reduce((s, v, i) => s + v / Math.pow(1 + r, i + 1), 0); });
  def('IRR', (a) => { const v = nums([a[0]]); let r = toNum(argOr(a, 1, 0.1)); for (let it = 0; it < 100; it++) { let f = 0, d = 0; v.forEach((x, i) => { f += x / Math.pow(1 + r, i); d -= (i * x) / Math.pow(1 + r, i + 1); }); const nr = r - f / d; if (!isFinite(nr)) throw ERR['#NUM!']; if (Math.abs(nr - r) < 1e-10) return nr; r = nr; } throw ERR['#NUM!']; });
  def('RATE', (a) => { const n = toNum(a[0]), p = toNum(a[1]), pv = toNum(a[2]), fv = toNum(argOr(a, 3, 0)), t = toNum(argOr(a, 4, 0)); let r = toNum(argOr(a, 5, 0.1)); const F = (x) => { const f = Math.pow(1 + x, n); return pv * f + (p * (1 + x * t) * (f - 1)) / x + fv; }; for (let it = 0; it < 100; it++) { const y = F(r), y2 = F(r + 1e-6); const nr = r - (y * 1e-6) / (y2 - y); if (!isFinite(nr)) throw ERR['#NUM!']; if (Math.abs(nr - r) < 1e-10) return nr; r = nr; } throw ERR['#NUM!']; });

  // categories and argument hints for Insert Function
  E.CATEGORIES = {
    'Math & Trig': 'SUM SUMIF SUMIFS SUMPRODUCT SUMSQ PRODUCT ROUND ROUNDUP ROUNDDOWN INT TRUNC ABS SIGN SQRT POWER MOD QUOTIENT EXP LN LOG LOG10 PI RAND RANDBETWEEN CEILING FLOOR MROUND EVEN ODD FACT GCD LCM SIN COS TAN ASIN ACOS ATAN ATAN2 DEGREES RADIANS SUBTOTAL AGGREGATE SEQUENCE',
    'Statistical': 'AVERAGE AVERAGEA AVERAGEIF AVERAGEIFS COUNT COUNTA COUNTBLANK COUNTIF COUNTIFS MAX MAXA MAXIFS MIN MINA MINIFS MEDIAN MODE STDEV STDEVP VAR VARP LARGE SMALL RANK PERCENTILE QUARTILE CORREL',
    'Logical': 'IF IFS IFERROR IFNA AND OR NOT XOR SWITCH TRUE FALSE',
    'Text': 'CONCATENATE CONCAT TEXTJOIN LEFT RIGHT MID LEN LOWER UPPER PROPER TRIM CLEAN SUBSTITUTE REPLACE FIND SEARCH REPT EXACT CHAR CODE UNICHAR UNICODE T TEXT VALUE FIXED DOLLAR',
    'Date & Time': 'TODAY NOW DATE TIME YEAR MONTH DAY HOUR MINUTE SECOND WEEKDAY WEEKNUM EDATE EOMONTH DATEDIF DAYS NETWORKDAYS NETWORKDAYS.INTL WORKDAY WORKDAY.INTL DATEVALUE TIMEVALUE YEARFRAC',
    'Lookup & Reference': 'VLOOKUP HLOOKUP XLOOKUP LOOKUP MATCH XMATCH INDEX ROW ROWS COLUMN COLUMNS OFFSET INDIRECT ADDRESS TRANSPOSE UNIQUE SORT FILTER CHOOSE',
    'Information': 'ISBLANK ISNUMBER ISTEXT ISNONTEXT ISLOGICAL ISERROR ISERR ISNA ISEVEN ISODD ISFORMULA ISREF NA N ERROR.TYPE',
    'Financial': 'PMT FV PV NPER NPV IRR RATE',
  };
  E.SIGS = {
    SUM: 'number1, [number2], …', AVERAGE: 'number1, [number2], …', COUNT: 'value1, [value2], …', COUNTA: 'value1, [value2], …', MIN: 'number1, [number2], …', MAX: 'number1, [number2], …',
    IF: 'logical_test, [value_if_true], [value_if_false]', IFERROR: 'value, value_if_error', IFS: 'logical_test1, value_if_true1, …', AND: 'logical1, [logical2], …', OR: 'logical1, [logical2], …',
    SUMIF: 'range, criteria, [sum_range]', SUMIFS: 'sum_range, criteria_range1, criteria1, …', COUNTIF: 'range, criteria', COUNTIFS: 'criteria_range1, criteria1, …', AVERAGEIF: 'range, criteria, [average_range]',
    VLOOKUP: 'lookup_value, table_array, col_index_num, [range_lookup]', HLOOKUP: 'lookup_value, table_array, row_index_num, [range_lookup]', XLOOKUP: 'lookup_value, lookup_array, return_array, [if_not_found], [match_mode]',
    MATCH: 'lookup_value, lookup_array, [match_type]', INDEX: 'array, row_num, [column_num]', ROUND: 'number, num_digits', ROUNDUP: 'number, num_digits', ROUNDDOWN: 'number, num_digits',
    LEFT: 'text, [num_chars]', RIGHT: 'text, [num_chars]', MID: 'text, start_num, num_chars', LEN: 'text', TEXT: 'value, format_text', CONCATENATE: 'text1, [text2], …', TEXTJOIN: 'delimiter, ignore_empty, text1, …',
    SUBSTITUTE: 'text, old_text, new_text, [instance_num]', FIND: 'find_text, within_text, [start_num]', SEARCH: 'find_text, within_text, [start_num]', TRIM: 'text', UPPER: 'text', LOWER: 'text', PROPER: 'text',
    DATE: 'year, month, day', TIME: 'hour, minute, second', YEAR: 'serial_number', MONTH: 'serial_number', DAY: 'serial_number', WEEKDAY: 'serial_number, [return_type]', EDATE: 'start_date, months', EOMONTH: 'start_date, months',
    DATEDIF: 'start_date, end_date, unit', NETWORKDAYS: 'start_date, end_date, [holidays]', WORKDAY: 'start_date, days, [holidays]', 'NETWORKDAYS.INTL': 'start_date, end_date, [weekend], [holidays]', 'WORKDAY.INTL': 'start_date, days, [weekend], [holidays]',
    PMT: 'rate, nper, pv, [fv], [type]', FV: 'rate, nper, pmt, [pv], [type]', PV: 'rate, nper, pmt, [fv], [type]', NPV: 'rate, value1, [value2], …', IRR: 'values, [guess]',
    RANK: 'number, ref, [order]', LARGE: 'array, k', SMALL: 'array, k', SUMPRODUCT: 'array1, [array2], …', MOD: 'number, divisor', POWER: 'number, power', OFFSET: 'reference, rows, cols, [height], [width]',
    INDIRECT: 'ref_text, [a1]', CHOOSE: 'index_num, value1, [value2], …', SWITCH: 'expression, value1, result1, …', SUBTOTAL: 'function_num, ref1, …', UNIQUE: 'array', SORT: 'array, [sort_index], [sort_order]', FILTER: 'array, include, [if_empty]',
  };
  E.DESCR = {
    SUM: 'Adds all the numbers in a range of cells.', AVERAGE: 'Returns the average (arithmetic mean) of its arguments.', COUNT: 'Counts the number of cells in a range that contain numbers.',
    MAX: 'Returns the largest value in a set of values.', MIN: 'Returns the smallest number in a set of values.', IF: 'Checks whether a condition is met, and returns one value if TRUE and another value if FALSE.',
    VLOOKUP: 'Looks for a value in the leftmost column of a table, and then returns a value in the same row from a column you specify.', SUMIF: 'Adds the cells specified by a given condition or criteria.',
    COUNTIF: 'Counts the number of cells within a range that meet the given condition.', CONCATENATE: 'Joins several text strings into one text string.', TODAY: 'Returns the current date formatted as a date.',
    NOW: 'Returns the current date and time formatted as a date and time.', ROUND: 'Rounds a number to a specified number of digits.', IFERROR: 'Returns value_if_error if expression is an error and the value of the expression itself otherwise.',
    INDEX: 'Returns a value or reference of the cell at the intersection of a particular row and column, in a given range.', MATCH: 'Returns the relative position of an item in an array that matches a specified value in a specified order.',
    XLOOKUP: 'Searches a range or an array for a match and returns the corresponding item from a second range or array.', TEXT: 'Converts a value to text in a specific number format.', LEN: 'Returns the number of characters in a text string.',
    PMT: 'Calculates the payment for a loan based on constant payments and a constant interest rate.', DATEDIF: 'Calculates the number of days, months, or years between two dates.',
  };

  // ================================================================ input parsing (what the user typed)
  E.parseNumber = function (s) {
    s = FW.fromHindi(String(s)).trim();
    let m;
    if ((m = /^([-+])?\(?\s*([$€£¥]|د\.ع|IQD|ر\.س|SAR|AED|د\.إ)?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)(?:[eE]([-+]?\d+))?\s*(%|د\.ع|IQD)?\)?$/.exec(s))) {
      let v = parseFloat(m[3].replace(/,/g, '') + (m[4] ? 'e' + m[4] : ''));
      if (m[1] === '-' || /^\(.*\)$/.test(s)) v = -v;
      let fmt = null;
      if (m[5] === '%') { v /= 100; fmt = /\./.test(m[3]) ? '0.00%' : '0%'; }
      else if (m[2] || m[5]) { const cur = m[2] || m[5]; fmt = /^[$€£¥]$/.test(cur) ? cur + '#,##0.00' : '#,##0 "' + cur + '"'; }
      else if (/,/.test(m[3])) fmt = /\./.test(m[3]) ? '#,##0.00' : '#,##0';
      return { v, fmt };
    }
    return null;
  };
  E.dateOrder = 'dmy';
  /** → { t:'n'|'s'|'b'|'f'|'e', v, fmt? } */
  E.parseInput = function (raw) {
    const s = String(raw);
    if (s === '') return { t: 'empty', v: null };
    if (s[0] === "'") return { t: 's', v: s.slice(1) };
    if (s[0] === '=' && s.length > 1) return { t: 'f', v: s.slice(1) };
    if ((s[0] === '+' || s[0] === '-') && s.length > 1 && /[A-Za-z(]/.test(s)) return { t: 'f', v: s };
    const a = FW.fromHindi(s).trim();
    if (/^(TRUE|FALSE)$/i.test(a)) return { t: 'b', v: /^TRUE$/i.test(a) };
    const n = E.parseNumber(a); if (n) return { t: 'n', v: n.v, fmt: n.fmt };
    if (/^#(NULL!|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A)$/i.test(a)) return { t: 'e', v: ERR[a.toUpperCase()] };
    let m;
    // dates: 2026-11-02, 2/11/2026 (day/month/year or month/day/year), 2-Nov-2026; times 14:30, 2:30 PM
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(a))) { const v = E.dateToSerial(+m[1], +m[2], +m[3]) + (m[4] ? (+m[4] * 3600 + +m[5] * 60 + +(m[6] || 0)) / 86400 : 0); if (+m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return { t: 'n', v, fmt: m[4] ? 'yyyy-mm-dd h:mm' : 'yyyy-mm-dd' }; }
    if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(a))) {
      let d = +m[1], mo = +m[2]; if (E.dateOrder === 'mdy') [d, mo] = [mo, d];
      if (mo > 12 && d <= 12) [d, mo] = [mo, d];
      let y = +m[3]; if (y < 100) y += y < 30 ? 2000 : 1900;
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return { t: 'n', v: E.dateToSerial(y, mo, d) + (m[4] ? (+m[4] * 3600 + +m[5] * 60 + +(m[6] || 0)) / 86400 : 0), fmt: (E.dateOrder === 'mdy' ? 'm/d/yyyy' : 'dd/mm/yyyy') + (m[4] ? ' h:mm' : '') };
    }
    if ((m = /^(\d{1,2})(?::(\d{2}))(?::(\d{2}))?\s*(AM|PM|ص|م)?$/i.exec(a))) { let h = +m[1]; const ap = (m[4] || '').toUpperCase(); if ((ap === 'PM' || ap === 'م') && h < 12) h += 12; if ((ap === 'AM' || ap === 'ص') && h === 12) h = 0; if (h < 24 && +m[2] < 60) return { t: 'n', v: (h * 3600 + +m[2] * 60 + +(m[3] || 0)) / 86400, fmt: m[4] ? 'h:mm AM/PM' : m[3] ? 'h:mm:ss' : 'h:mm' }; }
    const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    if ((m = /^(\d{1,2})[\s-]([A-Za-z]{3})[a-z]*[\s-,]*(\d{2,4})?$/.exec(a)) && MON.includes(m[2].toLowerCase())) { let y = m[3] ? +m[3] : new Date().getFullYear(); if (y < 100) y += 2000; return { t: 'n', v: E.dateToSerial(y, MON.indexOf(m[2].toLowerCase()) + 1, +m[1]), fmt: 'd-mmm-yy' }; }
    return { t: 's', v: s };
  };

  // ================================================================ number formats
  E.generalNumber = (v) => {
    if (!isFinite(v)) return '#NUM!';
    if (v === 0) return '0';
    const a = Math.abs(v);
    if (a >= 1e11 || a < 1e-9) { let s = v.toExponential(5).replace(/\.?0+e/, 'E').replace(/E([+-])(\d)$/, 'E$10$2'); return s.replace('e', 'E'); }
    let s = String(+v.toPrecision(11)); if (/e/.test(s)) s = v.toFixed(10).replace(/\.?0+$/, '');
    return s;
  };
  const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // month names in Iraq and the Levant (كانون الثاني …), Egypt and the Gulf (يناير …)
  E.MONTHS_AR = { arabic: ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'], english: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], french: ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'] };
  const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  E.monthStyle = 'arabic';

  const fmtCache = new Map();
  function splitSections(code) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < code.length; i++) { const ch = code[i]; if (ch === '"') q = !q; if (ch === '\\' && !q) { cur += ch + (code[i + 1] || ''); i++; continue; } if (ch === ';' && !q) { out.push(cur); cur = ''; continue; } cur += ch; }
    out.push(cur); return out;
  }
  function compileSection(sec) {
    const o = { color: null, cond: null, locale: null, text: false, date: false, parts: [] };
    let s = sec;
    s = s.replace(/\[(Red|Blue|Green|Black|White|Yellow|Magenta|Cyan|Color\s*\d+)\]/gi, (m, c) => { o.color = { red: '#ff0000', blue: '#0000ff', green: '#008000', black: '#000000', white: '#ffffff', yellow: '#ffff00', magenta: '#ff00ff', cyan: '#00ffff' }[c.toLowerCase()] || null; return ''; });
    s = s.replace(/\[(<=|>=|<>|<|>|=)(-?[\d.]+)\]/g, (m, op, v) => { o.cond = [op, +v]; return ''; });
    s = s.replace(/\[\$([^\]-]*)(?:-([^\]]+))?\]/g, (m, sym, lcid) => { if (lcid) { if (/^ar/i.test(lcid)) o.locale = 'ar'; else if (/^[0-9A-Fa-f]+$/.test(lcid)) { const id = parseInt(lcid, 16) & 0xffff; if ((id & 0xff) === 0x01) o.locale = 'ar'; } } return sym ? '"' + sym + '"' : ''; });
    s = s.replace(/\[[hms]+\]/gi, (m) => m.toLowerCase());
    s = s.replace(/\[[^\]]*\]/g, '');
    if (/^\s*@\s*$/.test(s) || (s.includes('@') && !/[0#?]/.test(s.replace(/"[^"]*"/g, '')))) { o.text = true; }
    const bare = s.replace(/"[^"]*"/g, '').replace(/\\./g, '');
    o.date = /[dyhs]|(?<![#0?])m/i.test(bare.replace(/E[+-]/gi, '')) && !/[#0?]/.test(bare.replace(/\.0+/g, '').replace(/[hs]+\.0*/gi, ''));
    if (!o.date && /[ymdhs]/i.test(bare) && !/[#0?]/.test(bare)) o.date = true;
    // tokenise
    const T = [];
    for (let i = 0; i < s.length;) {
      const ch = s[i];
      if (ch === '"') { const j = s.indexOf('"', i + 1); T.push({ lit: s.slice(i + 1, j < 0 ? s.length : j) }); i = j < 0 ? s.length : j + 1; continue; }
      if (ch === '\\') { T.push({ lit: s[i + 1] || '' }); i += 2; continue; }
      if (ch === '_') { T.push({ lit: ' ' }); i += 2; continue; }
      if (ch === '*') { i += 2; continue; }
      if (o.date) {
        const m = /^(yyyy|yy|e|mmmmm|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|\[h+\]|\[m+\]|\[s+\]|AM\/PM|A\/P|\.0+)/i.exec(s.slice(i));
        if (m) { T.push({ d: m[0] }); i += m[0].length; continue; }
      }
      if (o.text && ch === '@') { T.push({ at: true }); i++; continue; }
      T.push({ ch }); i++;
    }
    o.T = T;
    if (o.date) {
      // m after h or before s means minutes
      for (let i = 0; i < T.length; i++) {
        if (!T[i].d || !/^m{1,2}$/i.test(T[i].d)) continue;
        const prev = T.slice(0, i).reverse().find(x => x.d), next = T.slice(i + 1).find(x => x.d);
        if ((prev && /^h|^\[h/i.test(prev.d)) || (next && /^s|^\[s/i.test(next.d))) T[i].min = true;
      }
      o.ampm = T.some(x => x.d && /^(AM\/PM|A\/P)$/i.test(x.d));
    } else if (!o.text) {
      const pat = T.map(x => (x.ch != null ? x.ch : '\u0000')).join('');
      const core = pat.replace(/[^0#?.,%Ee+\-/]/g, (c) => (c === '\u0000' ? '\u0000' : c));
      o.percent = (pat.match(/%/g) || []).length;
      const numChars = T.filter(x => x.ch != null && /[0#?.,Ee+\-/]/.test(x.ch));
      const ns = numChars.map(x => x.ch).join('');
      const sci = /[Ee][+-]/.exec(ns);
      const mant = sci ? ns.slice(0, sci.index) : ns;
      o.sci = sci ? ns.slice(sci.index + 2).replace(/[^0#?]/g, '').length : null;
      const dot = mant.indexOf('.');
      const intPart = dot >= 0 ? mant.slice(0, dot) : mant, fracPart = dot >= 0 ? mant.slice(dot + 1) : '';
      o.thousands = /[0#?],[0#?]/.test(intPart);
      o.scale = Math.pow(1000, (/,+$/.exec(intPart) || [''])[0].length);
      o.minInt = (intPart.match(/0/g) || []).length;
      o.dec = (fracPart.match(/[0#?]/g) || []).length;
      o.minDec = (fracPart.match(/0/g) || []).length;
      o.hasNum = /[0#?]/.test(ns);
      void core;
    }
    return o;
  }
  function compile(code) {
    if (fmtCache.has(code)) return fmtCache.get(code);
    const secs = splitSections(code || 'General').map(compileSection);
    fmtCache.set(code, secs); return secs;
  }
  E.isDateFormat = (code) => { if (!code || /^general$/i.test(code)) return false; const s = compile(code); return s[0].date; };
  function fmtNumber(o, v) {
    let x = Math.abs(v) * Math.pow(100, o.percent || 0) / (o.scale || 1);
    let body;
    if (o.sci != null) {
      let e = x === 0 ? 0 : Math.floor(Math.log10(x)); let m = x / Math.pow(10, e);
      m = +m.toFixed(o.dec); if (m >= 10) { m /= 10; e++; }
      body = m.toFixed(o.dec) + 'E' + (e < 0 ? '-' : '+') + String(Math.abs(e)).padStart(o.sci, '0');
    } else {
      x = +(Math.round(+(x + 'e' + o.dec)) + 'e-' + o.dec);
      let [ip, fp = ''] = x.toFixed(o.dec).split('.');
      if (o.dec > o.minDec) fp = fp.replace(new RegExp('0{0,' + (o.dec - o.minDec) + '}$'), '');
      if (ip === '0' && o.minInt === 0) ip = '';
      ip = ip.padStart(o.minInt, '0');
      if (o.thousands) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      body = ip + (fp || (o.dec && o.minDec) ? '.' + fp : (/\.(?=[^0#?]*$)/.test(o.T.map(t => t.ch || '').join('')) && o.dec === 0 ? '.' : ''));
    }
    // put literals around the number in the order written
    let out = '', placed = false;
    for (const t of o.T) {
      if (t.lit != null) out += t.lit;
      else if (t.ch != null) {
        if (/[0#?.,]/.test(t.ch) || (o.sci != null && /[Ee+\-]/.test(t.ch))) { if (!placed) { out += body; placed = true; } }
        else out += t.ch;
      }
    }
    if (!placed) out += body;
    return out;
  }
  function fmtDate(o, v) {
    if (v < 0 || v > 2958465) return '#'.repeat(10);
    const p = E.serialToParts(v);
    const ar = o.locale === 'ar';
    const months = ar ? E.MONTHS_AR[E.monthStyle] || E.MONTHS_AR.arabic : MONTHS_EN, days = ar ? DAYS_AR : DAYS_EN;
    let out = '';
    const h12 = o.ampm ? ((p.h + 11) % 12) + 1 : p.h;
    for (const t of o.T) {
      if (t.lit != null) { out += t.lit; continue; }
      if (t.ch != null) { out += t.ch; continue; }
      const d = t.d, dl = d.toLowerCase();
      if (t.min) out += dl.length > 1 ? String(p.mi).padStart(2, '0') : p.mi;
      else if (dl === 'yyyy' || dl === 'e') out += p.y; else if (dl === 'yy') out += String(p.y % 100).padStart(2, '0');
      else if (dl === 'mmmmm') out += months[p.m - 1][0]; else if (dl === 'mmmm') out += months[p.m - 1]; else if (dl === 'mmm') out += ar ? months[p.m - 1] : months[p.m - 1].slice(0, 3);
      else if (dl === 'mm') out += String(p.m).padStart(2, '0'); else if (dl === 'm') out += p.m;
      else if (dl === 'dddd') out += days[p.wd]; else if (dl === 'ddd') out += ar ? days[p.wd] : days[p.wd].slice(0, 3);
      else if (dl === 'dd') out += String(p.d).padStart(2, '0'); else if (dl === 'd') out += p.d;
      else if (dl === 'hh') out += String(h12).padStart(2, '0'); else if (dl === 'h') out += h12;
      else if (dl === 'ss') out += String(p.s).padStart(2, '0'); else if (dl === 's') out += p.s;
      else if (/^\[h+\]$/.test(dl)) out += Math.floor(v * 24); else if (/^\[m+\]$/.test(dl)) out += Math.floor(v * 1440); else if (/^\[s+\]$/.test(dl)) out += Math.floor(v * 86400);
      else if (dl === 'am/pm') out += ar ? (p.h < 12 ? 'ص' : 'م') : (p.h < 12 ? 'AM' : 'PM'); else if (dl === 'a/p') out += p.h < 12 ? 'A' : 'P';
      else if (/^\.0+$/.test(dl)) out += '.' + String(Math.round((v * 86400 % 1) * Math.pow(10, dl.length - 1))).padStart(dl.length - 1, '0');
    }
    return out;
  }
  /** → { text, color, align: 'right'|'left' } */
  E.formatValue = function (v, code) {
    if (v == null) return { text: '' };
    if (isErr(v)) return { text: v.err, align: 'center' };
    if (typeof v === 'boolean') return { text: v ? 'TRUE' : 'FALSE', align: 'center' };
    if (!code || /^general$/i.test(code)) {
      if (typeof v === 'number') return { text: E.generalNumber(v), align: 'right' };
      return { text: String(v) };
    }
    const secs = compile(code);
    if (typeof v === 'string') { const t = secs.find(s => s.text) || (secs.length >= 4 ? secs[3] : null); if (!t) return { text: v }; return { text: t.T.map(x => (x.at ? v : x.lit != null ? x.lit : x.ch || '')).join(''), color: t.color }; }
    let sec = secs[0], neg = false;
    if (secs.some(s => s.cond)) { sec = secs.find(s => s.cond && ((op, x) => op === '<' ? v < x : op === '>' ? v > x : op === '<=' ? v <= x : op === '>=' ? v >= x : op === '=' ? v === x : v !== x)(...s.cond)) || secs.find(s => !s.cond && !s.text) || secs[0]; }
    else if (v < 0 && secs.length > 1 && !secs[1].text) { sec = secs[1]; neg = true; }
    else if (v === 0 && secs.length > 2 && !secs[2].text) sec = secs[2];
    if (sec.text) return { text: E.generalNumber(v), align: 'right' };
    if (sec.date) return { text: fmtDate(sec, v), color: sec.color, align: 'right' };
    if (!sec.hasNum) return { text: sec.T.map(x => (x.lit != null ? x.lit : x.ch || '')).join(''), color: sec.color, align: 'right' };
    let s = fmtNumber(sec, v);
    if (v < 0 && !neg) s = '-' + s;
    return { text: s, color: sec.color, align: 'right' };
  };
  /** the text shown in the formula bar / editor for a value */
  E.editText = function (v, code) {
    if (v == null) return '';
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    if (isErr(v)) return v.err;
    if (typeof v === 'number' && code && E.isDateFormat(code)) {
      const p = E.serialToParts(v); const hasTime = v % 1 !== 0, hasDate = v >= 1;
      const dt = E.dateOrder === 'mdy' ? `${p.m}/${p.d}/${p.y}` : `${p.d}/${p.m}/${p.y}`;
      const tm = `${p.h}:${String(p.mi).padStart(2, '0')}:${String(p.s).padStart(2, '0')}`;
      return hasDate ? dt + (hasTime ? ' ' + tm : '') : tm;
    }
    if (typeof v === 'number' && code && /%/.test(code) && !/"[^"]*%/.test(code)) return E.generalNumber(+(v * 100).toPrecision(15)) + '%';
    if (typeof v === 'number') return E.generalNumber(v);
    return String(v);
  };
})();
