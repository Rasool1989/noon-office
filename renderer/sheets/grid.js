/* Noon Sheets — the worksheet grid: canvas drawing (left-to-right and right-to-left sheets), selection, cell editing,
   formula point mode, fill handle, clipboard, keyboard and mouse */
(function () {
  'use strict';
  const { $, esc } = FW;
  const E = Calc, M = Model;
  const G = window.Grid = {};
  const t = (s) => (FW.t ? FW.t(s) : s);

  let book = null;
  const area = $('#grid-area'), scroller = $('#grid-scroll'), spacer = $('#grid-spacer'), canvas = $('#grid-canvas'), objLayer = $('#obj-layer');
  const editor = $('#cell-editor'), input = $('#grid-input'), fxInput = $('#fx-input'), nameBox = $('#name-box');
  const ctx = canvas.getContext('2d');
  G.setBook = (b) => { book = b; G.book = b; resetLayout(); G.loadSheetView(); };
  const sh = () => book.sheet;
  const si = () => book.active;

  // ================================================================ geometry (unzoomed pixels, cached prefix sums)
  let colPos = [0], rowPos = [0], colLimit = 60, rowLimit = 200;
  function resetLayout() {
    const s = sh(); const u = s.extent();
    colLimit = Math.min(16384, Math.max(60, u.c2 + 30, s.freeze.c + 30));
    rowLimit = Math.min(1048576, Math.max(200, u.r2 + 100, s.freeze.r + 100));
    for (const ch of s.charts.concat(s.images)) { /* keep objects reachable */ }
    buildPos();
  }
  function buildPos() {
    const s = sh();
    colPos = new Float64Array(colLimit + 1); for (let c = 0; c < colLimit; c++) colPos[c + 1] = colPos[c] + s.colWidth(c);
    rowPos = new Float64Array(rowLimit + 1); for (let r = 0; r < rowLimit; r++) rowPos[r + 1] = rowPos[r] + s.rowHeight(r);
    sizeSpacer();
  }
  G.relayout = () => { resetLayout(); draw(); };
  const cx = (c) => (c <= colLimit ? colPos[c] : colPos[colLimit] + (c - colLimit) * sh().defW);
  const ry = (r) => (r <= rowLimit ? rowPos[r] : rowPos[rowLimit] + (r - rowLimit) * sh().defH);
  G.cx = cx; G.ry = ry;
  const bsearch = (arr, n, v) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; } return Math.min(lo, n - 1); };
  const colAt = (x) => { if (x >= colPos[colLimit]) return Math.min(16383, colLimit + Math.floor((x - colPos[colLimit]) / sh().defW)); return bsearch(colPos, colLimit, x); };
  const rowAt = (y) => { if (y >= rowPos[rowLimit]) return Math.min(1048575, rowLimit + Math.floor((y - rowPos[rowLimit]) / sh().defH)); return bsearch(rowPos, rowLimit, y); };
  const Z = () => sh().zoom || 1;
  let HW = 40, HH = 20; // header sizes (zoomed), outline gutters included
  let OW = 0, OH = 0;   // outline gutters: beside the row numbers and above the column letters
  const outlineInfo = M.outlineInfo;
  G.outlineInfo = outlineInfo;
  function headerSizes() {
    const s = sh(), z = Z();
    const o = outlineInfo(s); const step = Math.round(16 * z);
    OW = o.rows.max && s.outlineSymbols !== false ? (o.rows.max + 1) * step + 4 : 0;
    OH = o.cols.max && s.outlineSymbols !== false ? (o.cols.max + 1) * step + 4 : 0;
    if (!s.headings) { HW = OW; HH = OH; return; }
    const lastRow = rowAt(scrollY() / z + area.clientHeight / z) + 1;
    ctx.font = `${Math.round(11 * z)}px "Segoe UI", Tahoma, Arial, sans-serif`;
    HW = OW + Math.max(Math.round(30 * z), Math.ceil(ctx.measureText(String(lastRow)).width + 12 * z));
    HH = OH + Math.round(20 * z);
  }
  function sizeSpacer() {
    const z = Z();
    spacer.style.width = Math.ceil(HW + colPos[colLimit] * z + 40) + 'px';
    spacer.style.height = Math.ceil(HH + rowPos[rowLimit] * z + 40) + 'px';
  }
  const scrollX = () => Math.abs(scroller.scrollLeft);
  const scrollY = () => scroller.scrollTop;
  const RTL = () => sh().rtl;
  const W = () => area.clientWidth, H = () => area.clientHeight;
  // logical x (from the start edge, header included) → screen x
  const mx = (x) => (RTL() ? W() - x : x);

  /** cell rectangle in "start-edge" screen coordinates (zoomed), ignoring clipping */
  function cellBox(r, c) {
    const s = sh(), z = Z();
    const fx = cx(s.freeze.c) * z, fy = ry(s.freeze.r) * z;
    const x = HW + cx(c) * z - (c >= s.freeze.c ? scrollX() : 0);
    const y = HH + ry(r) * z - (r >= s.freeze.r ? scrollY() : 0);
    return { x, y, w: (cx(c + 1) - cx(c)) * z, h: (ry(r + 1) - ry(r)) * z, fx, fy };
  }
  function rangeBox(g) {
    const a = cellBox(g.r1, g.c1), b = cellBox(g.r2, g.c2);
    return { x: a.x, y: a.y, w: b.x + b.w - a.x, h: b.y + b.h - a.y };
  }
  G.cellBox = cellBox; G.rangeBox = rangeBox;
  /** screen point → { area, r, c } */
  function hit(clientX, clientY) {
    const R = area.getBoundingClientRect();
    let x = clientX - R.left, y = clientY - R.top;
    if (RTL()) x = W() - x;
    const s = sh(), z = Z();
    const fx = cx(s.freeze.c) * z, fy = ry(s.freeze.r) * z;
    const lx = x - HW, ly = y - HH;
    const c = lx < 0 ? -1 : colAt((lx < fx ? lx : lx + scrollX()) / z);
    const r = ly < 0 ? -1 : rowAt((ly < fy ? ly : ly + scrollY()) / z);
    const res = { x, y, r, c };
    if ((OW && x < OW) || (OH && y < OH)) { res.area = 'outline'; res.target = outlineHits.find(o => x >= o.x - 2 && x <= o.x + o.w + 2 && y >= o.y - 2 && y <= o.y + o.h + 2) || null; return res; }
    if (x < HW && y < HH) res.area = 'corner';
    else if (y < HH) {
      res.area = 'colhead';
      const b = cellBox(0, c); if (Math.abs(x - (b.x + b.w)) <= 4) res.edge = c; else if (c > 0 && Math.abs(x - b.x) <= 3) res.edge = prevVisibleCol(c - 1);
    } else if (x < HW) {
      res.area = 'rowhead';
      const b = cellBox(r, 0); if (Math.abs(y - (b.y + b.h)) <= 3) res.edge = r; else if (r > 0 && Math.abs(y - b.y) <= 2) res.edge = prevVisibleRow(r - 1);
    } else res.area = 'cell';
    return res;
  }
  const prevVisibleCol = (c) => { while (c > 0 && sh().colWidth(c) === 0) c--; return c; };
  const prevVisibleRow = (r) => { while (r > 0 && sh().rowHeight(r) === 0) r--; return r; };

  // ================================================================ display values
  const fontStack = (f) => `"${(f || 'Calibri').replace(/"/g, '')}", Carlito, "Segoe UI", Tahoma, Arial, sans-serif`;
  G.fontStack = fontStack;
  function cellFont(st, z) { return `${st.i ? 'italic ' : ''}${st.b ? 'bold ' : ''}${Math.max(1, (st.sz || 11) * 96 / 72 * z).toFixed(2)}px ${fontStack(st.font)}`; }
  G.cellFont = cellFont;
  /** what a cell shows: { text, align, color, rtl } */
  G.display = function (siIdx, r, c, cell) {
    const s = book.sheets[siIdx];
    cell = cell || s.get(r, c);
    if (!cell) return null;
    const v = cell.f ? book.value(siIdx, r, c) : cell.v;
    if (v == null || v === '') return null;
    const st = cell.s || {};
    if (G.showFormulas && cell.f) return { text: '=' + cell.f, align: 'left', isNum: false, rtl: false };
    const f = E.formatValue(v, st.nf);
    let text = f.text;
    const isNum = typeof v === 'number';
    const rtlText = st.dir === 'rtl' || (st.dir !== 'ltr' && typeof v === 'string' && FW.isRTLText(v));
    if (isNum || E.isErr(v) === false) {
      const mode = Suite.numeralMode();
      if (mode === 'hindi' || (mode === 'context' && (s.rtl || rtlText || (isNum && FW.hasArabic(text))))) text = isNum || rtlText || FW.hasArabic(text) ? FW.toHindi(text) : text;
    }
    let align = st.ha;
    if (!align || align === 'general' || align === 'fill') align = f.align === 'center' ? 'center' : isNum ? (s.rtl ? 'left' : 'right') : rtlText ? 'right' : (s.rtl && !/[A-Za-z]/.test(text.slice(0, 20)) ? 'right' : 'left');
    return { text, align, color: f.color, rtl: rtlText, isNum, v };
  };

  // conditional formatting (cached per recalculation)
  function cfInfo(s, r, c) {
    if (!s.cond.length) return null;
    let out = null;
    const siIdx = book.sheets.indexOf(s);
    if (!book._cfCache) book._cfCache = new Map();
    for (let i = 0; i < s.cond.length; i++) {
      const cf = s.cond[i], g = cf.g;
      if (r < g.r1 || r > g.r2 || c < g.c1 || c > g.c2) continue;
      const v = book.value(siIdx, r, c);
      const ck = s.id + ':' + i;
      let stats = book._cfCache.get(ck);
      if (!stats) {
        const vals = []; const counts = new Map();
        for (let rr = g.r1; rr <= Math.min(g.r2, s.used().r2); rr++) for (let cc = g.c1; cc <= Math.min(g.c2, s.used().c2); cc++) { const x = book.value(siIdx, rr, cc); if (typeof x === 'number') vals.push(x); if (x != null && x !== '') { const k = typeof x === 'string' ? x.toLowerCase() : x; counts.set(k, (counts.get(k) || 0) + 1); } }
        const sorted = vals.slice().sort((a, b) => a - b);
        stats = { min: sorted[0], max: sorted[sorted.length - 1], avg: vals.reduce((a, b) => a + b, 0) / (vals.length || 1), sorted, counts };
        book._cfCache.set(ck, stats);
      }
      let hit = false;
      if (cf.type === 'cell' && typeof v === 'number') {
        const a = cfVal(cf.v1, siIdx, r - g.r1, c - g.c1, g), b = cfVal(cf.v2, siIdx, r - g.r1, c - g.c1, g);
        hit = { greaterThan: v > a, lessThan: v < a, equal: v === a, notEqual: v !== a, greaterThanOrEqual: v >= a, lessThanOrEqual: v <= a, between: v >= Math.min(a, b) && v <= Math.max(a, b), notBetween: v < Math.min(a, b) || v > Math.max(a, b) }[cf.op];
      } else if (cf.type === 'cell' && typeof v === 'string' && cf.op === 'equal') hit = String(cfVal(cf.v1, siIdx, 0, 0, g)).toLowerCase() === v.toLowerCase();
      else if (cf.type === 'text') hit = typeof v === 'string' && v.toLowerCase().includes(String(cf.text).toLowerCase());
      else if (cf.type === 'dup' || cf.type === 'unique') { if (v != null && v !== '') { const n = stats.counts.get(typeof v === 'string' ? v.toLowerCase() : v) || 0; hit = cf.type === 'dup' ? n > 1 : n === 1; } }
      else if (cf.type === 'top' && typeof v === 'number') { const n = cf.percent ? Math.max(1, Math.floor(stats.sorted.length * cf.rank / 100)) : cf.rank; const th = cf.bottom ? stats.sorted[Math.min(n, stats.sorted.length) - 1] : stats.sorted[Math.max(0, stats.sorted.length - n)]; hit = cf.bottom ? v <= th : v >= th; }
      else if (cf.type === 'avg' && typeof v === 'number') hit = cf.below ? v < stats.avg : v > stats.avg;
      else if (cf.type === 'expr') { try { const rv = E.evaluate(E.parse(E.shiftFormula(cf.f, r - g.r1, c - g.c1)), { book, si: siIdx, r, c }); hit = rv === true || (typeof rv === 'number' && rv !== 0); } catch {} }
      else if (cf.type === 'bar' && typeof v === 'number') { out = out || {}; const span = (stats.max - Math.min(0, stats.min)) || 1; out.bar = { frac: Math.max(0, (v - Math.min(0, stats.min)) / span), color: cf.color }; continue; }
      else if (cf.type === 'scale' && typeof v === 'number') { out = out || {}; const f = stats.max === stats.min ? 0.5 : (v - stats.min) / (stats.max - stats.min); out.fill = scaleColor(cf.colors, f); continue; }
      if (hit) { out = out || {}; if (cf.style.fill && !out.fill) out.fill = cf.style.fill; if (cf.style.color && !out.color) out.color = cf.style.color; if (cf.style.b) out.b = true; if (cf.style.i) out.i = true; }
    }
    return out;
  }
  function cfVal(f, siIdx, dr, dc, g) {
    if (f == null) return null;
    const n = Number(f); if (!isNaN(n) && String(f).trim() !== '') return n;
    try { const v = E.evaluate(E.parse(E.shiftFormula(String(f).replace(/^=/, ''), dr, dc)), { book, si: siIdx, r: g.r1 + dr, c: g.c1 + dc }); return v instanceof E.Range ? v.get(0, 0) : v; } catch { return String(f).replace(/^"|"$/g, ''); }
  }
  function scaleColor(colors, f) {
    const cs = colors.map(c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16)));
    let a, b, tt;
    if (cs.length === 3) { if (f < 0.5) { a = cs[0]; b = cs[1]; tt = f * 2; } else { a = cs[1]; b = cs[2]; tt = (f - 0.5) * 2; } } else { a = cs[0]; b = cs[1]; tt = f; }
    return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * tt).toString(16).padStart(2, '0')).join('');
  }

  // ================================================================ drawing
  let raf = 0;
  const draw = G.draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
  G.drawNow = () => { cancelAnimationFrame(raf); raf = 0; paint(); };
  const BORDER_W = { thin: 1, hair: 1, dotted: 1, dashed: 1, medium: 2, mediumDashed: 2, dashDot: 1, mediumDashDot: 2, dashDotDot: 1, mediumDashDotDot: 2, slantDashDot: 2, thick: 3, double: 3 };
  const BORDER_DASH = { dashed: [4, 2], mediumDashed: [6, 3], dotted: [1, 2], hair: [1, 1], dashDot: [5, 2, 1, 2], mediumDashDot: [6, 2, 2, 2], dashDotDot: [5, 2, 1, 2, 1, 2], mediumDashDotDot: [6, 2, 2, 2, 2, 2] };
  G.marching = null; // copy outline
  G.refHighlights = [];
  G.fillPreview = null;
  G.movePreview = null;
  function paint() {
    if (!book) return;
    const s = sh(), z = Z(), dpr = window.devicePixelRatio || 1;
    const w = W(), h = H();
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; }
    headerSizes();
    // grow the scrollable area when the user scrolls near the end
    const needC = colAt((scrollX() + w) / z) + 20, needR = rowAt((scrollY() + h) / z) + 40;
    if (needC >= colLimit - 5 && colLimit < 16384) { colLimit = Math.min(16384, needC + 30); buildPos(); }
    if (needR >= rowLimit - 10 && rowLimit < 1048576) { rowLimit = Math.min(1048576, needR + 200); buildPos(); }
    sizeSpacer();
    if (book.dirtyCalc && book.calcMode === 'auto') book.recalc();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    const fr = s.freeze;
    const fxp = cx(fr.c) * z, fyp = ry(fr.r) * z;
    // visible columns and rows (frozen first)
    const cols = [], rows = [];
    for (let c = 0; c < fr.c; c++) { const b = cellBox(0, c); if (b.w > 0) cols.push(c); }
    for (let c = colAt((scrollX() + fxp) / z); c < 16384; c++) { if (c < fr.c) continue; const b = cellBox(0, c); if (b.x > w) break; if (b.w > 0 && b.x + b.w > HW + fxp) cols.push(c); }
    for (let r = 0; r < fr.r; r++) { const b = cellBox(r, 0); if (b.h > 0) rows.push(r); }
    for (let r = rowAt((scrollY() + fyp) / z); r < 1048576; r++) { if (r < fr.r) continue; const b = cellBox(r, 0); if (b.y > h) break; if (b.h > 0 && b.y + b.h > HH + fyp) rows.push(r); }
    G.visible = { cols, rows };
    const R = (x, y, ww, hh) => { if (RTL()) ctx.fillRect(w - x - ww, y, ww, hh); else ctx.fillRect(x, y, ww, hh); };
    const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(mx(x1), y1); ctx.lineTo(mx(x2), y2); ctx.stroke(); };
    // four panes: frozen corner, frozen rows, frozen cols, main — each clipped
    const panes = [
      { x: HW + fxp, y: HH + fyp, w: w - HW - fxp, h: h - HH - fyp, cf: false, rf: false },
      { x: HW, y: HH + fyp, w: fxp, h: h - HH - fyp, cf: true, rf: false },
      { x: HW + fxp, y: HH, w: w - HW - fxp, h: fyp, cf: false, rf: true },
      { x: HW, y: HH, w: fxp, h: fyp, cf: true, rf: true },
    ];
    const mIdx = s.mergeIndex();
    const sel = s.sel;
    for (const P of panes) {
      if (P.w <= 0 || P.h <= 0) continue;
      const pc = cols.filter(c => (c < fr.c) === P.cf), pr = rows.filter(r => (r < fr.r) === P.rf);
      ctx.save(); ctx.beginPath(); ctx.rect(RTL() ? w - P.x - P.w : P.x, P.y, P.w, P.h); ctx.clip();
      // fills
      for (const r of pr) for (const c of pc) {
        const cell = s.get(r, c); const m = mIdx.get(M.key(r, c));
        if (m && (m.r1 !== r || m.c1 !== c)) continue;
        const cf = cfInfo(s, r, c);
        const fill = (cf && cf.fill) || (cell && cell.s && cell.s.fill);
        if (!fill) continue;
        const b = m ? rangeBox(m) : cellBox(r, c);
        ctx.fillStyle = fill; R(b.x, b.y, b.w, b.h);
      }
      // gridlines
      if (s.grid) {
        ctx.strokeStyle = '#d4d9d8'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (const c of pc) { const b = cellBox(0, c); const X = Math.round(mx(b.x + b.w)) + (RTL() ? 0.5 : -0.5); ctx.moveTo(X, P.y); ctx.lineTo(X, P.y + P.h); }
        for (const r of pr) { const b = cellBox(r, 0); const Y = Math.round(b.y + b.h) - 0.5; ctx.moveTo(RTL() ? w - P.x - P.w : P.x, Y); ctx.lineTo(RTL() ? w - P.x : P.x + P.w, Y); }
        ctx.stroke();
        // merged cells hide inner gridlines; filled cells hide their own lines
        for (const m of s.merges) {
          if (m.r2 < pr[0] || m.r1 > pr[pr.length - 1]) continue;
          const b = rangeBox(m); const cell = s.get(m.r1, m.c1);
          ctx.fillStyle = (cell && cell.s && cell.s.fill) || '#ffffff'; R(b.x, b.y, b.w - 1, b.h - 1);
        }
      }
      // text
      for (const r of pr) {
        for (const c of pc) {
          const k = M.key(r, c); const m = mIdx.get(k);
          if (m && (m.r1 !== r || m.c1 !== c)) continue;
          const cell = s.get(r, c);
          const cf = cfInfo(s, r, c);
          const b = m ? rangeBox(m) : cellBox(r, c);
          if (cf && cf.bar) { const grd = ctx.createLinearGradient(mx(b.x), 0, mx(b.x + b.w * cf.bar.frac), 0); grd.addColorStop(0, cf.bar.color); grd.addColorStop(1, '#ffffff'); ctx.fillStyle = grd; R(b.x + 2, b.y + 2, Math.max(0, (b.w - 4) * cf.bar.frac), b.h - 4); }
          if (!cell) continue;
          const d = G.display(si(), r, c, cell); if (!d) continue;
          const st = cell.s || {};
          drawText(d, st, b, r, c, cf, s, mIdx, z);
        }
      }
      // borders
      for (const r of pr) for (const c of pc) {
        const cell = s.get(r, c); if (!cell || !cell.s || !cell.s.bd) continue;
        const m = mIdx.get(M.key(r, c)); const b = m && m.r1 === r && m.c1 === c ? rangeBox(m) : cellBox(r, c);
        const bd = cell.s.bd;
        const side = (spec, x1, y1, x2, y2) => { if (!spec) return; ctx.strokeStyle = spec.c || '#000'; ctx.lineWidth = BORDER_W[spec.s] || 1; ctx.setLineDash(BORDER_DASH[spec.s] || []); if (spec.s === 'double') { ctx.lineWidth = 1; const dx = y1 === y2 ? 0 : 1, dy = y1 === y2 ? 1 : 0; line(x1 - dx, y1 - dy, x2 - dx, y2 - dy); line(x1 + dx, y1 + dy, x2 + dx, y2 + dy); } else line(x1, y1, x2, y2); ctx.setLineDash([]); };
        const X1 = Math.round(b.x) - 0.5, X2 = Math.round(b.x + b.w) - 0.5, Y1 = Math.round(b.y) - 0.5, Y2 = Math.round(b.y + b.h) - 0.5;
        side(bd.t, X1, Y1, X2 + 1, Y1); side(bd.b, X1, Y2, X2 + 1, Y2);
        // in a right-to-left sheet "left" is still the left side of the cell on screen
        side(RTL() ? bd.r : bd.l, X1, Y1, X1, Y2 + 1); side(RTL() ? bd.l : bd.r, X2, Y1, X2, Y2 + 1);
      }
      // comment markers and filter buttons
      for (const [k] of s.comments) {
        const [r, c] = M.rc(k); if (!pr.includes(r) || !pc.includes(c)) continue;
        const b = cellBox(r, c); ctx.fillStyle = '#d9412b'; ctx.beginPath(); const X = mx(b.x + b.w); const d = RTL() ? 6 : -6; ctx.moveTo(X, b.y); ctx.lineTo(X + d, b.y); ctx.lineTo(X, b.y + 6); ctx.fill();
      }
      if (s.filter) {
        const g = s.filter.g;
        if (pr.includes(g.r1)) for (const c of pc) { if (c < g.c1 || c > g.c2) continue; const b = cellBox(g.r1, c); const bw = Math.min(17 * z, b.h - 2); const x = b.x + b.w - bw - 1; ctx.fillStyle = '#f4f6f5'; R(x, b.y + b.h - bw - 1, bw, bw); ctx.strokeStyle = '#8a9a98'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(RTL() ? w - x - bw : x) + .5, Math.round(b.y + b.h - bw - 1) + .5, bw - 1, bw - 1); ctx.fillStyle = s.filter.crit && s.filter.crit[c] ? '#0f6b6f' : '#333'; const cxm = mx(x + bw / 2), cym = b.y + b.h - bw / 2 - 1; ctx.beginPath(); ctx.moveTo(cxm - 3.5 * z, cym - 1.5 * z); ctx.lineTo(cxm + 3.5 * z, cym - 1.5 * z); ctx.lineTo(cxm, cym + 2.5 * z); ctx.fill(); }
      }
      // selection
      drawSelection(s, P, z);
      ctx.restore();
    }
    // frozen pane lines
    ctx.strokeStyle = '#8a9a98'; ctx.lineWidth = 1;
    if (fr.c) { const X = Math.round(mx(HW + fxp)) + 0.5; ctx.beginPath(); ctx.moveTo(X, 0); ctx.lineTo(X, h); ctx.stroke(); }
    if (fr.r) { const Y = Math.round(HH + fyp) - 0.5; ctx.beginPath(); ctx.moveTo(0, Y); ctx.lineTo(w, Y); ctx.stroke(); }
    // Circle Invalid Data
    if (G.circles && G.circles.length) {
      ctx.save(); ctx.beginPath(); ctx.rect(RTL() ? 0 : HW, HH, w - HW, h - HH); ctx.clip();
      ctx.strokeStyle = '#e0262b'; ctx.lineWidth = Math.max(1.5, 1.8 * z);
      for (const p of G.circles) { if (p.si !== si()) continue; const b = cellBox(p.r, p.c); if (b.w <= 0 || b.h <= 0 || b.y > h || b.y + b.h < HH) continue; ctx.beginPath(); ctx.ellipse(mx(b.x + b.w / 2), b.y + b.h / 2, b.w / 2 + 4 * z, b.h / 2 + 3 * z, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    // headers
    if (s.headings) drawHeaders(s, cols, rows, z, sel);
    drawOutline(s, z, w, h);
    positionObjects();
    positionEditor();
    if (G.onPaint) G.onPaint();
  }

  function drawText(d, st, b, r, c, cf, s, mIdx, z) {
    const w = W();
    let font = cellFont(cf && (cf.b || cf.i) ? { ...st, b: st.b || cf.b, i: st.i || cf.i } : st, z);
    ctx.font = font;
    const color = (cf && cf.color) || d.color || st.color || '#000000';
    const pad = 3 * z + (st.ind || 0) * 9 * z;
    const lines = [];
    let text = d.text;
    let wrap = st.wrap && !d.isNum;
    if (st.shrink && !wrap) { let size = st.sz || 11; while (size > 4 && ctx.measureText(text).width > b.w - 2 * pad) { size -= 0.5; ctx.font = cellFont({ ...st, sz: size }, z); } font = ctx.font; }
    if (wrap) {
      for (const para of text.split('\n')) {
        const words = para.split(/(\s+)/); let cur = '';
        for (const wd of words) { const tryS = cur + wd; if (ctx.measureText(tryS).width > b.w - 2 * pad && cur.trim()) { lines.push(cur.trimEnd()); cur = wd.trimStart(); } else cur = tryS; }
        lines.push(cur);
      }
    } else lines.push(text.replace(/\n/g, ' '));
    // numbers that do not fit show ####
    if (d.isNum && !wrap && ctx.measureText(text).width > b.w - 2 * z && !(st.nf && E.isDateFormat(st.nf) === false && /General/i.test(st.nf || 'General') && false)) {
      if (!st.nf || /^general$/i.test(st.nf)) { let s2 = E.generalNumber(d.v); const tryPrec = (p) => (Math.abs(d.v) >= 1e11 || Math.abs(d.v) < 1e-9 ? d.v.toExponential(p).replace('e', 'E').replace(/E\+?(-?)(\d)$/, 'E$1' + '0$2') : String(+d.v.toPrecision(p))); for (let p = 10; p >= 1 && ctx.measureText(s2).width > b.w - 2 * z; p--) s2 = tryPrec(p); lines[0] = ctx.measureText(s2).width > b.w - 2 * z ? '#'.repeat(Math.max(1, Math.floor(b.w / ctx.measureText('#').width))) : (d.text !== E.generalNumber(d.v) ? FW.toHindi(s2) : s2); }
      else lines[0] = '#'.repeat(Math.max(1, Math.floor((b.w - 2 * z) / ctx.measureText('#').width)));
    }
    const lh = (st.sz || 11) * 96 / 72 * z * 1.2;
    const total = lh * lines.length;
    const va = st.va || 'bottom';
    let y0 = va === 'top' ? b.y + 2 * z : va === 'middle' ? b.y + (b.h - total) / 2 : b.y + b.h - total - 2 * z;
    if (total > b.h) y0 = va === 'bottom' ? b.y + b.h - total - 1 : b.y + 1;
    // overflow into empty neighbours (unwrapped text only)
    let clipX1 = b.x, clipX2 = b.x + b.w;
    const tw = ctx.measureText(lines[0]).width;
    let align = d.align; if (RTL()) align = align === 'left' ? 'right' : align === 'right' ? 'left' : align; // align in start/end terms for this sheet
    if (!wrap && !d.isNum && tw > b.w - 2 * pad && !mIdx.get(M.key(r, c))) {
      const empty = (cc) => { const x = s.get(r, cc); return !(x && (x.v != null || x.f)) && !mIdx.get(M.key(r, cc)); };
      const grow = (dir) => { let cc = c + dir, lim = 0; while (cc >= 0 && cc < 16384 && lim++ < 60 && empty(cc)) { const nb = cellBox(r, cc); if (dir > 0) { clipX2 = nb.x + nb.w; if (clipX2 - b.x > tw + 2 * pad) break; } else { clipX1 = nb.x; if (b.x + b.w - clipX1 > tw + 2 * pad) break; } cc += dir; } };
      if (align === 'left') grow(1); else if (align === 'right') grow(-1); else { grow(1); grow(-1); }
      if (clipX1 < b.x || clipX2 > b.x + b.w) {
        // hide gridlines under overflowing text
        ctx.fillStyle = '#ffffff';
        const fillX = (x1, x2) => ctx.fillRect(RTL() ? W() - x2 : x1, b.y, x2 - x1 - 1, b.h - 1);
        if (clipX2 > b.x + b.w) fillX(b.x + b.w - 1, clipX2); if (clipX1 < b.x) fillX(clipX1, b.x + 1);
      }
    }
    ctx.save(); ctx.beginPath(); ctx.rect(RTL() ? w - clipX2 : clipX1, b.y, clipX2 - clipX1, b.h); ctx.clip();
    ctx.fillStyle = color;
    ctx.textBaseline = 'alphabetic';
    ctx.direction = d.rtl ? 'rtl' : 'ltr';
    lines.forEach((ln, i) => {
      const lw = ctx.measureText(ln).width;
      let x = align === 'left' ? b.x + pad : align === 'right' ? b.x + b.w - pad - lw : align === 'center' ? b.x + (b.w - lw) / 2 : b.x + pad;
      if (align === 'center' && (clipX1 < b.x || clipX2 > b.x + b.w)) x = b.x + (b.w - lw) / 2;
      const sx = RTL() ? w - x - lw : x;
      ctx.textAlign = 'left';
      if (d.rtl) { ctx.textAlign = 'right'; ctx.fillText(ln, sx + lw, y0 + lh * (i + 0.8)); }
      else ctx.fillText(ln, sx, y0 + lh * (i + 0.8));
      if (st.u || st.st) { ctx.fillRect(sx, Math.round(y0 + lh * (i + (st.st ? 0.5 : 0.9))), lw, Math.max(1, z)); if (st.u === 'double') ctx.fillRect(sx, Math.round(y0 + lh * (i + 0.9) + 2 * z), lw, Math.max(1, z)); }
    });
    ctx.restore();
  }

  function drawSelection(s, P, z) {
    const sel = s.sel;
    const g = normalize(sel);
    const accent = '#1d7f4e';
    const box = rangeBox(expandMerges(g));
    const sx = (x, ww) => (RTL() ? W() - x - ww : x);
    // translucent fill (not on the active cell)
    if (!(g.r1 === g.r2 && g.c1 === g.c2) || G.extraSel) {
      ctx.fillStyle = 'rgba(29,127,78,0.12)';
      ctx.fillRect(sx(box.x, box.w), box.y, box.w, box.h);
      const ab = activeBox();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sx(ab.x, ab.w) + 1, ab.y + 1, ab.w - 2, ab.h - 2);
      // redraw active cell contents over the white
      const cell = s.get(sel.r, sel.c); const d = cell && G.display(si(), sel.r, sel.c, cell); if (d) drawText(d, cell.s || {}, ab, sel.r, sel.c, null, s, s.mergeIndex(), z);
    }
    ctx.strokeStyle = accent; ctx.lineWidth = 2;
    if (!G.editing || !G.pointing) ctx.strokeRect(sx(box.x, box.w) + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    // fill handle
    const hx = RTL() ? W() - box.x - box.w - 3 : box.x + box.w - 4;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - 1, box.y + box.h - 5, 8, 8); ctx.fillStyle = accent; ctx.fillRect(hx, box.y + box.h - 4, 6, 6);
    if (G.fillPreview) { const fb = rangeBox(G.fillPreview); ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]); ctx.strokeRect(sx(fb.x, fb.w) + 0.5, fb.y + 0.5, fb.w - 1, fb.h - 1); ctx.setLineDash([]); }
    if (G.movePreview) { const fb = rangeBox(G.movePreview); ctx.strokeStyle = '#555'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.strokeRect(sx(fb.x, fb.w) + 1, fb.y + 1, fb.w - 2, fb.h - 2); ctx.setLineDash([]); }
    if (G.marching && G.marching.sheet === s) { const mb = rangeBox(G.marching.g); ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.lineDashOffset = -marchOffset; ctx.strokeRect(sx(mb.x, mb.w) + 1, mb.y + 1, mb.w - 2, mb.h - 2); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
    G.refHighlights.forEach((h, i) => { if (h.sheet && h.sheet !== s.name) return; const rb = rangeBox(h.g); const col = REF_COLORS[i % REF_COLORS.length]; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(sx(rb.x, rb.w) + 1, rb.y + 1, rb.w - 2, rb.h - 2); ctx.fillStyle = col + '22'; ctx.fillRect(sx(rb.x, rb.w), rb.y, rb.w, rb.h); });
    void P;
  }
  const REF_COLORS = ['#2b6cc4', '#c0392b', '#7d3cbe', '#16a085', '#d35400', '#8e44ad', '#2c3e50'];
  G.REF_COLORS = REF_COLORS;
  let marchOffset = 0;
  setInterval(() => { if (G.marching) { marchOffset = (marchOffset + 1) % 14; draw(); } }, 90);

  function drawHeaders(s, cols, rows, z, sel) {
    const w = W(), h = H();
    const g = normalize(sel);
    ctx.font = `${Math.round(11 * z)}px "Segoe UI", Tahoma, Arial, sans-serif`;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.direction = 'ltr';
    // column headers (below the outline gutter, if any)
    const CT = OH, CHH = HH - OH, RW = HW - OW;
    ctx.fillStyle = '#f1f4f3'; ctx.fillRect(0, CT, w, CHH);
    ctx.fillStyle = '#f1f4f3'; ctx.fillRect(RTL() ? w - HW : OW, 0, RW, h);
    const allRows = g.r1 === 0 && g.r2 >= 1048575, allCols = g.c1 === 0 && g.c2 >= 16383;
    for (const c of cols) {
      const b = cellBox(0, c); const X = RTL() ? w - b.x - b.w : b.x;
      if (b.x + b.w < HW) continue;
      const on = c >= g.c1 && c <= g.c2;
      ctx.save(); ctx.beginPath(); ctx.rect(RTL() ? 0 : HW, CT, w - HW, CHH); ctx.clip();
      if (on) { ctx.fillStyle = allRows ? '#1d7f4e' : '#cfe6da'; ctx.fillRect(X, CT, b.w, CHH); ctx.fillStyle = '#1d7f4e'; ctx.fillRect(X, HH - 2, b.w, 2); }
      ctx.fillStyle = on && allRows ? '#fff' : on ? '#11603a' : '#4a5a58';
      ctx.fillText(E.colName(c), X + b.w / 2, CT + CHH / 2 + 0.5);
      ctx.strokeStyle = '#cbd3d1'; ctx.beginPath(); const L = Math.round(RTL() ? X : X + b.w) - 0.5; ctx.moveTo(L, CT); ctx.lineTo(L, HH); ctx.stroke();
      ctx.restore();
    }
    for (const r of rows) {
      const b = cellBox(r, 0); if (b.y + b.h < HH) continue;
      const on = r >= g.r1 && r <= g.r2;
      const X = RTL() ? w - HW : OW;
      ctx.save(); ctx.beginPath(); ctx.rect(X, HH, RW, h - HH); ctx.clip();
      if (on) { ctx.fillStyle = allCols ? '#1d7f4e' : '#cfe6da'; ctx.fillRect(X, b.y, RW, b.h); ctx.fillStyle = '#1d7f4e'; ctx.fillRect(RTL() ? X : HW - 2, b.y, 2, b.h); }
      ctx.fillStyle = on && allCols ? '#fff' : on ? '#11603a' : '#4a5a58';
      ctx.fillText(Suite.numeralMode() === 'hindi' ? FW.toHindi(r + 1) : String(r + 1), X + RW / 2, b.y + b.h / 2 + 0.5);
      ctx.strokeStyle = '#cbd3d1'; ctx.beginPath(); ctx.moveTo(X, Math.round(b.y + b.h) - 0.5); ctx.lineTo(X + RW, Math.round(b.y + b.h) - 0.5); ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = '#b5bfbd'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, HH - 0.5); ctx.lineTo(w, HH - 0.5); ctx.stroke();
    const LX = RTL() ? w - HW + 0.5 : HW - 0.5; ctx.beginPath(); ctx.moveTo(LX, CT); ctx.lineTo(LX, h); ctx.stroke();
    // corner (select all)
    ctx.fillStyle = '#e4e9e7'; ctx.fillRect(RTL() ? w - HW : OW, CT, RW, CHH);
    ctx.fillStyle = '#9aa8a6'; ctx.beginPath(); if (RTL()) { ctx.moveTo(w - HW + 4, HH - 4); ctx.lineTo(w - HW + 4 + 10 * z, HH - 4); ctx.lineTo(w - HW + 4, HH - 4 - 10 * z); } else { ctx.moveTo(HW - 4, HH - 4); ctx.lineTo(HW - 4 - 10 * z, HH - 4); ctx.lineTo(HW - 4, HH - 4 - 10 * z); } ctx.fill();
  }

  // ================================================================ outline (Data › Group): brackets, +/- buttons and level numbers
  let outlineHits = [];
  function drawOutline(s, z, w, h) {
    outlineHits = [];
    if (!OW && !OH) return;
    const o = outlineInfo(s); const step = Math.round(16 * z); const bs = Math.max(9, Math.round(11 * z));
    const LN = '#6f817e';
    const rect = (x, y, ww, hh) => ctx.fillRect(RTL() ? w - x - ww : x, y, ww, hh);
    const seg = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(Math.round(mx(x1)) + 0.5, Math.round(y1) + 0.5); ctx.lineTo(Math.round(mx(x2)) + 0.5, Math.round(y2) + 0.5); ctx.stroke(); };
    const button = (x, y, label, info) => {
      ctx.fillStyle = '#ffffff'; rect(x, y, bs, bs);
      ctx.strokeStyle = LN; ctx.lineWidth = 1; ctx.strokeRect(Math.round(RTL() ? w - x - bs : x) + 0.5, Math.round(y) + 0.5, bs - 1, bs - 1);
      const cxm = mx(x + bs / 2), cym = y + bs / 2, d = bs * 0.27;
      if (label === '+' || label === '-') { ctx.strokeStyle = '#2b3836'; ctx.lineWidth = Math.max(1.2, 1.3 * z); ctx.beginPath(); ctx.moveTo(cxm - d, cym); ctx.lineTo(cxm + d, cym); if (label === '+') { ctx.moveTo(cxm, cym - d); ctx.lineTo(cxm, cym + d); } ctx.stroke(); ctx.lineWidth = 1; }
      else { ctx.fillStyle = '#2b3836'; ctx.font = `600 ${Math.round(9 * z)}px "Segoe UI", Tahoma, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'ltr'; ctx.fillText(label, cxm, cym + 0.5); }
      outlineHits.push({ x, y, w: bs, h: bs, ...info });
    };
    ctx.save();
    ctx.fillStyle = '#f4f7f6';
    if (OW) rect(0, 0, OW, h);
    if (OH) rect(0, 0, w, OH);
    ctx.strokeStyle = '#d3dbd9'; ctx.lineWidth = 1;
    if (OW) seg(OW - 1, 0, OW - 1, h);
    if (OH) seg(0, OH - 1, RTL() ? 0 : w, OH - 1);
    // level numbers: rows in the box left of the column letters, columns in the box above the row numbers
    if (OW) for (let i = 0; i <= o.rows.max; i++) button(2 + i * step + (step - bs) / 2, OH + Math.max(0, (HH - OH - bs) / 2), String(i + 1), { axis: 'row', level: i + 1 });
    if (OH) for (let i = 0; i <= o.cols.max; i++) button(OW + Math.max(0, (HW - OW - bs) / 2), 2 + i * step + (step - bs) / 2, String(i + 1), { axis: 'col', level: i + 1 });
    // row groups
    if (OW) {
      ctx.save(); ctx.beginPath(); ctx.rect(RTL() ? w - OW : 0, HH, OW, h - HH); ctx.clip();
      for (const run of o.rows.runs) {
        let collapsed = true; for (let r = run.a; r <= run.b; r++) if (!s.hiddenR.has(r)) { collapsed = false; break; }
        const xc = 2 + (run.L - 1) * step + step / 2;
        const top = cellBox(run.a, 0), last = cellBox(run.b, 0);
        if (last.y + last.h < HH - 2 && !collapsed && !s.summaryBelow) continue;
        const summ = s.summaryBelow ? run.b + 1 : run.a - 1;
        const hasBtn = summ >= 0 && summ < 1048576 && !s.hiddenR.has(summ);
        ctx.strokeStyle = LN; ctx.lineWidth = 1;
        let by = null;
        if (hasBtn) { const sb = cellBox(summ, 0); by = sb.y + (sb.h - bs) / 2; }
        if (!collapsed) {
          const y1 = top.y + 2, y2 = last.y + last.h - 2;
          if (s.summaryBelow) { const end = by != null ? by : y2; seg(xc, y1, xc, end); seg(xc, y1, xc + step / 2 - 1, y1); }
          else { const st = by != null ? by + bs : y1; seg(xc, st, xc, y2); seg(xc, y2, xc + step / 2 - 1, y2); }
        }
        if (by != null && by + bs > HH && by < h) button(xc - bs / 2, by, collapsed ? '+' : '-', { axis: 'row', run, collapsed });
      }
      ctx.restore();
    }
    // column groups
    if (OH) {
      ctx.save(); ctx.beginPath(); ctx.rect(RTL() ? 0 : HW, 0, w - HW, OH); ctx.clip();
      for (const run of o.cols.runs) {
        let collapsed = true; for (let c = run.a; c <= run.b; c++) if (!s.hiddenC.has(c)) { collapsed = false; break; }
        const yc = 2 + (run.L - 1) * step + step / 2;
        const first = cellBox(0, run.a), last = cellBox(0, run.b);
        const summ = s.summaryRight ? run.b + 1 : run.a - 1;
        const hasBtn = summ >= 0 && summ < 16384 && !s.hiddenC.has(summ);
        ctx.strokeStyle = LN; ctx.lineWidth = 1;
        let bx = null;
        if (hasBtn) { const sb = cellBox(0, summ); bx = sb.x + (sb.w - bs) / 2; }
        if (!collapsed) {
          const x1 = first.x + 2, x2 = last.x + last.w - 2;
          if (s.summaryRight) { const end = bx != null ? bx : x2; seg(x1, yc, end, yc); seg(x1, yc, x1, yc + step / 2 - 1); }
          else { const st = bx != null ? bx + bs : x1; seg(st, yc, x2, yc); seg(x2, yc, x2, yc + step / 2 - 1); }
        }
        if (bx != null && bx + bs > HW && bx < w) button(bx, yc - bs / 2, collapsed ? '+' : '-', { axis: 'col', run, collapsed });
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ================================================================ selection helpers
  const normalize = (s) => ({ r1: Math.min(s.r1, s.r2), c1: Math.min(s.c1, s.c2), r2: Math.max(s.r1, s.r2), c2: Math.max(s.c1, s.c2) });
  G.normalize = normalize;
  function expandMerges(g) {
    const s = sh(); let changed = true; g = { ...g };
    if (!s.merges.length) return g;
    while (changed) { changed = false; for (const m of s.merges) if (m.r1 <= g.r2 && m.r2 >= g.r1 && m.c1 <= g.c2 && m.c2 >= g.c1 && (m.r1 < g.r1 || m.r2 > g.r2 || m.c1 < g.c1 || m.c2 > g.c2)) { g.r1 = Math.min(g.r1, m.r1); g.r2 = Math.max(g.r2, m.r2); g.c1 = Math.min(g.c1, m.c1); g.c2 = Math.max(g.c2, m.c2); changed = true; } }
    return g;
  }
  G.expandMerges = expandMerges;
  function activeBox() { const s = sh(); const m = s.mergeAt(s.sel.r, s.sel.c); return m ? rangeBox(m) : cellBox(s.sel.r, s.sel.c); }
  G.selRange = () => expandMerges(normalize(sh().sel));
  G.select = (r, c, r2, c2, keepActive) => {
    const s = sh();
    r = FW.clamp(r, 0, 1048575); c = FW.clamp(c, 0, 16383);
    if (r2 == null) { const m = s.mergeAt(r, c); s.sel = { r, c, r1: r, c1: c, r2: m ? m.r2 : r, c2: m ? m.c2 : c }; if (m) { s.sel.r1 = m.r1; s.sel.c1 = m.c1; } }
    else s.sel = { r: keepActive ? s.sel.r : r, c: keepActive ? s.sel.c : c, r1: r, c1: c, r2: FW.clamp(r2, 0, 1048575), c2: FW.clamp(c2, 0, 16383) };
    G.extraSel = null;
    afterSelect();
  };
  let afterSelect = function () { updateFormulaBar(); draw(); if (G.onSelect) G.onSelect(); };
  G.scrollIntoView = (r, c) => {
    const s = sh(), z = Z();
    const fxp = cx(s.freeze.c) * z, fyp = ry(s.freeze.r) * z;
    if (c >= s.freeze.c) {
      const x1 = cx(c) * z, x2 = cx(c + 1) * z, vw = W() - HW - fxp - 18;
      const cur = scrollX() + fxp;
      if (x1 < cur) setScrollX(x1 - fxp); else if (x2 > cur + vw) setScrollX(x2 - vw - fxp);
    }
    if (r >= s.freeze.r) {
      const y1 = ry(r) * z, y2 = ry(r + 1) * z, vh = H() - HH - fyp - 18;
      const cur = scrollY() + fyp;
      if (y1 < cur) scroller.scrollTop = y1 - fyp; else if (y2 > cur + vh) scroller.scrollTop = y2 - vh - fyp;
    }
  };
  function setScrollX(v) { v = Math.max(0, v); scroller.scrollLeft = RTL() ? -v : v; }

  // ================================================================ formula bar and name box
  function updateFormulaBar() {
    const s = sh(); const sel = s.sel;
    const g = normalize(sel);
    if (document.activeElement !== nameBox) nameBox.value = g.r1 === g.r2 && g.c1 === g.c2 ? E.cellName(sel.r, sel.c) : (G.dragging ? `${g.r2 - g.r1 + 1}R × ${g.c2 - g.c1 + 1}C` : E.cellName(sel.r, sel.c));
    if (!G.editing) {
      const cell = s.get(sel.r, sel.c);
      fxInput.value = cell ? (cell.f ? '=' + cell.f : (typeof cell.v === 'string' && E.parseInput(cell.v).t !== 's' && cell.v !== '' ? "'" + cell.v : E.editText(cell.v, cell.s && cell.s.nf))) : '';
      fxInput.dir = FW.isRTLText(fxInput.value) ? 'rtl' : 'ltr';
    }
  }
  G.updateFormulaBar = updateFormulaBar;

  // ================================================================ editing
  G.editing = false; G.pointing = false;
  let editMode = 'enter'; // 'enter' (typing replaced the cell; arrows commit) or 'edit' (F2; arrows move the caret)
  let editOrig = '';
  G.startEdit = (initial, mode) => {
    if (G.editing) return;
    const s = sh();
    if (G.onBeforeEdit && G.onBeforeEdit() === false) return;
    const cell = s.get(s.sel.r, s.sel.c);
    editOrig = cell ? (cell.f ? '=' + cell.f : (typeof cell.v === 'string' && E.parseInput(cell.v).t !== 's' ? "'" + cell.v : E.editText(cell.v, cell.s && cell.s.nf))) : '';
    G.editing = true; editMode = mode || (initial != null ? 'enter' : 'edit');
    editor.value = initial != null ? initial : editOrig;
    editor.hidden = false;
    const st = (cell && cell.s) || {};
    editor.style.font = cellFont(st, Z());
    editor.style.color = st.color || '#000';
    editor.style.background = st.fill || '#fff';
    editor.dir = st.dir === 'rtl' || FW.isRTLText(editor.value) || (!editor.value && (s.rtl || (FW.lang && FW.lang() === 'ar'))) ? 'rtl' : 'auto';
    positionEditor();
    editor.focus();
    const n = editor.value.length; editor.setSelectionRange(n, n);
    fxInput.value = editor.value;
    onEditorInput();
    if (G.onMode) G.onMode(editMode === 'edit' ? 'Edit' : 'Enter');
  };
  function positionEditor() {
    if (!G.editing) return;
    const s = sh(); const b = activeBox(); const w = W();
    ctx.font = editor.style.font;
    const lines = editor.value.split('\n');
    const need = Math.max(...lines.map(l => ctx.measureText(l).width)) + 14;
    const maxW = w - b.x - 4;
    const ew = Math.max(b.w + 1, Math.min(need, maxW));
    editor.style.width = ew + 'px';
    editor.style.minHeight = (b.h + 1) + 'px';
    editor.style.height = 'auto';
    editor.style.height = Math.max(b.h + 1, editor.scrollHeight) + 'px';
    editor.style.top = (b.y - 0.5) + 'px';
    if (RTL()) { editor.style.left = ''; editor.style.right = (b.x - 0.5) + 'px'; } else { editor.style.right = ''; editor.style.left = (b.x - 0.5) + 'px'; }
    void s;
  }
  function onEditorInput() {
    const v = editor.value;
    if (document.activeElement !== fxInput) fxInput.value = v;
    if (!editor.dir || editor.dir === 'auto') editor.dir = FW.isRTLText(v) ? 'rtl' : 'auto';
    // highlight the references in a formula
    G.refHighlights = v[0] === '=' ? E.refsIn(v.slice(1)).map(r => ({ g: r.g, sheet: r.sheet || null })) : [];
    G.pointing = v[0] === '=' && canPoint();
    positionEditor();
    if (G.onFormulaTyping) G.onFormulaTyping(v, editor.selectionStart, editor);
    draw();
  }
  editor.addEventListener('input', () => { pointRef = null; onEditorInput(); });
  function canPoint() {
    const el = G.activeEditBox(); const v = el.value; const p = el.selectionStart;
    if (v[0] !== '=') return false;
    const before = v.slice(0, p).replace(/\s+$/, '');
    if (pointRef && before.endsWith(pointRef.text)) return true;
    return /[=(,;:+\-*/^&<>]$/.test(before) || /[؛،]$/.test(before);
  }
  G.activeEditBox = () => (document.activeElement === fxInput ? fxInput : editor);
  let pointRef = null; // {start, text} last inserted reference
  function insertRef(text) {
    const el = G.activeEditBox();
    let v = el.value; let p = el.selectionStart;
    if (pointRef && v.slice(pointRef.start, pointRef.start + pointRef.text.length) === pointRef.text && p === pointRef.start + pointRef.text.length) { v = v.slice(0, pointRef.start) + v.slice(p); p = pointRef.start; }
    el.value = v.slice(0, p) + text + v.slice(el.selectionEnd > p ? el.selectionEnd : p);
    pointRef = { start: p, text };
    el.setSelectionRange(p + text.length, p + text.length);
    if (el === fxInput) editor.value = el.value; else fxInput.value = el.value;
    onEditorInput();
    G.pointing = true;
  }
  G.commitEdit = (move, opts = {}) => {
    if (!G.editing) return true;
    const s = sh(); const text = editor.value;
    // a formula must parse
    if (text[0] === '=' && text.length > 1) {
      let f = text.slice(1);
      // close missing parentheses
      const open = (f.match(/\(/g) || []).length - (f.match(/\)/g) || []).length; if (open > 0) f += ')'.repeat(open);
      try { E.parse(f); } catch { FW.alert(esc(t('There is a problem with this formula.')) + '<br><br><code data-notr>=' + esc(f) + '</code>', t('Noon Sheets')); return false; }
      editor.value = '=' + f;
    }
    const val = editor.value;
    if (G.validateInput && G.validateInput(s.sel.r, s.sel.c, val) === false) return false;
    finishEdit();
    if (val !== editOrig) {
      book.change('Typing', () => {
        if (opts.all) { const g = G.selRange(); for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) book.input(s, r, c, val[0] === '=' ? '=' + E.shiftFormula(val.slice(1), r - s.sel.r, c - s.sel.c) : val); }
        else {
          book.input(s, s.sel.r, s.sel.c, val);
          // Arabic text in a new left-to-right sheet: the cell reads right to left
          const cell = s.get(s.sel.r, s.sel.c);
          if (cell && typeof cell.v === 'string' && FW.isRTLText(cell.v) && !(cell.s && (cell.s.dir || cell.s.ha))) s.set(s.sel.r, s.sel.c, { ...cell, s: M.mergeStyle(cell.s, { dir: 'rtl' }) });
          if (val.includes('\n')) { const cl = s.get(s.sel.r, s.sel.c); if (cl) s.set(s.sel.r, s.sel.c, { ...cl, s: M.mergeStyle(cl.s, { wrap: true }) }); autoRowHeight(s.sel.r); }
        }
      });
    }
    if (move) moveAfterEntry(move[0], move[1]);
    else { updateFormulaBar(); draw(); }
    return true;
  };
  // Tab, Tab, …, Enter returns to the column where the row was started
  let tabStart = null;
  function moveAfterEntry(dr, dc) {
    const s = sh();
    if (dc !== 0 && dr === 0) { if (tabStart == null) tabStart = s.sel.c; keepTab = true; G.move(dr, dc, false, true); keepTab = false; return; }
    if (dr === 1 && dc === 0 && tabStart != null && (FW.settings.enterMove || 'down') === 'down') { const r = s.sel.r + 1, c = tabStart; tabStart = null; G.select(r, c); G.scrollIntoView(r, c); return; }
    tabStart = null; G.move(dr, dc, false, true);
  }
  G.moveAfterEntry = moveAfterEntry;
  let keepTab = false;
  const _afterSelect = afterSelect;
  afterSelect = function () { if (!keepTab) tabStart = null; keepTab = false; _afterSelect(); };
  G.cancelEdit = () => { if (!G.editing) return; finishEdit(); updateFormulaBar(); draw(); };
  function finishEdit() { G.editing = false; G.pointing = false; pointRef = null; editor.hidden = true; editor.value = ''; G.refHighlights = []; if (G.onFormulaTyping) G.onFormulaTyping('', 0, null); input.focus({ preventScroll: true }); if (G.onMode) G.onMode('Ready'); }
  function autoRowHeight(r) {
    const s = sh(); if (s.rowH.has(r) && !s._autoRows?.has(r)) { /* keep manual height */ }
    let maxH = s.defH;
    for (const [k, cell] of s.cells) { const [rr, c] = M.rc(k); if (rr !== r || !cell.s || !cell.s.wrap) continue; const d = G.display(si(), r, c, cell); if (!d) continue; ctx.font = cellFont(cell.s, 1); const w = s.colWidth(c) - 6; let lines = 0; for (const para of d.text.split('\n')) { let cur = ''; lines++; for (const wd of para.split(/(\s+)/)) { if (ctx.measureText(cur + wd).width > w && cur.trim()) { lines++; cur = wd; } else cur += wd; } } maxH = Math.max(maxH, Math.ceil(lines * (cell.s.sz || 11) * 96 / 72 * 1.2 + 6)); }
    if (maxH !== s.defH) s.rowH.set(r, maxH); else s.rowH.delete(r);
    buildPos();
  }
  G.autoRowHeight = autoRowHeight;

  // F4: cycle $A$1 → A$1 → $A1 → A1 on the reference at the caret
  function toggleAbs(el) {
    const v = el.value, p = el.selectionStart;
    const re = /(\$?[A-Za-z]{1,3}\$?\d+)(:\$?[A-Za-z]{1,3}\$?\d+)?/g; let m;
    while ((m = re.exec(v))) {
      if (p >= m.index && p <= m.index + m[0].length) {
        const cyc = (r) => { const a = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(r); const st = (a[1] ? 2 : 0) + (a[3] ? 1 : 0); const nx = { 0: [1, 1], 3: [0, 1], 1: [1, 0], 2: [0, 0] }[st]; return (nx[0] ? '$' : '') + a[2] + (nx[1] ? '$' : '') + a[4]; };
        const rep = cyc(m[1]) + (m[2] ? ':' + cyc(m[2].slice(1)) : '');
        el.value = v.slice(0, m.index) + rep + v.slice(m.index + m[0].length);
        el.setSelectionRange(m.index + rep.length, m.index + rep.length);
        if (el === fxInput) editor.value = el.value; else fxInput.value = el.value;
        onEditorInput(); return true;
      }
    }
    return false;
  }

  editor.addEventListener('keydown', (e) => editKey(e, editor));
  fxInput.addEventListener('keydown', (e) => {
    if (!G.editing && !['Tab', 'Escape'].includes(e.key)) { /* typing in the formula bar starts editing */ }
    editKey(e, fxInput);
  });
  fxInput.addEventListener('focus', () => { if (!G.editing) { G.startEdit(null, 'edit'); fxInput.focus(); } });
  fxInput.addEventListener('input', () => { if (!G.editing) G.startEdit(fxInput.value, 'edit'); editor.value = fxInput.value; pointRef = null; onEditorInput(); });
  function editKey(e, el) {
    if (!G.editing) return;
    if (G.onEditorKey && G.onEditorKey(e) === true) return;
    const k = e.key;
    if (k === 'Enter' && e.altKey) { e.preventDefault(); const p = el.selectionStart; el.value = el.value.slice(0, p) + '\n' + el.value.slice(el.selectionEnd); el.setSelectionRange(p + 1, p + 1); if (el === fxInput) editor.value = el.value; onEditorInput(); return; }
    if (k === 'Enter') { e.preventDefault(); G.commitEdit(e.ctrlKey ? null : [e.shiftKey ? -1 : 1, 0], { all: e.ctrlKey }); return; }
    if (k === 'Tab') { e.preventDefault(); G.commitEdit([0, e.shiftKey ? -1 : 1]); return; }
    if (k === 'Escape') { e.preventDefault(); G.cancelEdit(); return; }
    if (k === 'F4') { e.preventDefault(); toggleAbs(el); return; }
    if (k === 'F2') { e.preventDefault(); editMode = editMode === 'edit' ? 'enter' : 'edit'; if (G.onMode) G.onMode(editMode === 'edit' ? 'Edit' : 'Enter'); return; }
    if (/^Arrow/.test(k) && editMode === 'enter' && el === editor) {
      const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, RTL() ? 1 : -1], ArrowRight: [0, RTL() ? -1 : 1] }[k];
      if (G.pointing && canPoint()) {
        // point mode: arrows pick a reference
        e.preventDefault();
        const s = sh();
        let base = pointRef ? E.parseRef(pointRef.text.replace(/^.*!/, '')) : null;
        let r = base ? base.r1 : s.sel.r, c = base ? base.c1 : s.sel.c;
        r = FW.clamp(r + d[0], 0, 1048575); c = FW.clamp(c + d[1], 0, 16383);
        insertRef(E.cellName(r, c)); G.scrollIntoView(r, c); return;
      }
      e.preventDefault(); G.commitEdit(d); return;
    }
  }
  editor.addEventListener('blur', () => { setTimeout(() => { if (G.editing && document.activeElement !== editor && document.activeElement !== fxInput && !document.activeElement.closest('.menu, #modal-layer, .fx-ac') && !G.mouseDownInGrid) G.commitEdit(null); }, 0); });

  // ================================================================ keyboard on the grid
  input.addEventListener('keydown', (e) => {
    if (G.editing) return;
    const s = sh(); const k = e.key; const ctrl = e.ctrlKey || e.metaKey;
    if (G.onGridKey && G.onGridKey(e) === true) { e.preventDefault(); return; }
    const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, RTL() ? 1 : -1], ArrowRight: [0, RTL() ? -1 : 1] };
    if (arrows[k]) { e.preventDefault(); const [dr, dc] = arrows[k]; if (ctrl) G.jump(dr, dc, e.shiftKey); else G.move(dr, dc, e.shiftKey); return; }
    if (k === 'Enter') { e.preventDefault(); const g = normalize(s.sel); if (g.r1 === g.r2 && g.c1 === g.c2 && !e.shiftKey) moveAfterEntry(1, 0); else moveInSelection(e.shiftKey ? -1 : 1, 0); return; }
    if (k === 'Tab') { e.preventDefault(); const g = normalize(s.sel); if (g.r1 === g.r2 && g.c1 === g.c2 && !e.shiftKey) moveAfterEntry(0, 1); else moveInSelection(0, e.shiftKey ? -1 : 1); return; }
    if (k === 'Home') { e.preventDefault(); if (ctrl) G.select(s.freeze.r, s.freeze.c); else G.select(s.sel.r, s.freeze.c); G.scrollIntoView(s.sel.r, s.sel.c); return; }
    if (k === 'End' && ctrl) { e.preventDefault(); const u = s.used(); G.select(Math.max(0, u.r2), Math.max(0, u.c2)); G.scrollIntoView(s.sel.r, s.sel.c); return; }
    if (k === 'PageDown' || k === 'PageUp') { e.preventDefault(); if (ctrl) { G.onSwitchSheet && G.onSwitchSheet(k === 'PageDown' ? 1 : -1); return; } const rowsPer = Math.max(1, Math.floor((H() - HH) / (s.defH * Z())) - 1); G.move(k === 'PageDown' ? rowsPer : -rowsPer, 0, e.shiftKey); return; }
    if (k === 'F2') { e.preventDefault(); G.startEdit(null, 'edit'); return; }
    if (k === 'Delete') { e.preventDefault(); book.change('Clear', () => book.clear(s, G.selRange(), 'contents')); draw(); updateFormulaBar(); return; }
    if (k === 'Backspace') { e.preventDefault(); G.startEdit('', 'enter'); return; }
    if (k === 'Escape') { if (G.marching) { G.marching = null; G.clip = null; draw(); } return; }
    if (ctrl && k === ' ') { e.preventDefault(); const g = normalize(s.sel); G.select(0, g.c1, 1048575, g.c2, true); return; }
    if (e.shiftKey && k === ' ' && !ctrl) { e.preventDefault(); const g = normalize(s.sel); G.select(g.r1, 0, g.r2, 16383, true); return; }
    if (ctrl && (k === 'a' || k === 'A')) { e.preventDefault(); G.select(0, 0, 1048575, 16383, true); return; }
  });
  // typing starts editing (works with every keyboard layout, Arabic and Kurdish included)
  input.addEventListener('input', () => {
    const v = input.value; input.value = '';
    if (!v || G.editing || /^[\r\n\t]+$/.test(v)) return;
    G.startEdit(v, 'enter');
  });
  input.addEventListener('compositionstart', () => { if (!G.editing) { G.startEdit('', 'enter'); } });

  function moveInSelection(dr, dc) {
    const s = sh(); const g = normalize(s.sel);
    if (g.r1 === g.r2 && g.c1 === g.c2) { G.move(dr, dc); return; }
    let r = s.sel.r + dr, c = s.sel.c + dc;
    if (dc) { if (c > g.c2) { c = g.c1; r++; } if (c < g.c1) { c = g.c2; r--; } if (r > g.r2) r = g.r1; if (r < g.r1) r = g.r2; }
    else { if (r > g.r2) { r = g.r1; c++; } if (r < g.r1) { r = g.r2; c--; } if (c > g.c2) c = g.c1; if (c < g.c1) c = g.c2; }
    s.sel.r = r; s.sel.c = c; afterSelect(); G.scrollIntoView(r, c);
  }
  G.move = (dr, dc, extend, fromEdit) => {
    const s = sh();
    if (extend) {
      // the far corner moves; the active cell stays
      let r2 = s.sel.r2 + dr, c2 = s.sel.c2 + dc;
      while (dr && s.rowHeight(FW.clamp(r2, 0, 1048575)) === 0 && r2 > 0 && r2 < 1048575) r2 += dr;
      while (dc && s.colWidth(FW.clamp(c2, 0, 16383)) === 0 && c2 > 0 && c2 < 16383) c2 += dc;
      s.sel = { ...s.sel, r1: s.sel.r1 === s.sel.r2 && s.sel.r1 !== s.sel.r ? s.sel.r1 : s.sel.r1, r2: FW.clamp(r2, 0, 1048575), c2: FW.clamp(c2, 0, 16383) };
      if (s.sel.r1 !== s.sel.r && s.sel.r2 === s.sel.r) { /* keep */ }
      afterSelect(); G.scrollIntoView(s.sel.r2, s.sel.c2); return;
    }
    let r = s.sel.r, c = s.sel.c;
    const m = s.mergeAt(r, c);
    if (m) { if (dr > 0) r = m.r2; if (dc > 0) c = m.c2; if (dr < 0) r = m.r1; if (dc < 0) c = m.c1; }
    r += dr; c += dc;
    while (dr && r > 0 && r < 1048575 && s.rowHeight(r) === 0) r += dr;
    while (dc && c > 0 && c < 16383 && s.colWidth(c) === 0) c += dc;
    r = FW.clamp(r, 0, 1048575); c = FW.clamp(c, 0, 16383);
    const m2 = s.mergeAt(r, c); if (m2) { r = m2.r1; c = m2.c1; }
    G.select(r, c); G.scrollIntoView(r, c);
    void fromEdit;
  };
  // Ctrl+arrow: to the edge of the data region
  G.jump = (dr, dc, extend) => {
    const s = sh(); const siIdx = si();
    let r = extend ? s.sel.r2 : s.sel.r, c = extend ? s.sel.c2 : s.sel.c;
    const filled = (rr, cc) => { const cell = s.get(rr, cc); return !!(cell && (cell.v != null || cell.f)); };
    const u = s.used();
    const maxR = 1048575, maxC = 16383;
    const nr = () => r + dr, nc = () => c + dc;
    if (nr() < 0 || nr() > maxR || nc() < 0 || nc() > maxC) { /* at edge */ }
    else if (filled(r, c) && filled(nr(), nc())) { while (nr() >= 0 && nr() <= maxR && nc() >= 0 && nc() <= maxC && filled(nr(), nc())) { r += dr; c += dc; } }
    else {
      r += dr; c += dc;
      while (r >= 0 && r <= maxR && c >= 0 && c <= maxC && !filled(r, c)) { if ((dr > 0 && r > u.r2) || (dc > 0 && c > u.c2)) { r = dr > 0 ? maxR : r; c = dc > 0 ? maxC : c; break; } r += dr; c += dc; }
      r = FW.clamp(r, 0, maxR); c = FW.clamp(c, 0, maxC);
    }
    void siIdx;
    if (extend) { s.sel = { ...s.sel, r2: r, c2: c }; afterSelect(); } else G.select(r, c);
    G.scrollIntoView(r, c);
  };

  // ================================================================ mouse
  let drag = null;
  G.mouseDownInGrid = false;
  scroller.addEventListener('mousedown', (e) => {
    if (e.target.closest('#obj-layer > *')) return;
    if (e.button === 2) { const h = hit(e.clientX, e.clientY); const g = normalize(sh().sel); if (h.area === 'cell' && (h.r < g.r1 || h.r > g.r2 || h.c < g.c1 || h.c > g.c2)) G.select(h.r, h.c); else if (h.area === 'colhead' && (h.c < g.c1 || h.c > g.c2 || g.r2 < 1048575)) G.select(0, h.c, 1048575, h.c); else if (h.area === 'rowhead' && (h.r < g.r1 || h.r > g.r2 || g.c2 < 16383)) G.select(h.r, 0, h.r, 16383); return; }
    if (e.button !== 0) return;
    const R = area.getBoundingClientRect();
    // clicks on the scrollbars
    if (e.clientX - R.left > scroller.clientWidth + (RTL() ? scroller.offsetWidth - scroller.clientWidth : 0) || e.clientY - R.top > scroller.clientHeight) return;
    if (RTL() && e.clientX - R.left < scroller.offsetWidth - scroller.clientWidth) return;
    const h = hit(e.clientX, e.clientY);
    const s = sh();
    G.mouseDownInGrid = true; setTimeout(() => { G.mouseDownInGrid = false; }, 0);
    // pick references while typing a formula
    if (G.editing && G.pointing && h.area === 'cell' && canPoint()) {
      e.preventDefault();
      const ref = (G.editSheet && G.editSheet !== s ? E.quoteSheet(s.name) + '!' : '') + E.cellName(h.r, h.c);
      insertRef(ref);
      drag = { mode: 'point', r: h.r, c: h.c };
      return;
    }
    if (G.editing && !G.commitEdit(null)) return;
    e.preventDefault();
    input.focus({ preventScroll: true });
    if (h.area === 'outline') { if (h.target && G.onOutline) G.onOutline(h.target); return; }
    if (h.area === 'corner') { G.select(0, 0, 1048575, 16383, true); return; }
    if (h.area === 'colhead') {
      if (h.edge != null) { drag = { mode: 'colresize', c: h.edge, start: e.clientX, w0: s.colWidth(h.edge) }; return; }
      if (e.shiftKey) G.select(0, s.sel.c1, 1048575, h.c, true); else { G.select(0, h.c, 1048575, h.c); s.sel.r = Math.max(s.freeze.r, rowAt(scrollY() / Z())); s.sel.r = 0; }
      drag = { mode: 'cols', c: h.c }; return;
    }
    if (h.area === 'rowhead') {
      if (h.edge != null) { drag = { mode: 'rowresize', r: h.edge, start: e.clientY, h0: s.rowHeight(h.edge) }; return; }
      if (e.shiftKey) G.select(s.sel.r1, 0, h.r, 16383, true); else G.select(h.r, 0, h.r, 16383);
      drag = { mode: 'rows', r: h.r }; return;
    }
    // fill handle or moving the selection
    const box = rangeBox(G.selRange());
    const hx = box.x + box.w, hy = box.y + box.h;
    if (Math.abs(h.x - hx) <= 5 && Math.abs(h.y - hy) <= 5) { drag = { mode: 'fill', src: G.selRange() }; return; }
    const onBorder = (Math.abs(h.x - box.x) <= 3 || Math.abs(h.x - hx) <= 3) && h.y >= box.y && h.y <= hy || (Math.abs(h.y - box.y) <= 3 || Math.abs(h.y - hy) <= 3) && h.x >= box.x && h.x <= hx;
    if (onBorder) { const g = G.selRange(); drag = { mode: 'move', src: g, r0: h.r, c0: h.c, copy: e.ctrlKey }; return; }
    // filter button
    if (s.filter && h.r === s.filter.g.r1 && h.c >= s.filter.g.c1 && h.c <= s.filter.g.c2) { const b = cellBox(h.r, h.c); if (h.x >= b.x + b.w - 18 * Z() && h.y >= b.y + b.h - 18 * Z()) { G.select(h.r, h.c); G.onFilterButton && G.onFilterButton(h.c, e); return; } }
    if (e.shiftKey) { s.sel = { ...s.sel, r2: h.r, c2: h.c }; afterSelect(); }
    else if (e.ctrlKey) { G.extraSel = (G.extraSel || []).concat([normalize(s.sel)]); G.select(h.r, h.c); }
    else G.select(h.r, h.c);
    drag = { mode: 'cells' };
  });
  window.addEventListener('mousemove', (e) => {
    if (!book) return;
    if (!drag) {
      if (e.target !== scroller && !scroller.contains(e.target)) return;
      if (e.target.closest && e.target.closest('#obj-layer > *')) return;
      const h = hit(e.clientX, e.clientY);
      let cur = 'cell';
      if (h.area === 'colhead') cur = h.edge != null ? 'col-resize' : 'col';
      else if (h.area === 'rowhead') cur = h.edge != null ? 'row-resize' : 'row';
      else if (h.area === 'corner' || h.area === 'outline') cur = 'default';
      else {
        const box = rangeBox(G.selRange()); const hx = box.x + box.w, hy = box.y + box.h;
        if (Math.abs(h.x - hx) <= 5 && Math.abs(h.y - hy) <= 5) cur = 'crosshair';
        else if (((Math.abs(h.x - box.x) <= 3 || Math.abs(h.x - hx) <= 3) && h.y >= box.y && h.y <= hy) || ((Math.abs(h.y - box.y) <= 3 || Math.abs(h.y - hy) <= 3) && h.x >= box.x && h.x <= hx)) cur = 'move';
        if (G.onHover) G.onHover(h, e);
      }
      scroller.dataset.cursor = cur;
      return;
    }
    const s = sh();
    autoScroll(e);
    const h = hit(e.clientX, e.clientY);
    if (drag.mode === 'colresize') { const dx = (e.clientX - drag.start) * (RTL() ? -1 : 1) / Z(); s.colW.set(drag.c, Math.max(0, Math.round(drag.w0 + dx))); buildPos(); draw(); G.showTip && G.showTip(e, t('Width') + ': ' + Math.max(0, Math.round(drag.w0 + dx)) + ' px'); return; }
    if (drag.mode === 'rowresize') { const dy = (e.clientY - drag.start) / Z(); s.rowH.set(drag.r, Math.max(0, Math.round(drag.h0 + dy))); buildPos(); draw(); G.showTip && G.showTip(e, t('Height') + ': ' + Math.max(0, Math.round(drag.h0 + dy)) + ' px'); return; }
    if (drag.mode === 'cols') { if (h.c >= 0) { s.sel = { ...s.sel, r1: 0, r2: 1048575, c1: drag.c, c2: h.c }; afterSelect(); } return; }
    if (drag.mode === 'rows') { if (h.r >= 0) { s.sel = { ...s.sel, c1: 0, c2: 16383, r1: drag.r, r2: h.r }; afterSelect(); } return; }
    if (drag.mode === 'point') { if (h.r >= 0 && h.c >= 0) { const ref = E.cellName(Math.min(drag.r, h.r), Math.min(drag.c, h.c)) + (h.r !== drag.r || h.c !== drag.c ? ':' + E.cellName(Math.max(drag.r, h.r), Math.max(drag.c, h.c)) : ''); insertRef((G.editSheet && G.editSheet !== s ? E.quoteSheet(s.name) + '!' : '') + ref); } return; }
    if (drag.mode === 'cells') { if (h.r >= 0 && h.c >= 0) { G.dragging = true; s.sel = { ...s.sel, r2: h.r, c2: h.c }; afterSelect(); } return; }
    if (drag.mode === 'fill') {
      const g = drag.src; if (h.r < 0 || h.c < 0) return;
      const down = h.r - g.r2, up = g.r1 - h.r, right = h.c - g.c2, left = g.c1 - h.c;
      const m = Math.max(down, up, right, left);
      if (m <= 0) { G.fillPreview = null; drag.target = null; }
      else if (m === down) drag.target = { ...g, r2: h.r, dir: 'down' };
      else if (m === up) drag.target = { ...g, r1: h.r, dir: 'up' };
      else if (m === right) drag.target = { ...g, c2: h.c, dir: 'right' };
      else drag.target = { ...g, c1: h.c, dir: 'left' };
      G.fillPreview = drag.target; draw(); return;
    }
    if (drag.mode === 'move') {
      if (h.r < 0 || h.c < 0) return;
      const g = drag.src; const dr = h.r - drag.r0, dc = h.c - drag.c0;
      const r1 = FW.clamp(g.r1 + dr, 0, 1048575 - (g.r2 - g.r1)), c1 = FW.clamp(g.c1 + dc, 0, 16383 - (g.c2 - g.c1));
      drag.to = { r1, c1, r2: r1 + g.r2 - g.r1, c2: c1 + g.c2 - g.c1 };
      G.movePreview = drag.to; draw(); return;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (!drag) return;
    const d = drag; drag = null; G.dragging = false; stopAutoScroll();
    const s = sh();
    if (d.mode === 'colresize' || d.mode === 'rowresize') {
      // record the resize for undo: re-apply inside a change
      const isCol = d.mode === 'colresize'; const idx = isCol ? d.c : d.r; const nv = isCol ? s.colWidth(idx) : s.rowHeight(idx);
      if (isCol) s.colW.set(idx, d.w0); else s.rowH.set(idx, d.h0);
      const g = normalize(s.sel);
      book.change(isCol ? 'Column Width' : 'Row Height', () => {
        const all = isCol ? (g.r1 === 0 && g.r2 >= 1048575 && idx >= g.c1 && idx <= g.c2 ? range(g.c1, g.c2) : [idx]) : (g.c1 === 0 && g.c2 >= 16383 && idx >= g.r1 && idx <= g.r2 ? range(g.r1, g.r2) : [idx]);
        for (const i of all) { if (isCol) { if (nv === 0) { s.hiddenC.add(i); } else { s.hiddenC.delete(i); s.colW.set(i, nv); } } else { if (nv === 0) s.hiddenR.add(i); else { s.hiddenR.delete(i); s.rowH.set(i, nv); } } }
      });
      buildPos(); draw(); G.hideTip && G.hideTip(); return;
    }
    if (d.mode === 'fill') { G.fillPreview = null; if (d.target) G.onFill && G.onFill(d.src, d.target, e.ctrlKey); draw(); return; }
    if (d.mode === 'move') { G.movePreview = null; if (d.to && (d.to.r1 !== d.src.r1 || d.to.c1 !== d.src.c1)) G.onMove && G.onMove(d.src, d.to, e.ctrlKey); draw(); return; }
    if (d.mode === 'point') { const el = G.activeEditBox(); el.focus(); return; }
    updateFormulaBar();
  });
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  scroller.addEventListener('dblclick', (e) => {
    if (e.target.closest('#obj-layer > *')) return;
    const h = hit(e.clientX, e.clientY);
    const s = sh();
    if (h.area === 'colhead' && h.edge != null) { G.autoFitCols(h.edge); return; }
    if (h.area === 'rowhead' && h.edge != null) { book.change('Row Height', () => { s.rowH.delete(h.edge); autoRowHeight(h.edge); }); buildPos(); draw(); return; }
    if (h.area === 'cell') {
      // double-click on the fill handle fills down to the end of the adjacent data
      const box = rangeBox(G.selRange()); if (Math.abs(h.x - (box.x + box.w)) <= 5 && Math.abs(h.y - (box.y + box.h)) <= 5) { G.onFillDouble && G.onFillDouble(); return; }
      G.select(h.r, h.c); G.startEdit(null, 'edit');
      // caret at the end is fine
    }
  });
  G.autoFitCols = (c0) => {
    const s = sh(); const g = normalize(s.sel);
    const cols = g.r1 === 0 && g.r2 >= 1048575 && c0 >= g.c1 && c0 <= g.c2 ? range(g.c1, Math.min(g.c2, s.used().c2 + 1)) : [c0];
    book.change('AutoFit Column Width', () => {
      for (const c of cols) {
        let best = 0;
        for (const [k, cell] of s.cells) { const [r, cc] = M.rc(k); if (cc !== c || s.mergeAt(r, c)) continue; const d = G.display(si(), r, c, cell); if (!d) continue; ctx.font = cellFont(cell.s || {}, 1); best = Math.max(best, ...d.text.split('\n').map(l => ctx.measureText(l).width)); }
        if (best) s.colW.set(c, Math.ceil(best + 10)); else s.colW.delete(c);
      }
    });
    buildPos(); draw();
  };
  // scrolling and auto-scroll while dragging
  scroller.addEventListener('scroll', () => { sh().scroll = { x: scrollX(), y: scrollY() }; G.drawNow(); });
  let asTimer = null, lastMouse = null;
  function autoScroll(e) {
    lastMouse = e;
    if (asTimer) return;
    asTimer = setInterval(() => {
      if (!lastMouse) return;
      const R = area.getBoundingClientRect(); let dx = 0, dy = 0;
      if (lastMouse.clientY > R.bottom - 20) dy = 20; else if (lastMouse.clientY < R.top + HH) dy = -20;
      if (lastMouse.clientX > R.right - 20) dx = RTL() ? -20 : 20; else if (lastMouse.clientX < R.left + 10) dx = RTL() ? 20 : -20;
      if (dx || dy) { scroller.scrollTop += dy; setScrollX(scrollX() + dx); window.dispatchEvent(new MouseEvent('mousemove', { clientX: lastMouse.clientX, clientY: lastMouse.clientY })); }
    }, 60);
  }
  function stopAutoScroll() { clearInterval(asTimer); asTimer = null; lastMouse = null; }
  area.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); G.setZoom(Z() * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); } }, { passive: false });
  G.setZoom = (z) => { const s = sh(); s.zoom = FW.clamp(Math.round(z * 100) / 100, 0.1, 4); sizeSpacer(); draw(); if (G.onZoom) G.onZoom(s.zoom); };
  new ResizeObserver(() => G.drawNow()).observe(area);

  // ================================================================ objects (charts, pictures) follow the grid
  function positionObjects() {
    const s = sh(), z = Z();
    for (const el of objLayer.children) {
      const o = s.charts.find(x => x.id === el.dataset.id) || s.images.find(x => x.id === el.dataset.id);
      if (!o) continue;
      el.style.width = o.w * z + 'px'; el.style.height = o.h * z + 'px';
      el.style.top = (HH + o.y * z) + 'px';
      if (RTL()) { el.style.left = ''; el.style.right = (HW + o.x * z) + 'px'; } else { el.style.right = ''; el.style.left = (HW + o.x * z) + 'px'; }
    }
  }
  G.positionObjects = positionObjects;
  G.headerSize = () => ({ HW, HH });

  // ================================================================ sheet switching
  G.loadSheetView = () => {
    const s = sh();
    scroller.dir = s.rtl ? 'rtl' : 'ltr';
    area.classList.toggle('rtl', s.rtl);
    resetLayout();
    requestAnimationFrame(() => { scroller.scrollTop = s.scroll.y || 0; setScrollX(s.scroll.x || 0); G.drawNow(); });
    updateFormulaBar();
    if (G.onSheetView) G.onSheetView();
  };
  G.focus = () => { if (!G.editing) input.focus({ preventScroll: true }); };
  G.hit = hit;
})();
