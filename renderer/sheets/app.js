/* Noon Sheets — application: ribbon commands, dialogs, sheet tabs, clipboard, fill series, filters, charts, printing */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const E = Calc, M = Model, G = Grid, IO = SheetIO;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const AR = () => FW.lang && FW.lang() === 'ar';
  let book = null;
  const sh = () => book.sheet;
  const si = () => book.active;
  const sel = () => G.selRange();
  const active = () => ({ r: sh().sel.r, c: sh().sel.c });
  const refresh = () => { G.relayout(); renderTabs(); updateRibbon(); updateStatus(); renderObjects(); Suite.markDirty(); };
  const change = (label, fn, scope) => { const r = book.change(t(label), fn, scope); refresh(); return r; };
  const styleOf = (r, c) => { const cell = sh().get(r, c); return (cell && cell.s) || {}; };
  const curStyle = () => styleOf(sh().sel.r, sh().sel.c);
  const applyStyle = (label, patch) => { const r = change(label, () => { book.setStyle(sh(), sel(), patch); if (patch && typeof patch === 'object' && patch.nf) widenForNumbers(); }); G.relayout(); return r; };
  // like Excel, columns grow when a number format makes the numbers wider than the column
  function widenForNumbers() {
    const s = sh(); const g = sel(); const u = s.used(); const cv = document.createElement('canvas').getContext('2d');
    for (let c = g.c1; c <= Math.min(g.c2, u.c2); c++) {
      let need = 0;
      for (let r = g.r1; r <= Math.min(g.r2, u.r2); r++) { const cell = s.get(r, c); if (!cell) continue; const d = G.display(si(), r, c, cell); if (!d || !d.isNum) continue; cv.font = G.cellFont(cell.s || {}, 1); need = Math.max(need, cv.measureText(d.text).width + 10); }
      if (need > s.colWidth(c)) s.colW.set(c, Math.ceil(need));
    }
  }
  const toggleStyle = (k, label) => { const on = !curStyle()[k]; applyStyle(label, { [k]: on || null }); };

  // ================================================================ document lifecycle (Suite hooks)
  function setBook(b) {
    book = b; G.setBook(b);
    book.listeners.add(() => {});
    E.dateOrder = FW.settings.dateOrder || 'dmy';
    E.monthStyle = FW.settings.monthNames || 'arabic';
    renderTabs(); renderObjects(); updateRibbon(); updateStatus();
    G.focus();
  }
  function newBook() {
    const n = Math.max(1, +FW.settings.sheetsNew || 1);
    const b = M.Book.blank(n);
    const dir = FW.settings.newSheetDir || 'auto';
    for (const s of b.sheets) { s.rtl = dir === 'rtl' || (dir === 'auto' && AR()); if (FW.settings.defFont && FW.settings.defFont !== 'Calibri') s.defFont = FW.settings.defFont; }
    if (AR()) b.sheets.forEach((s, i) => { s.name = 'ورقة' + (i + 1); });
    return b;
  }

  // ================================================================ ribbon state
  const nfSelect = $('#nf-select');
  const NF = () => [
    ['General', 'General'], ['0.00', 'Number'], [AR() ? '#,##0 "د.ع"' : '$#,##0.00', 'Currency'], ['_-* #,##0.00_-;-* #,##0.00_-;_-* "-"??_-;_-@_-', 'Accounting'],
    ['dd/mm/yyyy', 'Short Date'], [AR() ? '[$-ar-IQ]dddd، d mmmm yyyy' : 'dddd, mmmm d, yyyy', 'Long Date'], ['h:mm:ss AM/PM', 'Time'], ['0.00%', 'Percentage'], ['# ?/?', 'Fraction'], ['0.00E+00', 'Scientific'], ['@', 'Text'],
  ];
  function fillNfSelect() { nfSelect.innerHTML = NF().map(([code, l]) => `<option value="${esc(code)}">${esc(t(l))}</option>`).join('') + `<option value="__more">${esc(t('More Number Formats...'))}</option>`; }
  nfSelect.addEventListener('mousedown', (e) => e.stopPropagation());
  nfSelect.addEventListener('change', () => { const v = nfSelect.value; if (v === '__more') { window.SheetsApp.formatCells('number'); updateRibbon(); return; } applyStyle('Number Format', { nf: v === 'General' ? null : v }); G.focus(); });
  function updateRibbon() {
    if (!book) return;
    const st = curStyle(), s = sh();
    $$('#ribbon [data-state]').forEach(b => {
      const k = b.dataset.state;
      const on = k === 'rtl' ? s.rtl : k === 'filter' ? !!s.filter : k === 'showFormulas' ? !!G.showFormulas : k === 'stacked' ? !!(selObj && selObj.stacked) : !!st[k];
      b.classList.toggle('checked', on);
    });
    $$('#ribbon [data-ha]').forEach(b => b.classList.toggle('checked', (st.ha || '') === b.dataset.ha));
    $$('#ribbon [data-va]').forEach(b => b.classList.toggle('checked', (st.va || 'bottom') === b.dataset.va));
    $$('#ribbon [data-cmd=textRTL]').forEach(b => b.classList.toggle('checked', st.dir === 'rtl'));
    $$('#ribbon [data-cmd=textLTR]').forEach(b => b.classList.toggle('checked', st.dir === 'ltr'));
    if (document.activeElement !== $('#font-name')) $('#font-name').value = st.font || s.defFont || 'Calibri';
    if (document.activeElement !== $('#font-size')) $('#font-size').value = st.sz || 11;
    const nf = st.nf || 'General'; const opt = Array.from(nfSelect.options).find(o => o.value === nf);
    if (opt) nfSelect.value = nf; else { let o = nfSelect.querySelector('option[data-custom]'); if (!o) { o = document.createElement('option'); o.dataset.custom = '1'; nfSelect.insertBefore(o, nfSelect.lastChild); } o.value = nf; o.textContent = E.isDateFormat(nf) ? t('Date') : t('Custom'); nfSelect.value = nf; }
    $('#pl-grid-view').checked = s.grid; $('#v-grid').checked = s.grid; $('#pl-head-view').checked = s.headings; $('#v-head').checked = s.headings;
    $('#pl-grid-print').checked = !!s.print.gridlines; $('#pl-head-print').checked = !!s.print.headings; $('#fit-select').value = s.print.fit || 'none';
    $('#sb-zoom').textContent = Suite.digits(Math.round(s.zoom * 100) + '%', AR()); $('#zoom-slider').value = Math.round(s.zoom * 100);
  }
  G.onSelect = () => { updateRibbon(); updateStatus(); if (selObj) selectObject(null); showValidationButton(); };
  G.onZoom = () => { updateRibbon(); renderObjects(); };
  G.onMode = (m) => { $('#sb-mode').textContent = t(m); };
  G.onSwitchSheet = (d) => switchSheet(FW.clamp(book.active + d, 0, book.sheets.length - 1));
  // font name / size combos
  const fontIn = $('#font-name'), sizeIn = $('#font-size');
  fontIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyStyle('Font', { font: fontIn.value.trim() || null }); G.focus(); } if (e.key === 'Escape') { updateRibbon(); G.focus(); } });
  sizeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const v = parseFloat(FW.fromHindi(sizeIn.value)); if (v > 0 && v < 410) applyStyle('Font Size', { sz: v === 11 ? null : v }); G.focus(); } if (e.key === 'Escape') { updateRibbon(); G.focus(); } });

  // ================================================================ status bar
  function updateStatus() {
    if (!book) return;
    const g = sel(), s = sh();
    let n = 0, cnt = 0, sum = 0, min = Infinity, max = -Infinity;
    if (!(g.r1 === g.r2 && g.c1 === g.c2)) {
      const u = s.used(); const r2 = Math.min(g.r2, u.r2), c2 = Math.min(g.c2, u.c2);
      for (let r = g.r1; r <= r2; r++) { if (s.hiddenR.has(r)) continue; for (let c = g.c1; c <= c2; c++) { const v = book.value(si(), r, c); if (v == null || v === '') continue; cnt++; if (typeof v === 'number') { n++; sum += v; min = Math.min(min, v); max = Math.max(max, v); } } }
    }
    const D = (x) => Suite.digits(typeof x === 'number' ? E.generalNumber(+x.toPrecision(12)) : x, AR() || s.rtl);
    $('#sb-stats').textContent = cnt > 1 ? (n ? `${t('Average')}: ${D(sum / n)}    ${t('Count')}: ${D(cnt)}    ${t('Sum')}: ${D(sum)}` : `${t('Count')}: ${D(cnt)}`) : '';
  }
  $('#zoom-slider').addEventListener('input', (e) => G.setZoom(+e.target.value / 100));

  // ================================================================ sheet tabs
  const tabsEl = $('#sheet-tabs');
  function renderTabs() {
    if (!book) return;
    tabsEl.innerHTML = book.sheets.map((s, i) => s.hidden ? '' : `<button class="sh-tab${i === book.active ? ' active' : ''}" data-i="${i}" draggable="true" dir="auto">${esc(s.name)}${s.tabColor ? `<span class="tc" style="background:${s.tabColor}"></span>` : ''}</button>`).join('');
    const a = tabsEl.querySelector('.active'); if (a) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function switchSheet(i) {
    if (i === book.active || !book.sheets[i]) return;
    if (G.editing && !(G.pointing)) { if (!G.commitEdit(null)) return; }
    if (G.editing && G.pointing) G.editSheet = G.editSheet || book.sheet;
    book.active = i; G.loadSheetView(); renderTabs(); renderObjects(); updateRibbon(); updateStatus();
  }
  tabsEl.addEventListener('click', (e) => { const b = e.target.closest('.sh-tab'); if (b && !b.querySelector('input')) switchSheet(+b.dataset.i); });
  tabsEl.addEventListener('dblclick', (e) => { const b = e.target.closest('.sh-tab'); if (b) renameSheet(+b.dataset.i); });
  tabsEl.addEventListener('contextmenu', (e) => { const b = e.target.closest('.sh-tab'); if (!b) return; e.preventDefault(); switchSheet(+b.dataset.i); FW.openMenu(null, tabMenu(), { at: { x: e.clientX, y: e.clientY } }); });
  let dragTab = null;
  tabsEl.addEventListener('dragstart', (e) => { const b = e.target.closest('.sh-tab'); dragTab = b ? +b.dataset.i : null; e.dataTransfer.effectAllowed = 'move'; });
  tabsEl.addEventListener('dragover', (e) => { if (dragTab == null) return; e.preventDefault(); $$('.sh-tab', tabsEl).forEach(x => x.classList.toggle('drag-over', x === e.target.closest('.sh-tab'))); });
  tabsEl.addEventListener('drop', (e) => { e.preventDefault(); const b = e.target.closest('.sh-tab'); if (dragTab == null || !b) return; const to = +b.dataset.i, from = dragTab; dragTab = null; if (to === from) { renderTabs(); return; } change('Move Sheet', () => { const [s] = book.sheets.splice(from, 1); book.sheets.splice(to, 0, s); book.active = to; }, 'book'); G.loadSheetView(); });
  function tabMenu() {
    return [
      { label: t('Insert Sheet'), icon: 'insertSheet', action: () => addSheet() },
      { label: t('Delete'), icon: 'deleteCells', action: () => deleteSheet(), disabled: book.sheets.filter(s => !s.hidden).length < 2 },
      { label: t('Rename'), action: () => renameSheet(book.active) },
      { label: t('Duplicate Sheet'), icon: 'copy', action: () => duplicateSheet() },
      { label: t('Move Left'), action: () => moveSheet(-1), disabled: book.active === 0 },
      { label: t('Move Right'), action: () => moveSheet(1), disabled: book.active === book.sheets.length - 1 },
      { sep: true },
      { label: t('Tab Color'), icon: 'tabColor', sub: () => [{ element: FW.palette({ onPick: (c) => change('Tab Color', () => { sh().tabColor = c ? '#' + c : null; }), none: t('No Color') }) }] },
      { label: t('Sheet Right-to-Left'), checked: sh().rtl, action: () => Suite.run('sheetRTL') },
      { sep: true },
      { label: t('Hide'), action: () => { if (book.sheets.filter(s => !s.hidden).length < 2) return; change('Hide Sheet', () => { sh().hidden = true; book.active = book.sheets.findIndex(s => !s.hidden); }, 'book'); G.loadSheetView(); } },
      { label: t('Unhide...'), disabled: !book.sheets.some(s => s.hidden), action: unhideSheet },
    ];
  }
  function addSheet() { change('Insert Sheet', () => { const s = book.addSheet(book.active + 1); s.rtl = (FW.settings.newSheetDir || 'auto') === 'rtl' || ((FW.settings.newSheetDir || 'auto') === 'auto' && (AR() || sh().rtl)); book.active = book.active + 1; }, 'book'); G.loadSheetView(); }
  async function deleteSheet() {
    if (book.sheets.filter(s => !s.hidden).length < 2) return;
    const s = sh();
    if (s.cells.size && !(await FW.confirm(esc(t('The selected sheet will be permanently deleted. Do you want to continue?')), t('Noon Sheets'), t('Delete'), t('Cancel')))) return;
    change('Delete Sheet', () => {
      const name = s.name; book.sheets.splice(book.active, 1); book.active = Math.min(book.active, book.sheets.length - 1);
      for (const o of book.sheets) for (const [k, cell] of o.cells) if (cell.f && cell.f.includes(name)) { try { const nf = E.tokenize(cell.f).map(tk => ((tk.type === 'ref' || tk.type === 'range') && tk.sheet === name ? '#REF!' : tk.text)).join(''); if (nf !== cell.f) o.cells.set(k, { ...cell, f: nf, ast: null }); } catch {} }
    }, 'book');
    G.loadSheetView();
  }
  function renameSheet(i) {
    const b = tabsEl.querySelector(`.sh-tab[data-i="${i}"]`); if (!b) return;
    const s = book.sheets[i];
    b.innerHTML = `<input value="${esc(s.name)}" dir="auto" maxlength="31">`;
    const inp = b.querySelector('input'); inp.focus(); inp.select();
    let done = false;
    const finish = (ok) => {
      if (done) return; done = true;
      const v = inp.value.trim();
      if (ok && v && v !== s.name) {
        if (/[\\/?*[\]:]/.test(v)) { FW.alert(esc(t('A sheet name cannot contain these characters: \\ / ? * [ ] :')), t('Noon Sheets')); renderTabs(); return; }
        if (book.sheets.some((o, j) => j !== i && o.name.toLowerCase() === v.toLowerCase())) { FW.alert(esc(t('That name is already taken. Try a different one.')), t('Noon Sheets')); renderTabs(); return; }
        change('Rename Sheet', () => book.renameSheet(s, v), 'book');
      } else renderTabs();
      G.focus();
    };
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
    inp.addEventListener('blur', () => finish(true));
  }
  function duplicateSheet() {
    change('Duplicate Sheet', () => {
      const s = sh(); const copy = new M.Sheet(s.name); const snap = book.snapSheet(s); snap.sheet = copy; book.restoreSheet(snap);
      copy.cells = new Map(s.cells); copy.charts = JSON.parse(JSON.stringify(s.charts)).map(c => ({ ...c, id: FW.uid() })); copy.images = s.images.map(x => ({ ...x, id: FW.uid() }));
      let n = 2; while (book.sheetIndex(`${s.name} (${n})`) >= 0) n++; copy.name = `${s.name} (${n})`;
      copy.defW = s.defW; copy.defH = s.defH; copy.zoom = s.zoom;
      book.sheets.splice(book.active + 1, 0, copy); book.active++;
    }, 'book');
    G.loadSheetView();
  }
  function moveSheet(d) { const to = book.active + d; if (to < 0 || to >= book.sheets.length) return; change('Move Sheet', () => { const [s] = book.sheets.splice(book.active, 1); book.sheets.splice(to, 0, s); book.active = to; }, 'book'); }
  async function unhideSheet() {
    const hidden = book.sheets.map((s, i) => [s, i]).filter(([s]) => s.hidden);
    const r = await FW.dialog({ title: t('Unhide'), width: 300, body: `<label>${esc(t('Unhide sheet:'))}</label><select id="uh" size="6" style="width:100%">${hidden.map(([s, i]) => `<option value="${i}">${esc(s.name)}</option>`).join('')}</select>`, onInit: (d) => { d.querySelector('#uh').selectedIndex = 0; } });
    if (r.value !== 'ok') return; const i = +r.el.querySelector('#uh').value;
    change('Unhide Sheet', () => { book.sheets[i].hidden = false; book.active = i; }, 'book'); G.loadSheetView();
  }

  // ================================================================ clipboard
  G.clip = null;
  function selectionText(g) {
    const s = sh(); const rows = [];
    for (let r = g.r1; r <= g.r2; r++) { if (s.hiddenR.has(r)) continue; const row = []; for (let c = g.c1; c <= g.c2; c++) { const d = G.display(si(), r, c); let txt = d ? d.text : ''; if (/[\t\n"]/.test(txt)) txt = '"' + txt.replace(/"/g, '""') + '"'; row.push(txt); } rows.push(row.join('\t')); }
    return rows.join('\r\n') + '\r\n';
  }
  function selectionHTML(g) {
    const s = sh(); let h = `<table ${s.rtl ? 'dir="rtl"' : ''} style="border-collapse:collapse">`;
    for (let r = g.r1; r <= g.r2; r++) {
      if (s.hiddenR.has(r)) continue; h += '<tr>';
      for (let c = g.c1; c <= g.c2; c++) {
        const cell = s.get(r, c), st = (cell && cell.s) || {}, d = G.display(si(), r, c);
        const css = [st.b ? 'font-weight:bold' : '', st.i ? 'font-style:italic' : '', st.color ? 'color:' + st.color : '', st.fill ? 'background:' + st.fill : '', st.font ? `font-family:'${st.font}'` : '', st.sz ? `font-size:${st.sz}pt` : '', st.ha ? 'text-align:' + st.ha : ''].filter(Boolean).join(';');
        h += `<td${css ? ` style="${css}"` : ''}${d && d.rtl ? ' dir="rtl"' : ''}>${d ? esc(d.text) : ''}</td>`;
      }
      h += '</tr>';
    }
    return h + '</table>';
  }
  function doCopy(e, cut) {
    if (G.editing || document.activeElement !== $('#grid-input')) return;
    if (selObj) { e.preventDefault(); G.objClip = JSON.parse(JSON.stringify(selObj)); if (cut) deleteObject(); return; }
    const g = sel(); const s = sh();
    const cells = []; for (let r = g.r1; r <= g.r2; r++) { const row = []; for (let c = g.c1; c <= g.c2; c++) row.push(s.get(r, c) || null); cells.push(row); }
    const text = selectionText(g);
    G.clip = { sheet: s, g, cells, text, cut, merges: s.merges.filter(m => m.r1 >= g.r1 && m.r2 <= g.r2 && m.c1 >= g.c1 && m.c2 <= g.c2), rowH: [], colW: [] };
    G.marching = { sheet: s, g };
    e.clipboardData.setData('text/plain', text);
    e.clipboardData.setData('text/html', selectionHTML(g));
    e.preventDefault(); G.draw();
  }
  document.addEventListener('copy', (e) => doCopy(e, false));
  document.addEventListener('cut', (e) => doCopy(e, true));
  document.addEventListener('paste', (e) => {
    if (G.editing || document.activeElement !== $('#grid-input')) return;
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain'), html = e.clipboardData.getData('text/html');
    const files = Array.from(e.clipboardData.files || []).filter(f => /^image\//.test(f.type));
    if (files.length && !text) { const fr = new FileReader(); fr.onload = () => addImage(fr.result); fr.readAsDataURL(files[0]); return; }
    pasteData(text, html, 'all');
  });
  function pasteData(text, html, mode) {
    if (G.objClip && (!text || text === G.objClipText)) { const o = { ...JSON.parse(JSON.stringify(G.objClip)), id: FW.uid(), x: G.objClip.x + 20, y: G.objClip.y + 20 }; change('Paste', () => { (o.src ? sh().images : sh().charts).push(o); }); selectObject(o.id); return; }
    const clip = G.clip;
    if (clip && (!text || norm(text) === norm(clip.text))) { pasteInternal(clip, mode); return; }
    // external data: an HTML table (from Noon Writer, Word or a web page) or tab-separated text
    let rows = null;
    if (html && /<table/i.test(html)) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const tb = doc.querySelector('table');
      if (tb) rows = Array.from(tb.rows).map(tr => Array.from(tr.cells).map(td => ({ text: td.innerText.replace(/ /g, ' ').trim(), b: /bold|[6-9]00/.test(td.style.fontWeight || '') || !!td.querySelector('b,strong') || td.tagName === 'TH', span: td.colSpan || 1 })));
    }
    if (!rows) {
      if (!text) return;
      rows = parseTSV(text).map(r => r.map(x => ({ text: x })));
    }
    const a = active(); const s = sh();
    change('Paste', () => {
      rows.forEach((row, i) => { let c = a.c; row.forEach((cell) => { if (mode !== 'formats') { book.input(s, a.r + i, c, cell.text); if (cell.b) book.setStyle(s, { r1: a.r + i, c1: c, r2: a.r + i, c2: c }, { b: true }); } c += cell.span || 1; }); });
    });
    G.select(a.r, a.c, a.r + rows.length - 1, a.c + Math.max(...rows.map(r => r.reduce((n, x) => n + (x.span || 1), 0))) - 1);
  }
  const norm = (s) => String(s || '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
  function parseTSV(text) {
    const rows = []; let row = [], cur = '', q = false;
    text = text.replace(/\r\n/g, '\n').replace(/\n$/, '');
    for (let i = 0; i < text.length; i++) { const ch = text[i]; if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; } if (ch === '"' && cur === '') { q = true; continue; } if (ch === '\t') { row.push(cur); cur = ''; continue; } if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; continue; } cur += ch; }
    row.push(cur); rows.push(row); return rows;
  }
  function pasteInternal(clip, mode) {
    const s = sh(); const tg = sel(); const h = clip.g.r2 - clip.g.r1 + 1, w = clip.g.c2 - clip.g.c1 + 1;
    const transpose = mode === 'transpose';
    const H = transpose ? w : h, W = transpose ? h : w;
    // repeat the copied block over a larger selection when it fits a whole number of times
    const reps = (tg.r2 - tg.r1 + 1) % H === 0 && (tg.c2 - tg.c1 + 1) % W === 0 && !(tg.r1 === tg.r2 && tg.c1 === tg.c2) ? [(tg.r2 - tg.r1 + 1) / H, (tg.c2 - tg.c1 + 1) / W] : [1, 1];
    const r0 = tg.r1, c0 = tg.c1;
    change(clip.cut ? 'Cut' : 'Paste', () => {
      if (clip.cut) { const src = clip.sheet; for (let r = clip.g.r1; r <= clip.g.r2; r++) for (let c = clip.g.c1; c <= clip.g.c2; c++) src.set(r, c, null); src.merges = src.merges.filter(m => !clip.merges.includes(m)); }
      for (let a = 0; a < reps[0]; a++) for (let b = 0; b < reps[1]; b++) {
        for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
          const cell = clip.cells[i][j];
          const tr = r0 + a * H + (transpose ? j : i), tc = c0 + b * W + (transpose ? i : j);
          const old = s.get(tr, tc) || {};
          if (!cell) { if (mode === 'all' || mode === 'transpose') s.set(tr, tc, null); continue; }
          const dr = tr - (clip.g.r1 + i), dc = tc - (clip.g.c1 + j);
          let nc;
          if (mode === 'values') { const v = clip.cut ? cell.v : book.valueAt(book.sheets.indexOf(clip.sheet), clip.g.r1 + i, clip.g.c1 + j); nc = { v: E.isErr(v) ? v : v, s: old.s }; if (cell.s && cell.s.nf) nc.s = M.mergeStyle(old.s, { nf: cell.s.nf }); }
          else if (mode === 'formats') nc = { v: old.v, f: old.f, s: cell.s };
          else if (mode === 'formulas') nc = { v: cell.v, f: cell.f ? (clip.cut ? cell.f : E.shiftFormula(cell.f, dr, dc)) : undefined, s: old.s };
          else nc = { ...cell, f: cell.f ? (clip.cut ? cell.f : E.shiftFormula(cell.f, dr, dc)) : undefined, ast: null };
          if (nc.f === undefined) delete nc.f;
          s.set(tr, tc, nc);
        }
        if (mode === 'all') for (const m of clip.merges) { const nm = { r1: m.r1 - clip.g.r1 + r0 + a * H, c1: m.c1 - clip.g.c1 + c0 + b * W, r2: m.r2 - clip.g.r1 + r0 + a * H, c2: m.c2 - clip.g.c1 + c0 + b * W }; s.merges = s.merges.filter(x => x.r2 < nm.r1 || x.r1 > nm.r2 || x.c2 < nm.c1 || x.c1 > nm.c2); s.merges.push(nm); }
      }
      s.invalidate();
    }, clip.sheet !== s ? 'book' : undefined);
    G.select(r0, c0, r0 + H * reps[0] - 1, c0 + W * reps[1] - 1);
    if (clip.cut) { G.clip = null; G.marching = null; }
  }
  async function pasteFromSystem(mode) {
    if (!host.isWeb && host.nativeEdit && mode === 'all') { G.focus(); host.nativeEdit('paste'); return; }
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch {}
    if (!text && G.clip) text = G.clip.text;
    pasteData(text, '', mode);
  }

  // ================================================================ fill series
  const LISTS = [
    ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    E.MONTHS_AR.arabic, E.MONTHS_AR.english, E.MONTHS_AR.french,
    ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
    ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'],
  ];
  function seriesFor(seq, n, ctrl) {
    // seq: [{cell}] source cells in fill order; returns function(i) → cell for position i (0-based after the source)
    const vals = seq.map(x => (x ? x.cell : null));
    const len = vals.length;
    const nums = vals.every(c => c && !c.f && typeof c.v === 'number');
    if (nums && (len > 1 || ctrl || (vals[0].s && E.isDateFormat(vals[0].s.nf)))) {
      const step = len > 1 ? (vals[len - 1].v - vals[0].v) / (len - 1) : 1;
      return (i) => ({ ...vals[i % len], v: +(vals[len - 1].v + step * (i + 1)).toPrecision(15) });
    }
    // text with a number at the end: Item 1, Item 2 …
    const tm = vals.map(c => (c && !c.f && typeof c.v === 'string' ? /^(.*?)(\d+)(\D*)$/.exec(c.v) : null));
    if (tm.every(Boolean) && tm.every(m => m[1] === tm[0][1] && m[3] === tm[0][3])) {
      const ns = tm.map(m => +m[2]); const step = len > 1 ? (ns[len - 1] - ns[0]) / (len - 1) : 1;
      return (i) => ({ ...vals[i % len], v: tm[0][1] + String(Math.round(ns[len - 1] + step * (i + 1))).padStart(tm[len - 1][2].length, '0') + tm[0][3] });
    }
    for (const L of LISTS) {
      const idx = vals.map(c => (c && typeof c.v === 'string' ? L.findIndex(x => x.toLowerCase() === c.v.trim().toLowerCase()) : -1));
      if (idx.every(k => k >= 0)) { const step = len > 1 ? idx[len - 1] - idx[len - 2] || 1 : 1; return (i) => ({ ...vals[i % len], v: L[(((idx[len - 1] + step * (i + 1)) % L.length) + L.length) % L.length] }); }
    }
    return null;
  }
  function doFill(src, target, ctrl) {
    const s = sh(); const dir = target.dir;
    change('Fill', () => {
      const vert = dir === 'down' || dir === 'up';
      const lines = vert ? range(src.c1, src.c2) : range(src.r1, src.r2);
      for (const ln of lines) {
        const seqIdx = vert ? range(src.r1, src.r2) : range(src.c1, src.c2);
        const ordered = dir === 'up' || dir === 'left' ? seqIdx.slice().reverse() : seqIdx;
        const seq = ordered.map(k => ({ k, cell: vert ? s.get(k, ln) : s.get(ln, k) }));
        const n = vert ? (dir === 'down' ? target.r2 - src.r2 : src.r1 - target.r1) : (dir === 'right' ? target.c2 - src.c2 : src.c1 - target.c1);
        const ser = seq.every(x => x.cell) ? seriesFor(seq, n, ctrl) : null;
        for (let i = 0; i < n; i++) {
          const pos = dir === 'down' || dir === 'right' ? (vert ? src.r2 : src.c2) + 1 + i : (vert ? src.r1 : src.c1) - 1 - i;
          const from = seq[i % seq.length];
          let nc;
          if (ser) nc = ser(i);
          else if (from.cell && from.cell.f) { const d = pos - from.k; nc = { ...from.cell, f: E.shiftFormula(from.cell.f, vert ? d : 0, vert ? 0 : d), ast: null }; }
          else nc = from.cell ? { ...from.cell } : null;
          if (vert) s.set(pos, ln, nc); else s.set(ln, pos, nc);
        }
      }
    });
    G.select(target.r1, target.c1, target.r2, target.c2, false);
    sh().sel.r = src.r1; sh().sel.c = src.c1;
  }
  const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
  G.onFill = doFill;
  G.onFillDouble = () => {
    const s = sh(); const g = sel(); const u = s.used();
    const nb = g.c1 > 0 ? g.c1 - 1 : g.c2 + 1;
    let end = g.r2; while (end + 1 <= u.r2 && s.get(end + 1, nb) && (s.get(end + 1, nb).v != null || s.get(end + 1, nb).f)) end++;
    if (end > g.r2) doFill(g, { ...g, r2: end, dir: 'down' }, false);
  };
  G.onMove = (src, to, copy) => {
    const s = sh();
    change(copy ? 'Copy Cells' : 'Move Cells', () => {
      const cells = []; for (let r = src.r1; r <= src.r2; r++) for (let c = src.c1; c <= src.c2; c++) cells.push([r, c, s.get(r, c)]);
      if (!copy) for (const [r, c] of cells) s.set(r, c, null);
      for (const [r, c, cell] of cells) s.set(r - src.r1 + to.r1, c - src.c1 + to.c1, cell ? (copy && cell.f ? { ...cell, f: E.shiftFormula(cell.f, to.r1 - src.r1, to.c1 - src.c1), ast: null } : cell) : null);
      if (!copy) s.merges = s.merges.map(m => (m.r1 >= src.r1 && m.r2 <= src.r2 && m.c1 >= src.c1 && m.c2 <= src.c2 ? { r1: m.r1 - src.r1 + to.r1, r2: m.r2 - src.r1 + to.r1, c1: m.c1 - src.c1 + to.c1, c2: m.c2 - src.c1 + to.c1 } : m));
    });
    G.select(to.r1, to.c1, to.r2, to.c2);
  };
  function fillDir(dir) {
    const g = sel();
    if (dir === 'down' && g.r2 > g.r1) doFill({ ...g, r2: g.r1 }, { ...g, dir: 'down' }, false);
    else if (dir === 'right' && g.c2 > g.c1) doFill({ ...g, c2: g.c1 }, { ...g, dir: 'right' }, false);
    else if (dir === 'up' && g.r2 > g.r1) doFill({ ...g, r1: g.r2 }, { ...g, dir: 'up' }, false);
    else if (dir === 'left' && g.c2 > g.c1) doFill({ ...g, c1: g.c2 }, { ...g, dir: 'left' }, false);
    else if (dir === 'down' && g.r1 > 0) { const s = sh(); change('Fill Down', () => { for (let c = g.c1; c <= g.c2; c++) { const cell = s.get(g.r1 - 1, c); s.set(g.r1, c, cell && cell.f ? { ...cell, f: E.shiftFormula(cell.f, 1, 0), ast: null } : cell); } }); }
    else if (dir === 'right' && g.c1 > 0) { const s = sh(); change('Fill Right', () => { for (let r = g.r1; r <= g.r2; r++) { const cell = s.get(r, g.c1 - 1); s.set(r, g.c1, cell && cell.f ? { ...cell, f: E.shiftFormula(cell.f, 0, 1), ast: null } : cell); } }); }
  }

  // ================================================================ current region, sorting, filtering
  function currentRegion(r, c) {
    const s = sh(); const filled = (rr, cc) => { if (rr < 0 || cc < 0) return false; const x = s.get(rr, cc); return !!(x && (x.v != null || x.f)); };
    let g = { r1: r, c1: c, r2: r, c2: c }, grown = true;
    while (grown) {
      grown = false;
      const tryGrow = (side) => { const ng = { ...g }; if (side === 'up') ng.r1--; if (side === 'down') ng.r2++; if (side === 'left') ng.c1--; if (side === 'right') ng.c2++; if (ng.r1 < 0 || ng.c1 < 0) return; const lineR = side === 'up' ? ng.r1 : side === 'down' ? ng.r2 : null, lineC = side === 'left' ? ng.c1 : side === 'right' ? ng.c2 : null; let any = false; if (lineR != null) { for (let cc = ng.c1 - 1; cc <= ng.c2 + 1; cc++) if (filled(lineR, cc)) { any = true; break; } } else { for (let rr = ng.r1 - 1; rr <= ng.r2 + 1; rr++) if (filled(rr, lineC)) { any = true; break; } } if (any) { g = ng; grown = true; } };
      tryGrow('up'); tryGrow('down'); tryGrow('left'); tryGrow('right');
      if (g.r2 - g.r1 > 100000) break;
    }
    return g;
  }
  function dataRange() { const g = sel(); if (g.r1 === g.r2 && g.c1 === g.c2) return currentRegion(g.r1, g.c1); const u = sh().used(); return { ...g, r2: Math.min(g.r2, u.r2), c2: Math.min(g.c2, u.c2) }; }
  function guessHeader(g) {
    if (g.r2 === g.r1) return false;
    if (sh().filter && sh().filter.g.r1 === g.r1) return true;
    let headText = 0, below = 0;
    for (let c = g.c1; c <= g.c2; c++) { const a = book.value(si(), g.r1, c), b = book.value(si(), g.r1 + 1, c); if (typeof a === 'string') headText++; if (typeof b === 'number' || (sh().get(g.r1, c) && sh().get(g.r1, c).s && sh().get(g.r1, c).s.b)) below++; }
    return headText === g.c2 - g.c1 + 1 && below > 0;
  }
  function sortQuick(asc) {
    const g = dataRange(); const head = guessHeader(g); const c = FW.clamp(sh().sel.c, g.c1, g.c2);
    change('Sort', () => book.sortRange(sh(), g, [{ c, asc }], head));
    if (sh().filter) reapplyFilter();
  }
  async function sortDialog() {
    const g = dataRange(); let head = guessHeader(g);
    const colName = (c) => (head ? String(book.value(si(), g.r1, c) ?? '') || t('Column') + ' ' + E.colName(c) : t('Column') + ' ' + E.colName(c));
    const opts = () => range(g.c1, g.c2).map(c => `<option value="${c}">${esc(colName(c))}</option>`).join('');
    const row = (i) => `<div class="fld-row sort-row"><label>${esc(t(i ? 'Then by' : 'Sort by'))}</label><select class="sk-col">${i ? `<option value="-1">${esc(t('(none)'))}</option>` : ''}${opts()}</select><select class="sk-ord"><option value="1">${esc(t('A to Z / Smallest to Largest'))}</option><option value="0">${esc(t('Z to A / Largest to Smallest'))}</option></select></div>`;
    const r = await FW.dialog({ title: t('Sort'), width: 520, body: `<label class="chk"><input type="checkbox" id="sd-head"${head ? ' checked' : ''}> ${esc(t('My data has headers'))}</label><div id="sd-rows">${row(0)}${row(1)}${row(2)}</div>`, onInit: (d) => { d.querySelector('.sk-col').value = FW.clamp(sh().sel.c, g.c1, g.c2); d.querySelector('#sd-head').onchange = (e) => { head = e.target.checked; d.querySelectorAll('.sk-col').forEach((s2, i) => { const v = s2.value; s2.innerHTML = (i ? `<option value="-1">${esc(t('(none)'))}</option>` : '') + opts(); s2.value = v; }); }; } });
    if (r.value !== 'ok') return;
    const keys = Array.from(r.el.querySelectorAll('.sort-row')).map(x => ({ c: +x.querySelector('.sk-col').value, asc: x.querySelector('.sk-ord').value === '1' })).filter(k => k.c >= 0);
    change('Sort', () => book.sortRange(sh(), g, keys, r.el.querySelector('#sd-head').checked));
    if (sh().filter) reapplyFilter();
  }
  function toggleFilter() {
    const s = sh();
    if (s.filter) { change('Filter', () => { for (const r of s.filter.hidden || []) s.hiddenR.delete(r); s.filter = null; }); return; }
    const g = dataRange();
    change('Filter', () => { s.filter = { g, crit: {}, hidden: [] }; });
  }
  function reapplyFilter() {
    const s = sh(); const f = s.filter; if (!f) return;
    for (const r of f.hidden || []) s.hiddenR.delete(r);
    f.hidden = [];
    // the filter area grows with data typed directly below it
    const u = s.used(); let end = f.g.r2; while (end < u.r2) { let any = false; for (let c = f.g.c1; c <= f.g.c2; c++) { const x = s.get(end + 1, c); if (x && (x.v != null || x.f)) { any = true; break; } } if (!any) break; end++; } f.g = { ...f.g, r2: end };
    for (let r = f.g.r1 + 1; r <= f.g.r2; r++) {
      let ok = true;
      for (const [c, cr] of Object.entries(f.crit || {})) {
        const d = G.display(si(), r, +c); const txt = d ? d.text : '';
        if (cr.values && !(txt === '' ? cr.blanks : cr.values.includes(txt))) ok = false;
        if (cr.op && !condOk(book.value(si(), r, +c), cr)) ok = false;
        if (!ok) break;
      }
      if (!ok) { s.hiddenR.add(r); f.hidden.push(r); }
    }
    s.invalidate(); G.relayout();
  }
  function condOk(v, cr) {
    const x = cr.v; const num = typeof v === 'number' && !isNaN(+x);
    switch (cr.op) {
      case 'contains': return String(v ?? '').toLowerCase().includes(String(x).toLowerCase());
      case 'notContains': return !String(v ?? '').toLowerCase().includes(String(x).toLowerCase());
      case 'begins': return String(v ?? '').toLowerCase().startsWith(String(x).toLowerCase());
      case 'gt': return num && v > +x; case 'lt': return num && v < +x; case 'eq': return String(v ?? '').toLowerCase() === String(x).toLowerCase();
      case 'top10': return true;
    }
    return true;
  }
  G.onFilterButton = (c, e) => {
    const s = sh(); const f = s.filter;
    const vals = new Map(); let blanks = false;
    for (let r = f.g.r1 + 1; r <= f.g.r2; r++) { const d = G.display(si(), r, c); const txt = d ? d.text : ''; if (txt === '') blanks = true; else if (!vals.has(txt)) vals.set(txt, book.value(si(), r, c)); }
    const list = Array.from(vals.keys()).sort((a, b) => { const va = vals.get(a), vb = vals.get(b); return typeof va === 'number' && typeof vb === 'number' ? va - vb : a.localeCompare(b, AR() ? 'ar' : undefined, { numeric: true }); });
    const cr = (f.crit || {})[c];
    const el = document.createElement('div'); el.className = 'filter-pop';
    el.innerHTML = `<div class="mi" data-a="asc">${FW.icon('sortAsc')}<span>${esc(t('Sort A to Z'))}</span></div><div class="mi" data-a="desc">${FW.icon('sortDesc')}<span>${esc(t('Sort Z to A'))}</span></div><div class="msep"></div>
      <input type="text" class="fp-search" placeholder="${esc(t('Search'))}" style="width:100%" dir="auto">
      <div class="list-box"><label><input type="checkbox" class="fp-all" checked> (${esc(t('Select All'))})</label>${list.map(v => `<label dir="auto"><input type="checkbox" class="fp-v" value="${esc(v)}"${!cr || !cr.values || cr.values.includes(v) ? ' checked' : ''}> ${esc(v)}</label>`).join('')}${blanks ? `<label><input type="checkbox" class="fp-b"${!cr || cr.blanks ? ' checked' : ''}> (${esc(t('Blanks'))})</label>` : ''}</div>
      <div style="display:flex;gap:6px;justify-content:flex-end"><button class="btn default fp-ok">${esc(t('OK'))}</button><button class="btn fp-cancel">${esc(t('Cancel'))}</button></div>`;
    el.addEventListener('mousedown', (ev) => ev.stopPropagation());
    const all = el.querySelector('.fp-all');
    all.onchange = () => el.querySelectorAll('.fp-v, .fp-b').forEach(x => { if (x.closest('label').style.display !== 'none') x.checked = all.checked; });
    el.querySelector('.fp-search').oninput = (ev) => { const q = ev.target.value.toLowerCase(); el.querySelectorAll('.fp-v').forEach(x => { x.closest('label').style.display = !q || x.value.toLowerCase().includes(q) ? '' : 'none'; }); };
    el.querySelector('[data-a=asc]').onclick = () => { FW.closeMenus(); change('Sort', () => book.sortRange(s, f.g, [{ c, asc: true }], true)); reapplyFilter(); };
    el.querySelector('[data-a=desc]').onclick = () => { FW.closeMenus(); change('Sort', () => book.sortRange(s, f.g, [{ c, asc: false }], true)); reapplyFilter(); };
    el.querySelector('.fp-cancel').onclick = () => FW.closeMenus();
    el.querySelector('.fp-ok').onclick = () => {
      const chosen = Array.from(el.querySelectorAll('.fp-v')).filter(x => x.checked && x.closest('label').style.display !== 'none').map(x => x.value);
      const bl = el.querySelector('.fp-b'); const blk = bl ? bl.checked : true;
      FW.closeMenus();
      change('Filter', () => { f.crit = f.crit || {}; if (chosen.length === list.length && blk) delete f.crit[c]; else f.crit[c] = { values: chosen, blanks: blk }; reapplyFilter(); });
    };
    FW.openMenu(null, el, { at: { x: e.clientX, y: e.clientY + 6 } });
    setTimeout(() => el.querySelector('.fp-search').focus(), 0);
  };

  // ================================================================ insert / delete rows, columns, cells
  function insertRows() { const g = sel(); change('Insert Sheet Rows', () => book.shift(sh(), 'row', g.r1, g.r2 - g.r1 + 1), 'book'); }
  function insertCols() { const g = sel(); change('Insert Sheet Columns', () => book.shift(sh(), 'col', g.c1, g.c2 - g.c1 + 1), 'book'); }
  function deleteRows() { const g = sel(); change('Delete Sheet Rows', () => book.shift(sh(), 'row', g.r1, -(Math.min(g.r2, 1048575) - g.r1 + 1)), 'book'); G.select(g.r1, sh().sel.c); }
  function deleteCols() { const g = sel(); change('Delete Sheet Columns', () => book.shift(sh(), 'col', g.c1, -(Math.min(g.c2, 16383) - g.c1 + 1)), 'book'); G.select(sh().sel.r, g.c1); }
  function shiftCells(g, dir) {
    // move cells inside the selected rows/columns only (Insert/Delete Cells)
    const s = sh(); const u = s.extent();
    change(dir.startsWith('ins') ? 'Insert Cells' : 'Delete Cells', () => {
      if (dir === 'insDown' || dir === 'delUp') {
        const n = g.r2 - g.r1 + 1;
        for (let c = g.c1; c <= g.c2; c++) {
          if (dir === 'insDown') for (let r = u.r2; r >= g.r1; r--) { s.set(r + n, c, s.get(r, c)); s.set(r, c, null); }
          else { for (let r = g.r1; r <= u.r2; r++) s.set(r, c, s.get(r + n, c) || null); }
        }
      } else {
        const n = g.c2 - g.c1 + 1;
        for (let r = g.r1; r <= g.r2; r++) {
          if (dir === 'insRight') for (let c = u.c2; c >= g.c1; c--) { s.set(r, c + n, s.get(r, c)); s.set(r, c, null); }
          else { for (let c = g.c1; c <= u.c2; c++) s.set(r, c, s.get(r, c + n) || null); }
        }
      }
    });
  }
  async function cellsDialog(ins) {
    const g = sel();
    const r = await FW.dialog({ title: t(ins ? 'Insert' : 'Delete'), width: 260, body: ['cells1', 'cells2', 'row', 'col'].map((k, i) => `<label class="chk" style="display:block;margin:4px 0"><input type="radio" name="sc" value="${k}"${i === 0 ? ' checked' : ''}> ${esc(t(ins ? ['Shift cells right', 'Shift cells down', 'Entire row', 'Entire column'][i] : ['Shift cells left', 'Shift cells up', 'Entire row', 'Entire column'][i]))}</label>`).join('') });
    if (r.value !== 'ok') return;
    const v = r.el.querySelector('input[name=sc]:checked').value;
    if (v === 'row') (ins ? insertRows : deleteRows)(); else if (v === 'col') (ins ? insertCols : deleteCols)();
    else shiftCells(g, ins ? (v === 'cells1' ? 'insRight' : 'insDown') : (v === 'cells1' ? 'delLeft' : 'delUp'));
  }

  // ================================================================ merge, borders
  function merge(kind) {
    const g = sel(); const s = sh();
    if (kind === 'unmerge' || (kind === 'center' && s.merges.some(m => m.r1 === g.r1 && m.c1 === g.c1 && m.r2 === g.r2 && m.c2 === g.c2))) { change('Unmerge Cells', () => { s.merges = s.merges.filter(m => !(m.r1 >= g.r1 && m.r2 <= g.r2 && m.c1 >= g.c1 && m.c2 <= g.c2)); s.invalidate(); }); return; }
    if (g.r1 === g.r2 && g.c1 === g.c2) return;
    const parts = kind === 'across' ? range(g.r1, g.r2).map(r => ({ r1: r, r2: r, c1: g.c1, c2: g.c2 })) : [g];
    let loses = false; for (const p of parts) for (let r = p.r1; r <= p.r2; r++) for (let c = p.c1; c <= p.c2; c++) if ((r !== p.r1 || c !== p.c1) && s.get(r, c) && (s.get(r, c).v != null || s.get(r, c).f)) loses = true;
    const go = () => change('Merge Cells', () => {
      for (const p of parts) {
        s.merges = s.merges.filter(m => m.r2 < p.r1 || m.r1 > p.r2 || m.c2 < p.c1 || m.c1 > p.c2);
        for (let r = p.r1; r <= p.r2; r++) for (let c = p.c1; c <= p.c2; c++) if (r !== p.r1 || c !== p.c1) { const x = s.get(r, c); if (x) s.set(r, c, x.s ? { s: x.s } : null); }
        if (p.r2 > p.r1 || p.c2 > p.c1) s.merges.push(p);
        if (kind === 'center' || kind === 'across') book.setStyle(s, { r1: p.r1, c1: p.c1, r2: p.r1, c2: p.c1 }, { ha: 'center' });
      }
      s.invalidate();
    });
    if (loses) FW.confirm(esc(t('Merging cells only keeps the upper-left value and discards other values.')), t('Noon Sheets'), t('OK'), t('Cancel')).then(ok => ok && go()); else go();
  }
  let lastBorder = 'bottom';
  function borders(kind, style = 'thin', color = '#000000') {
    lastBorder = kind;
    const g = sel(); const s = sh(); const B = { s: style, c: color };
    change('Borders', () => book.setStyle(s, g, (st, r, c) => {
      const bd = { ...(st.bd || {}) };
      const top = r === g.r1, bot = r === g.r2, lef = c === g.c1, rig = c === g.c2;
      switch (kind) {
        case 'none': return { ...st, bd: null };
        case 'all': bd.t = bd.b = bd.l = bd.r = B; break;
        case 'outside': if (top) bd.t = B; if (bot) bd.b = B; if (lef) bd.l = B; if (rig) bd.r = B; break;
        case 'thickOutside': { const T = { s: 'medium', c: color }; if (top) bd.t = T; if (bot) bd.b = T; if (lef) bd.l = T; if (rig) bd.r = T; break; }
        case 'inside': if (!top) bd.t = B; if (!bot) bd.b = B; if (!lef) bd.l = B; if (!rig) bd.r = B; break;
        case 'bottom': if (bot) bd.b = B; break;
        case 'top': if (top) bd.t = B; break;
        case 'left': if (lef) bd.l = B; break;
        case 'right': if (rig) bd.r = B; break;
        case 'bottomDouble': if (bot) bd.b = { s: 'double', c: color }; break;
        case 'thickBottom': if (bot) bd.b = { s: 'medium', c: color }; break;
        case 'topBottom': if (top) bd.t = B; if (bot) bd.b = B; break;
        case 'topDoubleBottom': if (top) bd.t = B; if (bot) bd.b = { s: 'double', c: color }; break;
      }
      return { ...st, bd: Object.keys(bd).length ? bd : null };
    }));
  }

  // ================================================================ number format helpers
  function adjustDecimals(delta) {
    const st = curStyle(); let nf = st.nf || 'General';
    if (/^general$/i.test(nf)) { const v = book.value(si(), sh().sel.r, sh().sel.c); const dec = typeof v === 'number' ? (E.generalNumber(v).split('.')[1] || '').length : 0; nf = '0' + (dec + delta > 0 ? '.' + '0'.repeat(dec + delta) : ''); }
    else if (delta > 0) nf = /\.0+/.test(nf) ? nf.replace(/\.(0+)/g, '.$10') : nf.replace(/(0)(?![0.])/g, (m, z, off, str) => (str.slice(off + 1).match(/^[^"0#]*/) ? '0.0' : m)).replace(/(0)(?=[^.0#]*$)/, '0.0').replace(/0\.0\.0/g, '0.0');
    else nf = nf.replace(/\.(0+)/g, (m, z) => (z.length > 1 ? '.' + z.slice(1) : ''));
    applyStyle(delta > 0 ? 'Increase Decimal' : 'Decrease Decimal', { nf });
  }
  const CURRENCIES = [['#,##0 "د.ع"', 'د.ع Arabic (Iraq)'], ['$#,##0.00', '$ English (United States)'], ['€#,##0.00', '€ Euro'], ['£#,##0.00', '£ English (United Kingdom)'], ['#,##0.00 "ر.س"', 'ر.س Arabic (Saudi Arabia)'], ['#,##0.00 "د.إ"', 'د.إ Arabic (U.A.E.)'], ['#,##0.00 "ج.م"', 'ج.م Arabic (Egypt)'], ['#,##0.000 "د.ك"', 'د.ك Arabic (Kuwait)'], ['#,##0.00 "ريال"', 'ريال Iran'], ['#,##0.00 "₺"', '₺ Turkish']];

  // ================================================================ AutoSum
  function autoSum(fn = 'SUM') {
    const s = sh(); const g = sel();
    const isNum = (r, c) => { const v = book.value(si(), r, c); return typeof v === 'number'; };
    if (g.r1 === g.r2 && g.c1 === g.c2) {
      const { r, c } = active();
      let r1 = r - 1; while (r1 >= 0 && !isNum(r1, c) && r1 > r - 3 && !(s.get(r1, c) && s.get(r1, c).v != null)) r1--;
      let ref = '';
      if (r1 >= 0 && isNum(r1, c)) { let top = r1; while (top - 1 >= 0 && isNum(top - 1, c)) top--; ref = E.rangeName({ r1: top, c1: c, r2: r1, c2: c }); }
      else { let c1 = c - 1; if (c1 >= 0 && isNum(r, c1)) { let left = c1; while (left - 1 >= 0 && isNum(r, left - 1)) left--; ref = E.rangeName({ r1: r, c1: left, r2: r, c2: c1 }); } }
      G.startEdit(`=${fn}(${ref})`, 'edit');
      return;
    }
    // a block: totals under each column (and to the right of each row when a blank column is included)
    change('AutoSum', () => {
      const lastRowBlank = range(g.c1, g.c2).every(c => !s.get(g.r2, c) || s.get(g.r2, c).v == null);
      const tr = lastRowBlank ? g.r2 : g.r2 + 1, r2 = lastRowBlank ? g.r2 - 1 : g.r2;
      for (let c = g.c1; c <= g.c2; c++) if (range(g.r1, r2).some(r => isNum(r, c))) book.input(s, tr, c, `=${fn}(${E.rangeName({ r1: g.r1, c1: c, r2, c2: c })})`);
    });
  }

  // ================================================================ objects: charts and pictures
  const objLayer = $('#obj-layer');
  let selObj = null;
  function renderObjects() {
    if (!book) return;
    const s = sh(); const z = s.zoom || 1;
    objLayer.innerHTML = '';
    for (const o of s.charts.concat(s.images)) {
      const el = document.createElement('div');
      el.className = 'sh-obj' + (selObj && selObj.id === o.id ? ' sel' : ''); el.dataset.id = o.id;
      if (o.src) el.innerHTML = `<img src="${esc(o.src)}" alt="">`;
      else { try { el.innerHTML = Charts.render(book, s, o, Math.round(o.w), Math.round(o.h)); el.firstElementChild.style.width = '100%'; el.firstElementChild.style.height = '100%'; el.firstElementChild.setAttribute('preserveAspectRatio', 'none'); } catch (e) { console.error(e); el.textContent = t('Chart'); } }
      for (const h of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) { const k = document.createElement('div'); k.className = 'rz'; k.dataset.h = h; const pos = { nw: [0, 0], n: [.5, 0], ne: [1, 0], e: [1, .5], se: [1, 1], s: [.5, 1], sw: [0, 1], w: [0, .5] }[h]; k.style.left = `calc(${pos[0] * 100}% - 5px)`; k.style.top = `calc(${pos[1] * 100}% - 5px)`; k.style.cursor = h + '-resize'; el.appendChild(k); }
      objLayer.appendChild(el);
    }
    void z;
    G.positionObjects();
  }
  G.onPaint = () => { if (book && book._chartsStamp !== book.undoStack.length + ':' + (book.cache && book.cache.size)) { book._chartsStamp = book.undoStack.length + ':' + (book.cache && book.cache.size); renderObjects(); } };
  function selectObject(id) {
    const s = sh();
    selObj = id ? s.charts.find(o => o.id === id) || s.images.find(o => o.id === id) : null;
    objLayer.querySelectorAll('.sh-obj').forEach(el => el.classList.toggle('sel', !!selObj && el.dataset.id === selObj.id));
    const ct = $('.tab[data-tab=chart]');
    const isChart = !!(selObj && !selObj.src);
    ct.hidden = !isChart;
    if (isChart) { Suite.showTab('chart'); renderChartStyles(); } else if ($('.tab.active') && $('.tab.active').dataset.tab === 'chart') Suite.showTab('home');
    updateRibbon();
  }
  objLayer.addEventListener('mousedown', (e) => {
    const el = e.target.closest('.sh-obj'); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    if (G.editing) G.commitEdit(null);
    selectObject(el.dataset.id); $('#grid-input').focus({ preventScroll: true });
    const o = selObj; const z = sh().zoom || 1; const rtl = sh().rtl;
    const h = e.target.dataset.h; const sx = e.clientX, sy = e.clientY; const o0 = { ...o };
    const mv = (ev) => {
      let dx = (ev.clientX - sx) / z, dy = (ev.clientY - sy) / z; if (rtl) dx = -dx;
      if (!h) { o.x = Math.max(0, o0.x + dx); o.y = Math.max(0, o0.y + dy); }
      else {
        const hh = rtl ? h.replace(/e|w/g, (m) => (m === 'e' ? 'w' : 'e')) : h;
        if (hh.includes('e')) o.w = Math.max(30, o0.w + dx); if (hh.includes('s')) o.h = Math.max(30, o0.h + dy);
        if (hh.includes('w')) { o.w = Math.max(30, o0.w - dx); o.x = o0.x + o0.w - o.w; } if (hh.includes('n')) { o.h = Math.max(30, o0.h - dy); o.y = o0.y + o0.h - o.h; }
      }
      G.positionObjects();
    };
    const up = () => {
      window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up);
      if (o.x !== o0.x || o.y !== o0.y || o.w !== o0.w || o.h !== o0.h) { const nv = { x: o.x, y: o.y, w: o.w, h: o.h }; Object.assign(o, { x: o0.x, y: o0.y, w: o0.w, h: o0.h }); change(h ? 'Resize' : 'Move', () => { const target = sh().charts.find(x => x.id === o.id) || sh().images.find(x => x.id === o.id); Object.assign(target, nv); }); selectObject(o.id); }
    };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  });
  document.addEventListener('mousedown', (e) => { if (selObj && !e.target.closest('.sh-obj, #ribbon, #tabstrip, .menu, #modal-layer')) selectObject(null); });
  function deleteObject() { if (!selObj) return; const id = selObj.id; change('Delete', () => { const s = sh(); s.charts = s.charts.filter(o => o.id !== id); s.images = s.images.filter(o => o.id !== id); }); selectObject(null); }
  function objectAnchor(w, h) { const g = sel(); const reg = currentRegion(g.r1, g.c1); return { x: Math.round(G.cx(Math.max(g.c2, reg.c2) + 1) + 24), y: Math.round(G.ry(Math.min(g.r1, reg.r1))), w, h }; }
  function insertChart(type) {
    let g = dataRange();
    if (g.r1 === g.r2 && g.c1 === g.c2) { FW.alert(esc(t('Select the data for the chart first, for example a column of names and a column of numbers.')), t('Noon Sheets')); return; }
    const o = { id: FW.uid(), type, g, title: '', autoTitle: true, legend: type === 'pie' || type === 'doughnut' ? 'right' : (g.c2 - g.c1 > 1 ? 'right' : 'none'), style: 0, ...objectAnchor(480, 288) };
    change('Insert Chart', () => sh().charts.push(o));
    selectObject(o.id);
  }
  function addImage(src) {
    const img = new Image();
    img.onload = () => { let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 480 / w, 360 / h); w = Math.round(w * k); h = Math.round(h * k); const o = { id: FW.uid(), src, ...objectAnchor(w, h) }; change('Insert Picture', () => sh().images.push(o)); selectObject(o.id); };
    img.src = src;
  }
  function renderChartStyles() {
    const g = $('#chart-styles');
    g.innerHTML = Charts.STYLES.map((p, i) => `<button class="gtile${selObj && (selObj.style || 0) === i ? ' current' : ''}" data-cs="${i}" title="${esc(t('Style'))} ${i + 1}" style="width:58px;height:46px"><svg width="44" height="30">${p.slice(0, 4).map((c, k) => `<rect x="${4 + k * 10}" y="${26 - (8 + k * 5) % 22}" width="8" height="${(8 + k * 5) % 22}" fill="${c}"/>`).join('')}</svg></button>`).join('');
    g.querySelectorAll('[data-cs]').forEach(b => b.onclick = () => { if (!selObj) return; const id = selObj.id; change('Chart Style', () => { sh().charts.find(x => x.id === id).style = +b.dataset.cs; }); selectObject(id); });
  }
  const chartOf = () => (selObj && !selObj.src ? sh().charts.find(x => x.id === selObj.id) : null);
  function chartEdit(label, fn) { const ch = chartOf(); if (!ch) return; const id = ch.id; change(label, () => fn(sh().charts.find(x => x.id === id))); selectObject(id); }

  // ================================================================ comments (notes)
  const tip = $('#grid-tip');
  G.showTip = (e, text, note) => { tip.hidden = false; tip.textContent = text; tip.className = 'grid-tip' + (note ? ' note' : ''); tip.style.left = (e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 14) + 'px'; tip.dir = FW.isRTLText(text) ? 'rtl' : 'auto'; };
  G.hideTip = () => { tip.hidden = true; };
  G.onHover = (h, e) => { const k = M.key(h.r, h.c); const n = sh().comments.get(k); if (n) G.showTip(e, n, true); else if (!tip.hidden && tip.classList.contains('note')) G.hideTip(); };
  async function editComment() {
    const { r, c } = active(); const k = M.key(r, c); const cur = sh().comments.get(k);
    const r2 = await FW.dialog({ title: t(cur ? 'Edit Comment' : 'New Comment'), width: 340, body: `<textarea id="cm" rows="6" style="width:100%" dir="auto">${esc(cur != null ? cur : (FW.settings.userName ? FW.settings.userName + ':\n' : ''))}</textarea>` });
    if (r2.value !== 'ok') return;
    const v = r2.el.querySelector('#cm').value;
    change('Comment', () => { if (v.trim()) sh().comments.set(k, v); else sh().comments.delete(k); });
  }
  function gotoComment(d) {
    const keys = Array.from(sh().comments.keys()).map(M.rc).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (!keys.length) return;
    const { r, c } = active(); let i = keys.findIndex(([rr, cc]) => rr > r || (rr === r && cc > c)); if (d > 0) { if (i < 0) i = 0; } else { i = (i < 0 ? keys.length : i) - 1; if (keys[i] && keys[i][0] === r && keys[i][1] === c) i--; if (i < 0) i = keys.length - 1; }
    G.select(keys[i][0], keys[i][1]); G.scrollIntoView(keys[i][0], keys[i][1]);
  }

  // ================================================================ data validation (drop-down lists)
  const valBtn = document.createElement('button'); valBtn.className = 'rb icon'; valBtn.style.cssText = 'position:absolute;z-index:15;width:18px;height:18px;padding:0;border:1px solid #9aa;background:#f4f6f5;display:none'; valBtn.innerHTML = '<span class="caret"></span>'; $('#grid-area').appendChild(valBtn);
  const validationAt = (r, c) => sh().validations.find(v => r >= v.g.r1 && r <= v.g.r2 && c >= v.g.c1 && c <= v.g.c2);
  function listItems(v) { const src = String(v.source || ''); if (/^=/.test(src) || /^[A-Za-z$']/.test(src) && E.parseRef(src.replace(/^.*!/, '').replace(/\$/g, ''))) { return IO.refValues(book, src.replace(/^=/, '')).filter(x => x != null && x !== '').map(String); } return src.replace(/^"|"$/g, '').split(/[,،;؛]/).map(x => x.trim()).filter(Boolean); }
  function showValidationButton() {
    const { r, c } = active(); const v = validationAt(r, c);
    if (!v || (v.type && v.type !== 'list') || v.drop === false || !String(v.source || '')) { valBtn.style.display = 'none'; return; }
    const b = G.cellBox(r, c); const W2 = $('#grid-area').clientWidth;
    valBtn.style.display = 'block'; valBtn.style.top = (b.y + b.h - 18) + 'px'; valBtn.style.left = (sh().rtl ? W2 - b.x - b.w - 19 : b.x + b.w + 1) + 'px';
  }
  valBtn.addEventListener('mousedown', (e) => { e.preventDefault(); const { r, c } = active(); const v = validationAt(r, c); if (!v) return; FW.openMenu(valBtn, listItems(v).map(x => ({ label: x, action: () => change('Typing', () => book.input(sh(), r, c, x)) }))); });
  G.validateInput = (r, c, val) => { const v = validationAt(r, c); if (!v || val === '') return true; const items = listItems(v); if (items.some(x => x.toLowerCase() === String(val).toLowerCase())) return true; FW.alert(esc(t('The value you entered is not valid. Choose a value from the list.')), t('Noon Sheets')); return false; };
  const _paint = G.onPaint; G.onPaint = () => { _paint && _paint(); showValidationButton(); };

  // ================================================================ formula autocomplete and argument tips
  const ac = $('#fx-ac'), sig = $('#fx-sig');
  let acItems = [], acIdx = 0, acStart = 0;
  const ALL_FN = Object.keys(E.FN).sort();
  G.onFormulaTyping = (v, caret, el) => {
    if (!el || v[0] !== '=') { ac.hidden = true; sig.hidden = true; return; }
    const before = v.slice(0, caret);
    const m = /(^|[=(,;:+\-*/^&<>\s])([A-Za-z][A-Za-z0-9.]*)$/.exec(before);
    const anchor = () => { const r = el.getBoundingClientRect(), A = $('#grid-area').getBoundingClientRect(); return { x: r.left - A.left, y: r.bottom - A.top + 2 }; };
    if (m && m[2].length >= 1) {
      const pre = m[2].toUpperCase(); acItems = ALL_FN.filter(n => n.startsWith(pre)).slice(0, 12); acStart = caret - m[2].length; acIdx = 0;
      if (acItems.length) { const p = anchor(); ac.style.left = Math.max(0, p.x) + 'px'; ac.style.top = Math.max(0, p.y) + 'px'; ac.innerHTML = acItems.map((n, i) => `<div data-n="${n}" class="${i === 0 ? 'sel' : ''}"><b>${n}</b>${E.DESCR[n] ? `<small>${esc(t(E.DESCR[n]))}</small>` : ''}</div>`).join(''); ac.hidden = false; }
      else ac.hidden = true;
    } else ac.hidden = true;
    // innermost open function and current argument
    let depth = 0, fn = null, arg = 0;
    for (let i = before.length - 1; i >= 0; i--) { const ch = before[i]; if (ch === ')') depth++; else if (ch === '(') { if (depth === 0) { const fm = /([A-Za-z][A-Za-z0-9.]*)$/.exec(before.slice(0, i)); fn = fm ? fm[1].toUpperCase() : null; break; } depth--; } else if ((ch === ',' || ch === ';') && depth === 0) arg++; }
    if (fn && E.FN[fn] && ac.hidden) {
      const args = (E.SIGS[fn] || '').split(', ').filter(Boolean);
      sig.innerHTML = `<b>${fn}</b>(${args.map((a, i) => (i === Math.min(arg, args.length - 1) || (a.includes('…') && arg >= i) ? `<b>${esc(a)}</b>` : esc(a))).join(', ')})`;
      const p = anchor(); sig.style.left = Math.max(0, p.x) + 'px'; sig.style.top = Math.max(0, p.y) + 'px'; sig.hidden = false;
    } else sig.hidden = true;
  };
  function acceptAC(el) { const n = acItems[acIdx]; if (!n) return; const v = el.value; const p = el.selectionStart; el.value = v.slice(0, acStart) + n + '(' + v.slice(p); const np = acStart + n.length + 1; el.setSelectionRange(np, np); el.dispatchEvent(new Event('input')); ac.hidden = true; }
  G.onEditorKey = (e) => {
    if (ac.hidden) return false;
    const el = G.activeEditBox();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); acIdx = (acIdx + (e.key === 'ArrowDown' ? 1 : -1) + acItems.length) % acItems.length; ac.querySelectorAll('div').forEach((d, i) => d.classList.toggle('sel', i === acIdx)); return true; }
    if (e.key === 'Tab') { e.preventDefault(); acceptAC(el); return true; }
    if (e.key === 'Escape') { e.preventDefault(); ac.hidden = true; return true; }
    return false;
  };
  ac.addEventListener('mousedown', (e) => { e.preventDefault(); const d = e.target.closest('[data-n]'); if (!d) return; acIdx = acItems.indexOf(d.dataset.n); acceptAC(G.activeEditBox()); });
  $('#fx-cancel').addEventListener('mousedown', (e) => { e.preventDefault(); G.cancelEdit(); });
  $('#fx-enter').addEventListener('mousedown', (e) => { e.preventDefault(); G.commitEdit(null); });
  // name box: go to a reference or define a name
  const nameBox = $('#name-box');
  nameBox.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { G.updateFormulaBar(); G.focus(); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault(); const v = nameBox.value.trim(); if (!v) return;
    if (!goTo(v)) {
      if (/^[A-Za-z_؀-ۿ][A-Za-z0-9_.؀-ۿ]*$/.test(v)) { const g = sel(); change('Define Name', () => { book.names = book.names.filter(n => n.name.toLowerCase() !== v.toLowerCase()); book.names.push({ name: v, ref: E.quoteSheet(sh().name) + '!' + absRange(g), local: null }); }, 'book'); }
      else FW.alert(esc(t('Reference is not valid.')), t('Noon Sheets'));
    }
    G.focus();
  });
  const absRange = (g) => (g.r1 === g.r2 && g.c1 === g.c2 ? E.cellName(g.r1, g.c1, true, true) : E.cellName(g.r1, g.c1, true, true) + ':' + E.cellName(g.r2, g.c2, true, true));
  function goTo(v) {
    let s = book.active, ref = v;
    const m = /^(?:'((?:[^']|'')+)'|([^!]+))!(.+)$/.exec(v); if (m) { s = book.sheetIndex((m[1] || m[2]).replace(/''/g, "'")); ref = m[3]; if (s < 0) return false; }
    let g = E.parseRef(ref.replace(/\$/g, ''));
    if (!g) { const nm = book.names.find(n => n.name.toLowerCase() === v.toLowerCase()); if (!nm) return false; const mm = /^(?:'((?:[^']|'')+)'|([^!]+))!(.+)$/.exec(nm.ref.replace(/^=/, '')); if (!mm) return false; s = book.sheetIndex((mm[1] || mm[2]).replace(/''/g, "'")); g = E.parseRef(mm[3].replace(/\$/g, '')); if (!g || s < 0) return false; }
    switchSheet(s); G.select(g.r1, g.c1, g.r2, g.c2); G.scrollIntoView(g.r1, g.c1); return true;
  }

  // export for the second part
  window.SheetsApp = {
    get book() { return book; }, setBook, newBook, refresh, change, applyStyle, toggleStyle, curStyle, sel, active, sh, si, updateRibbon, updateStatus, renderTabs, renderObjects,
    switchSheet, addSheet, deleteSheet, renameSheet, duplicateSheet, unhideSheet, tabMenu, moveSheet,
    pasteFromSystem, pasteData, fillDir, sortQuick, sortDialog, toggleFilter, reapplyFilter, dataRange, currentRegion, guessHeader,
    insertRows, insertCols, deleteRows, deleteCols, cellsDialog, shiftCells, merge, borders, get lastBorder() { return lastBorder; }, adjustDecimals, CURRENCIES, NF, fillNfSelect,
    autoSum, insertChart, addImage, deleteObject, selectObject, chartOf, chartEdit, get selObj() { return selObj; }, editComment, gotoComment, listItems, validationAt, goTo, absRange, range, condOk,
  };
})();
