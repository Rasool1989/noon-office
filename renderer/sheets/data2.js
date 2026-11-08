/* Noon Sheets — Data tab, part 2: consolidate, What-If analysis (scenarios, goal seek, data tables), outline (group, subtotal, show/hide detail) */
(function () {
  'use strict';
  const { esc } = FW;
  const E = Calc, M = Model, G = Grid, A = window.SheetsApp, D = window.SheetsData;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const AR = () => FW.lang && FW.lang() === 'ar';
  const book = () => A.book, sh = () => A.book.sheet, si = () => A.book.active;
  const range = A.range;
  const TITLE = () => t('Noon Sheets');
  const say = (text) => FW.alert(esc(t(text)), TITLE());
  const { refOf, refText, dlg, after } = D.u;

  // ================================================================ consolidate
  const CFN = [['sum', 'Sum', 'SUM'], ['count', 'Count', 'COUNTA'], ['average', 'Average', 'AVERAGE'], ['max', 'Max', 'MAX'], ['min', 'Min', 'MIN'], ['product', 'Product', 'PRODUCT'], ['countn', 'Count Numbers', 'COUNT'], ['stdev', 'StdDev', 'STDEV'], ['stdevp', 'StdDevp', 'STDEVP'], ['var', 'Var', 'VAR'], ['varp', 'Varp', 'VARP']];
  const SUBFN = { sum: 9, count: 3, average: 1, max: 4, min: 5, product: 6, countn: 2, stdev: 7, stdevp: 8, var: 10, varp: 11 };
  function aggregate(fn, vals) {
    const nums = vals.filter(v => typeof v === 'number');
    const n = nums.length; const sum = nums.reduce((a, b) => a + b, 0);
    const vr = (pop) => { if (n < (pop ? 1 : 2)) return E.ERR['#DIV/0!']; const m = sum / n; return nums.reduce((a, b) => a + (b - m) ** 2, 0) / (pop ? n : n - 1); };
    switch (fn) {
      case 'count': return vals.filter(v => v != null && v !== '').length;
      case 'countn': return n;
      case 'average': return n ? sum / n : E.ERR['#DIV/0!'];
      case 'max': return n ? Math.max(...nums) : 0;
      case 'min': return n ? Math.min(...nums) : 0;
      case 'product': return n ? nums.reduce((a, b) => a * b, 1) : 0;
      case 'stdev': { const x = vr(false); return E.isErr(x) ? x : Math.sqrt(x); }
      case 'stdevp': { const x = vr(true); return E.isErr(x) ? x : Math.sqrt(x); }
      case 'var': return vr(false);
      case 'varp': return vr(true);
      default: return sum;
    }
  }
  async function consolidate() {
    const st = book()._consolidate || { fn: 'sum', refs: [], top: false, left: false, links: false };
    const refs = st.refs.slice();
    let res = null;
    const r = await dlg({
      title: t('Consolidate'), width: 500,
      body: `<div class="fld-row"><label style="min-width:90px">${esc(t('Function:'))}</label><select id="co-fn">${CFN.map(([k, l]) => `<option value="${k}">${esc(t(l))}</option>`).join('')}</select></div>
        <label>${esc(t('Reference:'))}</label>
        <div class="fld-row"><input id="co-ref" data-ref="sheet" dir="ltr" style="flex:1"><button class="btn" id="co-add">${esc(t('Add'))}</button><button class="btn" id="co-del">${esc(t('Delete'))}</button></div>
        <label>${esc(t('All references:'))}</label>
        <div class="list-box" id="co-list" style="height:120px" data-notr></div>
        <fieldset><legend>${esc(t('Use labels in'))}</legend><label class="chk tw-block"><input type="checkbox" id="co-top"> ${esc(t('Top row'))}</label><label class="chk tw-block"><input type="checkbox" id="co-left"> ${esc(t('Left column'))}</label></fieldset>
        <label class="chk tw-block"><input type="checkbox" id="co-links"> ${esc(t('Create links to source data'))}</label>
        <div class="tw-hint">${esc(t('The results start at the selected cell.'))}</div>`,
      onInit: (d) => {
        const q = (x) => d.querySelector(x); let cur = -1;
        q('#co-fn').value = st.fn; q('#co-top').checked = st.top; q('#co-left').checked = st.left; q('#co-links').checked = st.links;
        const draw = () => { q('#co-list').innerHTML = refs.map((x, i) => `<div data-i="${i}" class="${i === cur ? 'sel' : ''}" dir="ltr">${esc(x)}</div>`).join(''); q('#co-list').querySelectorAll('[data-i]').forEach(x => { x.onclick = () => { cur = +x.dataset.i; q('#co-ref').value = refs[cur]; draw(); }; }); };
        q('#co-add').onclick = () => { const v = q('#co-ref').value.trim(); const x = refOf(v); if (!x) { say('Reference is not valid.'); return; } const txt = refText(x.si, x.g, true); if (!refs.includes(txt)) refs.push(txt); cur = refs.indexOf(txt); draw(); };
        q('#co-del').onclick = () => { if (cur >= 0) { refs.splice(cur, 1); cur = -1; q('#co-ref').value = ''; draw(); } };
        draw();
      },
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const q = (x) => d.querySelector(x);
        const extra = q('#co-ref').value.trim(); if (extra && refOf(extra)) { const x = refOf(extra); const txt = refText(x.si, x.g, true); if (!refs.includes(txt)) refs.push(txt); }
        if (!refs.length) { say('Add at least one reference.'); return false; }
        res = { fn: q('#co-fn').value, refs, top: q('#co-top').checked, left: q('#co-left').checked, links: q('#co-links').checked };
        return true;
      },
    });
    if (r.value !== 'ok' || !res) return;
    book()._consolidate = res;
    const b = book();
    const rowKeys = [], colKeys = [], cells = new Map();
    const key = (x) => (typeof x === 'string' ? x.trim().toLowerCase() : String(x));
    const label = new Map();
    for (const txt of res.refs) {
      const x = refOf(txt); if (!x) continue;
      const g = x.g; const u = b.sheets[x.si].used();
      const r2 = Math.min(g.r2, u.r2), c2 = Math.min(g.c2, u.c2);
      const dr0 = g.r1 + (res.top ? 1 : 0), dc0 = g.c1 + (res.left ? 1 : 0);
      for (let r = dr0; r <= r2; r++) for (let c = dc0; c <= c2; c++) {
        let rk = r - dr0, ck = c - dc0;
        if (res.left) { const lv = b.value(x.si, r, g.c1); if (lv == null || lv === '') continue; rk = 'L:' + key(lv); if (!label.has(rk)) label.set(rk, lv); }
        if (res.top) { const tv = b.value(x.si, g.r1, c); if (tv == null || tv === '') continue; ck = 'T:' + key(tv); if (!label.has(ck)) label.set(ck, tv); }
        if (!rowKeys.includes(rk)) rowKeys.push(rk); if (!colKeys.includes(ck)) colKeys.push(ck);
        const k = rk + '\u0001' + ck; if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push({ si: x.si, r, c, v: b.value(x.si, r, c) });
      }
    }
    if (!rowKeys.length) { say('The references hold no data to consolidate.'); return; }
    if (!res.top) colKeys.sort((a, b2) => a - b2); if (!res.left) rowKeys.sort((a, b2) => a - b2);
    const s = sh(); const R0 = s.sel.r, C0 = s.sel.c;
    const fnName = CFN.find(x => x[0] === res.fn)[2];
    A.change('Consolidate', () => {
      const offR = res.top ? 1 : 0, offC = res.left ? 1 : 0;
      if (res.top) colKeys.forEach((ck, j) => { const v = label.get(ck); s.set(R0, C0 + offC + j, { s: M.mergeStyle((s.get(R0, C0 + offC + j) || {}).s, { b: true }), v }); });
      if (res.left) rowKeys.forEach((rk, i) => { const v = label.get(rk); s.set(R0 + offR + i, C0, { s: (s.get(R0 + offR + i, C0) || {}).s, v }); });
      rowKeys.forEach((rk, i) => colKeys.forEach((ck, j) => {
        const list = cells.get(rk + '\u0001' + ck) || []; const old = s.get(R0 + offR + i, C0 + offC + j) || {};
        const srcFmt = list.length ? (b.sheets[list[0].si].get(list[0].r, list[0].c) || {}).s : null;
        const st2 = old.s || (srcFmt && srcFmt.nf ? M.style({ nf: srcFmt.nf }) : null);
        if (res.links) s.set(R0 + offR + i, C0 + offC + j, list.length ? { s: st2, f: `${fnName}(${list.map(p => (p.si !== si() ? E.quoteSheet(b.sheets[p.si].name) + '!' : '') + E.cellName(p.r, p.c, true, true)).join(',')})` } : (old.s ? { s: old.s } : null));
        else s.set(R0 + offR + i, C0 + offC + j, list.length ? { s: st2, v: aggregate(res.fn, list.map(p => p.v)) } : (old.s ? { s: old.s } : null));
      }));
      s.invalidate();
    });
    after();
  }

  // ================================================================ What-If: working out formulas with other inputs
  /** values of `targets` with the `inputs` cells set to other values for a moment */
  function evalWith(inputs, targets) {
    const b = book(); const saved = [];
    const cache = b.cache, calcing = b.calcing;
    try {
      for (const p of inputs) { const s = b.sheets[p.si]; const k = M.key(p.r, p.c); const old = s.cells.get(k); saved.push([s, k, old]); s.cells.set(k, { s: old && old.s, v: p.v }); }
      b.cache = new Map(); b.calcing = new Set();
      return targets.map(p => b.valueAt(p.si, p.r, p.c));
    } finally {
      for (const [s, k, old] of saved.reverse()) { if (old) s.cells.set(k, old); else s.cells.delete(k); }
      b.cache = cache; b.calcing = calcing;
    }
  }
  D.u.evalWith = evalWith;

  // ---------------------------------------------------------------- Goal Seek
  function solve(f, x0) {
    const tries = [x0, x0 === 0 ? 1 : x0 * 1.5, 0, 1, -1, 10, 100, 1000, -10, 0.1];
    let best = { x: x0, err: Math.abs(f(x0)) };
    for (const start of tries) {
      let a = start, fa = f(a); let b2 = a === 0 ? 0.01 : a * 1.01 + 0.001, fb = f(b2);
      for (let i = 0; i < 100 && isFinite(fa) && isFinite(fb); i++) {
        if (Math.abs(fb) < Math.abs(best.err)) best = { x: b2, err: Math.abs(fb) };
        if (Math.abs(fb) < 1e-9 * (1 + Math.abs(b2))) return { x: b2, ok: true };
        const den = fb - fa; if (den === 0) { b2 += 1e-6 * (1 + Math.abs(b2)); fb = f(b2); continue; }
        let nx = b2 - fb * (b2 - a) / den;
        if (!isFinite(nx)) break;
        if (Math.abs(nx - b2) > 1e12) nx = b2 + Math.sign(nx - b2) * 1e12;
        a = b2; fa = fb; b2 = nx; fb = f(b2);
      }
      if (best.err < 1e-7) return { x: best.x, ok: true };
    }
    return { x: best.x, ok: best.err < 1e-6 };
  }
  async function goalSeek() {
    const s = sh(); const home = si();
    let res = null;
    const r = await dlg({
      title: t('Goal Seek'), width: 380,
      body: `<div class="fld-row"><label style="min-width:130px">${esc(t('Set cell:'))}</label><input id="gs-set" data-ref dir="ltr" style="flex:1" value="${esc(E.cellName(s.sel.r, s.sel.c, true, true))}"></div>
        <div class="fld-row"><label style="min-width:130px">${esc(t('To value:'))}</label><input id="gs-to" dir="ltr" style="flex:1"></div>
        <div class="fld-row"><label style="min-width:130px">${esc(t('By changing cell:'))}</label><input id="gs-by" data-ref dir="ltr" style="flex:1"></div>`,
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const set = refOf(d.querySelector('#gs-set').value, home), by = refOf(d.querySelector('#gs-by').value, home);
        const to = E.parseInput(d.querySelector('#gs-to').value);
        if (!set || set.g.r1 !== set.g.r2 || set.g.c1 !== set.g.c2) { say('Set cell must be a single cell.'); return false; }
        const sc = book().sheets[set.si].get(set.g.r1, set.g.c1);
        if (!sc || !sc.f) { say('Set cell must contain a formula.'); return false; }
        if (to.t !== 'n') { say('To value must be a number.'); return false; }
        if (!by || by.g.r1 !== by.g.r2 || by.g.c1 !== by.g.c2) { say('By changing cell must be a single cell.'); return false; }
        const bc = book().sheets[by.si].get(by.g.r1, by.g.c1);
        if (bc && bc.f) { say('The cell to change must hold a value, not a formula.'); return false; }
        res = { set, by, goal: to.v };
        return true;
      },
    });
    if (r.value !== 'ok' || !res) return;
    const { set, by, goal } = res;
    const x0 = (() => { const v = book().value(by.si, by.g.r1, by.g.c1); return typeof v === 'number' ? v : 0; })();
    const f = (x) => { const v = evalWith([{ si: by.si, r: by.g.r1, c: by.g.c1, v: x }], [{ si: set.si, r: set.g.r1, c: set.g.c1 }])[0]; return typeof v === 'number' ? v - goal : NaN; };
    FW.status(t('Goal seeking…'), 0);
    const sol = solve(f, x0);
    FW.status('');
    const x = Math.abs(sol.x - Math.round(sol.x)) < 1e-9 ? Math.round(sol.x) : +sol.x.toPrecision(15);
    A.change('Goal Seek', () => { const bs = book().sheets[by.si]; const old = bs.get(by.g.r1, by.g.c1) || {}; bs.set(by.g.r1, by.g.c1, { s: old.s, v: x }); });
    after();
    const cur = book().value(set.si, set.g.r1, set.g.c1);
    const nm = (book().sheets[set.si] !== sh() ? E.quoteSheet(book().sheets[set.si].name) + '!' : '') + E.cellName(set.g.r1, set.g.c1);
    const fmt = (v) => esc(typeof v === 'number' ? E.formatValue(v, (book().sheets[set.si].get(set.g.r1, set.g.c1).s || {}).nf).text : String(v));
    const r2 = await FW.dialog({ title: t('Goal Seek Status'), width: 360,
      body: `<p>${esc(t('Goal Seeking with Cell'))} <b dir="ltr">${esc(nm)}</b><br>${esc(t(sol.ok ? 'found a solution.' : 'may not have found a solution.'))}</p><div class="fld-row"><label style="min-width:110px">${esc(t('Target value:'))}</label><b>${fmt(goal)}</b></div><div class="fld-row"><label style="min-width:110px">${esc(t('Current value:'))}</label><b>${fmt(cur)}</b></div>` });
    if (r2.value !== 'ok') { book().undo(); after(); }
  }

  // ---------------------------------------------------------------- Data Table
  async function dataTable() {
    const g = A.sel(); const s = sh(); const home = si();
    if (g.r2 - g.r1 < 1 || g.c2 - g.c1 < 1) { say('Select the whole table first: the formula, the input values and the empty cells for the results.'); return; }
    let res = null;
    const r = await dlg({
      title: t('Data Table'), width: 380,
      body: `<div class="fld-row"><label style="min-width:130px">${esc(t('Row input cell:'))}</label><input id="dt-row" data-ref dir="ltr" style="flex:1"></div>
        <div class="fld-row"><label style="min-width:130px">${esc(t('Column input cell:'))}</label><input id="dt-col" data-ref dir="ltr" style="flex:1"></div>
        <div class="tw-hint">${esc(t('Row input: the values across the top row go into this cell. Column input: the values down the first column go into this cell.'))}</div>`,
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const rt = d.querySelector('#dt-row').value.trim(), ct = d.querySelector('#dt-col').value.trim();
        const rw = rt ? refOf(rt, home) : null, cl = ct ? refOf(ct, home) : null;
        if (!rw && !cl) { say('Type at least one input cell.'); return false; }
        for (const [x, txt] of [[rw, rt], [cl, ct]]) if (txt && (!x || x.si !== home || x.g.r1 !== x.g.r2 || x.g.c1 !== x.g.c2)) { say('Input cell reference is not valid. It must be one cell on this sheet.'); return false; }
        const inside = (x) => x && x.g.r1 >= g.r1 && x.g.r1 <= g.r2 && x.g.c1 >= g.c1 && x.g.c1 <= g.c2;
        if (inside(rw) || inside(cl)) { say('The input cells must be outside the table.'); return false; }
        res = { rowIn: rw ? E.cellName(rw.g.r1, rw.g.c1, true, true) : null, colIn: cl ? E.cellName(cl.g.r1, cl.g.c1, true, true) : null };
        return true;
      },
    });
    if (r.value !== 'ok' || !res) return;
    const rg = { r1: g.r1 + 1, c1: g.c1 + 1, r2: g.r2, c2: g.c2 };
    A.change('Data Table', () => {
      s.dataTables = s.dataTables.filter(d => d.g.r2 < rg.r1 || d.g.r1 > rg.r2 || d.g.c2 < rg.c1 || d.g.c1 > rg.c2);
      s.dataTables.push({ g: rg, rowIn: res.rowIn, colIn: res.colIn });
      for (let rr = rg.r1; rr <= rg.r2; rr++) for (let cc = rg.c1; cc <= rg.c2; cc++) { const old = s.get(rr, cc) || {}; s.set(rr, cc, { s: old.s, f: `TABLE(${res.rowIn || ''},${res.colIn || ''})` }); }
    });
    after();
  }

  // ---------------------------------------------------------------- Scenario Manager
  const cellsOf = (text, home) => {
    const out = [];
    for (const part of String(text).split(/[,;،؛]/).map(x => x.trim()).filter(Boolean)) {
      const x = refOf(part, home); if (!x || x.si !== home) return null;
      for (let r = x.g.r1; r <= x.g.r2; r++) for (let c = x.g.c1; c <= x.g.c2; c++) out.push(E.cellName(r, c, true, true));
    }
    return out.length && out.length <= 32 ? out : null;
  };
  const rc = (ref) => { const g = E.parseRef(String(ref).replace(/\$/g, '')); return g ? { r: g.r1, c: g.c1 } : null; };
  const editText = (s, ref) => { const p = rc(ref); const cell = p && s.get(p.r, p.c); return cell ? (cell.f ? '=' + cell.f : E.editText(cell.v, (cell.s || {}).nf)) : ''; };
  async function scenarioEdit(sc0) {
    const s = sh(); const home = si();
    const g = A.sel();
    const user = (FW.settings && FW.settings.userName) || '';
    const first = sc0 || { name: '', cells: [], comment: `${t('Created by')} ${user || t('Noon Sheets user')} ${t('on')} ${new Date().toLocaleDateString(AR() ? 'ar-IQ' : undefined)}` };
    let refs = null, head = null;
    const r = await dlg({
      title: t(sc0 ? 'Edit Scenario' : 'Add Scenario'), width: 440,
      body: `<div class="fld-row"><label style="min-width:110px">${esc(t('Scenario name:'))}</label><input id="sc-n" dir="auto" style="flex:1" value="${esc(first.name)}"></div>
        <div class="fld-row"><label style="min-width:110px">${esc(t('Changing cells:'))}</label><input id="sc-c" data-ref dir="ltr" style="flex:1" value="${esc(sc0 ? sc0.cells.map(x => x.ref).join(',') : A.absRange(g))}"></div>
        <div class="tw-hint">${esc(t('Separate several ranges with commas. Up to 32 cells.'))}</div>
        <label>${esc(t('Comment:'))}</label><textarea id="sc-m" dir="auto" rows="3" style="width:100%">${esc(first.comment || '')}</textarea>`,
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const name = d.querySelector('#sc-n').value.trim();
        if (!name) { say('Type a name for the scenario.'); return false; }
        if (s.scenarios.some(x => x !== sc0 && x.name.toLowerCase() === name.toLowerCase())) { say('A scenario with this name already exists.'); return false; }
        refs = cellsOf(d.querySelector('#sc-c').value, home);
        if (!refs) { say('Changing cells must be cells on this sheet, at most 32.'); return false; }
        head = { name, comment: d.querySelector('#sc-m').value };
        return true;
      },
    });
    if (r.value !== 'ok' || !refs) return null;
    const vals = refs.map(ref => { const old = sc0 && sc0.cells.find(x => x.ref.replace(/\$/g, '') === ref.replace(/\$/g, '')); return old ? old.val : editText(s, ref); });
    const r2 = await FW.dialog({ title: t('Scenario Values'), width: 380,
      body: `<p style="margin-top:0">${esc(t('Enter values for each of the changing cells.'))}</p><div style="max-height:320px;overflow:auto">${refs.map((ref, i) => `<div class="fld-row"><label style="min-width:80px" dir="ltr">${esc(ref)}</label><input data-i="${i}" dir="auto" style="flex:1" value="${esc(vals[i])}"></div>`).join('')}</div>` });
    if (r2.value !== 'ok') return null;
    const out = refs.map((ref, i) => ({ ref, val: r2.el.querySelector(`[data-i="${i}"]`).value }));
    return { ...head, user: (FW.settings && FW.settings.userName) || '', cells: out };
  }
  function showScenario(sc) {
    const s = sh();
    A.change('Show Scenario', () => { for (const x of sc.cells) { const p = rc(x.ref); if (p) book().input(s, p.r, p.c, String(x.val ?? '')); } });
    after();
  }
  async function scenarioSummary() {
    const s = sh(); const home = si();
    const allCells = []; for (const sc of s.scenarios) for (const x of sc.cells) if (!allCells.includes(x.ref)) allCells.push(x.ref);
    let resultRefs = null;
    const guess = (() => { const p = s.sel; const cell = s.get(p.r, p.c); return cell && cell.f ? E.cellName(p.r, p.c, true, true) : ''; })();
    const r = await dlg({ title: t('Scenario Summary'), width: 380,
      body: `<div class="fld-row"><label style="min-width:100px">${esc(t('Result cells:'))}</label><input id="ss-r" data-ref dir="ltr" style="flex:1" value="${esc(guess)}"></div><div class="tw-hint">${esc(t('The cells whose values the scenarios change, usually formulas.'))}</div>`,
      onButton: (v, d) => { if (v !== 'ok') return true; const txt = d.querySelector('#ss-r').value.trim(); if (!txt) { resultRefs = []; return true; } resultRefs = cellsOf(txt, home); if (!resultRefs) { say('Result cells must be cells on this sheet, at most 32.'); return false; } return true; } });
    if (r.value !== 'ok' || !resultRefs) return;
    const b = book();
    const scen = s.scenarios;
    const cellVal = (ref) => { const p = rc(ref); return b.value(home, p.r, p.c); };
    const parsed = (txt) => { const p = E.parseInput(String(txt ?? '')); return p.t === 'n' || p.t === 'b' || p.t === 's' ? p.v : p.t === 'empty' ? null : String(txt); };
    const results = scen.map(sc => evalWith(sc.cells.map(x => { const p = rc(x.ref); return { si: home, r: p.r, c: p.c, v: parsed(x.val) }; }), resultRefs.map(ref => { const p = rc(ref); return { si: home, r: p.r, c: p.c }; })));
    const nameOfCell = (ref) => { const p = rc(ref); const n = b.names.find(x => { const y = refOf(x.ref, home); return y && y.si === home && y.g.r1 === p.r && y.g.c1 === p.c && y.g.r2 === p.r && y.g.c2 === p.c; }); return n ? n.name : ref; };
    const nfOf = (ref) => { const p = rc(ref); const c = s.get(p.r, p.c); return c && c.s && c.s.nf ? c.s.nf : null; };
    b.change('Scenario Summary', () => {
      const ns = b.addSheet(b.active + 1, (() => { let n = t('Scenario Summary'), i = 1; while (b.sheetIndex(n) >= 0) n = t('Scenario Summary') + ' ' + (++i); return n; })());
      ns.rtl = s.rtl; ns.grid = false;
      const put = (r2, c, v, st) => ns.set(r2, c, { v, s: M.style(st || {}) });
      const head = { b: true, fill: '#0F6B6F', color: '#FFFFFF' }, band = { fill: '#E6EFEE' }, lab = { b: true };
      put(1, 1, t('Scenario Summary'), { b: true, sz: 14 });
      put(2, 2, t('Current Values:'), head); scen.forEach((sc, i) => put(2, 3 + i, sc.name, head)); put(2, 1, '', head);
      let row = 3;
      put(row, 1, t('Changing Cells:'), lab); row++;
      for (const ref of allCells) {
        put(row, 1, nameOfCell(ref), band); const nf = nfOf(ref);
        put(row, 2, cellVal(ref), { ...band, nf });
        scen.forEach((sc, i) => { const x = sc.cells.find(y => y.ref === ref); put(row, 3 + i, x ? parsed(x.val) : cellVal(ref), { fill: x ? '#D9D9D9' : null, nf }); });
        row++;
      }
      if (resultRefs.length) {
        put(row, 1, t('Result Cells:'), lab); row++;
        resultRefs.forEach((ref, k) => { const nf = nfOf(ref); put(row, 1, nameOfCell(ref), band); put(row, 2, cellVal(ref), { ...band, nf }); scen.forEach((sc, i) => { const v = results[i][k]; put(row, 3 + i, E.isErr(v) ? v : v, { nf }); }); row++; });
      }
      row++;
      put(row, 1, t('Notes: Current Values column represents values of changing cells at the time the report was created. Changing cells for each scenario are highlighted in gray.'), { i: true, color: '#555555' });
      ns.colW.set(0, 18); ns.colW.set(1, 150); ns.colW.set(2, 110); scen.forEach((sc, i) => ns.colW.set(3 + i, 110));
      b.active = b.sheets.indexOf(ns);
    }, 'book');
    A.switchSheet(b.active); G.loadSheetView(); after();
  }
  async function scenarioManager() {
    let pick = 0;
    await FW.dialog({
      title: t('Scenario Manager'), width: 560,
      buttons: [{ label: t('Show'), value: 'show', left: true }, { label: t('Add...'), value: 'add', left: true }, { label: t('Delete'), value: 'del', left: true }, { label: t('Edit...'), value: 'edit', left: true }, { label: t('Summary...'), value: 'sum', left: true }, { label: t('Close'), value: 'close', default: true, cancel: true }],
      body: `<div style="display:flex;gap:12px"><div style="flex:1"><label>${esc(t('Scenarios:'))}</label><div class="list-box" id="sm-list" style="height:170px" data-notr></div></div></div>
        <div class="fld-row"><label style="min-width:110px">${esc(t('Changing cells:'))}</label><span id="sm-cells" dir="ltr"></span></div>
        <div class="fld-row"><label style="min-width:110px">${esc(t('Comment:'))}</label><span id="sm-com" dir="auto"></span></div>`,
      onInit: (d) => {
        const draw = () => {
          const list = sh().scenarios; if (pick >= list.length) pick = Math.max(0, list.length - 1);
          d.querySelector('#sm-list').innerHTML = list.length ? list.map((sc, i) => `<div data-i="${i}" class="${i === pick ? 'sel' : ''}" dir="auto">${esc(sc.name)}</div>`).join('') : `<div class="wq-dim">${esc(t('No Scenarios defined. Choose Add to add scenarios.'))}</div>`;
          const sc = list[pick];
          d.querySelector('#sm-cells').textContent = sc ? sc.cells.map(x => x.ref).join(',') : '';
          d.querySelector('#sm-com').textContent = sc ? sc.comment || '' : '';
          d.querySelectorAll('#sm-list [data-i]').forEach(x => { x.onclick = () => { pick = +x.dataset.i; draw(); }; x.ondblclick = () => { pick = +x.dataset.i; showScenario(sh().scenarios[pick]); }; });
        };
        d.redraw = draw; draw();
      },
      onButton: (v, d) => {
        const list = sh().scenarios; const sc = list[pick];
        if (v === 'show' && sc) { showScenario(sc); return false; }
        if (v === 'add') { scenarioEdit(null).then(n => { if (n) { A.change('Add Scenario', () => { sh().scenarios.push(n); }); pick = sh().scenarios.length - 1; } d.redraw(); }); return false; }
        if (v === 'edit' && sc) { scenarioEdit(sc).then(n => { if (n) A.change('Edit Scenario', () => { sh().scenarios[pick] = n; }); d.redraw(); }); return false; }
        if (v === 'del' && sc) { A.change('Delete Scenario', () => { sh().scenarios.splice(pick, 1); }); d.redraw(); return false; }
        if (v === 'sum') { if (!list.length) { say('No Scenarios defined. Choose Add to add scenarios.'); return false; } d.finish('close'); setTimeout(scenarioSummary, 0); return false; }
        return true;
      },
    });
  }

  // ================================================================ outline: group, ungroup, show and hide detail
  const MAXL = 7;
  const isRows = (g) => g.c1 === 0 && g.c2 >= 16383;
  const isCols = (g) => g.r1 === 0 && g.r2 >= 1048575;
  async function askAxis(title) {
    const g = A.sel();
    if (isRows(g) && !isCols(g)) return 'row';
    if (isCols(g) && !isRows(g)) return 'col';
    const r = await FW.dialog({ title: t(title), width: 260, body: `<label class="chk tw-block"><input type="radio" name="ga" value="row" checked> ${esc(t('Rows'))}</label><label class="chk tw-block"><input type="radio" name="ga" value="col"> ${esc(t('Columns'))}</label>` });
    return r.value === 'ok' ? r.el.querySelector('input[name=ga]:checked').value : null;
  }
  function relayout() { sh().invalidate(); G.relayout(); G.drawNow(); }
  async function group() {
    const axis = await askAxis('Group'); if (!axis) return;
    const g = A.sel(); const s = sh();
    const [a, b2, map] = axis === 'row' ? [g.r1, Math.min(g.r2, Math.max(g.r1, s.used().r2 + 1)), s.outlineR] : [g.c1, Math.min(g.c2, Math.max(g.c1, s.used().c2 + 1)), s.outlineC];
    for (let i = a; i <= b2; i++) if ((map.get(i) || 0) >= MAXL) { say('You cannot group more than seven levels.'); return; }
    A.change('Group', () => { const m = axis === 'row' ? s.outlineR : s.outlineC; for (let i = a; i <= b2; i++) m.set(i, (m.get(i) || 0) + 1); });
    relayout(); after();
  }
  async function ungroup() {
    const axis = await askAxis('Ungroup'); if (!axis) return;
    const g = A.sel(); const s = sh();
    const [a, b2] = axis === 'row' ? [g.r1, Math.min(g.r2, 1048575)] : [g.c1, Math.min(g.c2, 16383)];
    const m0 = axis === 'row' ? s.outlineR : s.outlineC;
    if (!Array.from(m0.keys()).some(i => i >= a && i <= b2)) { say('Cannot ungroup: the selection is not in a group.'); return; }
    A.change('Ungroup', () => {
      const m = axis === 'row' ? s.outlineR : s.outlineC; const hid = axis === 'row' ? s.hiddenR : s.hiddenC;
      for (const i of Array.from(m.keys())) if (i >= a && i <= b2) { const l = m.get(i) - 1; if (l > 0) m.set(i, l); else { m.delete(i); hid.delete(i); } }
    });
    relayout(); after();
  }
  function clearOutline() {
    const s = sh(); const g = A.sel(); const one = g.r1 === g.r2 && g.c1 === g.c2;
    if (!s.outlineR.size && !s.outlineC.size) { say('There is no outline to clear.'); return; }
    A.change('Clear Outline', () => {
      for (const [m, lo, hi] of [[s.outlineR, g.r1, g.r2], [s.outlineC, g.c1, g.c2]]) for (const i of Array.from(m.keys())) if (one || (i >= lo && i <= hi)) m.delete(i);
    });
    relayout(); after();
  }
  /** groups for SUM-style formulas that total the cells right above or beside them */
  function autoOutline() {
    const s = sh(); const rowRanges = new Set(), colRanges = new Set();
    for (const [k, cell] of s.cells) {
      if (!cell.f) continue;
      const [r, c] = M.rc(k);
      for (const x of E.refsIn(cell.f)) {
        if (x.sheet && x.sheet !== s.name) continue;
        const g = x.g; if (!g || (g.r1 === g.r2 && g.c1 === g.c2)) continue;
        if (g.c1 === c && g.c2 === c && (g.r2 === r - 1 || g.r1 === r + 1)) rowRanges.add(g.r1 + ':' + g.r2);
        else if (g.r1 === r && g.r2 === r && (g.c2 === c - 1 || g.c1 === c + 1)) colRanges.add(g.c1 + ':' + g.c2);
      }
    }
    if (!rowRanges.size && !colRanges.size) { say('Cannot create an outline: no formulas that total the rows above them or the columns beside them were found.'); return; }
    // a row inside two totalled ranges (a group inside a bigger group) is one level deeper
    const levels = (set) => { const m = new Map(); for (const x of set) { const [a, b2] = x.split(':').map(Number); for (let i = a; i <= b2; i++) m.set(i, Math.min(MAXL, (m.get(i) || 0) + 1)); } return m; };
    A.change('Auto Outline', () => { s.outlineR = levels(rowRanges); s.outlineC = levels(colRanges); });
    relayout(); after();
  }
  const filtered = (s) => new Set([...((s.filter && s.filter.hidden) || []), ...((s.advFilter && s.advFilter.hidden) || [])]);
  function setHidden(axis, a, b2, hide) {
    const s = sh(); const set = axis === 'row' ? s.hiddenR : s.hiddenC; const keep = axis === 'row' ? filtered(s) : new Set();
    for (let i = a; i <= b2; i++) { if (hide) set.add(i); else if (!keep.has(i)) set.delete(i); }
  }
  function toggleRun(axis, run, collapsed) {
    setHidden(axis, run.a, run.b, !collapsed);
    book().touch(); relayout();
  }
  function showLevel(axis, level) {
    const s = sh(); const m = axis === 'row' ? s.outlineR : s.outlineC;
    for (const [i, l] of m) setHidden(axis, i, i, l >= level);
    book().touch(); relayout();
  }
  G.onOutline = (h) => {
    if (G.editing) G.commitEdit(null);
    if (h.level) showLevel(h.axis, h.level);
    else if (h.run) toggleRun(h.axis, h.run, h.collapsed);
    after();
  };
  function detailRun(show) {
    const s = sh(); const g = A.sel(); const o = M.outlineInfo(s);
    const pickRun = (runs, lo, hi, summ) => {
      const hits = runs.filter(x => (lo >= x.a && hi <= x.b) || (summ(x) >= lo && summ(x) <= hi));
      if (!hits.length) return null;
      // showing: the outermost folded group at the summary; hiding: the innermost group around the selection
      return show ? hits.filter(x => summ(x) >= lo && summ(x) <= hi).sort((a, b2) => a.L - b2.L)[0] || hits.sort((a, b2) => b2.L - a.L)[0] : hits.sort((a, b2) => b2.L - a.L)[0];
    };
    const sr = (x) => (s.summaryBelow ? x.b + 1 : x.a - 1), scl = (x) => (s.summaryRight ? x.b + 1 : x.a - 1);
    const colsFirst = isCols(g) && !isRows(g);
    const rr = colsFirst ? null : pickRun(o.rows.runs, g.r1, g.r2, sr);
    const cr = rr ? null : pickRun(o.cols.runs, g.c1, g.c2, scl);
    if (!rr && !cr) { say('Cannot show or hide detail for this selection: it is not in a group.'); return; }
    if (rr) setHidden('row', rr.a, rr.b, !show); else setHidden('col', cr.a, cr.b, !show);
    if (!show) { if (rr && g.r1 >= rr.a && g.r1 <= rr.b) G.select(Math.min(1048575, sr(rr) >= 0 ? sr(rr) : rr.a), g.c1); if (cr && g.c1 >= cr.a && g.c1 <= cr.b) G.select(g.r1, Math.max(0, scl(cr))); }
    book().touch(); relayout(); after();
  }
  async function outlineSettings() {
    const s = sh();
    const r = await FW.dialog({ title: t('Settings'), width: 320,
      body: `<p style="margin-top:0">${esc(t('Direction'))}</p><label class="chk tw-block"><input type="checkbox" id="os-b"${s.summaryBelow ? ' checked' : ''}> ${esc(t('Summary rows below detail'))}</label><label class="chk tw-block"><input type="checkbox" id="os-r"${s.summaryRight ? ' checked' : ''}> ${esc(t('Summary columns to right of detail'))}</label><hr><label class="chk tw-block"><input type="checkbox" id="os-sym"${s.outlineSymbols !== false ? ' checked' : ''}> ${esc(t('Show outline symbols'))}</label>`,
      buttons: [{ label: t('Create'), value: 'create', left: true }, { label: t('OK'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }] });
    if (r.value === 'cancel') return;
    const q = (x) => r.el.querySelector(x);
    A.change('Outline Settings', () => { s.summaryBelow = q('#os-b').checked; s.summaryRight = q('#os-r').checked; });
    s.outlineSymbols = q('#os-sym').checked;
    if (r.value === 'create') autoOutline(); else { relayout(); after(); }
  }

  // ================================================================ subtotals
  const isSubRow = (s, g, r) => { for (let c = g.c1; c <= g.c2; c++) { const x = s.get(r, c); if (x && x.f && /\bSUBTOTAL\s*\(/i.test(x.f)) return true; } return false; };
  function removeSubtotals(s, g) {
    let removed = 0;
    for (let r = g.r2; r > g.r1; r--) if (isSubRow(s, g, r)) { book().shift(s, 'row', r, -1); removed++; }
    for (let r = g.r1; r <= g.r2 - removed; r++) { s.outlineR.delete(r); s.hiddenR.delete(r); }
    return { ...g, r2: g.r2 - removed };
  }
  const SUBLBL = { sum: ['Total', 'المجموع'], count: ['Count', 'العدد'], average: ['Average', 'المتوسط'], max: ['Max', 'الحد الأقصى'], min: ['Min', 'الحد الأدنى'], product: ['Product', 'حاصل الضرب'], countn: ['Count', 'العدد'], stdev: ['StdDev', 'الانحراف المعياري'], stdevp: ['StdDevp', 'الانحراف المعياري للمجتمع'], var: ['Var', 'التباين'], varp: ['Varp', 'تباين المجتمع'] };
  const GRAND = { sum: ['Grand Total', 'المجموع الكلي'], count: ['Grand Count', 'العدد الكلي'], average: ['Grand Average', 'المتوسط الكلي'], max: ['Grand Max', 'الحد الأقصى الكلي'], min: ['Grand Min', 'الحد الأدنى الكلي'], product: ['Grand Product', 'حاصل الضرب الكلي'], countn: ['Grand Count', 'العدد الكلي'], stdev: ['Grand StdDev', 'الانحراف المعياري الكلي'], stdevp: ['Grand StdDevp', 'الانحراف المعياري الكلي للمجتمع'], var: ['Grand Var', 'التباين الكلي'], varp: ['Grand Varp', 'تباين المجتمع الكلي'] };
  async function subtotal() {
    const s = sh(); const home = si();
    let g = A.dataRange();
    if (g.r2 <= g.r1) { say('Select a cell in a list with a header row and data below it.'); return; }
    const b = book();
    const headName = (c) => { const v = b.value(home, g.r1, c); return v == null || v === '' ? t('Column') + ' ' + E.colName(c) : String(v); };
    const numericCol = range(g.c1, g.c2).reverse().find(c => typeof b.value(home, g.r1 + 1, c) === 'number');
    const st = s._subtotal && s._subtotal.g.r1 === g.r1 && s._subtotal.g.c1 === g.c1 ? s._subtotal : { by: g.c1, fn: 'sum', cols: numericCol != null ? [numericCol] : [g.c2], replace: true, below: s.summaryBelow };
    let res = null;
    const r = await FW.dialog({
      title: t('Subtotal'), width: 380,
      buttons: [{ label: t('Remove All'), value: 'remove', left: true }, { label: t('OK'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }],
      body: `<label>${esc(t('At each change in:'))}</label><select id="st-by" style="width:100%">${range(g.c1, g.c2).map(c => `<option value="${c}">${esc(headName(c))}</option>`).join('')}</select>
        <label>${esc(t('Use function:'))}</label><select id="st-fn" style="width:100%">${CFN.map(([k, l]) => `<option value="${k}">${esc(t(l))}</option>`).join('')}</select>
        <label>${esc(t('Add subtotal to:'))}</label><div class="list-box" style="height:120px">${range(g.c1, g.c2).map(c => `<label class="chk tw-block" style="padding:2px 6px"><input type="checkbox" data-c="${c}"${st.cols.includes(c) ? ' checked' : ''}> <span dir="auto">${esc(headName(c))}</span></label>`).join('')}</div>
        <label class="chk tw-block"><input type="checkbox" id="st-rep"${st.replace ? ' checked' : ''}> ${esc(t('Replace current subtotals'))}</label>
        <label class="chk tw-block"><input type="checkbox" id="st-below"${st.below ? ' checked' : ''}> ${esc(t('Summary below data'))}</label>`,
      onInit: (d) => { d.querySelector('#st-by').value = st.by; d.querySelector('#st-fn').value = st.fn; },
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const cols = Array.from(d.querySelectorAll('[data-c]:checked')).map(x => +x.dataset.c);
        if (!cols.length) { say('Choose at least one column to add a subtotal to.'); return false; }
        res = { by: +d.querySelector('#st-by').value, fn: d.querySelector('#st-fn').value, cols, replace: d.querySelector('#st-rep').checked, below: d.querySelector('#st-below').checked };
        return true;
      },
    });
    if (r.value === 'remove') {
      A.change('Remove Subtotals', () => { removeSubtotals(s, g); s.invalidate(); });
      relayout(); after(); return;
    }
    if (r.value !== 'ok' || !res) return;
    const ar = AR();
    const lbl = (fn, grand) => (grand ? GRAND : SUBLBL)[fn][ar ? 1 : 0];
    const code = SUBFN[res.fn];
    A.change('Subtotal', () => {
      const hadSubs = range(g.r1 + 1, g.r2).some(rr => isSubRow(s, g, rr));
      if (res.replace) g = removeSubtotals(s, g);
      s.summaryBelow = res.below;
      // groups of rows with the same value in the "change in" column (existing subtotal rows end a group)
      const groups = []; let cur = null;
      const keyOf = (rr) => { const d = G.display(home, rr, res.by); return d ? d.text.trim().toLowerCase() : ''; };
      for (let rr = g.r1 + 1; rr <= g.r2; rr++) {
        if (isSubRow(s, g, rr)) { cur = null; continue; }
        const k = keyOf(rr);
        if (!cur || cur.k !== k) { cur = { k, a: rr, b: rr, label: (G.display(home, rr, res.by) || { text: '' }).text }; groups.push(cur); } else cur.b = rr;
      }
      if (!groups.length) return;
      const baseLvl = (rr) => s.outlineR.get(rr) || 0;
      const first = g.r1 + 1;
      const bold = (rr) => { b.setStyle(s, { r1: rr, c1: g.c1, r2: rr, c2: g.c2 }, (o) => ({ ...o, b: true })); };
      const fill = (rr, a, z, label) => {
        s.set(rr, res.by, { s: M.style({ b: true }), v: (ar ? `${lbl(res.fn)} ${label}` : `${label} ${lbl(res.fn)}`).trim() });
        for (const c of res.cols) { const src = s.get(a, c); s.set(rr, c, { s: M.style({ ...(src && src.s && src.s.nf ? { nf: src.s.nf } : {}), b: true }), f: `SUBTOTAL(${code},${E.colName(c)}${a + 1}:${E.colName(c)}${z + 1})` }); }
        bold(rr);
      };
      // insert from the bottom up so the row numbers above stay put
      let added = 0;
      // levels: grand total 0, subtotal rows 1, detail rows 2 (one deeper for each subtotal added inside existing ones)
      const willGrand = res.replace || !hadSubs;
      for (let i = groups.length - 1; i >= 0; i--) {
        const gp = groups[i]; const L0 = baseLvl(gp.a);
        const subL = Math.min(MAXL - 1, willGrand ? L0 + 1 : Math.max(L0, 1)), dataL = subL + 1;
        const at = res.below ? gp.b + 1 : gp.a;
        b.shift(s, 'row', at, 1); added++;
        const a = res.below ? gp.a : gp.a + 1, z = res.below ? gp.b : gp.b + 1;
        fill(at, a, z, gp.label);
        for (let rr = a; rr <= z; rr++) s.outlineR.set(rr, dataL);
        s.outlineR.set(at, subL);
      }
      const last = g.r2 + added;
      if (willGrand) {
        // grand total: below the list (or right under the header when summaries go above)
        const at = res.below ? last + 1 : first;
        b.shift(s, 'row', at, 1);
        const a = res.below ? first : first + 1, z = res.below ? last : last + 1;
        s.set(at, res.by, { s: M.style({ b: true }), v: lbl(res.fn, true) });
        for (const c of res.cols) { const src = s.get(a, c); s.set(at, c, { s: M.style({ ...(src && src.s && src.s.nf ? { nf: src.s.nf } : {}), b: true }), f: `SUBTOTAL(${code},${E.colName(c)}${a + 1}:${E.colName(c)}${z + 1})` }); }
        bold(at);
        s.outlineR.delete(at);
      }
      s._subtotal = { g: { r1: g.r1, c1: g.c1, r2: g.r2, c2: g.c2 }, ...res };
      s.invalidate();
    });
    relayout(); after();
  }

  // ================================================================ commands, menus, ribbon state
  Object.assign(D.cmds, {
    consolidate, goalSeek, dataTable, scenarioManager, group, ungroup, subtotal, outlineSettings,
    showDetail: () => detailRun(true), hideDetail: () => detailRun(false),
  });
  Object.assign(D.menus, {
    whatIfMenu: () => [{ label: t('Scenario Manager...'), icon: 'dtScenario', action: scenarioManager }, { label: t('Goal Seek...'), icon: 'dtGoal', action: goalSeek }, { label: t('Data Table...'), icon: 'dtTable', action: dataTable }],
    groupMenu: () => [{ label: t('Group...'), icon: 'dtGroup', key: 'Shift+Alt+Right', action: group }, { label: t('Auto Outline'), action: autoOutline }],
    ungroupMenu: () => [{ label: t('Ungroup...'), icon: 'dtUngroup', key: 'Shift+Alt+Left', action: ungroup }, { label: t('Clear Outline'), action: clearOutline }],
  });
  // Shift+Alt+→ / ← group and ungroup, Ctrl+Alt+F5 refreshes every connection
  window.addEventListener('keydown', (e) => {
    if (G.editing || FW.dialogOpen()) return;
    const ae = document.activeElement; if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.id !== 'grid-input') return;
    if (e.shiftKey && e.altKey && !e.ctrlKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); e.stopPropagation(); (sh().rtl ? e.key === 'ArrowLeft' : e.key === 'ArrowRight') ? group() : ungroup(); }
    else if (e.ctrlKey && e.altKey && e.key === 'F5') { e.preventDefault(); D.u.refreshAll(false); }
  }, true);
  // the Data tab folds Get External Data into one button (then drops small-button labels) when the window is too narrow
  const panel = document.querySelector('.panel[data-panel="data"]');
  function fitPanel() {
    if (!panel || !panel.offsetParent) return;
    panel.classList.remove('data-compact', 'data-compact2');
    if (panel.scrollWidth > panel.clientWidth + 1) panel.classList.add('data-compact');
    if (panel.scrollWidth > panel.clientWidth + 1) panel.classList.add('data-compact2');
  }
  if (panel) {
    new ResizeObserver(() => fitPanel()).observe(panel);
    new MutationObserver(() => requestAnimationFrame(fitPanel)).observe(document.documentElement, { attributes: true, attributeFilter: ['dir', 'lang'] });
    // only when the Data tab is shown or hidden (fitPanel changes the class list too)
    new MutationObserver((ms) => { if (ms.some(m => /\bactive\b/.test(m.oldValue || '') !== panel.classList.contains('active'))) requestAnimationFrame(fitPanel); }).observe(panel, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }
  D.u.fitPanel = fitPanel;
  D.u.autoOutline = autoOutline; D.u.clearOutline = clearOutline; D.u.showLevel = showLevel; D.u.solve = solve; D.u.removeSubtotals = removeSubtotals; D.u.scenarioSummary = scenarioSummary; D.u.showScenario = showScenario;
})();

/* Arabic interface for the Data tab */
FW.addTranslations({
  // ribbon
  'From Access': 'من|Access', 'From Web': 'من|ويب', 'From Text': 'من|نص', 'From Other Sources': 'من مصادر|أخرى', 'Existing Connections': 'الاتصالات|الموجودة',
  'Get External Data': 'إحضار بيانات خارجية', 'Get External Data ': 'إحضار بيانات|خارجية', 'Refresh All': 'تحديث الكل', 'Connections': 'اتصالات', 'Properties': 'خصائص', 'Edit Links': 'تحرير الارتباطات',
  'Clear': 'مسح', 'Reapply': 'إعادة تطبيق', 'Advanced': 'خيارات متقدمة', 'Text to Columns': 'النص إلى|أعمدة', 'Remove Duplicates': 'إزالة|التكرارات', 'Data Validation': 'التحقق من صحة البيانات',
  'Consolidate': 'دمج', 'What-If Analysis': 'تحليل ماذا لو', 'Group': 'تجميع', 'Ungroup': 'فك التجميع', 'Subtotal': 'إجمالي فرعي', 'Show Detail': 'إظهار التفاصيل', 'Hide Detail': 'إخفاء التفاصيل', 'Outline': 'مخطط تفصيلي',
  'Import data from a Microsoft Access database (.mdb, .accdb)': 'استيراد بيانات من قاعدة بيانات Microsoft Access (‎.mdb و‎.accdb)', 'Import a table from a web page': 'استيراد جدول من صفحة ويب', 'Import data from a text or CSV file': 'استيراد بيانات من ملف نصي أو CSV',
  'Import from XML, JSON, a data feed or another workbook': 'استيراد من XML أو JSON أو موجز بيانات أو مصنف آخر', 'Import data again from a connection of this workbook': 'استيراد البيانات مرة أخرى من أحد اتصالات هذا المصنف',
  'Refresh All (Ctrl+Alt+F5)': 'تحديث الكل (Ctrl+Alt+F5)', 'Properties of the imported data at the selected cell': 'خصائص البيانات المستوردة في الخلية المحددة', 'Links to other workbooks': 'الارتباطات بمصنفات أخرى',
  'Filter (Ctrl+Shift+L)': 'تصفية (Ctrl+Shift+L)', 'Advanced Filter: criteria range, copy to another place, unique records': 'تصفية متقدمة: نطاق معايير، نسخ إلى مكان آخر، سجلات فريدة',
  'Combine values from several ranges': 'جمع القيم من عدة نطاقات', 'Group rows or columns (Shift+Alt+Right)': 'تجميع صفوف أو أعمدة (Shift+Alt+سهم لليمين)', 'Ungroup rows or columns (Shift+Alt+Left)': 'فك تجميع صفوف أو أعمدة (Shift+Alt+سهم لليسار)',
  'Add subtotals for each group of rows': 'إضافة إجماليات فرعية لكل مجموعة من الصفوف', 'Outline settings': 'إعدادات المخطط التفصيلي',
  // menus
  'From Access...': 'من Access...', 'From Web...': 'من ويب...', 'From Text...': 'من نص...', 'Existing Connections...': 'الاتصالات الموجودة...',
  'From XML Data Import': 'من استيراد بيانات XML', 'From JSON File': 'من ملف JSON', 'From Data Feed (OData, JSON, XML)': 'من موجز بيانات (OData وJSON وXML)', 'From Another Workbook': 'من مصنف آخر',
  'Refresh': 'تحديث', 'Connection Properties...': 'خصائص الاتصال...', 'Data Validation...': 'التحقق من صحة البيانات...', 'Circle Invalid Data': 'وضع دائرة حول البيانات غير الصالحة', 'Clear Validation Circles': 'مسح دوائر التحقق من الصحة',
  'Scenario Manager...': 'إدارة السيناريو...', 'Goal Seek...': 'الاستهداف...', 'Data Table...': 'جدول البيانات...', 'Group...': 'تجميع...', 'Auto Outline': 'مخطط تفصيلي تلقائي', 'Ungroup...': 'فك التجميع...', 'Clear Outline': 'مسح المخطط التفصيلي',
  // references and messages
  'Select cells on the sheet': 'تحديد خلايا من الورقة', 'Reference is not valid.': 'المرجع غير صالح.',
  'The page could not be read from inside the browser: the site does not allow it. The desktop version of Noon Sheets can read it.': 'تعذرت قراءة الصفحة من داخل المتصفح لأن الموقع لا يسمح بذلك. يمكن لنسخة سطح المكتب من Noon Sheets قراءتها.',
  'The page could not be reached. Check the address and your internet connection.': 'تعذر الوصول إلى الصفحة. تحقق من العنوان ومن اتصالك بالإنترنت.', 'The server answered with error': 'أعاد الخادم الخطأ',
  // text import
  'Text Import': 'استيراد نص', 'Convert Text to Columns': 'تحويل النص إلى أعمدة', 'Original data type': 'نوع البيانات الأصلية', 'Delimited': 'محدد', 'characters such as commas or tabs separate each field': 'أحرف مثل الفواصل أو علامات الجدولة تفصل بين الحقول',
  'Fixed width': 'عرض ثابت', 'fields are lined up in columns with spaces between them': 'الحقول مصطفة في أعمدة بينها مسافات', 'File origin:': 'أصل الملف:', 'Start import at row:': 'بدء الاستيراد من الصف:',
  'Delimiters': 'المحددات', 'Tab': 'علامة جدولة', 'Semicolon': 'فاصلة منقوطة', 'Comma': 'فاصلة', 'Space': 'مسافة', 'Other:': 'غير ذلك:', 'Treat consecutive delimiters as one': 'اعتبار المحددات المتتالية محدداً واحداً',
  'Text qualifier:': 'مؤهل النص:', '{none}': '{لا شيء}', 'Column breaks': 'فواصل الأعمدة', 'Click the preview to add a break; click a break to remove it.': 'انقر المعاينة لإضافة فاصل، وانقر فاصلاً لإزالته.', 'Break positions:': 'مواضع الفواصل:',
  'Column data format': 'تنسيق بيانات العمود', 'Date:': 'تاريخ:', 'DMY': 'ي ش س', 'MDY': 'ش ي س', 'YMD': 'س ش ي', 'Skip': 'تخطي', 'Do not import column (skip)': 'عدم استيراد العمود (تخطي)',
  'General turns numbers and dates into values and leaves everything else as text. Click a column in the preview to choose its format.': 'يحوّل «عام» الأرقام والتواريخ إلى قيم ويترك الباقي نصاً. انقر عموداً في المعاينة لاختيار تنسيقه.',
  'Data preview': 'معاينة البيانات', 'Where do you want to put the data?': 'أين تريد وضع البيانات؟', 'Existing worksheet:': 'ورقة العمل الموجودة:', 'New worksheet': 'ورقة عمل جديدة',
  'Keep a connection so the data can be refreshed': 'الاحتفاظ باتصال لتحديث البيانات لاحقاً', 'Destination:': 'الوجهة:', 'Import': 'استيراد', 'Finish': 'إنهاء',
  'Detect automatically': 'كشف تلقائي', 'Unicode (UTF-8)': 'يونيكود (UTF-8)', 'Arabic (Windows-1256)': 'العربية (Windows-1256)', 'Arabic (ISO 8859-6)': 'العربية (ISO 8859-6)', 'Unicode (UTF-16)': 'يونيكود (UTF-16)', 'Western European (Windows-1252)': 'أوروبا الغربية (Windows-1252)',
  'Text to Columns works on one column at a time. Select cells in a single column.': 'يعمل «النص إلى أعمدة» على عمود واحد في كل مرة. حدد خلايا في عمود واحد.', 'There is no text in the selected cells to split.': 'لا يوجد نص في الخلايا المحددة لتقسيمه.',
  'There is already data here. Do you want to replace it?': 'توجد بيانات هنا بالفعل. هل تريد استبدالها؟',
  // sources
  'The Access database reader is not available.': 'قارئ قواعد بيانات Access غير متوفر.', 'This database is protected with a password.': 'قاعدة البيانات هذه محمية بكلمة مرور.', 'binary data': 'بيانات ثنائية',
  'The XML file could not be read.': 'تعذرت قراءة ملف XML.', 'Value': 'القيمة', 'The sheet was not found in the workbook.': 'لم يتم العثور على الورقة في المصنف.', 'The table was not found on the page any more.': 'لم يعد الجدول موجوداً في الصفحة.',
  'This kind of connection is not supported.': 'هذا النوع من الاتصالات غير مدعوم.', 'Text file': 'ملف نصي', 'Web page': 'صفحة ويب', 'Access database': 'قاعدة بيانات Access', 'XML file': 'ملف XML', 'JSON file': 'ملف JSON', 'Data feed': 'موجز بيانات', 'Workbook': 'مصنف',
  'Refreshing': 'جارٍ تحديث', 'refreshed': 'تم التحديث', 'Could not refresh': 'تعذر تحديث', 'All formulas were recalculated. This workbook has no data connections.': 'تمت إعادة حساب كل الصيغ. لا يحتوي هذا المصنف على اتصالات بيانات.',
  'Import Data': 'استيراد البيانات', 'Include field names': 'تضمين أسماء الحقول', 'New Web Query': 'استعلام ويب جديد', 'Address:': 'العنوان:', 'Go': 'انتقال', 'Table': 'جدول',
  'Type the address of a page that has a table, then choose Go.': 'اكتب عنوان صفحة تحتوي على جدول، ثم اختر «انتقال».', 'Reading the page…': 'جارٍ قراءة الصفحة…', 'tables found. Choose the one to import.': 'جداول. اختر الجدول الذي تريد استيراده.',
  'No tables were found on this page.': 'لم يتم العثور على جداول في هذه الصفحة.', 'Choose a table first.': 'اختر جدولاً أولاً.', 'Opening the database': 'جارٍ فتح قاعدة البيانات', 'Reading the table': 'جارٍ قراءة الجدول', 'Reading the feed': 'جارٍ قراءة الموجز', 'Reading the data': 'جارٍ قراءة البيانات',
  'Password:': 'كلمة المرور:', 'This database has no tables.': 'لا تحتوي قاعدة البيانات هذه على جداول.', 'Select Table': 'تحديد جدول', 'rows': 'صفوف', 'columns': 'أعمدة',
  'No data was found in this file.': 'لم يتم العثور على بيانات في هذا الملف.', 'Address of the data feed (OData, JSON or XML):': 'عنوان موجز البيانات (OData أو JSON أو XML):', 'From Data Feed': 'من موجز بيانات',
  'Noon Sheets cannot import this kind of file.': 'لا يمكن لـ Noon Sheets استيراد هذا النوع من الملفات.',
  // connections
  'Browse for More...': 'استعراض المزيد...', 'Open': 'فتح', 'Connections in this workbook:': 'الاتصالات في هذا المصنف:', 'This workbook has no connections yet.': 'لا توجد اتصالات في هذا المصنف بعد.',
  'Select a cell in imported data first. Use Connections to see every connection of this workbook.': 'حدد خلية في البيانات المستوردة أولاً. استخدم «اتصالات» لعرض كل اتصالات المصنف.', 'Select a cell in imported data first.': 'حدد خلية في البيانات المستوردة أولاً.',
  'Connection Properties': 'خصائص الاتصال', 'Connection name:': 'اسم الاتصال:', 'Description:': 'الوصف:', 'Refresh control': 'التحكم في التحديث', 'Last refreshed:': 'آخر تحديث:', 'Refresh every': 'تحديث كل', 'minutes': 'دقيقة',
  'Refresh data when opening the file': 'تحديث البيانات عند فتح الملف', 'Definition': 'التعريف', 'Connection type:': 'نوع الاتصال:', 'Connection file:': 'ملف الاتصال:', 'Command text:': 'نص الأمر:',
  'Data formatting and layout': 'تنسيق البيانات وتخطيطها', 'Adjust column width': 'ضبط عرض الأعمدة', 'Preserve cell formatting': 'الاحتفاظ بتنسيق الخلايا',
  'Workbook Connections': 'اتصالات المصنف', 'Add...': 'إضافة...', 'Remove': 'إزالة', 'Properties...': 'خصائص...', 'Close': 'إغلاق', 'Name': 'الاسم', 'Description': 'الوصف', 'Last Refreshed': 'آخر تحديث',
  'Locations where the selected connection is used:': 'المواقع التي يُستخدم فيها الاتصال المحدد:', 'Not used in any sheet.': 'غير مستخدم في أي ورقة.',
  'Removing the connection keeps the data in the sheet but it can no longer be refreshed. Continue?': 'ستبقى البيانات في الورقة بعد إزالة الاتصال، لكن لن يمكن تحديثها. هل تريد المتابعة؟',
  // links
  'Edit Links ': 'تحرير الارتباطات', 'Update Values': 'تحديث القيم', 'Change Source...': 'تغيير المصدر...', 'Open Source': 'فتح المصدر', 'Break Link': 'فصل الارتباط', 'Break Links': 'فصل الارتباطات', 'Check Status': 'التحقق من الحالة',
  'Values from the last save': 'قيم من آخر حفظ', 'Not updated': 'غير محدّث', 'OK': 'موافق', 'Source': 'المصدر', 'Type': 'النوع', 'Status': 'الحالة', 'Worksheet': 'ورقة عمل',
  'This workbook has no links to other workbooks.': 'لا يحتوي هذا المصنف على ارتباطات بمصنفات أخرى.', 'Location:': 'الموقع:', 'formulas': 'صيغ', 'Source found; values not updated': 'تم العثور على المصدر، والقيم غير محدّثة',
  'Error: Source not found': 'خطأ: لم يتم العثور على المصدر', 'Source not found.': 'لم يتم العثور على المصدر.', 'The values could not be updated.': 'تعذر تحديث القيم.', 'Open the source workbook from the File tab.': 'افتح المصنف المصدر من علامة التبويب «ملف».',
  'Breaking links turns every formula that refers to this workbook into its current value. This cannot be undone with the Edit Links dialog. Continue?': 'يحوّل فصل الارتباطات كل صيغة تشير إلى هذا المصنف إلى قيمتها الحالية، ولا يمكن التراجع عن ذلك من مربع «تحرير الارتباطات». هل تريد المتابعة؟',
  // advanced filter
  'Advanced Filter': 'تصفية متقدمة', 'Action': 'الإجراء', 'Filter the list, in-place': 'تصفية القائمة في مكانها', 'Copy to another location': 'النسخ إلى موقع آخر', 'List range:': 'نطاق القائمة:', 'Criteria range:': 'نطاق المعايير:', 'Copy to:': 'نسخ إلى:',
  'Unique records only': 'السجلات الفريدة فقط', 'of': 'من', 'records found': 'سجلات تمت مطابقتها', 'records copied': 'سجلات تم نسخها',
  'The list range must be on the active sheet and have a header row and at least one row of data.': 'يجب أن يكون نطاق القائمة في الورقة النشطة وأن يحتوي على صف عناوين وصف بيانات واحد على الأقل.',
  'The criteria range must have a header row and at least one row of conditions.': 'يجب أن يحتوي نطاق المعايير على صف عناوين وصف شروط واحد على الأقل.', 'Choose where to copy the results, on the active sheet.': 'اختر مكان نسخ النتائج في الورقة النشطة.',
  // validation
  'Settings': 'الإعدادات', 'Input Message': 'رسالة الإدخال', 'Error Alert': 'تنبيه الخطأ', 'Validation criteria': 'معايير التحقق من الصحة', 'Allow:': 'السماح:', 'Ignore blank': 'تجاهل الفراغ', 'Data:': 'البيانات:', 'In-cell dropdown': 'قائمة منسدلة داخل الخلية',
  'Any value': 'أي قيمة', 'Whole number': 'عدد صحيح', 'Decimal': 'عشري', 'List': 'قائمة', 'Date': 'تاريخ', 'Time': 'الوقت', 'Text length': 'طول النص', 'Custom': 'مخصص',
  'between': 'بين', 'not between': 'ليس بين', 'equal to': 'يساوي', 'not equal to': 'لا يساوي', 'greater than': 'أكبر من', 'less than': 'أصغر من', 'greater than or equal to': 'أكبر من أو يساوي', 'less than or equal to': 'أصغر من أو يساوي',
  'Minimum:': 'الحد الأدنى:', 'Maximum:': 'الحد الأقصى:', 'Value:': 'القيمة:', 'Source:': 'المصدر:', 'Formula:': 'الصيغة:', 'Start date:': 'تاريخ البدء:', 'End date:': 'تاريخ الانتهاء:', 'Start time:': 'وقت البدء:', 'End time:': 'وقت الانتهاء:', 'Time:': 'الوقت:', 'Length:': 'الطول:',
  'Type the items separated by commas, or =$A$1:$A$9 for a range of cells.': 'اكتب العناصر مفصولة بفواصل، أو ‎=$A$1:$A$9 لنطاق من الخلايا.', 'A formula that is TRUE for allowed values, for example =AND(A1>0,A1<100).': 'صيغة نتيجتها TRUE للقيم المسموح بها، مثل ‎=AND(A1>0,A1<100).',
  'Type a date such as 1/1/2026, or = and a cell or formula.': 'اكتب تاريخاً مثل 1/1/2026، أو = متبوعة بخلية أو صيغة.', 'Type a number, or = and a cell or formula.': 'اكتب رقماً، أو = متبوعة بخلية أو صيغة.',
  'Apply these changes to all other cells with the same settings': 'تطبيق هذه التغييرات على كل الخلايا الأخرى ذات الإعدادات نفسها', 'Show input message when cell is selected': 'إظهار رسالة الإدخال عند تحديد الخلية',
  'When cell is selected, show this input message:': 'عند تحديد الخلية، أظهر رسالة الإدخال هذه:', 'Title:': 'العنوان:', 'Input message:': 'رسالة الإدخال:', 'Show error alert after invalid data is entered': 'إظهار تنبيه خطأ بعد إدخال بيانات غير صالحة',
  'When user enters invalid data, show this error alert:': 'عند إدخال بيانات غير صالحة، أظهر تنبيه الخطأ هذا:', 'Style:': 'النمط:', 'Stop': 'إيقاف', 'Warning': 'تحذير', 'Information': 'معلومات', 'Error message:': 'رسالة الخطأ:', 'Clear All': 'مسح الكل',
  'Type the list items or the cells that hold them.': 'اكتب عناصر القائمة أو الخلايا التي تحتويها.', 'Type a formula.': 'اكتب صيغة.', 'Type a value.': 'اكتب قيمة.', 'Type the maximum value.': 'اكتب القيمة القصوى.',
  'The value you entered is not valid. This cell only accepts values that match its data validation rule.': 'القيمة التي أدخلتها غير صالحة. تقبل هذه الخلية فقط القيم المطابقة لقاعدة التحقق من الصحة الخاصة بها.',
  'Continue?': 'هل تريد المتابعة؟', 'Retry': 'إعادة المحاولة', 'Yes': 'نعم', 'No': 'لا', 'No invalid data was found.': 'لم يتم العثور على بيانات غير صالحة.',
  // consolidate
  'Function:': 'الدالة:', 'Reference:': 'المرجع:', 'Add': 'إضافة', 'Delete': 'حذف', 'All references:': 'كل المراجع:', 'Use labels in': 'استخدام التسميات في', 'Top row': 'الصف العلوي', 'Left column': 'العمود الأيسر',
  'Create links to source data': 'إنشاء ارتباطات ببيانات المصدر', 'The results start at the selected cell.': 'تبدأ النتائج من الخلية المحددة.', 'Add at least one reference.': 'أضف مرجعاً واحداً على الأقل.', 'The references hold no data to consolidate.': 'لا تحتوي المراجع على بيانات لدمجها.',
  'Sum': 'المجموع', 'Count': 'العدد', 'Average': 'المتوسط', 'Max': 'الحد الأقصى', 'Min': 'الحد الأدنى', 'Product': 'حاصل الضرب', 'Count Numbers': 'عدد الأرقام', 'StdDev': 'الانحراف المعياري', 'StdDevp': 'الانحراف المعياري للمجتمع', 'Var': 'التباين', 'Varp': 'تباين المجتمع',
  // what-if
  'Goal Seek': 'الاستهداف', 'Set cell:': 'تعيين الخلية:', 'To value:': 'إلى القيمة:', 'By changing cell:': 'بتغيير الخلية:', 'Goal seeking…': 'جارٍ الاستهداف…', 'Goal Seek Status': 'حالة الاستهداف', 'Goal Seeking with Cell': 'الاستهداف باستخدام الخلية',
  'found a solution.': 'وجد حلاً.', 'may not have found a solution.': 'ربما لم يجد حلاً.', 'Target value:': 'القيمة الهدف:', 'Current value:': 'القيمة الحالية:',
  'Set cell must be a single cell.': 'يجب أن تكون «تعيين الخلية» خلية واحدة.', 'Set cell must contain a formula.': 'يجب أن تحتوي «تعيين الخلية» على صيغة.', 'To value must be a number.': 'يجب أن تكون القيمة الهدف رقماً.',
  'By changing cell must be a single cell.': 'يجب أن تكون «بتغيير الخلية» خلية واحدة.', 'The cell to change must hold a value, not a formula.': 'يجب أن تحتوي الخلية المراد تغييرها على قيمة وليس صيغة.',
  'Data Table': 'جدول البيانات', 'Row input cell:': 'خلية إدخال الصف:', 'Column input cell:': 'خلية إدخال العمود:', 'Type at least one input cell.': 'اكتب خلية إدخال واحدة على الأقل.',
  'Row input: the values across the top row go into this cell. Column input: the values down the first column go into this cell.': 'إدخال الصف: توضع قيم الصف العلوي في هذه الخلية. إدخال العمود: توضع قيم العمود الأول في هذه الخلية.',
  'Select the whole table first: the formula, the input values and the empty cells for the results.': 'حدد الجدول كله أولاً: الصيغة وقيم الإدخال والخلايا الفارغة للنتائج.',
  'Input cell reference is not valid. It must be one cell on this sheet.': 'مرجع خلية الإدخال غير صالح. يجب أن يكون خلية واحدة في هذه الورقة.', 'The input cells must be outside the table.': 'يجب أن تكون خلايا الإدخال خارج الجدول.',
  'Scenario Manager': 'إدارة السيناريو', 'Show': 'إظهار', 'Edit...': 'تحرير...', 'Summary...': 'ملخص...', 'Scenarios:': 'السيناريوهات:', 'No Scenarios defined. Choose Add to add scenarios.': 'لم يتم تعريف سيناريوهات. اختر «إضافة» لإضافة سيناريوهات.',
  'Add Scenario': 'إضافة سيناريو', 'Edit Scenario': 'تحرير السيناريو', 'Scenario name:': 'اسم السيناريو:', 'Changing cells:': 'الخلايا المتغيرة:', 'Comment:': 'التعليق:', 'Separate several ranges with commas. Up to 32 cells.': 'افصل بين النطاقات بفواصل. حتى 32 خلية.',
  'Created by': 'تم الإنشاء بواسطة', 'Noon Sheets user': 'مستخدم Noon Sheets', 'on': 'في', 'Type a name for the scenario.': 'اكتب اسماً للسيناريو.', 'A scenario with this name already exists.': 'يوجد سيناريو بهذا الاسم بالفعل.',
  'Changing cells must be cells on this sheet, at most 32.': 'يجب أن تكون الخلايا المتغيرة في هذه الورقة، و32 خلية على الأكثر.', 'Scenario Values': 'قيم السيناريو', 'Enter values for each of the changing cells.': 'أدخل قيماً لكل خلية من الخلايا المتغيرة.',
  'Scenario Summary': 'ملخص السيناريو', 'Result cells:': 'خلايا النتائج:', 'The cells whose values the scenarios change, usually formulas.': 'الخلايا التي تتغير قيمها بتغير السيناريو، وتكون عادةً صيغاً.',
  'Result cells must be cells on this sheet, at most 32.': 'يجب أن تكون خلايا النتائج في هذه الورقة، و32 خلية على الأكثر.', 'Current Values:': 'القيم الحالية:', 'Changing Cells:': 'الخلايا المتغيرة:', 'Result Cells:': 'خلايا النتائج:',
  'Notes: Current Values column represents values of changing cells at the time the report was created. Changing cells for each scenario are highlighted in gray.': 'ملاحظات: يمثل عمود «القيم الحالية» قيم الخلايا المتغيرة وقت إنشاء التقرير. الخلايا المتغيرة لكل سيناريو مظللة باللون الرمادي.',
  // outline and subtotal
  'Rows': 'صفوف', 'Columns': 'أعمدة', 'You cannot group more than seven levels.': 'لا يمكن التجميع لأكثر من سبعة مستويات.', 'Cannot ungroup: the selection is not in a group.': 'تعذر فك التجميع: التحديد ليس ضمن مجموعة.',
  'There is no outline to clear.': 'لا يوجد مخطط تفصيلي لمسحه.', 'Cannot create an outline: no formulas that total the rows above them or the columns beside them were found.': 'تعذر إنشاء مخطط تفصيلي: لم يتم العثور على صيغ تجمع الصفوف فوقها أو الأعمدة بجانبها.',
  'Cannot show or hide detail for this selection: it is not in a group.': 'تعذر إظهار التفاصيل أو إخفاؤها لهذا التحديد لأنه ليس ضمن مجموعة.', 'Direction': 'الاتجاه', 'Summary rows below detail': 'صفوف الملخص أسفل التفاصيل',
  'Summary columns to right of detail': 'أعمدة الملخص على يمين التفاصيل', 'Show outline symbols': 'إظهار رموز المخطط التفصيلي', 'Create': 'إنشاء',
  'Remove All': 'إزالة الكل', 'At each change in:': 'عند كل تغيير في:', 'Use function:': 'استخدام الدالة:', 'Add subtotal to:': 'إضافة إجمالي فرعي إلى:', 'Replace current subtotals': 'استبدال الإجماليات الفرعية الحالية', 'Summary below data': 'الملخص أسفل البيانات',
  'Select a cell in a list with a header row and data below it.': 'حدد خلية في قائمة لها صف عناوين وبيانات أسفله.', 'Choose at least one column to add a subtotal to.': 'اختر عموداً واحداً على الأقل لإضافة إجمالي فرعي إليه.',
});
