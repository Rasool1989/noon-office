/* Noon Sheets — workbook model: sheets, cells, styles, recalculation, undo/redo, row/column operations, sorting */
(function () {
  'use strict';
  const E = Calc;
  const KEY = 16384;
  const key = (r, c) => r * KEY + c;
  const rc = (k) => [Math.floor(k / KEY), k % KEY];
  const Model = window.Model = { key, rc, KEY };

  // ================================================================ styles (shared, immutable)
  const STYLE_KEYS = ['font', 'sz', 'b', 'i', 'u', 'st', 'color', 'fill', 'ha', 'va', 'wrap', 'nf', 'bd', 'ind', 'rot', 'dir', 'shrink'];
  const pool = new Map();
  Model.style = (o) => {
    if (!o) return null;
    const clean = {};
    for (const k of STYLE_KEYS) if (o[k] != null && o[k] !== false && o[k] !== '' && !(k === 'bd' && !Object.keys(o.bd).length)) clean[k] = o[k];
    if (!Object.keys(clean).length) return null;
    const id = JSON.stringify(clean);
    let s = pool.get(id); if (!s) { s = Object.freeze(clean); pool.set(id, s); }
    return s;
  };
  Model.styleId = (s) => (s ? JSON.stringify(s) : '');
  Model.mergeStyle = (s, patch) => { const o = Object.assign({}, s || {}, patch); for (const k in patch) if (patch[k] == null) delete o[k]; return Model.style(o); };

  // ================================================================ sheet
  let sheetSeq = 0;
  class Sheet {
    constructor(name) {
      this.id = ++sheetSeq; this.name = name;
      this.cells = new Map(); this.colW = new Map(); this.rowH = new Map();
      this.hiddenR = new Set(); this.hiddenC = new Set();
      this.merges = []; this.rtl = false; this.freeze = { r: 0, c: 0 };
      this.grid = true; this.headings = true; this.tabColor = null; this.hidden = false;
      this.filter = null; this.cond = []; this.charts = []; this.images = []; this.comments = new Map(); this.validations = [];
      // Data tab: outline levels (row/column → 1..7), summary position, advanced filter, data tables, scenarios
      this.outlineR = new Map(); this.outlineC = new Map(); this.summaryBelow = true; this.summaryRight = true;
      this.advFilter = null; this.dataTables = []; this.scenarios = [];
      this.print = { orient: 'portrait', size: 'A4', margins: 'normal', fit: 'none', area: null, gridlines: false, headings: false, center: false };
      this.defW = 64; this.defH = 20;
      this.sel = { r: 0, c: 0, r1: 0, c1: 0, r2: 0, c2: 0 }; this.scroll = { x: 0, y: 0 }; this.zoom = 1;
      this._used = null; this._mIdx = null;
    }
    get(r, c) { return this.cells.get(key(r, c)); }
    set(r, c, cell) { const k = key(r, c); if (!cell || (cell.v == null && !cell.f && !cell.s)) this.cells.delete(k); else this.cells.set(k, cell); this._used = null; }
    colWidth(c) { return this.hiddenC.has(c) ? 0 : (this.colW.has(c) ? this.colW.get(c) : this.defW); }
    rowHeight(r) { return this.hiddenR.has(r) ? 0 : (this.rowH.has(r) ? this.rowH.get(r) : this.defH); }
    used() {
      if (this._used) return this._used;
      let r2 = -1, c2 = -1, r1 = Infinity, c1 = Infinity;
      for (const [k, cell] of this.cells) { if (cell.v == null && !cell.f) continue; const r = Math.floor(k / KEY), c = k % KEY; if (r > r2) r2 = r; if (c > c2) c2 = c; if (r < r1) r1 = r; if (c < c1) c1 = c; }
      for (const m of this.merges) { if (m.r2 > r2) r2 = m.r2; if (m.c2 > c2) c2 = m.c2; }
      return (this._used = r2 < 0 ? { r1: 0, c1: 0, r2: -1, c2: -1, empty: true } : { r1, c1, r2, c2 });
    }
    /** styled + valued extent (for saving and printing) */
    extent() {
      let r2 = -1, c2 = -1;
      for (const k of this.cells.keys()) { const r = Math.floor(k / KEY), c = k % KEY; if (r > r2) r2 = r; if (c > c2) c2 = c; }
      for (const m of this.merges) { if (m.r2 > r2) r2 = m.r2; if (m.c2 > c2) c2 = m.c2; }
      return { r2, c2 };
    }
    mergeIndex() {
      if (this._mIdx) return this._mIdx;
      const idx = new Map();
      for (const m of this.merges) for (let r = m.r1; r <= m.r2; r++) for (let c = m.c1; c <= m.c2; c++) idx.set(key(r, c), m);
      return (this._mIdx = idx);
    }
    mergeAt(r, c) { return this.mergeIndex().get(key(r, c)) || null; }
    invalidate() { this._used = null; this._mIdx = null; this._outl = null; }
  }
  Model.Sheet = Sheet;
  /** outline groups of a sheet: { rows: { max, runs: [{ L, a, b }] }, cols: … } (cached until the sheet changes) */
  Model.outlineInfo = function outlineInfo(s) {
    if (s._outl) return s._outl;
    const mk = (map) => {
      let max = 0; for (const v of map.values()) if (v > max) max = v;
      const runs = [];
      if (max) {
        const keys = Array.from(map.keys()).sort((a, b) => a - b);
        for (let L = 1; L <= max; L++) { let a = -1, prev = -2; for (const k of keys) { if (map.get(k) < L) continue; if (k !== prev + 1) { if (a >= 0) runs.push({ L, a, b: prev }); a = k; } prev = k; } if (a >= 0) runs.push({ L, a, b: prev }); }
      }
      return { max, runs };
    };
    return (s._outl = { rows: mk(s.outlineR || new Map()), cols: mk(s.outlineC || new Map()) });
  };

  // ================================================================ book
  class Book {
    constructor() {
      this.sheets = []; this.active = 0; this.names = []; this.props = { title: '', author: '' };
      this.undoStack = []; this.redoStack = []; this.listeners = new Set(); this.calcMode = 'auto';
      this.cache = new Map(); this.calcing = new Set(); this.circular = false; this.dirtyCalc = true;
      // external data connections and other workbooks referred to by formulas ([Book2.xlsx]Sheet1!A1)
      this.connections = []; this.externals = []; this.extSheets = [];
    }
    static blank(n = 1) { const b = new Book(); for (let i = 1; i <= n; i++) b.sheets.push(new Sheet((FW.lang && FW.lang() === 'ar' ? 'ورقة' : 'Sheet') + i)); return b; }
    get sheet() { return this.sheets[this.active]; }
    sheetIndex(name) {
      const n = String(name).toLowerCase();
      const i = this.sheets.findIndex(s => s.name.toLowerCase() === n);
      if (i >= 0 || !n.includes('[')) return i;
      return this.extIndex(name);
    }
    /** a sheet of another workbook: "C:\dir\[Book2.xlsx]Sheet1" → an index past the book's own sheets */
    extIndex(name) {
      const m = /^(.*)\[([^\]]+)\](.+)$/.exec(String(name)); if (!m) return -1;
      const x = this.externalFor(m[2]); if (!x || !x.book) return -1;
      const si = x.book.sheets.findIndex(s => s.name.toLowerCase() === m[3].toLowerCase()); if (si < 0) return -1;
      let k = this.extSheets.findIndex(e => e.book === x.book && e.si === si);
      if (k < 0) { this.extSheets.push({ book: x.book, si }); k = this.extSheets.length - 1; }
      return Book.EXT + k;
    }
    externalFor(file) { const f = String(file).toLowerCase(); return this.externals.find(x => x.name.toLowerCase() === f) || null; }
    usedBounds(si) { if (si >= Book.EXT) { const e = this.extSheets[si - Book.EXT]; return e ? e.book.usedBounds(e.si) : { r1: 0, c1: 0, r2: -1, c2: -1, empty: true }; } return this.sheets[si].used(); }
    formulaAt(si, r, c) { const cell = this.sheets[si] && this.sheets[si].get(r, c); return cell && cell.f ? cell.f : null; }
    resolveName(name, si) {
      const n = String(name).toLowerCase();
      const d = this.names.find(x => x.name.toLowerCase() === n && (x.local == null || x.local === si)) || this.names.find(x => x.name.toLowerCase() === n);
      if (!d) return null;
      if (!d.ast) { try { d.ast = E.parse(d.ref.replace(/^=/, '')); } catch { return null; } }
      return d.ast;
    }
    // ---- values
    valueAt(si, r, c) {
      if (si >= Book.EXT) { const e = this.extSheets[si - Book.EXT]; return e ? e.book.value(e.si, r, c) : E.ERR['#REF!']; }
      const sh = this.sheets[si]; if (!sh) return E.ERR['#REF!'];
      const cell = sh.get(r, c); if (!cell) return null;
      if (!cell.f) return cell.v == null ? null : cell.v;
      const k = si + ':' + key(r, c);
      if (this.cache.has(k)) return this.cache.get(k);
      if (this.calcing.has(k)) { this.circular = true; return 0; }
      this.calcing.add(k);
      let v;
      try {
        if (!cell.ast) cell.ast = E.parse(cell.f);
        v = E.evaluate(cell.ast, { book: this, si, r, c });
      } catch (e) { v = E.isErr(e) ? e : E.ERR['#NAME?']; }
      this.calcing.delete(k);
      if (v instanceof E.Range) {
        if (v.rows === 1 && v.cols === 1) v = v.get(0, 0);
        else if (v.cols === 1 && r >= v.r1 && r <= v.r2) v = v.get(r - v.r1, 0);
        else if (v.rows === 1 && c >= v.c1 && c <= v.c2) v = v.get(0, c - v.c1);
        else v = v.get(0, 0);
        if (v == null) v = 0;
      } else if (v && v.arr) v = v.arr[0][0];
      if (v === undefined) v = null;
      if (typeof v === 'number' && !isFinite(v)) v = E.ERR['#NUM!'];
      this.cache.set(k, v);
      return v;
    }
    recalc() {
      this.cache = new Map(); this.circular = false;
      this.sheets.forEach((sh, si) => { for (const [k, cell] of sh.cells) if (cell.f) { const r = Math.floor(k / KEY), c = k % KEY; this.valueAt(si, r, c); } });
      this.dirtyCalc = false;
      this._cfCache = new Map();
    }
    /** a cell of a What-If data table: the formula at the table's edge, worked out with the input cell(s) set to this row's and column's values */
    tableValue(si, r, c) {
      const sh = this.sheets[si]; const dt = sh && sh.dataTables.find(d => r >= d.g.r1 && r <= d.g.r2 && c >= d.g.c1 && c <= d.g.c2);
      if (!dt) return E.ERR['#N/A'];
      const g = dt.g; const inputs = []; let fr, fc;
      const cellOf = (ref) => { const x = ref && E.parseRef(String(ref).replace(/\$/g, '')); return x ? { r: x.r1, c: x.c1 } : null; };
      // the input cells are the TABLE(row input, column input) arguments, which move with inserted rows and columns
      const own = sh.get(r, c); const fm = own && own.f && /^TABLE\(\s*([^,]*?)\s*,\s*([^)]*?)\s*\)$/i.exec(own.f);
      const rowIn = cellOf(fm ? fm[1] : dt.rowIn), colIn = cellOf(fm ? fm[2] : dt.colIn);
      if (rowIn && colIn) { fr = g.r1 - 1; fc = g.c1 - 1; inputs.push([rowIn, this.valueAt(si, g.r1 - 1, c)], [colIn, this.valueAt(si, r, g.c1 - 1)]); }
      else if (colIn) { fr = g.r1 - 1; fc = c; inputs.push([colIn, this.valueAt(si, r, g.c1 - 1)]); }
      else if (rowIn) { fr = r; fc = g.c1 - 1; inputs.push([rowIn, this.valueAt(si, g.r1 - 1, c)]); }
      else return E.ERR['#REF!'];
      if (fr < 0 || fc < 0) return E.ERR['#REF!'];
      const saved = inputs.map(([p]) => [key(p.r, p.c), sh.cells.get(key(p.r, p.c))]);
      const cache = this.cache, calcing = this.calcing;
      let v;
      try {
        for (const [p, val] of inputs) { const old = sh.cells.get(key(p.r, p.c)); sh.cells.set(key(p.r, p.c), { s: old && old.s, v: val == null ? null : val }); }
        this.cache = new Map(); this.calcing = new Set();
        v = this.valueAt(si, fr, fc);
      } finally {
        for (const [k, old] of saved) { if (old) sh.cells.set(k, old); else sh.cells.delete(k); }
        this.cache = cache; this.calcing = calcing;
      }
      return v;
    }
    value(si, r, c) { if (this.dirtyCalc && this.calcMode === 'auto') this.recalc(); return this.valueAt(si, r, c); }
    emit(what) { for (const f of this.listeners) f(what); }

    // ---- undo
    snapSheet(sh) {
      return { sheet: sh, cells: new Map(sh.cells), colW: new Map(sh.colW), rowH: new Map(sh.rowH), hiddenR: new Set(sh.hiddenR), hiddenC: new Set(sh.hiddenC), merges: sh.merges.slice(), freeze: { ...sh.freeze }, rtl: sh.rtl, name: sh.name, tabColor: sh.tabColor, hidden: sh.hidden, filter: sh.filter ? JSON.parse(JSON.stringify(sh.filter)) : null, cond: JSON.parse(JSON.stringify(sh.cond)), charts: JSON.parse(JSON.stringify(sh.charts)), images: sh.images.map(x => ({ ...x })), comments: new Map(sh.comments), validations: JSON.parse(JSON.stringify(sh.validations)), outlineR: new Map(sh.outlineR), outlineC: new Map(sh.outlineC), summaryBelow: sh.summaryBelow, summaryRight: sh.summaryRight, advFilter: sh.advFilter ? JSON.parse(JSON.stringify(sh.advFilter)) : null, dataTables: JSON.parse(JSON.stringify(sh.dataTables)), scenarios: JSON.parse(JSON.stringify(sh.scenarios)), print: JSON.parse(JSON.stringify(sh.print)), grid: sh.grid, headings: sh.headings, sel: { ...sh.sel } };
    }
    restoreSheet(s) {
      const sh = s.sheet;
      for (const k of ['cells', 'colW', 'rowH', 'hiddenR', 'hiddenC', 'merges', 'freeze', 'rtl', 'name', 'tabColor', 'hidden', 'filter', 'cond', 'charts', 'images', 'comments', 'validations', 'outlineR', 'outlineC', 'summaryBelow', 'summaryRight', 'advFilter', 'dataTables', 'scenarios', 'print', 'grid', 'headings']) sh[k] = s[k];
      sh.sel = { ...s.sel };
      sh.invalidate();
    }
    snapshot(scope) {
      const all = scope === 'book';
      return { all, order: this.sheets.slice(), names: this.names.slice(), conns: all ? JSON.parse(JSON.stringify(this.connections)) : null, active: this.active, states: (all ? this.sheets : [this.sheet]).map(sh => this.snapSheet(sh)) };
    }
    restore(snap) {
      if (snap.all) { this.sheets = snap.order.slice(); this.names = snap.names.slice(); if (snap.conns) this.connections = snap.conns; }
      snap.states.forEach(s => this.restoreSheet(s));
      this.active = Math.min(snap.active, this.sheets.length - 1);
      if (snap.all) this.active = snap.active;
    }
    /** run a change that can be undone; scope 'sheet' (default) or 'book' */
    change(label, fn, scope) {
      const before = this.snapshot(scope);
      const r = fn();
      this.undoStack.push({ label, before, scope });
      if (this.undoStack.length > 100) this.undoStack.shift();
      this.redoStack = [];
      this.touch();
      return r;
    }
    touch() { this.dirtyCalc = true; this.sheets.forEach(s => s.invalidate()); this.emit('change'); }
    undo() {
      const u = this.undoStack.pop(); if (!u) return false;
      const sheetObj = u.before.states[0] && u.before.states[0].sheet;
      const now = u.before.all ? this.snapshot('book') : { all: false, order: this.sheets.slice(), names: this.names.slice(), active: this.sheets.indexOf(sheetObj), states: [this.snapSheet(sheetObj)] };
      this.restore(u.before);
      this.redoStack.push({ label: u.label, before: now, scope: u.scope });
      this.touch(); return true;
    }
    redo() {
      const u = this.redoStack.pop(); if (!u) return false;
      const sheetObj = u.before.states[0] && u.before.states[0].sheet;
      const now = u.before.all ? this.snapshot('book') : { all: false, order: this.sheets.slice(), names: this.names.slice(), active: this.sheets.indexOf(sheetObj), states: [this.snapSheet(sheetObj)] };
      this.restore(u.before);
      this.undoStack.push({ label: u.label, before: now, scope: u.scope });
      this.touch(); return true;
    }

    // ---- editing helpers (call inside change())
    /** put what the user typed into a cell, keeping its style; returns the new cell */
    input(sh, r, c, text) {
      const old = sh.get(r, c) || {};
      const p = E.parseInput(text);
      let s = old.s || null;
      const cell = { s };
      if (p.t === 'f') {
        cell.f = p.v.replace(/^=/, '');
        // a result format from the first function (TODAY → date, PMT → currency) when the cell has none
        const m = /^\s*([A-Z][A-Z0-9.]*)\(/i.exec(cell.f); const F = m && E.FN[m[1].toUpperCase()];
        if (F && F.fmt && !(s && s.nf)) cell.s = Model.mergeStyle(s, { nf: F.fmt });
      } else if (p.t === 'empty') { sh.set(r, c, s ? { s } : null); return null; }
      else { cell.v = p.v; if (p.fmt && !(s && s.nf)) cell.s = Model.mergeStyle(s, { nf: p.fmt }); if (p.t === 's' && /\n/.test(p.v) && !(s && s.wrap)) cell.s = Model.mergeStyle(cell.s, { wrap: true }); }
      sh.set(r, c, cell);
      return cell;
    }
    setStyle(sh, g, patchFn) {
      for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) {
        const old = sh.get(r, c) || {};
        const ns = typeof patchFn === 'function' ? Model.style(patchFn(old.s || {}, r, c)) : Model.mergeStyle(old.s, patchFn);
        sh.set(r, c, { ...old, s: ns });
      }
      // rows grow to fit bigger fonts (rows the user sized stay as they are)
      if (g.r2 - g.r1 < 2000 && !(g.c1 === 0 && g.c2 >= 16383 && g.r2 - g.r1 > 200)) {
        const r2 = Math.min(g.r2, g.r1 + 2000); const mx = new Map();
        for (const [k, cell] of sh.cells) { const r = Math.floor(k / KEY); if (r < g.r1 || r > r2 || !cell.s || !cell.s.sz || cell.s.wrap) continue; mx.set(r, Math.max(mx.get(r) || 0, cell.s.sz)); }
        sh._autoRows = sh._autoRows || new Set();
        for (let r = g.r1; r <= r2; r++) {
          if (sh.rowH.has(r) && !sh._autoRows.has(r)) continue;
          const m = mx.get(r) || 0; const need = Math.round(m * 96 / 72 * 1.3 + 4);
          if (m && need > sh.defH) { sh.rowH.set(r, need); sh._autoRows.add(r); } else if (sh._autoRows.has(r)) { sh.rowH.delete(r); sh._autoRows.delete(r); }
        }
      }
    }
    clear(sh, g, what) {
      for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) {
        const old = sh.get(r, c); if (!old) continue;
        if (what === 'all') sh.set(r, c, null);
        else if (what === 'formats') sh.set(r, c, { v: old.v, f: old.f });
        else sh.set(r, c, old.s ? { s: old.s } : null);
        if (what !== 'formats') sh.comments.delete(key(r, c));
      }
      if (what === 'all' || what === 'formats') sh.merges = sh.merges.filter(m => !(m.r1 >= g.r1 && m.r2 <= g.r2 && m.c1 >= g.c1 && m.c2 <= g.c2));
      sh.invalidate();
    }

    // ---- insert and delete rows/columns (adjusts formulas everywhere)
    shift(sh, axis, at, count) {
      const isRow = axis === 'row';
      const mv = (r, c) => { let v = isRow ? r : c; if (count > 0) { if (v >= at) v += count; } else { if (v >= at && v < at - count) return null; if (v >= at - count) v += count; } return isRow ? [v, c] : [r, v]; };
      const cells = new Map();
      for (const [k, cell] of sh.cells) { const [r, c] = rc(k); const p = mv(r, c); if (p) cells.set(key(p[0], p[1]), cell); }
      sh.cells = cells;
      const remap = (m, isRowMap) => { if (isRowMap !== isRow) return m; const out = new Map(); for (const [i, v] of m) { let j = i; if (count > 0) { if (i >= at) j = i + count; } else { if (i >= at && i < at - count) continue; if (i >= at - count) j = i + count; } out.set(j, v); } return out; };
      sh.colW = remap(sh.colW, false); sh.rowH = remap(sh.rowH, true);
      const remapSet = (s, isRowSet) => new Set(Array.from(remap(new Map(Array.from(s).map(x => [x, 1])), isRowSet).keys()));
      sh.hiddenR = remapSet(sh.hiddenR, true); sh.hiddenC = remapSet(sh.hiddenC, false);
      sh.outlineR = remap(sh.outlineR, true); sh.outlineC = remap(sh.outlineC, false);
      const com = new Map(); for (const [k, t] of sh.comments) { const [r, c] = rc(k); const p = mv(r, c); if (p) com.set(key(p[0], p[1]), t); } sh.comments = com;
      const adjG = (g) => {
        let lo = isRow ? g.r1 : g.c1, hi = isRow ? g.r2 : g.c2;
        if (count > 0) { if (lo >= at) lo += count; if (hi >= at) hi += count; }
        else { const end = at - count - 1; if (lo >= at && hi <= end) return null; if (lo > end) lo += count; else if (lo >= at) lo = at; if (hi > end) hi += count; else if (hi >= at) hi = at - 1; if (hi < lo) return null; }
        return isRow ? { ...g, r1: lo, r2: hi } : { ...g, c1: lo, c2: hi };
      };
      sh.merges = sh.merges.map(adjG).filter(m => m && (m.r2 > m.r1 || m.c2 > m.c1));
      sh.cond = sh.cond.map(cf => { const g = adjG(cf.g); return g ? { ...cf, g } : null; }).filter(Boolean);
      sh.validations = sh.validations.map(v => { const g = adjG(v.g); return g ? { ...v, g } : null; }).filter(Boolean);
      if (sh.filter) { const g = adjG(sh.filter.g); sh.filter = g ? { ...sh.filter, g } : null; }
      if (sh.advFilter) { const g = adjG(sh.advFilter.g); sh.advFilter = g ? { ...sh.advFilter, g, hidden: [] } : null; }
      sh.dataTables = sh.dataTables.map(d => { const g = adjG(d.g); return g ? { ...d, g } : null; }).filter(Boolean);
      if (sh.print.area) { const g = adjG(sh.print.area); sh.print.area = g; }
      for (const ch of sh.charts) { const g = adjG(ch.g); if (g) ch.g = g; }
      if (isRow && sh.freeze.r > at) sh.freeze.r = Math.max(at, sh.freeze.r + count);
      if (!isRow && sh.freeze.c > at) sh.freeze.c = Math.max(at, sh.freeze.c + count);
      // formulas in every sheet
      for (const other of this.sheets) {
        for (const [k, cell] of other.cells) if (cell.f) {
          const nf = E.adjustFormula(cell.f, other.name, sh.name, axis, at, count);
          if (nf !== cell.f) other.cells.set(k, { ...cell, f: nf, ast: null });
        }
      }
      for (const n of this.names) { const nf = E.adjustFormula(n.ref.replace(/^=/, ''), n.local != null ? this.sheets[n.local].name : '', sh.name, axis, at, count); n.ref = nf; n.ast = null; }
      sh.invalidate();
    }

    // ---- sorting
    sortRange(sh, g, keys, header) {
      const r0 = g.r1 + (header ? 1 : 0);
      const rows = [];
      for (let r = r0; r <= g.r2; r++) { const row = []; for (let c = g.c1; c <= g.c2; c++) row.push(sh.get(r, c) || null); rows.push({ r, row }); }
      const si = this.sheets.indexOf(sh);
      const val = (x, c) => this.value(si, x.r, c);
      rows.sort((a, b) => {
        for (const k of keys) {
          const va = val(a, k.c), vb = val(b, k.c);
          const ea = va == null || va === '', eb = vb == null || vb === '';
          if (ea || eb) { if (ea && eb) continue; return ea ? 1 : -1; } // blanks last
          let cmp = E.compare(va, vb);
          if (typeof va === 'string' && typeof vb === 'string') cmp = va.localeCompare(vb, FW.hasArabic(va + vb) ? 'ar' : undefined, { sensitivity: 'base', numeric: true });
          if (cmp) return k.asc === false ? -cmp : cmp;
        }
        return a.r - b.r;
      });
      rows.forEach((x, i) => {
        const tr = r0 + i;
        x.row.forEach((cell, j) => { const c = g.c1 + j; sh.set(tr, c, cell && cell.f ? { ...cell, f: E.shiftFormula(cell.f, tr - x.r, 0), ast: null } : cell); });
      });
      sh.invalidate();
    }
    // ---- sheets
    addSheet(at, name) {
      let n = name; if (!n) { let i = this.sheets.length + 1; const base = FW.lang && FW.lang() === 'ar' ? 'ورقة' : 'Sheet'; while (this.sheetIndex(base + i) >= 0) i++; n = base + i; }
      const sh = new Sheet(n);
      if (FW.lang && FW.lang() === 'ar') sh.rtl = true;
      this.sheets.splice(at == null ? this.sheets.length : at, 0, sh);
      return sh;
    }
    renameSheet(sh, name) {
      const old = sh.name; sh.name = name;
      for (const cn of this.connections) for (const p of cn.ranges || []) if (p.sheet === old) p.sheet = name;
      for (const other of this.sheets) for (const [k, cell] of other.cells) if (cell.f && cell.f.includes(old)) other.cells.set(k, { ...cell, f: E.renameSheetInFormula(cell.f, old, name), ast: null });
    }
  }
  Book.EXT = 100000; // sheet numbers from here on belong to other workbooks
  Model.Book = Book;
})();
