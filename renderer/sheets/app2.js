/* Noon Sheets — commands, menus, dialogs, printing, templates, Arabic interface, start-up */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const E = Calc, M = Model, G = Grid, IO = SheetIO, A = window.SheetsApp;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const AR = () => FW.lang && FW.lang() === 'ar';
  const book = () => A.book;
  const sh = () => A.book.sheet;
  const si = () => A.book.active;
  const range = A.range;

  // ================================================================ Format Cells
  const NUM_CATS = ['General', 'Number', 'Currency', 'Accounting', 'Date', 'Time', 'Percentage', 'Fraction', 'Scientific', 'Text', 'Custom'];
  const DATE_FMTS = () => ['dd/mm/yyyy', 'd/m/yyyy', 'yyyy-mm-dd', 'd-mmm-yy', 'd mmmm yyyy', 'dddd, d mmmm yyyy', '[$-ar-IQ]d mmmm yyyy', '[$-ar-IQ]dddd، d mmmm yyyy', 'mmm-yy', 'mmmm yyyy', 'dd/mm/yyyy h:mm'];
  const TIME_FMTS = ['h:mm', 'h:mm:ss', 'h:mm AM/PM', 'h:mm:ss AM/PM', '[$-ar-IQ]h:mm AM/PM', '[h]:mm:ss', 'mm:ss'];
  function catOf(nf) {
    if (!nf || /^general$/i.test(nf)) return 'General';
    if (nf === '@') return 'Text';
    if (E.isDateFormat(nf)) return /[dy]/i.test(nf.replace(/"[^"]*"/g, '')) ? 'Date' : 'Time';
    if (/%/.test(nf)) return 'Percentage';
    if (/E\+/i.test(nf)) return 'Scientific';
    if (/\?\/\?/.test(nf)) return 'Fraction';
    if (/^_-\*/.test(nf)) return 'Accounting';
    if (/[$€£]|"[^"0#]+"/.test(nf)) return 'Currency';
    if (/^[#0,.]+$/.test(nf.split(';')[0])) return 'Number';
    return 'Custom';
  }
  A.formatCells = async (tab = 'number') => {
    const s = sh(); const st = A.curStyle(); const sample = book().value(si(), s.sel.r, s.sel.c);
    const pal = (id, cur) => `<div class="swatches" id="${id}">${['', '000000', 'FFFFFF', '1F497D', '0F6B6F', '1D7F4E', 'C0504D', 'F79646', 'FFC000', 'FFFF00', '92D050', '00B0F0', '0070C0', '7030A0', '808080', 'D9D9D9', 'F2DCDB', 'DCE6F1', 'EBF1DE', 'FDE9D9', 'FFF2CC', 'E4DFEC', 'C6EFCE', 'FFC7CE', 'FFEB9C', 'BDD7EE', 'F8CBAD', 'A9D08E', 'C00000', '00B050'].map(c => `<button data-c="${c}" title="${c ? '#' + c : t('No Color')}" style="background:${c ? '#' + c : 'linear-gradient(45deg,#fff 45%,#d33 50%,#fff 55%)'}" class="${(cur || '').replace('#', '').toUpperCase() === c ? 'sel' : ''}"></button>`).join('')}</div>`;
    const body = `<div class="tabs">${['number', 'alignment', 'font', 'border', 'fill'].map(k => `<button data-t="${k}">${esc(t({ number: 'Number', alignment: 'Alignment', font: 'Font', border: 'Border', fill: 'Fill' }[k]))}</button>`).join('')}</div>
      <div class="tabpage" data-p="number" style="display:flex;gap:12px">
        <div><label>${esc(t('Category:'))}</label><div class="list-box" id="fc-cat" style="width:130px;height:240px">${NUM_CATS.map(c => `<div data-c="${c}">${esc(t(c))}</div>`).join('')}</div></div>
        <div style="flex:1"><label>${esc(t('Sample'))}</label><div class="fmt-preview" id="fc-sample" data-notr></div><div id="fc-opts"></div></div>
      </div>
      <div class="tabpage" data-p="alignment">
        <div class="fld-row"><label>${esc(t('Horizontal:'))}</label><select id="fc-ha">${[['', 'General'], ['left', 'Left'], ['center', 'Center'], ['right', 'Right'], ['justify', 'Justify'], ['fill', 'Fill']].map(([v, l]) => `<option value="${v}"${(st.ha || '') === v ? ' selected' : ''}>${esc(t(l))}</option>`).join('')}</select> <label>${esc(t('Indent:'))}</label><input type="number" id="fc-ind" min="0" max="15" value="${st.ind || 0}" style="width:50px"></div>
        <div class="fld-row"><label>${esc(t('Vertical:'))}</label><select id="fc-va">${[['top', 'Top'], ['middle', 'Center'], ['', 'Bottom']].map(([v, l]) => `<option value="${v}"${(st.va || '') === v ? ' selected' : ''}>${esc(t(l))}</option>`).join('')}</select></div>
        <fieldset><legend>${esc(t('Text control'))}</legend><label class="chk"><input type="checkbox" id="fc-wrap"${st.wrap ? ' checked' : ''}> ${esc(t('Wrap text'))}</label><br><label class="chk"><input type="checkbox" id="fc-shrink"${st.shrink ? ' checked' : ''}> ${esc(t('Shrink to fit'))}</label><br><label class="chk"><input type="checkbox" id="fc-merge"${s.mergeAt(s.sel.r, s.sel.c) ? ' checked' : ''}> ${esc(t('Merge cells'))}</label></fieldset>
        <fieldset><legend>${esc(t('Right-to-left'))}</legend><div class="fld-row"><label>${esc(t('Text direction:'))}</label><select id="fc-dir"><option value="">${esc(t('Context'))}</option><option value="ltr"${st.dir === 'ltr' ? ' selected' : ''}>${esc(t('Left-to-Right'))}</option><option value="rtl"${st.dir === 'rtl' ? ' selected' : ''}>${esc(t('Right-to-Left'))}</option></select></div></fieldset>
      </div>
      <div class="tabpage" data-p="font">
        <div style="display:grid;grid-template-columns:1fr 120px 80px;gap:10px">
          <div><label>${esc(t('Font:'))}</label><input id="fc-font" value="${esc(st.font || s.defFont || 'Calibri')}" style="width:100%" data-notr><div class="list-box" id="fc-fonts" style="height:130px" data-notr>${FW.fonts.map(f => `<div data-v="${esc(f)}" style="font-family:'${esc(f)}'">${esc(f)}</div>`).join('')}</div></div>
          <div><label>${esc(t('Font style:'))}</label><select id="fc-fs" size="4" style="width:100%">${['Regular', 'Italic', 'Bold', 'Bold Italic'].map(x => `<option value="${x}">${esc(t(x))}</option>`).join('')}</select></div>
          <div><label>${esc(t('Size:'))}</label><input id="fc-sz" value="${st.sz || 11}" style="width:100%"><select size="4" id="fc-szl" style="width:100%">${FW.SIZES.map(x => `<option>${x}</option>`).join('')}</select></div>
        </div>
        <div class="fld-row"><label>${esc(t('Underline:'))}</label><select id="fc-u"><option value="">${esc(t('None'))}</option><option value="1"${st.u === true ? ' selected' : ''}>${esc(t('Single'))}</option><option value="double"${st.u === 'double' ? ' selected' : ''}>${esc(t('Double'))}</option></select><label class="chk"><input type="checkbox" id="fc-st"${st.st ? ' checked' : ''}> ${esc(t('Strikethrough'))}</label></div>
        <div class="fld-row"><label>${esc(t('Color:'))}</label>${pal('fc-color', st.color)}</div>
        <div class="fmt-preview" id="fc-fprev" style="text-align:center">AaBbYyZz — أبجد هوز ١٢٣</div>
      </div>
      <div class="tabpage" data-p="border">
        <div class="fld-row"><label>${esc(t('Presets:'))}</label><button class="btn" data-bp="none">${esc(t('None'))}</button><button class="btn" data-bp="outside">${esc(t('Outline'))}</button><button class="btn" data-bp="inside">${esc(t('Inside'))}</button><button class="btn" data-bp="all">${esc(t('All Borders'))}</button></div>
        <div class="fld-row"><label>${esc(t('Border:'))}</label>${['top', 'bottom', 'left', 'right'].map(k => `<button class="btn" data-bp="${k}">${esc(t({ top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right' }[k]))}</button>`).join('')}</div>
        <div class="fld-row"><label>${esc(t('Style:'))}</label><select id="fc-bs">${['thin', 'medium', 'thick', 'double', 'dashed', 'dotted', 'hair'].map(x => `<option value="${x}">${esc(t({ thin: 'Thin', medium: 'Medium', thick: 'Thick', double: 'Double', dashed: 'Dashed', dotted: 'Dotted', hair: 'Hair' }[x]))}</option>`).join('')}</select></div>
        <div class="fld-row"><label>${esc(t('Color:'))}</label>${pal('fc-bc', '#000000')}</div>
        <p style="color:#555">${esc(t('Click a preset or a side to apply it to the selected cells.'))}</p>
      </div>
      <div class="tabpage" data-p="fill"><div class="fld-row"><label>${esc(t('Background Color:'))}</label>${pal('fc-fill', st.fill)}</div><div class="fmt-preview" id="fc-fillprev" style="height:40px;background:${st.fill || '#fff'}"></div></div>`;
    let nf = st.nf || 'General'; let cat = catOf(nf); const borderOps = [];
    let font = st.font || null, fsz = st.sz || 11, color = st.color || null, fill = st.fill || null;
    const r = await FW.dialog({
      title: t('Format Cells'), width: 560, body,
      onInit: (d) => {
        const q = (x) => d.querySelector(x);
        const showTab = (k) => { d.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.t === k)); d.querySelectorAll('.tabpage').forEach(p => { p.style.display = p.dataset.p === k ? (k === 'number' ? 'flex' : 'block') : 'none'; }); };
        d.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.t)); showTab(tab);
        const prev = () => { const v = typeof sample === 'number' ? sample : sample == null ? 1234.5 : sample; let txt = E.formatValue(v, nf).text; if (Suite.numeralMode() === 'hindi' || (Suite.numeralMode() === 'context' && sh().rtl)) txt = FW.toHindi(txt); q('#fc-sample').textContent = txt || ' '; };
        const decimalsOf = () => ((nf.split(';')[0].split('.')[1] || '').match(/0/g) || []).length;
        const opts = () => {
          const o = q('#fc-opts'); const dec = decimalsOf();
          const decRow = `<div class="fld-row"><label>${esc(t('Decimal places:'))}</label><input type="number" id="fo-dec" min="0" max="30" value="${dec}" style="width:60px"></div>`;
          if (cat === 'Number') o.innerHTML = decRow + `<label class="chk"><input type="checkbox" id="fo-sep"${/,/.test(nf) ? ' checked' : ''}> ${esc(t('Use 1000 Separator (,)'))}</label><div class="fld-row"><label>${esc(t('Negative numbers:'))}</label><select id="fo-neg"><option value="">-1234.10</option><option value="red">${esc('1234.10 (' + t('red') + ')')}</option><option value="par">(1234.10)</option></select></div>`;
          else if (cat === 'Currency' || cat === 'Accounting') o.innerHTML = decRow + `<div class="fld-row"><label>${esc(t('Symbol:'))}</label><select id="fo-sym" data-notr>${A.CURRENCIES.map(([code, l], i) => `<option value="${i}">${esc(l)}</option>`).join('')}</select></div>`;
          else if (cat === 'Percentage' || cat === 'Scientific') o.innerHTML = decRow;
          else if (cat === 'Date' || cat === 'Time') o.innerHTML = `<label>${esc(t('Type:'))}</label><div class="list-box" id="fo-type" style="height:170px" data-notr>${(cat === 'Date' ? DATE_FMTS() : TIME_FMTS).map(f => `<div data-f="${esc(f)}" class="${f === nf ? 'sel' : ''}">${esc(E.formatValue(typeof sample === 'number' && sample > 1 ? sample : 46328.5625, f).text)}</div>`).join('')}</div>`;
          else if (cat === 'Custom') o.innerHTML = `<label>${esc(t('Type:'))}</label><input id="fo-code" value="${esc(nf)}" style="width:100%" data-notr><div class="list-box" id="fo-codes" style="height:150px;margin-top:4px" data-notr>${['General', '0', '0.00', '#,##0', '#,##0.00', '#,##0;[Red]-#,##0', '0%', '0.00%', '0.00E+00', '# ?/?', 'dd/mm/yyyy', 'd-mmm-yy', 'h:mm AM/PM', '[h]:mm:ss', '@', '#,##0 "د.ع"', '"ID-"0000'].map(f => `<div data-f="${esc(f)}">${esc(f)}</div>`).join('')}</div>`;
          else o.innerHTML = `<p style="color:#555">${esc(t(cat === 'Text' ? 'Text format cells are treated as text even when a number is in the cell.' : cat === 'Fraction' ? 'Shows numbers as fractions.' : 'General format cells have no specific number format.'))}</p>`;
          const build = () => {
            const dc = q('#fo-dec') ? Math.max(0, +q('#fo-dec').value) : 2; const D = dc ? '.' + '0'.repeat(dc) : '';
            if (cat === 'Number') { const base = (q('#fo-sep').checked ? '#,##0' : '0') + D; const ng = q('#fo-neg').value; nf = ng === 'red' ? `${base};[Red]${base}` : ng === 'par' ? `${base}_);(${base})` : base; }
            if (cat === 'Currency') { const cur = A.CURRENCIES[+q('#fo-sym').value][0]; nf = cur.replace(/\.0+/, '').replace(/#,##0/, '#,##0' + D); }
            if (cat === 'Accounting') { const cur = A.CURRENCIES[+q('#fo-sym').value][0]; const sym = (/"([^"]+)"/.exec(cur) || /^([^#]+)#/.exec(cur) || [])[1] || ''; nf = /^"/.test(cur) || /"/.test(cur) ? `_-* #,##0${D} "${sym}"_-;-* #,##0${D} "${sym}"_-;_-* "-"?? "${sym}"_-;_-@_-` : `_-${sym}* #,##0${D}_-;-${sym}* #,##0${D}_-;_-${sym}* "-"??_-;_-@_-`; }
            if (cat === 'Percentage') nf = '0' + D + '%';
            if (cat === 'Scientific') nf = '0' + D + 'E+00';
            prev();
          };
          o.querySelectorAll('input,select').forEach(x => { x.oninput = build; x.onchange = build; });
          o.querySelectorAll('[data-f]').forEach(x => x.onclick = () => { o.querySelectorAll('[data-f]').forEach(y => y.classList.toggle('sel', y === x)); nf = x.dataset.f; if (q('#fo-code')) q('#fo-code').value = nf; prev(); });
          if (q('#fo-code')) q('#fo-code').oninput = (e) => { nf = e.target.value || 'General'; prev(); };
          if (cat === 'General') nf = 'General'; if (cat === 'Text') nf = '@'; if (cat === 'Fraction') nf = '# ?/?';
          if ((cat === 'Date' || cat === 'Time') && !E.isDateFormat(nf)) nf = cat === 'Date' ? 'dd/mm/yyyy' : 'h:mm';
          if (['Number', 'Currency', 'Accounting', 'Percentage', 'Scientific'].includes(cat) && catOf(nf) !== cat) build();
          prev();
        };
        const pick = (c) => { cat = c; q('#fc-cat').querySelectorAll('div').forEach(x => x.classList.toggle('sel', x.dataset.c === c)); opts(); };
        q('#fc-cat').querySelectorAll('div').forEach(x => x.onclick = () => pick(x.dataset.c)); pick(cat);
        // font
        const fprev = () => { const fsv = q('#fc-fs').value || 'Regular'; q('#fc-fprev').style.font = `${/Italic/.test(fsv) ? 'italic ' : ''}${/Bold/.test(fsv) ? 'bold ' : ''}${fsz * 4 / 3}px ${G.fontStack(font || 'Calibri')}`; q('#fc-fprev').style.color = color || '#000'; q('#fc-fprev').style.textDecoration = [q('#fc-u').value ? 'underline' : '', q('#fc-st').checked ? 'line-through' : ''].join(' '); };
        q('#fc-fs').value = st.b && st.i ? 'Bold Italic' : st.b ? 'Bold' : st.i ? 'Italic' : 'Regular';
        q('#fc-fonts').querySelectorAll('div').forEach(x => { if (x.dataset.v === (st.font || 'Calibri')) x.classList.add('sel'); x.onclick = () => { font = x.dataset.v; q('#fc-font').value = font; q('#fc-fonts').querySelectorAll('div').forEach(y => y.classList.toggle('sel', y === x)); fprev(); }; });
        q('#fc-font').oninput = (e) => { font = e.target.value; fprev(); };
        q('#fc-szl').onchange = (e) => { fsz = +e.target.value; q('#fc-sz').value = fsz; fprev(); }; q('#fc-sz').oninput = (e) => { fsz = parseFloat(FW.fromHindi(e.target.value)) || 11; fprev(); };
        ['#fc-fs', '#fc-u', '#fc-st'].forEach(x => q(x).onchange = fprev);
        const swatch = (id, fn) => q(id).querySelectorAll('button').forEach(b => b.onclick = () => { q(id).querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); fn(b.dataset.c ? '#' + b.dataset.c : null); });
        swatch('#fc-color', (c) => { color = c; fprev(); });
        swatch('#fc-fill', (c) => { fill = c; q('#fc-fillprev').style.background = c || '#fff'; });
        let bcol = '#000000'; swatch('#fc-bc', (c) => { bcol = c || '#000000'; });
        d.querySelectorAll('[data-bp]').forEach(b => b.onclick = () => { borderOps.push([b.dataset.bp, q('#fc-bs').value, bcol]); b.classList.add('checked'); });
        fprev();
      },
    });
    if (r.value !== 'ok') return;
    const q = (x) => r.el.querySelector(x);
    const fsv = q('#fc-fs').value || 'Regular';
    const patch = { nf: /^general$/i.test(nf) ? null : nf, ha: q('#fc-ha').value || null, va: q('#fc-va').value || null, ind: +q('#fc-ind').value || null, wrap: q('#fc-wrap').checked || null, shrink: q('#fc-shrink').checked || null, dir: q('#fc-dir').value || null,
      font: font && font !== 'Calibri' ? font : null, sz: fsz && fsz !== 11 ? fsz : null, b: /Bold/.test(fsv) || null, i: /Italic/.test(fsv) || null, u: q('#fc-u').value === 'double' ? 'double' : q('#fc-u').value ? true : null, st: q('#fc-st').checked || null, color: color && color !== '#000000' ? color : null, fill };
    A.applyStyle('Format Cells', patch);
    const merged = !!sh().mergeAt(sh().sel.r, sh().sel.c);
    if (q('#fc-merge').checked !== merged) A.merge(q('#fc-merge').checked ? 'merge' : 'unmerge');
    for (const [k, s2, c] of borderOps) A.borders(k, s2, c);
  };

  // ================================================================ Insert Function
  async function insertFunction(cat0) {
    const cats = Object.keys(E.CATEGORIES);
    let chosen = null;
    const r = await FW.dialog({
      title: t('Insert Function'), width: 480,
      body: `<div class="fld-row"><label>${esc(t('Search for a function:'))}</label><input id="if-q" style="flex:1" dir="auto"></div>
        <div class="fld-row"><label>${esc(t('Or select a category:'))}</label><select id="if-cat"><option value="__all">${esc(t('All'))}</option>${cats.map(c => `<option value="${esc(c)}"${c === cat0 ? ' selected' : ''}>${esc(t(c))}</option>`).join('')}</select></div>
        <label>${esc(t('Select a function:'))}</label><div class="list-box fn-list" id="if-list" data-notr></div>
        <div id="if-sig" style="margin-top:8px;font-weight:600;direction:ltr;text-align:start" data-notr></div><div id="if-desc" style="color:#444;min-height:34px"></div>`,
      onInit: (d) => {
        const q = (x) => d.querySelector(x);
        const fill = () => {
          const query = q('#if-q').value.trim().toUpperCase(); const cat = q('#if-cat').value;
          let list = cat === '__all' ? Object.keys(E.FN).sort() : E.CATEGORIES[cat].split(' ');
          if (query) list = Object.keys(E.FN).sort().filter(n => n.includes(query) || (E.DESCR[n] && E.DESCR[n].toUpperCase().includes(query)) || (FW.t && t(E.DESCR[n] || '').includes(q('#if-q').value.trim())));
          q('#if-list').innerHTML = list.map(n => `<div data-n="${n}">${n}</div>`).join('');
          q('#if-list').querySelectorAll('div').forEach(x => { x.onclick = () => sel(x.dataset.n); x.ondblclick = () => { sel(x.dataset.n); d.finish('ok'); }; });
          if (list[0]) sel(list[0]);
        };
        const sel = (n) => { chosen = n; q('#if-list').querySelectorAll('div').forEach(x => x.classList.toggle('sel', x.dataset.n === n)); q('#if-sig').textContent = `${n}(${E.SIGS[n] || ''})`; q('#if-desc').textContent = E.DESCR[n] ? t(E.DESCR[n]) : ''; };
        q('#if-q').oninput = fill; q('#if-cat').onchange = fill; fill();
      },
    });
    if (r.value !== 'ok' || !chosen) return;
    insertFnText(chosen);
  }
  function insertFnText(n) {
    if (G.editing) { const el = G.activeEditBox(); const p = el.selectionStart; el.value = el.value.slice(0, p) + n + '(' + el.value.slice(el.selectionEnd); el.setSelectionRange(p + n.length + 1, p + n.length + 1); el.dispatchEvent(new Event('input')); el.focus(); }
    else { const cell = sh().get(sh().sel.r, sh().sel.c); if (cell && cell.f) G.startEdit('=' + cell.f + '+' + n + '(', 'edit'); else G.startEdit('=' + n + '(', 'edit'); }
  }

  // ================================================================ Find & Replace, Go To
  async function findReplace(replace) {
    let last = null;
    const findNext = (d, all) => {
      const what = d.querySelector('#fr-what').value; if (!what) return null;
      const mc = d.querySelector('#fr-case').checked, whole = d.querySelector('#fr-whole').checked, inBook = d.querySelector('#fr-within').value === 'book', look = d.querySelector('#fr-look').value;
      const norm = (x) => (mc ? x : x.toLowerCase()); const w = norm(FW.fromHindi(what));
      const hits = [];
      const sheets = inBook ? book().sheets.map((s, i) => i) : [si()];
      for (const k of sheets) {
        const s = book().sheets[k];
        const keys = Array.from(s.cells.keys()).sort((a, b) => a - b);
        for (const key of keys) {
          const [r, c] = M.rc(key); const cell = s.get(r, c);
          const txt = look === 'formulas' && cell.f ? '=' + cell.f : (G.display(k, r, c, cell) || { text: '' }).text;
          const tt = norm(FW.fromHindi(txt));
          if (whole ? tt === w : tt.includes(w)) hits.push({ si: k, r, c, txt });
        }
      }
      return hits;
    };
    await FW.dialog({
      title: t(replace ? 'Find and Replace' : 'Find'), width: 470, buttons: [{ label: t('Replace All'), value: 'all', id: 'fr-all' }, { label: t('Replace'), value: 'rep', id: 'fr-rep' }, { label: t('Find All'), value: 'findall' }, { label: t('Find Next'), value: 'next', default: true }, { label: t('Close'), value: 'close', cancel: true }],
      body: `<div class="fld-row"><label>${esc(t('Find what:'))}</label><input id="fr-what" style="flex:1" dir="auto"></div>
        <div class="fld-row" id="fr-reprow"><label>${esc(t('Replace with:'))}</label><input id="fr-with" style="flex:1" dir="auto"></div>
        <div class="fld-row"><label>${esc(t('Within:'))}</label><select id="fr-within"><option value="sheet">${esc(t('Sheet'))}</option><option value="book">${esc(t('Workbook'))}</option></select><label>${esc(t('Look in:'))}</label><select id="fr-look"><option value="values">${esc(t('Values'))}</option><option value="formulas">${esc(t('Formulas'))}</option></select></div>
        <label class="chk"><input type="checkbox" id="fr-case"> ${esc(t('Match case'))}</label> <label class="chk"><input type="checkbox" id="fr-whole"> ${esc(t('Match entire cell contents'))}</label>
        <div class="list-box" id="fr-res" style="height:110px;margin-top:8px;display:none" data-notr></div>`,
      onInit: (d) => { if (!replace) { d.querySelector('#fr-reprow').style.display = 'none'; d.querySelector('#fr-all').style.display = 'none'; d.querySelector('#fr-rep').style.display = 'none'; } },
      onButton: (v, d) => {
        if (v === 'close') return true;
        const hits = findNext(d); if (!hits) return false;
        if (!hits.length) { FW.status(t('Noon Sheets cannot find the data you are searching for.')); return false; }
        if (v === 'findall') { const res = d.querySelector('#fr-res'); res.style.display = 'block'; res.innerHTML = hits.map(h => `<div data-s="${h.si}" data-r="${h.r}" data-c="${h.c}">${esc(book().sheets[h.si].name)}!${E.cellName(h.r, h.c)} — ${esc(h.txt)}</div>`).join(''); res.querySelectorAll('div').forEach(x => x.onclick = () => { A.switchSheet(+x.dataset.s); G.select(+x.dataset.r, +x.dataset.c); G.scrollIntoView(+x.dataset.r, +x.dataset.c); }); return false; }
        if (v === 'all' || v === 'rep') {
          const what = d.querySelector('#fr-what').value, wth = d.querySelector('#fr-with').value; const mc = d.querySelector('#fr-case').checked;
          const re = new RegExp(what.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), mc ? 'g' : 'gi');
          const targets = v === 'all' ? hits : hits.filter(h => h.si === si() && h.r === sh().sel.r && h.c === sh().sel.c).slice(0, 1);
          if (!targets.length && v === 'rep') { last = hits.find(h => h.si !== si() || h.r > sh().sel.r || (h.r === sh().sel.r && h.c > sh().sel.c)) || hits[0]; A.switchSheet(last.si); G.select(last.r, last.c); G.scrollIntoView(last.r, last.c); return false; }
          A.change('Replace', () => { for (const h of targets) { const s = book().sheets[h.si]; const cell = s.get(h.r, h.c); if (cell.f) s.set(h.r, h.c, { ...cell, f: cell.f.replace(re, wth), ast: null }); else if (typeof cell.v === 'string') book().input(s, h.r, h.c, cell.v.replace(re, wth)); else book().input(s, h.r, h.c, String(E.editText(cell.v, cell.s && cell.s.nf)).replace(re, wth)); } }, 'book');
          FW.status(t('All done. We made') + ' ' + targets.length + ' ' + t('replacements.'));
          return false;
        }
        const cur = { si: si(), r: sh().sel.r, c: sh().sel.c };
        last = hits.find(h => h.si > cur.si || (h.si === cur.si && (h.r > cur.r || (h.r === cur.r && h.c > cur.c)))) || hits[0];
        A.switchSheet(last.si); G.select(last.r, last.c); G.scrollIntoView(last.r, last.c);
        return false;
      },
    });
    G.focus();
  }
  async function goToDialog() {
    const r = await FW.dialog({ title: t('Go To'), width: 320, body: `<label>${esc(t('Go to:'))}</label><div class="list-box" style="height:110px" id="gt-list" data-notr>${book().names.map(n => `<div data-v="${esc(n.name)}">${esc(n.name)}</div>`).join('')}</div><div class="fld-row"><label>${esc(t('Reference:'))}</label><input id="gt-ref" style="flex:1" data-notr></div>`, onInit: (d) => d.querySelectorAll('[data-v]').forEach(x => x.onclick = () => { d.querySelector('#gt-ref').value = x.dataset.v; }) });
    if (r.value === 'ok' && !A.goTo(r.el.querySelector('#gt-ref').value.trim())) FW.alert(esc(t('Reference is not valid.')), t('Noon Sheets'));
  }

  // ================================================================ sizes
  async function sizeDialog(isCol) {
    const s = sh(); const g = A.sel();
    const cur = isCol ? s.colWidth(s.sel.c) : s.rowHeight(s.sel.r);
    const unitVal = isCol ? Math.round(((cur - 5) / 7) * 100) / 100 : Math.round(cur * 72 / 96 * 100) / 100;
    const v = await FW.prompt(esc(t(isCol ? 'Column width:' : 'Row height:')), String(unitVal), t(isCol ? 'Column Width' : 'Row Height'));
    if (v == null) return; const n = parseFloat(FW.fromHindi(v)); if (isNaN(n) || n < 0) return;
    const px = isCol ? Math.round(n * 7 + 5) : Math.round(n * 96 / 72);
    A.change(isCol ? 'Column Width' : 'Row Height', () => { for (const i of isCol ? range(g.c1, Math.min(g.c2, s.used().c2 + 20)) : range(g.r1, Math.min(g.r2, s.used().r2 + 50))) { if (isCol) { s.colW.set(i, px); if (n === 0) s.hiddenC.add(i); else s.hiddenC.delete(i); } else { s.rowH.set(i, px); if (n === 0) s.hiddenR.add(i); else s.hiddenR.delete(i); } } });
  }
  function hideUnhide(what, hide) {
    const s = sh(); const g = A.sel();
    A.change(hide ? 'Hide' : 'Unhide', () => {
      if (what === 'rows') { const lim = Math.min(g.r2, s.used().r2 + 1000); for (let r = (hide ? g.r1 : Math.max(0, g.r1 - 1)); r <= (hide ? lim : lim + 1); r++) hide ? s.hiddenR.add(r) : s.hiddenR.delete(r); }
      else { const lim = Math.min(g.c2, s.used().c2 + 200); for (let c = (hide ? g.c1 : Math.max(0, g.c1 - 1)); c <= (hide ? lim : lim + 1); c++) hide ? s.hiddenC.add(c) : s.hiddenC.delete(c); }
    });
  }

  // ================================================================ conditional formatting
  const CF_STYLES = [['Light Red Fill with Dark Red Text', { fill: '#FFC7CE', color: '#9C0006' }], ['Yellow Fill with Dark Yellow Text', { fill: '#FFEB9C', color: '#9C5700' }], ['Green Fill with Dark Green Text', { fill: '#C6EFCE', color: '#006100' }], ['Light Red Fill', { fill: '#FFC7CE' }], ['Red Text', { color: '#9C0006' }], ['Bold Text', { b: true }]];
  async function cfRule(type, op) {
    const g = A.sel();
    const labels = { greaterThan: 'Format cells that are GREATER THAN:', lessThan: 'Format cells that are LESS THAN:', between: 'Format cells that are BETWEEN:', equal: 'Format cells that are EQUAL TO:', text: 'Format cells that contain the text:', dup: 'Format cells that contain:', top: 'Format cells that rank in the TOP:', bottom: 'Format cells that rank in the BOTTOM:' };
    const key = type === 'cell' ? op : type === 'top' ? op : type;
    const first = book().value(si(), g.r1, g.c1);
    const body = `<label>${esc(t(labels[key]))}</label><div class="fld-row">${type === 'dup' ? `<select id="cf-v1"><option value="dup">${esc(t('Duplicate'))}</option><option value="unique">${esc(t('Unique'))}</option></select>` : `<input id="cf-v1" value="${type === 'top' ? 10 : typeof first === 'number' ? first : ''}" style="width:120px" dir="auto">`}${op === 'between' ? ` ${esc(t('and'))} <input id="cf-v2" style="width:120px">` : ''}${type === 'top' ? `<label class="chk"><input type="checkbox" id="cf-pct"> %</label>` : ''}</div>
      <div class="fld-row"><label>${esc(t('with'))}</label><select id="cf-st">${CF_STYLES.map(([l], i) => `<option value="${i}">${esc(t(l))}</option>`).join('')}</select></div>`;
    const r = await FW.dialog({ title: t('Conditional Formatting'), width: 420, body });
    if (r.value !== 'ok') return;
    const q = (x) => r.el.querySelector(x); const style = CF_STYLES[+q('#cf-st').value][1];
    let rule;
    if (type === 'cell') rule = { g, type: 'cell', op, v1: FW.fromHindi(q('#cf-v1').value), v2: q('#cf-v2') ? FW.fromHindi(q('#cf-v2').value) : null, style };
    else if (type === 'text') rule = { g, type: 'text', text: q('#cf-v1').value, style };
    else if (type === 'dup') rule = { g, type: q('#cf-v1').value, style };
    else if (type === 'top') rule = { g, type: 'top', bottom: op === 'bottom', rank: Math.max(1, +FW.fromHindi(q('#cf-v1').value) || 10), percent: q('#cf-pct').checked, style };
    if (rule.type === 'cell' && isNaN(+rule.v1) && rule.v1 !== '') rule.v1 = '"' + rule.v1.replace(/"/g, '""') + '"';
    A.change('Conditional Formatting', () => sh().cond.push(rule));
  }
  function cfMenu() {
    const add = (rule) => () => A.change('Conditional Formatting', () => sh().cond.push({ g: A.sel(), ...rule }));
    return [
      { label: t('Highlight Cells Rules'), icon: 'condFormat', sub: [
        { label: t('Greater Than...'), action: () => cfRule('cell', 'greaterThan') }, { label: t('Less Than...'), action: () => cfRule('cell', 'lessThan') },
        { label: t('Between...'), action: () => cfRule('cell', 'between') }, { label: t('Equal To...'), action: () => cfRule('cell', 'equal') },
        { label: t('Text that Contains...'), action: () => cfRule('text') }, { label: t('Duplicate Values...'), action: () => cfRule('dup') } ] },
      { label: t('Top/Bottom Rules'), sub: [
        { label: t('Top 10 Items...'), action: () => cfRule('top', 'top') }, { label: t('Bottom 10 Items...'), action: () => cfRule('top', 'bottom') },
        { label: t('Above Average'), action: add({ type: 'avg', below: false, style: CF_STYLES[2][1] }) }, { label: t('Below Average'), action: add({ type: 'avg', below: true, style: CF_STYLES[0][1] }) } ] },
      { label: t('Data Bars'), sub: ['#638EC6', '#63BE7B', '#FF555A', '#FFB628', '#008AEF', '#D6007B'].map(c => ({ iconHTML: `<span class="cf-sw" style="background:linear-gradient(90deg,${c},#fff)"></span>`, label: t({ '#638EC6': 'Blue Data Bar', '#63BE7B': 'Green Data Bar', '#FF555A': 'Red Data Bar', '#FFB628': 'Orange Data Bar', '#008AEF': 'Light Blue Data Bar', '#D6007B': 'Purple Data Bar' }[c]), action: add({ type: 'bar', color: c }) })) },
      { label: t('Color Scales'), sub: [['#F8696B', '#FFEB84', '#63BE7B'], ['#63BE7B', '#FFEB84', '#F8696B'], ['#F8696B', '#FFFFFF', '#5A8AC6'], ['#FFFFFF', '#63BE7B'], ['#63BE7B', '#FFFFFF'], ['#FFFFFF', '#F8696B']].map(cs => ({ iconHTML: `<span class="cf-sw" style="background:linear-gradient(90deg,${cs.join(',')})"></span>`, label: cs.length === 3 ? t('3-Color Scale') : t('2-Color Scale'), action: add({ type: 'scale', colors: cs }) })) },
      { sep: true },
      { label: t('Clear Rules from Selected Cells'), action: () => { const g = A.sel(); A.change('Clear Rules', () => { sh().cond = sh().cond.filter(cf => cf.g.r2 < g.r1 || cf.g.r1 > g.r2 || cf.g.c2 < g.c1 || cf.g.c1 > g.c2); }); } },
      { label: t('Clear Rules from Entire Sheet'), action: () => A.change('Clear Rules', () => { sh().cond = []; }) },
    ];
  }

  // ================================================================ cell styles and table styles
  const CELL_STYLES = [
    ['Good, Bad and Neutral', [['Normal', {}], ['Bad', { fill: '#FFC7CE', color: '#9C0006' }], ['Good', { fill: '#C6EFCE', color: '#006100' }], ['Neutral', { fill: '#FFEB9C', color: '#9C5700' }]]],
    ['Data and Model', [['Calculation', { fill: '#F2F2F2', color: '#FA7D00', b: true, bd: { t: { s: 'thin', c: '#7F7F7F' }, b: { s: 'thin', c: '#7F7F7F' }, l: { s: 'thin', c: '#7F7F7F' }, r: { s: 'thin', c: '#7F7F7F' } } }], ['Check Cell', { fill: '#A5A5A5', color: '#FFFFFF', b: true, bd: { t: { s: 'double', c: '#3F3F3F' }, b: { s: 'double', c: '#3F3F3F' }, l: { s: 'double', c: '#3F3F3F' }, r: { s: 'double', c: '#3F3F3F' } } }], ['Input', { fill: '#FFCC99', color: '#3F3F76', bd: { t: { s: 'thin', c: '#7F7F7F' }, b: { s: 'thin', c: '#7F7F7F' }, l: { s: 'thin', c: '#7F7F7F' }, r: { s: 'thin', c: '#7F7F7F' } } }], ['Output', { fill: '#F2F2F2', color: '#3F3F3F', b: true, bd: { t: { s: 'thin', c: '#3F3F3F' }, b: { s: 'thin', c: '#3F3F3F' }, l: { s: 'thin', c: '#3F3F3F' }, r: { s: 'thin', c: '#3F3F3F' } } }], ['Note', { fill: '#FFFFCC', bd: { t: { s: 'thin', c: '#B2B2B2' }, b: { s: 'thin', c: '#B2B2B2' }, l: { s: 'thin', c: '#B2B2B2' }, r: { s: 'thin', c: '#B2B2B2' } } }], ['Warning Text', { color: '#FF0000' }], ['Explanatory Text', { color: '#7F7F7F', i: true }], ['Linked Cell', { color: '#FA7D00', bd: { b: { s: 'double', c: '#FF8001' } } }]]],
    ['Titles and Headings', [['Title', { sz: 18, b: true, color: '#0F3D3E' }], ['Heading 1', { sz: 15, b: true, color: '#0F3D3E', bd: { b: { s: 'thick', c: '#0F6B6F' } } }], ['Heading 2', { sz: 13, b: true, color: '#0F3D3E', bd: { b: { s: 'thick', c: '#7FBFB9' } } }], ['Heading 3', { b: true, color: '#0F3D3E', bd: { b: { s: 'medium', c: '#A9D4CF' } } }], ['Total', { b: true, bd: { t: { s: 'thin', c: '#0F6B6F' }, b: { s: 'double', c: '#0F6B6F' } } }]]],
    ['Themed Cell Styles', [['Accent 1', { fill: '#0F6B6F', color: '#FFFFFF' }], ['Accent 2', { fill: '#1D7F4E', color: '#FFFFFF' }], ['Accent 3', { fill: '#C85A35', color: '#FFFFFF' }], ['Accent 4', { fill: '#F2B52B' }], ['20% - Accent 1', { fill: '#D2E9E7' }], ['20% - Accent 2', { fill: '#D5EDDF' }], ['20% - Accent 3', { fill: '#F6DED5' }], ['20% - Accent 4', { fill: '#FCF0D2' }]]],
  ];
  function cellStyleMenu() {
    const el = document.createElement('div'); el.className = 'cs-grid';
    el.innerHTML = CELL_STYLES.map(([grp, items]) => `<h4>${esc(t(grp))}</h4>` + items.map(([n, s]) => `<button data-n="${esc(n)}" style="${s.fill ? 'background:' + s.fill + ';' : 'background:#fff;'}${s.color ? 'color:' + s.color + ';' : ''}${s.b ? 'font-weight:bold;' : ''}${s.i ? 'font-style:italic;' : ''}${s.bd && s.bd.b ? `border-bottom:${s.bd.b.s === 'thick' ? 3 : s.bd.b.s === 'double' ? '3px double' : 2}px solid ${s.bd.b.c};` : ''}">${esc(t(n))}</button>`).join('')).join('');
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (!b) return; const s = CELL_STYLES.flatMap(x => x[1]).find(x => x[0] === b.dataset.n)[1]; FW.closeMenus(); A.applyStyle('Cell Style', (st) => (b.dataset.n === 'Normal' ? { nf: st.nf } : { ...st, fill: null, color: null, b: null, i: null, bd: null, sz: null, ...s })); });
    return [{ element: el }];
  }
  const TABLE_STYLES = [['#0F6B6F', '#E3F1EF'], ['#1D7F4E', '#E2F2E8'], ['#2B6CC4', '#E1ECF8'], ['#C85A35', '#FAE7DF'], ['#7D3CBE', '#EEE3F8'], ['#5D6567', '#EEF0F0'], ['#B8860B', '#FBF3DC'], ['#0F3D3E', '#DCE6E5'], ['#A8462A', '#F3E1DA'], ['#333333', '#F2F2F2']];
  function formatAsTable(i, g) {
    const [head, band] = TABLE_STYLES[i]; g = g || A.dataRange(); const s = sh();
    A.change('Format as Table', () => {
      book().setStyle(s, g, (st, r, c) => {
        const bd = { b: { s: 'thin', c: head } };
        if (r === g.r1) return { ...st, fill: head, color: '#FFFFFF', b: true, bd };
        return { ...st, fill: (r - g.r1) % 2 ? band : null, bd };
      });
      if (!s.filter) s.filter = { g, crit: {}, hidden: [] };
    });
  }
  function tableStyleMenu(cb) {
    const el = document.createElement('div'); el.className = 'ts-grid';
    el.innerHTML = TABLE_STYLES.map(([h, b], i) => `<button data-i="${i}"><svg width="54" height="38">${[0, 1, 2, 3, 4].map(r => `<rect x="1" y="${1 + r * 7.2}" width="52" height="7.2" fill="${r === 0 ? h : r % 2 ? b : '#fff'}" stroke="${h}" stroke-width=".4"/>`).join('')}</svg></button>`).join('');
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; FW.closeMenus(); (cb || formatAsTable)(+b.dataset.i); });
    return [{ element: el }];
  }

  // ================================================================ data tools
  async function dataValidation() {
    const g = A.sel(); const cur = A.validationAt(sh().sel.r, sh().sel.c);
    const r = await FW.dialog({ title: t('Data Validation'), width: 420, buttons: [{ label: t('Clear All'), value: 'clear', left: true }, { label: t('OK'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }],
      body: `<div class="fld-row"><label>${esc(t('Allow:'))}</label><select id="dv-type"><option value="any">${esc(t('Any value'))}</option><option value="list"${cur ? ' selected' : ''}>${esc(t('List'))}</option></select></div><div class="fld-row"><label>${esc(t('Source:'))}</label><input id="dv-src" style="flex:1" dir="auto" value="${esc(cur ? cur.source : '')}" placeholder="${esc(t('e.g. Yes,No or =$A$1:$A$5'))}"></div>` });
    if (r.value === 'cancel') return;
    const type = r.el.querySelector('#dv-type').value, src = r.el.querySelector('#dv-src').value.trim();
    A.change('Data Validation', () => { const s = sh(); s.validations = s.validations.filter(v => v.g.r2 < g.r1 || v.g.r1 > g.r2 || v.g.c2 < g.c1 || v.g.c1 > g.c2); if (r.value === 'ok' && type === 'list' && src) s.validations.push({ g, type: 'list', source: /^=/.test(src) ? src.slice(1) : '"' + src.replace(/[،؛;]/g, ',') + '"' }); });
  }
  async function textToColumns() {
    const g = A.sel(); const s = sh();
    const r = await FW.dialog({ title: t('Convert Text to Columns'), width: 360, body: `<label>${esc(t('Delimiters:'))}</label><div>${[['tab', 'Tab'], ['comma', 'Comma'], ['semi', 'Semicolon'], ['space', 'Space']].map(([k, l]) => `<label class="chk" style="display:block"><input type="checkbox" data-d="${k}"${k === 'comma' ? ' checked' : ''}> ${esc(t(l))}</label>`).join('')}<div class="fld-row"><label class="chk"><input type="checkbox" data-d="other"> ${esc(t('Other:'))}</label><input id="tc-other" maxlength="1" style="width:40px"></div></div>` });
    if (r.value !== 'ok') return;
    const ds = Array.from(r.el.querySelectorAll('[data-d]:checked')).map(x => ({ tab: '\t', comma: ',|،', semi: ';|؛', space: ' ', other: r.el.querySelector('#tc-other').value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }[x.dataset.d])).filter(Boolean);
    if (!ds.length) return; const re = new RegExp(ds.join('|'));
    A.change('Text to Columns', () => { for (let rr = g.r1; rr <= Math.min(g.r2, s.used().r2); rr++) { const cell = s.get(rr, g.c1); if (!cell || typeof cell.v !== 'string') continue; cell.v.split(re).forEach((part, j) => book().input(s, rr, g.c1 + j, part.trim())); } });
  }
  async function removeDuplicates() {
    const g = A.dataRange(); const s = sh(); const head = A.guessHeader(g);
    const r = await FW.dialog({ title: t('Remove Duplicates'), width: 360, body: `<label class="chk"><input type="checkbox" id="rd-head"${head ? ' checked' : ''}> ${esc(t('My data has headers'))}</label><p>${esc(t('Columns:'))}</p><div class="list-box" style="height:140px">${range(g.c1, g.c2).map(c => `<label class="chk" style="display:block;padding:2px 6px"><input type="checkbox" data-c="${c}" checked> ${esc(head ? String(book().value(si(), g.r1, c) ?? '') : t('Column') + ' ' + E.colName(c))}</label>`).join('')}</div>` });
    if (r.value !== 'ok') return;
    const cols = Array.from(r.el.querySelectorAll('[data-c]:checked')).map(x => +x.dataset.c); const hdr = r.el.querySelector('#rd-head').checked;
    let removed = 0;
    A.change('Remove Duplicates', () => {
      const seen = new Set(); const keep = [];
      for (let rr = g.r1 + (hdr ? 1 : 0); rr <= g.r2; rr++) { const k = JSON.stringify(cols.map(c => { const v = book().value(si(), rr, c); return typeof v === 'string' ? v.toLowerCase() : v; })); if (seen.has(k)) { removed++; continue; } seen.add(k); keep.push(range(g.c1, g.c2).map(c => s.get(rr, c) || null)); }
      const r0 = g.r1 + (hdr ? 1 : 0);
      for (let rr = r0; rr <= g.r2; rr++) for (let c = g.c1; c <= g.c2; c++) s.set(rr, c, null);
      keep.forEach((row, i) => row.forEach((cell, j) => s.set(r0 + i, g.c1 + j, cell)));
    });
    FW.alert(esc(removed ? `${removed} ${t('duplicate values found and removed.')}` : t('No duplicate values found.')), t('Noon Sheets'));
  }

  // ================================================================ names
  async function defineName() {
    const g = A.sel(); const s = sh();
    const guess = String(book().value(si(), g.r1 > 0 ? g.r1 - 1 : g.r1, g.c1) || '').replace(/[^A-Za-z0-9_؀-ۿ]/g, '_').replace(/^(\d)/, '_$1');
    const r = await FW.dialog({ title: t('New Name'), width: 400, body: `<div class="fld-row"><label>${esc(t('Name:'))}</label><input id="dn-n" style="flex:1" value="${esc(typeof book().value(si(), g.r1 - 1, g.c1) === 'string' ? guess : '')}" dir="auto"></div><div class="fld-row"><label>${esc(t('Refers to:'))}</label><input id="dn-r" style="flex:1" data-notr value="=${esc(E.quoteSheet(s.name) + '!' + A.absRange(g))}"></div>` });
    if (r.value !== 'ok') return;
    const n = r.el.querySelector('#dn-n').value.trim(), ref = r.el.querySelector('#dn-r').value.trim().replace(/^=/, '');
    if (!/^[A-Za-z_؀-ۿ][A-Za-z0-9_.؀-ۿ]*$/.test(n) || E.parseRef(n)) { FW.alert(esc(t('The name that you entered is not valid.')), t('Noon Sheets')); return; }
    A.change('Define Name', () => { book().names = book().names.filter(x => x.name.toLowerCase() !== n.toLowerCase()); book().names.push({ name: n, ref, local: null }); book().touch(); }, 'book');
  }
  async function nameManager() {
    const r = await FW.dialog({ title: t('Name Manager'), width: 520, buttons: [{ label: t('New...'), value: 'new', left: true }, { label: t('Delete'), value: 'del', left: true }, { label: t('Close'), value: 'close', default: true, cancel: true }],
      body: `<div class="list-box" id="nm-list" style="height:220px" data-notr>${book().names.map((n, i) => `<div data-i="${i}" style="display:flex;gap:10px"><b style="min-width:140px">${esc(n.name)}</b><span>=${esc(n.ref)}</span></div>`).join('') || `<div style="color:#777">${esc(t('No names defined.'))}</div>`}</div>`,
      onInit: (d) => d.querySelectorAll('[data-i]').forEach(x => x.onclick = () => d.querySelectorAll('[data-i]').forEach(y => y.classList.toggle('sel', y === x))),
      onButton: (v, d) => { if (v === 'del') { const s2 = d.querySelector('.sel'); if (s2) { const i = +s2.dataset.i; A.change('Delete Name', () => { book().names.splice(i, 1); book().touch(); }, 'book'); s2.remove(); } return false; } return true; } });
    if (r.value === 'new') defineName();
  }

  // ================================================================ zoom, page setup
  async function zoomDialog() {
    const z = Math.round(sh().zoom * 100);
    const r = await FW.dialog({ title: t('Zoom'), width: 240, body: [200, 100, 75, 50, 25].map(v => `<label class="chk" style="display:block"><input type="radio" name="zm" value="${v}"${v === z ? ' checked' : ''}> ${Suite.digits(v + '%', AR())}</label>`).join('') + `<label class="chk" style="display:block"><input type="radio" name="zm" value="fit"> ${esc(t('Fit selection'))}</label><label class="chk"><input type="radio" name="zm" value="c"${[200, 100, 75, 50, 25].includes(z) ? '' : ' checked'}> ${esc(t('Custom:'))}</label> <input id="zm-c" style="width:50px" value="${z}">%` });
    if (r.value !== 'ok') return;
    const v = r.el.querySelector('input[name=zm]:checked').value;
    if (v === 'fit') zoomToSelection(); else G.setZoom((v === 'c' ? +FW.fromHindi(r.el.querySelector('#zm-c').value) : +v) / 100);
  }
  function zoomToSelection() { const g = A.sel(); const w = G.cx(g.c2 + 1) - G.cx(g.c1), h = G.ry(g.r2 + 1) - G.ry(g.r1); const A2 = $('#grid-area'); G.setZoom(Math.min((A2.clientWidth - 60) / w, (A2.clientHeight - 40) / h, 4)); G.scrollIntoView(g.r1, g.c1); }
  const PAGE = { A4: [8.27, 11.69], Letter: [8.5, 11], Legal: [8.5, 14], A3: [11.69, 16.54], A5: [5.83, 8.27] };
  const MARG = { normal: [0.7, 0.75], wide: [1, 1], narrow: [0.25, 0.75] };
  async function pageSetup() {
    const P = sh().print;
    const r = await FW.dialog({ title: t('Page Setup'), width: 400, body: `<div class="fld-row"><label>${esc(t('Orientation:'))}</label><select id="ps-o"><option value="portrait">${esc(t('Portrait'))}</option><option value="landscape"${P.orient === 'landscape' ? ' selected' : ''}>${esc(t('Landscape'))}</option></select></div>
      <div class="fld-row"><label>${esc(t('Paper size:'))}</label><select id="ps-s">${Object.keys(PAGE).map(k => `<option${P.size === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="fld-row"><label>${esc(t('Margins:'))}</label><select id="ps-m">${['normal', 'wide', 'narrow'].map(k => `<option value="${k}"${P.margins === k ? ' selected' : ''}>${esc(t({ normal: 'Normal', wide: 'Wide', narrow: 'Narrow' }[k]))}</option>`).join('')}</select></div>
      <div class="fld-row"><label>${esc(t('Scaling:'))}</label><select id="ps-f"><option value="none">${esc(t('No Scaling'))}</option><option value="width"${P.fit === 'width' ? ' selected' : ''}>${esc(t('Fit All Columns on One Page'))}</option><option value="page"${P.fit === 'page' ? ' selected' : ''}>${esc(t('Fit Sheet on One Page'))}</option></select></div>
      <label class="chk"><input type="checkbox" id="ps-g"${P.gridlines ? ' checked' : ''}> ${esc(t('Print gridlines'))}</label><br><label class="chk"><input type="checkbox" id="ps-h"${P.headings ? ' checked' : ''}> ${esc(t('Print row and column headings'))}</label><br><label class="chk"><input type="checkbox" id="ps-c"${P.center ? ' checked' : ''}> ${esc(t('Center on page horizontally'))}</label><br><label class="chk"><input type="checkbox" id="ps-n"${P.pageNumbers !== false ? ' checked' : ''}> ${esc(t('Page numbers in the footer'))}</label>` });
    if (r.value !== 'ok') return;
    const q = (x) => r.el.querySelector(x);
    A.change('Page Setup', () => Object.assign(sh().print, { orient: q('#ps-o').value, size: q('#ps-s').value, margins: q('#ps-m').value, fit: q('#ps-f').value, gridlines: q('#ps-g').checked, headings: q('#ps-h').checked, center: q('#ps-c').checked, pageNumbers: q('#ps-n').checked }));
  }

  // ================================================================ printing
  function printPages(opts = {}) {
    const bk = book(); if (bk.dirtyCalc) bk.recalc();
    const which = opts.what === 'book' ? bk.sheets.map((s, i) => i).filter(i => !bk.sheets[i].hidden) : [si()];
    let html = '', css = '', count = 0;
    const first = bk.sheets[which[0]];
    let [pw, ph] = PAGE[first.print.size] || PAGE.A4; if (first.print.orient === 'landscape') [pw, ph] = [ph, pw];
    const pages = [];
    for (const k of which) {
      const s = bk.sheets[k]; const P = s.print;
      let [W, H] = PAGE[P.size] || PAGE.A4; if (P.orient === 'landscape') [W, H] = [H, W];
      const [mx, my] = MARG[P.margins] || MARG.normal;
      let area = opts.what === 'selection' && k === si() ? G.selRange() : P.area;
      if (!area) { const e = s.extent(); area = { r1: 0, c1: 0, r2: Math.max(0, e.r2), c2: Math.max(0, e.c2) }; for (const o of s.charts.concat(s.images)) { const cR = rowAt(s, o.y + o.h), cC = colAt(s, o.x + o.w); area.r2 = Math.max(area.r2, cR); area.c2 = Math.max(area.c2, cC); } }
      const cols = range(area.c1, area.c2).filter(c => s.colWidth(c) > 0), rows = range(area.r1, area.r2).filter(r => s.rowHeight(r) > 0);
      const headW = P.headings ? 36 : 0, headH = P.headings ? 18 : 0;
      const availW = (W - 2 * mx) * 96 - headW, availH = (H - 2 * my) * 96 - 24 - headH;
      const totW = cols.reduce((a, c) => a + s.colWidth(c), 0), totH = rows.reduce((a, r) => a + s.rowHeight(r), 0);
      let scale = 1;
      if (P.fit === 'width') scale = Math.min(1, availW / totW); else if (P.fit === 'page') scale = Math.min(1, availW / totW, availH / totH);
      const chunk = (list, size, avail) => { const out = []; let cur = [], acc = 0; for (const i of list) { const sz = size(i) * scale; if (cur.length && acc + sz > avail) { out.push(cur); cur = []; acc = 0; } cur.push(i); acc += sz; } if (cur.length) out.push(cur); return out; };
      const colChunks = chunk(cols, (c) => s.colWidth(c), availW), rowChunks = chunk(rows, (r) => s.rowHeight(r), availH);
      for (const cc of colChunks) for (const rr of rowChunks) pages.push({ s, k, cc, rr, W, H, mx, my, scale, P });
    }
    const total = pages.length;
    pages.forEach((pg, n) => {
      const { s, k, cc, rr, W, H, mx, my, scale, P } = pg;
      const mIdx = s.mergeIndex();
      let t2 = `<table dir="${s.rtl ? 'rtl' : 'ltr'}" style="border-collapse:collapse;table-layout:fixed;${P.center ? 'margin:0 auto;' : ''}zoom:${scale}"><colgroup>${P.headings ? '<col style="width:36px">' : ''}${cc.map(c => `<col style="width:${s.colWidth(c)}px">`).join('')}</colgroup>`;
      if (P.headings) t2 += `<tr style="height:18px"><td style="background:#eee;border:1px solid #bbb"></td>${cc.map(c => `<td style="background:#eee;border:1px solid #bbb;text-align:center;font:10px Arial">${E.colName(c)}</td>`).join('')}</tr>`;
      for (const r of rr) {
        t2 += `<tr style="height:${s.rowHeight(r)}px">${P.headings ? `<td style="background:#eee;border:1px solid #bbb;text-align:center;font:10px Arial">${r + 1}</td>` : ''}`;
        for (const c of cc) {
          const m = mIdx.get(M.key(r, c));
          if (m && (m.r1 !== r || m.c1 !== c)) { if (!(m.r1 < rr[0] || m.c1 < cc[0])) continue; }
          let span = '';
          if (m && m.r1 === r && m.c1 === c) { const rs = rr.filter(x => x >= m.r1 && x <= m.r2).length, cs = cc.filter(x => x >= m.c1 && x <= m.c2).length; span = `${rs > 1 ? ` rowspan="${rs}"` : ''}${cs > 1 ? ` colspan="${cs}"` : ''}`; }
          const cell = s.get(r, c); const st = (cell && cell.s) || {}; const d = cell ? G.display(k, r, c, cell) : null;
          const bd = st.bd || {}; const side = (x) => (x ? `${x.s === 'double' ? '3px double' : (x.s === 'medium' ? 2 : x.s === 'thick' ? 3 : 1) + 'px ' + (/dash/.test(x.s) ? 'dashed' : /dot|hair/.test(x.s) ? 'dotted' : 'solid')} ${x.c || '#000'}` : P.gridlines ? '1px solid #c8c8c8' : 'none');
          const L = s.rtl ? bd.r : bd.l, R = s.rtl ? bd.l : bd.r;
          const style = `border-top:${side(bd.t)};border-bottom:${side(bd.b)};border-left:${side(L)};border-right:${side(R)};${st.fill ? 'background:' + st.fill + ';' : ''}font:${st.i ? 'italic ' : ''}${st.b ? 'bold ' : ''}${(st.sz || 11)}pt ${G.fontStack(st.font)};color:${(d && d.color) || st.color || '#000'};text-align:${d ? d.align : 'left'};vertical-align:${st.va === 'top' ? 'top' : st.va === 'middle' ? 'middle' : 'bottom'};padding:0 3px;overflow:hidden;white-space:${st.wrap ? 'pre-wrap' : 'nowrap'};${st.u ? 'text-decoration:underline;' : ''}${st.st ? 'text-decoration:line-through;' : ''}`;
          t2 += `<td${span} style="${style}"${d && d.rtl ? ' dir="rtl"' : ''}>${d ? esc(d.text) : ''}</td>`;
        }
        t2 += '</tr>';
      }
      t2 += '</table>';
      // charts and pictures on this page
      let objs = '';
      const x0 = cc.length ? IO.colPx(s, cc[0]) : 0, y0 = rr.length ? IO.rowPx(s, rr[0]) : 0;
      const x1 = x0 + cc.reduce((a, c) => a + s.colWidth(c), 0), y1 = y0 + rr.reduce((a, r) => a + s.rowHeight(r), 0);
      for (const o of s.charts.concat(s.images)) {
        if (o.x >= x1 || o.y >= y1 || o.x + o.w <= x0 || o.y + o.h <= y0) continue;
        const inner = o.src ? `<img src="${esc(o.src)}" style="width:100%;height:100%">` : Charts.render(book(), s, o, Math.round(o.w), Math.round(o.h));
        objs += `<div style="position:absolute;top:${(o.y - y0) * scale + (P.headings ? 18 : 0)}px;${s.rtl ? 'right' : 'left'}:${(o.x - x0) * scale + (P.headings ? 36 : 0)}px;width:${o.w * scale}px;height:${o.h * scale}px">${inner}</div>`;
      }
      const foot = P.pageNumbers !== false ? `<div style="position:absolute;bottom:${my * 0.45}in;left:0;right:0;text-align:center;font:9pt Calibri,Arial">${esc(AR() ? `صفحة ${Suite.digits(n + 1, true)} من ${Suite.digits(total, true)}` : `Page ${n + 1} of ${total}`)}</div>` : '';
      html += `<div class="print-page" style="width:${W}in;height:${H}in;box-sizing:border-box;padding:${my}in ${mx}in;background:#fff;position:relative"><div style="position:relative">${t2}${objs}</div>${foot}</div>`;
      count++;
    });
    if (!pages.length) html = `<div class="print-page" style="width:${pw}in;height:${ph}in;background:#fff"></div>`;
    return { html, css, width: pw, height: ph, count: (AR() ? Suite.digits(count, true) + ' صفحة' : count + (count === 1 ? ' page' : ' pages')) };
  }
  const colAt = (s, x) => { let acc = 0, c = 0; while (c < 16383 && acc + s.colWidth(c) <= x) { acc += s.colWidth(c); c++; } return c; };
  const rowAt = (s, y) => { let acc = 0, r = 0; while (r < 1048575 && acc + s.rowHeight(r) <= y) { acc += s.rowHeight(r); r++; } return r; };

  // ================================================================ templates
  const TPL = {
    blank: { title: 'Blank workbook', icon: 'sheetsIcon' },
    budget: { title: 'Monthly budget', icon: 'currency' },
    invoice: { title: 'Invoice', icon: 'letter' },
    attendance: { title: 'Attendance sheet', icon: 'fnDate' },
    grades: { title: 'Student grades', icon: 'fnMath' },
    loan: { title: 'Loan calculator', icon: 'fnFinance' },
  };
  function buildTemplate(k) {
    const b = A.newBook(); const s = b.sheets[0]; const ar = AR();
    const put = (ref, v, st) => { const g = E.parseRef(ref); b.input(s, g.r1, g.c1, v); if (st) b.setStyle(s, g, st); };
    const head = { b: true, fill: '#0F6B6F', color: '#FFFFFF', ha: 'center' };
    const title = { b: true, sz: 18, color: '#0F3D3E' };
    const money = { nf: ar ? '#,##0 "د.ع"' : '$#,##0.00' };
    if (k === 'budget') {
      s.name = ar ? 'الميزانية' : 'Budget';
      put('A1', ar ? 'الميزانية الشهرية' : 'Monthly Budget', title);
      put('A3', ar ? 'البند' : 'Item', head); put('B3', ar ? 'المخطط' : 'Planned', head); put('C3', ar ? 'الفعلي' : 'Actual', head); put('D3', ar ? 'الفرق' : 'Difference', head);
      const items = ar ? ['الإيجار', 'الكهرباء', 'الماء', 'الإنترنت', 'الطعام', 'النقل', 'التعليم', 'الصحة', 'أخرى'] : ['Rent', 'Electricity', 'Water', 'Internet', 'Food', 'Transport', 'Education', 'Health', 'Other'];
      items.forEach((n, i) => { const r = 4 + i; put('A' + r, n); put('B' + r, ''); put('C' + r, ''); put('D' + r, `=B${r}-C${r}`); });
      const tr = 4 + items.length; put('A' + tr, ar ? 'المجموع' : 'Total', { b: true }); put('B' + tr, `=SUM(B4:B${tr - 1})`, { b: true }); put('C' + tr, `=SUM(C4:C${tr - 1})`, { b: true }); put('D' + tr, `=SUM(D4:D${tr - 1})`, { b: true });
      b.setStyle(s, { r1: 3, c1: 1, r2: tr - 1, c2: 3 }, money); b.setStyle(s, { r1: tr - 1, c1: 0, r2: tr - 1, c2: 3 }, { bd: { t: { s: 'thin', c: '#0F6B6F' }, b: { s: 'double', c: '#0F6B6F' } } });
      s.colW.set(0, 160); s.colW.set(1, 110); s.colW.set(2, 110); s.colW.set(3, 110);
      s.cond.push({ g: { r1: 3, c1: 3, r2: tr - 2, c2: 3 }, type: 'cell', op: 'lessThan', v1: '0', style: { fill: '#FFC7CE', color: '#9C0006' } });
    } else if (k === 'invoice') {
      s.name = ar ? 'فاتورة' : 'Invoice';
      put('A1', ar ? 'فاتورة' : 'INVOICE', { ...title, sz: 22 }); put('D1', ar ? 'رقم الفاتورة:' : 'Invoice No:', { b: true, ha: 'right' }); put('E1', '1001');
      put('D2', ar ? 'التاريخ:' : 'Date:', { b: true, ha: 'right' }); put('E2', '=TODAY()');
      put('A4', ar ? 'إلى:' : 'Bill To:', { b: true }); put('A5', ar ? 'اسم العميل' : 'Customer name');
      put('A8', ar ? 'الوصف' : 'Description', head); put('B8', '', head); put('C8', ar ? 'الكمية' : 'Qty', head); put('D8', ar ? 'سعر الوحدة' : 'Unit Price', head); put('E8', ar ? 'المبلغ' : 'Amount', head);
      s.merges.push({ r1: 7, c1: 0, r2: 7, c2: 1 });
      for (let r = 9; r <= 16; r++) { s.merges.push({ r1: r - 1, c1: 0, r2: r - 1, c2: 1 }); put('E' + r, `=IF(C${r}="","",C${r}*D${r})`); }
      put('D18', ar ? 'المجموع الفرعي' : 'Subtotal', { b: true }); put('E18', '=SUM(E9:E16)'); put('D19', ar ? 'الضريبة' : 'Tax', { b: true }); put('E19', '=E18*0'); put('D20', ar ? 'الإجمالي' : 'Total', { b: true, sz: 13 }); put('E20', '=E18+E19', { b: true, sz: 13 });
      b.setStyle(s, { r1: 8, c1: 3, r2: 19, c2: 4 }, money); b.setStyle(s, { r1: 8, c1: 0, r2: 15, c2: 4 }, { bd: { b: { s: 'thin', c: '#BFD8D5' } } });
      s.colW.set(0, 120); s.colW.set(1, 120); s.colW.set(2, 60); s.colW.set(3, 100); s.colW.set(4, 110); s.grid = false;
    } else if (k === 'attendance') {
      s.name = ar ? 'الحضور' : 'Attendance';
      put('A1', ar ? 'سجل الحضور الشهري' : 'Monthly Attendance', title);
      put('A3', '#', head); put('B3', ar ? 'الاسم' : 'Name', head);
      for (let d = 1; d <= 31; d++) { put(E.colName(1 + d) + '3', String(d), { ...head, sz: 9 }); s.colW.set(1 + d, 26); }
      put(E.colName(33) + '3', ar ? 'الحضور' : 'Present', head); put(E.colName(34) + '3', ar ? 'الغياب' : 'Absent', head);
      for (let i = 1; i <= 20; i++) { const r = 3 + i; put('A' + r, String(i), { ha: 'center' }); put(E.colName(33) + r, `=COUNTIF(C${r}:AG${r},"${ar ? 'ح' : 'P'}")`); put(E.colName(34) + r, `=COUNTIF(C${r}:AG${r},"${ar ? 'غ' : 'A'}")`); }
      s.validations.push({ g: { r1: 3, c1: 2, r2: 22, c2: 32 }, type: 'list', source: ar ? '"ح,غ,م"' : '"P,A,L"' });
      s.cond.push({ g: { r1: 3, c1: 2, r2: 22, c2: 32 }, type: 'text', text: ar ? 'غ' : 'A', style: { fill: '#FFC7CE', color: '#9C0006' } });
      b.setStyle(s, { r1: 3, c1: 0, r2: 22, c2: 34 }, { bd: { t: { s: 'thin', c: '#BFCBC9' }, b: { s: 'thin', c: '#BFCBC9' }, l: { s: 'thin', c: '#BFCBC9' }, r: { s: 'thin', c: '#BFCBC9' } } });
      s.colW.set(0, 32); s.colW.set(1, 150); s.freeze = { r: 3, c: 2 }; s.print.orient = 'landscape'; s.print.fit = 'width';
    } else if (k === 'grades') {
      s.name = ar ? 'الدرجات' : 'Grades';
      put('A1', ar ? 'درجات الطلاب' : 'Student Grades', title);
      const hd = ar ? ['الاسم', 'الشهر الأول', 'الشهر الثاني', 'نصف السنة', 'الشهر الثالث', 'المعدل', 'النتيجة'] : ['Name', 'Month 1', 'Month 2', 'Mid-year', 'Month 3', 'Average', 'Result'];
      hd.forEach((h, j) => put(E.colName(j) + '3', h, head));
      for (let r = 4; r <= 23; r++) { put('F' + r, `=IF(COUNT(B${r}:E${r})=0,"",ROUND(AVERAGE(B${r}:E${r}),0))`); put('G' + r, `=IF(F${r}="","",IF(F${r}>=50,"${ar ? 'ناجح' : 'Pass'}","${ar ? 'راسب' : 'Fail'}"))`); }
      s.cond.push({ g: { r1: 3, c1: 6, r2: 22, c2: 6 }, type: 'text', text: ar ? 'راسب' : 'Fail', style: { fill: '#FFC7CE', color: '#9C0006' } });
      s.cond.push({ g: { r1: 3, c1: 5, r2: 22, c2: 5 }, type: 'bar', color: '#63BE7B' });
      s.colW.set(0, 170); s.freeze = { r: 3, c: 0 };
    } else if (k === 'loan') {
      s.name = ar ? 'القرض' : 'Loan';
      put('A1', ar ? 'حاسبة القرض' : 'Loan Calculator', title);
      const rows = ar ? [['مبلغ القرض', 10000000], ['نسبة الفائدة السنوية', '8%'], ['المدة (سنوات)', 5]] : [['Loan amount', 10000], ['Annual interest rate', '8%'], ['Term (years)', 5]];
      rows.forEach(([l, v], i) => { put('A' + (3 + i), l, { b: true }); put('B' + (3 + i), String(v), { fill: '#FFF2CC' }); });
      b.setStyle(s, { r1: 2, c1: 1, r2: 2, c2: 1 }, money);
      put('A7', ar ? 'القسط الشهري' : 'Monthly payment', { b: true }); put('B7', '=-PMT(B4/12,B5*12,B3)', { ...money, b: true, fill: '#C6EFCE' });
      put('A8', ar ? 'مجموع المدفوعات' : 'Total payments', { b: true }); put('B8', '=B7*B5*12', money);
      put('A9', ar ? 'مجموع الفوائد' : 'Total interest', { b: true }); put('B9', '=B8-B3', money);
      s.colW.set(0, 180); s.colW.set(1, 150);
    }
    return b;
  }

  // ================================================================ commands
  const cmds = {
    undo: () => { if (G.editing) { G.cancelEdit(); return; } if (book().undo()) { A.switchSheet(book().active); G.loadSheetView(); A.refresh(); } },
    redo: () => { if (book().redo()) { G.loadSheetView(); A.refresh(); } },
    copy: () => { G.focus(); document.execCommand('copy'); },
    cut: () => { G.focus(); document.execCommand('cut'); },
    paste: () => A.pasteFromSystem('all'),
    formatPainter: () => { const st = A.curStyle(); FW.status(t('Click the cells to apply the formatting.')); const once = () => { setTimeout(() => A.applyStyle('Format Painter', () => ({ ...st })), 0); G.onSelect = prevSel; }; const prevSel = G.onSelect; G.onSelect = () => { prevSel(); if (!G.dragging) once(); }; },
    bold: () => A.toggleStyle('b', 'Bold'), italic: () => A.toggleStyle('i', 'Italic'), underline: () => A.toggleStyle('u', 'Underline'), strike: () => A.toggleStyle('st', 'Strikethrough'),
    growFont: () => { const sz = A.curStyle().sz || 11; const nx = FW.SIZES.find(x => x > sz) || sz + 2; A.applyStyle('Font Size', { sz: nx }); },
    shrinkFont: () => { const sz = A.curStyle().sz || 11; const nx = FW.SIZES.slice().reverse().find(x => x < sz) || Math.max(1, sz - 1); A.applyStyle('Font Size', { sz: nx }); },
    borderBottom: () => A.borders(A.lastBorder),
    fillColor: () => A.applyStyle('Fill Color', { fill: lastFill }),
    fontColor: () => A.applyStyle('Font Color', { color: lastColor }),
    vTop: () => A.applyStyle('Align', { va: 'top' }), vMiddle: () => A.applyStyle('Align', { va: 'middle' }), vBottom: () => A.applyStyle('Align', { va: null }),
    alignLeft: () => A.applyStyle('Align', { ha: A.curStyle().ha === 'left' ? null : 'left' }), alignCenter: () => A.applyStyle('Align', { ha: A.curStyle().ha === 'center' ? null : 'center' }), alignRight: () => A.applyStyle('Align', { ha: A.curStyle().ha === 'right' ? null : 'right' }),
    textRTL: () => A.applyStyle('Text Direction', { dir: A.curStyle().dir === 'rtl' ? null : 'rtl' }), textLTR: () => A.applyStyle('Text Direction', { dir: A.curStyle().dir === 'ltr' ? null : 'ltr' }),
    wrap: () => { A.toggleStyle('wrap', 'Wrap Text'); const g = A.sel(); for (let r = g.r1; r <= Math.min(g.r2, g.r1 + 500); r++) G.autoRowHeight(r); G.relayout(); },
    indent: () => A.applyStyle('Indent', { ind: Math.min(15, (A.curStyle().ind || 0) + 1), ha: A.curStyle().ha || (sh().rtl ? 'right' : 'left') }),
    outdent: () => A.applyStyle('Indent', { ind: Math.max(0, (A.curStyle().ind || 0) - 1) || null }),
    mergeCenter: () => A.merge('center'),
    currency: () => A.applyStyle('Currency', { nf: AR() ? A.CURRENCIES[0][0] : A.CURRENCIES[1][0] }),
    percent: () => A.applyStyle('Percent Style', { nf: '0%' }), comma: () => A.applyStyle('Comma Style', { nf: '#,##0.00' }),
    decInc: () => A.adjustDecimals(1), decDec: () => A.adjustDecimals(-1),
    formatCellsFont: () => A.formatCells('font'), formatCellsAlign: () => A.formatCells('alignment'), formatCellsNumber: () => A.formatCells('number'),
    autoSum: () => A.autoSum('SUM'),
    insertTable: () => formatAsTable(0),
    insertPicture: async () => { const src = await host.imageDialog(); if (src) A.addImage(src); },
    chart: (el) => A.insertChart(el.dataset.chart),
    newComment: () => A.editComment(), deleteComment: () => { const k = M.key(sh().sel.r, sh().sel.c); if (sh().comments.has(k)) A.change('Delete Comment', () => sh().comments.delete(k)); },
    prevComment: () => A.gotoComment(-1), nextComment: () => A.gotoComment(1),
    symbol: async () => { const syms = '©®™°±×÷≈≠≤≥∑√∞πΩ€£¥$¢§¶•…←→↑↓★☆✓✗☐☑♥◆●○■□▲▼ـ،؛؟٪٫٬﷼'.split(''); const r = await FW.dialog({ title: t('Symbol'), width: 360, buttons: [{ label: t('Close'), value: 'close', cancel: true, default: true }], body: `<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:3px" data-notr>${syms.map(c => `<button class="btn" data-s="${esc(c)}" style="min-width:0;font-size:16px">${esc(c)}</button>`).join('')}</div>`, onInit: (d) => d.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { if (G.editing) { const el = G.activeEditBox(); const p = el.selectionStart; el.value = el.value.slice(0, p) + b.dataset.s + el.value.slice(p); el.setSelectionRange(p + 1, p + 1); el.dispatchEvent(new Event('input')); } else { const cell = sh().get(sh().sel.r, sh().sel.c); G.startEdit(((cell && E.editText(cell.v)) || '') + b.dataset.s, 'edit'); } }) }); void r; },
    sheetRTL: () => { A.change('Sheet Right-to-Left', () => { sh().rtl = !sh().rtl; }); G.loadSheetView(); },
    pageSetup, insertFunction: () => insertFunction(), defineName, nameManager,
    showFormulas: () => { G.showFormulas = !G.showFormulas; G.draw(); A.updateRibbon(); },
    calcNow: () => { book().recalc(); G.draw(); A.renderObjects(); },
    sortAsc: () => A.sortQuick(true), sortDesc: () => A.sortQuick(false), sortDialog: () => A.sortDialog(), filter: () => A.toggleFilter(),
    clearFilter: () => { const f = sh().filter; if (f) A.change('Clear Filter', () => { f.crit = {}; A.reapplyFilter(); }); },
    textToColumns, removeDuplicates, dataValidation,
    zoomDialog, zoom100: () => G.setZoom(1), zoomSel: zoomToSelection, zoomIn: () => G.setZoom(sh().zoom + 0.1), zoomOut: () => G.setZoom(sh().zoom - 0.1),
    addSheet: () => A.addSheet(), sheetFirst: () => A.switchSheet(book().sheets.findIndex(s => !s.hidden)), sheetLast: () => A.switchSheet(book().sheets.length - 1 - book().sheets.slice().reverse().findIndex(s => !s.hidden)),
    sheetPrev: () => { let i = book().active - 1; while (i >= 0 && book().sheets[i].hidden) i--; if (i >= 0) A.switchSheet(i); }, sheetNext: () => { let i = book().active + 1; while (i < book().sheets.length && book().sheets[i].hidden) i++; if (i < book().sheets.length) A.switchSheet(i); },
    chartSwitch: () => A.chartEdit('Switch Row/Column', (c) => { c.byRow = !c.byRow; }),
    chartStacked: () => A.chartEdit('Stacked', (c) => { c.stacked = !c.stacked; }),
    chartTitle: async () => { const c = A.chartOf(); if (!c) return; const v = await FW.prompt(esc(t('Chart title:')), c.title || '', t('Chart Title')); if (v != null) A.chartEdit('Chart Title', (x) => { x.title = v; x.autoTitle = false; }); },
    chartData: async () => { const c = A.chartOf(); if (!c) return; const cur = c.g ? E.rangeName(c.g) : ''; const v = await FW.prompt(esc(t('Chart data range:')), cur, t('Select Data')); if (v == null) return; const g = E.parseRef(v.replace(/\$/g, '').replace(/^.*!/, '')); if (!g) { FW.alert(esc(t('Reference is not valid.')), t('Noon Sheets')); return; } A.chartEdit('Select Data', (x) => { x.g = g; x.series = null; x.cats = null; }); },
    deleteObject: () => A.deleteObject(),
  };
  let lastFill = '#FFFF00', lastColor = '#C00000';
  const colorMenu = (label, onPick, noColor) => [{ element: FW.palette({ onPick: (c) => onPick(c ? '#' + c : null), none: noColor ? t(noColor) : null, autoLabel: !noColor ? t('Automatic') : null }) }];

  // ================================================================ menus
  const menus = {
    pasteMenu: () => [
      { label: t('Paste'), icon: 'paste', action: () => A.pasteFromSystem('all') }, { label: t('Formulas'), action: () => A.pasteFromSystem('formulas'), disabled: !G.clip },
      { label: t('Values'), action: () => A.pasteFromSystem('values'), disabled: !G.clip }, { label: t('Formatting'), icon: 'formatPainter', action: () => A.pasteFromSystem('formats'), disabled: !G.clip },
      { label: t('Transpose'), action: () => A.pasteFromSystem('transpose'), disabled: !G.clip },
    ],
    fontMenu: () => FW.fonts.map(f => ({ html: `<span style="font-family:'${esc(f)}'">${esc(f)}</span>`, label: f, action: () => A.applyStyle('Font', { font: f === 'Calibri' ? null : f }) })),
    sizeMenu: () => FW.SIZES.map(s => ({ label: String(s), checked: (A.curStyle().sz || 11) === s, action: () => A.applyStyle('Font Size', { sz: s === 11 ? null : s }) })),
    bordersMenu: () => [['bottom', 'Bottom Border'], ['top', 'Top Border'], ['left', 'Left Border'], ['right', 'Right Border'], null, ['none', 'No Border'], ['all', 'All Borders'], ['outside', 'Outside Borders'], ['thickOutside', 'Thick Box Border'], ['inside', 'Inside Borders'], null, ['bottomDouble', 'Bottom Double Border'], ['thickBottom', 'Thick Bottom Border'], ['topBottom', 'Top and Bottom Border'], ['topDoubleBottom', 'Top and Double Bottom Border']].map(x => (x ? { label: t(x[1]), icon: 'borders', action: () => A.borders(x[0]) } : { sep: true })).concat([{ sep: true }, { label: t('More Borders...'), action: () => A.formatCells('border') }]),
    fillMenu: () => colorMenu('Fill Color', (c) => { lastFill = c; A.applyStyle('Fill Color', { fill: c }); }, 'No Fill'),
    fontColorMenu: () => colorMenu('Font Color', (c) => { lastColor = c || '#000000'; A.applyStyle('Font Color', { color: c && c !== '#000000' ? c : null }); }),
    mergeMenu: () => [{ label: t('Merge & Center'), icon: 'merge', action: () => A.merge('center') }, { label: t('Merge Across'), action: () => A.merge('across') }, { label: t('Merge Cells'), action: () => A.merge('merge') }, { label: t('Unmerge Cells'), action: () => A.merge('unmerge') }],
    currencyMenu: () => A.CURRENCIES.map(([code, l]) => ({ label: l, action: () => A.applyStyle('Currency', { nf: code }) })).concat([{ sep: true }, { label: t('More Number Formats...'), action: () => A.formatCells('number') }]),
    condMenu: cfMenu,
    cellStyleMenu,
    tableStyleMenu: () => tableStyleMenu(),
    insertMenu: () => [{ label: t('Insert Cells...'), icon: 'insertCells', action: () => A.cellsDialog(true) }, { label: t('Insert Sheet Rows'), icon: 'insertRow', action: A.insertRows }, { label: t('Insert Sheet Columns'), icon: 'insertCol', action: A.insertCols }, { sep: true }, { label: t('Insert Sheet'), icon: 'insertSheet', action: () => A.addSheet() }],
    deleteMenu: () => [{ label: t('Delete Cells...'), icon: 'deleteCells', action: () => A.cellsDialog(false) }, { label: t('Delete Sheet Rows'), action: A.deleteRows }, { label: t('Delete Sheet Columns'), action: A.deleteCols }, { sep: true }, { label: t('Delete Sheet'), action: () => A.deleteSheet() }],
    formatMenu: () => [
      { header: t('Cell Size') }, { label: t('Row Height...'), action: () => sizeDialog(false) }, { label: t('AutoFit Row Height'), action: () => { const g = A.sel(); A.change('AutoFit Row Height', () => { for (let r = g.r1; r <= Math.min(g.r2, sh().used().r2); r++) { sh().rowH.delete(r); G.autoRowHeight(r); } }); } },
      { label: t('Column Width...'), action: () => sizeDialog(true) }, { label: t('AutoFit Column Width'), action: () => G.autoFitCols(sh().sel.c) },
      { label: t('Default Width...'), action: async () => { const v = await FW.prompt(esc(t('Standard column width:')), String(Math.round((sh().defW - 5) / 7 * 100) / 100), t('Standard Width')); if (v != null && +v > 0) { A.change('Standard Width', () => { sh().defW = Math.round(+v * 7 + 5); }); } } },
      { header: t('Visibility') },
      { label: t('Hide & Unhide'), sub: [{ label: t('Hide Rows'), action: () => hideUnhide('rows', true) }, { label: t('Hide Columns'), action: () => hideUnhide('cols', true) }, { label: t('Hide Sheet'), action: () => A.tabMenu()[10].action() }, { sep: true }, { label: t('Unhide Rows'), action: () => hideUnhide('rows', false) }, { label: t('Unhide Columns'), action: () => hideUnhide('cols', false) }, { label: t('Unhide Sheet...'), action: () => A.unhideSheet(), disabled: !book().sheets.some(s => s.hidden) }] },
      { header: t('Organize Sheets') }, { label: t('Rename Sheet'), action: () => A.renameSheet(book().active) }, { label: t('Duplicate Sheet'), action: () => A.duplicateSheet() },
      { label: t('Tab Color'), icon: 'tabColor', sub: () => colorMenu('Tab Color', (c) => A.change('Tab Color', () => { sh().tabColor = c; }), 'No Color') },
      { sep: true }, { label: t('Format Cells...'), icon: 'formatCells', key: 'Ctrl+1', action: () => A.formatCells('number') },
    ],
    autoSumMenu: () => [['SUM', 'Sum'], ['AVERAGE', 'Average'], ['COUNT', 'Count Numbers'], ['MAX', 'Max'], ['MIN', 'Min']].map(([f, l]) => ({ label: t(l), action: () => A.autoSum(f) })).concat([{ sep: true }, { label: t('More Functions...'), action: () => insertFunction() }]),
    fillMenuEdit: () => [{ label: t('Down'), action: () => A.fillDir('down'), key: 'Ctrl+D' }, { label: t('Right'), action: () => A.fillDir('right'), key: 'Ctrl+R' }, { label: t('Up'), action: () => A.fillDir('up') }, { label: t('Left'), action: () => A.fillDir('left') }, { sep: true }, { label: t('Series...'), action: seriesDialog }],
    clearMenu: () => [{ label: t('Clear All'), action: () => A.change('Clear', () => book().clear(sh(), A.sel(), 'all')) }, { label: t('Clear Formats'), action: () => A.change('Clear Formats', () => book().clear(sh(), A.sel(), 'formats')) }, { label: t('Clear Contents'), key: 'Delete', action: () => A.change('Clear', () => book().clear(sh(), A.sel(), 'contents')) }, { label: t('Clear Comments'), action: () => A.change('Clear Comments', () => { const g = A.sel(); for (const k of Array.from(sh().comments.keys())) { const [r, c] = M.rc(k); if (r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2) sh().comments.delete(k); } }) }],
    sortFilterMenu: () => [{ label: t('Sort A to Z'), icon: 'sortAsc', action: () => A.sortQuick(true) }, { label: t('Sort Z to A'), icon: 'sortDesc', action: () => A.sortQuick(false) }, { label: t('Custom Sort...'), icon: 'sortDialog', action: () => A.sortDialog() }, { sep: true }, { label: t('Filter'), icon: 'filter', checked: !!sh().filter, action: () => A.toggleFilter() }, { label: t('Clear'), icon: 'filterClear', action: cmds.clearFilter, disabled: !sh().filter }, { label: t('Reapply'), action: () => A.reapplyFilter(), disabled: !sh().filter }],
    findMenu: () => [{ label: t('Find...'), icon: 'find', key: 'Ctrl+F', action: () => findReplace(false) }, { label: t('Replace...'), icon: 'replace', key: 'Ctrl+H', action: () => findReplace(true) }, { label: t('Go To...'), key: 'Ctrl+G', action: goToDialog }, { sep: true }, { label: t('Comments'), action: () => { const ks = Array.from(sh().comments.keys()); if (ks.length) { const [r, c] = M.rc(ks[0]); G.select(r, c); } } }],
    marginsMenu: () => [['normal', 'Normal'], ['wide', 'Wide'], ['narrow', 'Narrow']].map(([k, l]) => ({ label: t(l), checked: sh().print.margins === k, action: () => A.change('Margins', () => { sh().print.margins = k; }) })),
    orientMenu: () => [['portrait', 'Portrait'], ['landscape', 'Landscape']].map(([k, l]) => ({ label: t(l), icon: 'orientation', checked: sh().print.orient === k, action: () => A.change('Orientation', () => { sh().print.orient = k; }) })),
    sizeMenuPage: () => Object.keys(PAGE).map(k => ({ label: k, checked: sh().print.size === k, action: () => A.change('Size', () => { sh().print.size = k; }) })),
    printAreaMenu: () => [{ label: t('Set Print Area'), action: () => A.change('Print Area', () => { sh().print.area = A.sel(); }) }, { label: t('Clear Print Area'), action: () => A.change('Print Area', () => { sh().print.area = null; }), disabled: !sh().print.area }],
    fnCat: (el) => E.CATEGORIES[el.dataset.cat].split(' ').map(n => ({ label: n, title: E.DESCR[n] ? t(E.DESCR[n]) : '', action: () => insertFnText(n) })).concat([{ sep: true }, { label: t('Insert Function...'), icon: 'fx', action: () => insertFunction(el.dataset.cat) }]),
    fnMore: () => ['Statistical', 'Information'].map(c => ({ label: t(c), sub: E.CATEGORIES[c].split(' ').map(n => ({ label: n, action: () => insertFnText(n) })) })),
    useNameMenu: () => (book().names.length ? book().names.map(n => ({ label: n.name, action: () => { if (G.editing) { const el = G.activeEditBox(); const p = el.selectionStart; el.value = el.value.slice(0, p) + n.name + el.value.slice(p); el.dispatchEvent(new Event('input')); } else G.startEdit('=' + n.name, 'edit'); } })) : [{ label: t('No names defined.'), disabled: true }]),
    calcMenu: () => [{ label: t('Automatic'), checked: book().calcMode === 'auto', action: () => { book().calcMode = 'auto'; book().recalc(); G.draw(); } }, { label: t('Manual'), checked: book().calcMode === 'manual', action: () => { book().calcMode = 'manual'; } }],
    freezeMenu: () => [{ label: t('Freeze Panes'), icon: 'freeze', action: () => { const { r, c } = A.active(); A.change('Freeze Panes', () => { sh().freeze = { r, c }; }); } }, { label: t('Freeze Top Row'), action: () => A.change('Freeze Panes', () => { sh().freeze = { r: 1, c: 0 }; }) }, { label: t('Freeze First Column'), action: () => A.change('Freeze Panes', () => { sh().freeze = { r: 0, c: 1 }; }) }, { label: t('Unfreeze Panes'), disabled: !sh().freeze.r && !sh().freeze.c, action: () => A.change('Unfreeze Panes', () => { sh().freeze = { r: 0, c: 0 }; }) }],
    chartTypeMenu: () => Charts.TYPES.map(([k, l]) => ({ label: t(l), icon: { column: 'chColumn', bar: 'chBar', line: 'chLine', area: 'chArea', pie: 'chPie', doughnut: 'chDoughnut', scatter: 'chScatter' }[k], checked: A.chartOf() && A.chartOf().type === k, action: () => A.chartEdit('Change Chart Type', (c) => { c.type = k; }) })),
    legendMenu: () => [['none', 'None'], ['right', 'Show Legend at Right'], ['top', 'Show Legend at Top'], ['left', 'Show Legend at Left'], ['bottom', 'Show Legend at Bottom']].map(([k, l]) => ({ label: t(l), checked: A.chartOf() && (A.chartOf().legend || 'right') === k, action: () => A.chartEdit('Legend', (c) => { c.legend = k; }) })),
  };
  async function seriesDialog() {
    const g = A.sel(); const start = book().value(si(), g.r1, g.c1);
    const r = await FW.dialog({ title: t('Series'), width: 320, body: `<div class="fld-row"><label>${esc(t('Series in:'))}</label><select id="se-in"><option value="col"${g.r2 > g.r1 ? ' selected' : ''}>${esc(t('Columns'))}</option><option value="row"${g.c2 > g.c1 && g.r2 === g.r1 ? ' selected' : ''}>${esc(t('Rows'))}</option></select></div><div class="fld-row"><label>${esc(t('Step value:'))}</label><input id="se-step" value="1" style="width:80px"></div><div class="fld-row"><label>${esc(t('Stop value:'))}</label><input id="se-stop" style="width:80px"></div>` });
    if (r.value !== 'ok') return;
    const step = +FW.fromHindi(r.el.querySelector('#se-step').value) || 1, stop = r.el.querySelector('#se-stop').value !== '' ? +FW.fromHindi(r.el.querySelector('#se-stop').value) : null;
    const vert = r.el.querySelector('#se-in').value === 'col'; const s = sh();
    let v = typeof start === 'number' ? start : 1;
    A.change('Series', () => {
      const n = stop != null ? Math.floor((stop - v) / step) + 1 : (vert ? g.r2 - g.r1 + 1 : g.c2 - g.c1 + 1);
      for (let i = 0; i < n; i++) { const r2 = vert ? g.r1 + i : g.r1, c2 = vert ? g.c1 : g.c1 + i; const old = s.get(r2, c2) || {}; s.set(r2, c2, { s: old.s, v: +(v + step * i).toPrecision(15) }); }
    });
  }

  // ================================================================ context menu and keyboard
  document.getElementById('grid-scroll').addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const h = G.hit(e.clientX, e.clientY);
    const at = { x: e.clientX, y: e.clientY };
    if (h.area === 'colhead') { FW.openMenu(null, [{ label: t('Cut'), icon: 'cut', action: cmds.cut }, { label: t('Copy'), icon: 'copy', action: cmds.copy }, { label: t('Paste'), icon: 'paste', action: cmds.paste }, { sep: true }, { label: t('Insert'), icon: 'insertCol', action: A.insertCols }, { label: t('Delete'), icon: 'deleteCells', action: A.deleteCols }, { label: t('Clear Contents'), action: () => A.change('Clear', () => book().clear(sh(), A.sel(), 'contents')) }, { sep: true }, { label: t('Format Cells...'), icon: 'formatCells', action: () => A.formatCells('number') }, { label: t('Column Width...'), action: () => sizeDialog(true) }, { label: t('Hide'), action: () => hideUnhide('cols', true) }, { label: t('Unhide'), action: () => hideUnhide('cols', false) }], { at }); return; }
    if (h.area === 'rowhead') { FW.openMenu(null, [{ label: t('Cut'), icon: 'cut', action: cmds.cut }, { label: t('Copy'), icon: 'copy', action: cmds.copy }, { label: t('Paste'), icon: 'paste', action: cmds.paste }, { sep: true }, { label: t('Insert'), icon: 'insertRow', action: A.insertRows }, { label: t('Delete'), icon: 'deleteCells', action: A.deleteRows }, { label: t('Clear Contents'), action: () => A.change('Clear', () => book().clear(sh(), A.sel(), 'contents')) }, { sep: true }, { label: t('Format Cells...'), icon: 'formatCells', action: () => A.formatCells('number') }, { label: t('Row Height...'), action: () => sizeDialog(false) }, { label: t('Hide'), action: () => hideUnhide('rows', true) }, { label: t('Unhide'), action: () => hideUnhide('rows', false) }], { at }); return; }
    const hasNote = sh().comments.has(M.key(sh().sel.r, sh().sel.c));
    FW.openMenu(null, [
      { label: t('Cut'), icon: 'cut', key: 'Ctrl+X', action: cmds.cut }, { label: t('Copy'), icon: 'copy', key: 'Ctrl+C', action: cmds.copy }, { label: t('Paste'), icon: 'paste', key: 'Ctrl+V', action: cmds.paste },
      { label: t('Paste Special'), sub: menus.pasteMenu().slice(1) }, { sep: true },
      { label: t('Insert...'), icon: 'insertCells', action: () => A.cellsDialog(true) }, { label: t('Delete...'), icon: 'deleteCells', action: () => A.cellsDialog(false) }, { label: t('Clear Contents'), action: () => A.change('Clear', () => book().clear(sh(), A.sel(), 'contents')) }, { sep: true },
      { label: t('Filter'), sub: [{ label: t('Filter'), checked: !!sh().filter, action: () => A.toggleFilter() }, { label: t('Clear'), action: cmds.clearFilter, disabled: !sh().filter }] },
      { label: t('Sort'), sub: menus.sortFilterMenu().slice(0, 3) }, { sep: true },
      { label: t(hasNote ? 'Edit Comment' : 'Insert Comment'), icon: 'commentNew', action: () => A.editComment() }, ...(hasNote ? [{ label: t('Delete Comment'), icon: 'commentDel', action: cmds.deleteComment }] : []),
      { label: t('Format Cells...'), icon: 'formatCells', key: 'Ctrl+1', action: () => A.formatCells('number') }, { label: t('Pick From Drop-down List...'), action: () => { const vals = new Set(); const c = sh().sel.c; for (let r = 0; r <= sh().used().r2; r++) { const v = book().value(si(), r, c); if (typeof v === 'string' && v) vals.add(v); } FW.openMenu(null, Array.from(vals).sort().map(v => ({ label: v, action: () => A.change('Typing', () => book().input(sh(), sh().sel.r, c, v)) })), { at }); } },
      { label: t('Define Name...'), icon: 'defineName', action: defineName },
    ], { at });
  });
  function keydown(e) {
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (selObj() && (e.key === 'Delete' || e.key === 'Backspace') && !G.editing) { e.preventDefault(); A.deleteObject(); return; }
    if (G.editing) return;
    const inGrid = document.activeElement === $('#grid-input');
    if (!inGrid && document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const run = (f) => { e.preventDefault(); f(); };
    if (ctrl && !e.shiftKey && !e.altKey) {
      if (k === 'z') return run(cmds.undo); if (k === 'y') return run(cmds.redo);
      if (k === 'b' || k === '2') return run(cmds.bold); if (k === 'i' || k === '3') return run(cmds.italic); if (k === 'u' || k === '4') return run(cmds.underline); if (k === '5') return run(cmds.strike);
      if (k === '1') return run(() => A.formatCells('number'));
      if (k === 'f') return run(() => findReplace(false)); if (k === 'h') return run(() => findReplace(true)); if (k === 'g') return run(goToDialog);
      if (k === 'd') return run(() => A.fillDir('down')); if (k === 'r') return run(() => A.fillDir('right'));
      if (k === ';') return run(() => { const d = new Date(); A.change('Typing', () => book().input(sh(), sh().sel.r, sh().sel.c, `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`)); });
      if (k === '`') return run(cmds.showFormulas);
      if (k === '-') return run(() => A.cellsDialog(false));
      if (k === 'k') return;
    }
    if (ctrl && e.shiftKey) {
      if (e.key === ':' || e.code === 'Semicolon') return run(() => { const d = new Date(); A.change('Typing', () => book().input(sh(), sh().sel.r, sh().sel.c, `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`)); });
      if (e.key === '+' || e.code === 'Equal') return run(() => A.cellsDialog(true));
      if (k === 'l') return run(() => A.toggleFilter());
      if (e.key === '$' || e.code === 'Digit4') return run(cmds.currency); if (e.key === '%' || e.code === 'Digit5') return run(cmds.percent); if (e.key === '!' || e.code === 'Digit1') return run(cmds.comma);
      if (e.key === '&' || e.code === 'Digit7') return run(() => A.borders('outside')); if (e.key === '_' || e.code === 'Minus') return run(() => A.borders('none'));
    }
    if (e.altKey && (e.key === '=' || e.code === 'Equal')) return run(() => A.autoSum('SUM'));
    if (e.shiftKey && e.key === 'F11') return run(() => A.addSheet());
    if (e.shiftKey && e.key === 'F3') return run(() => insertFunction());
    if (e.shiftKey && e.key === 'F2') return run(() => A.editComment());
    if (e.key === 'F9') return run(cmds.calcNow);
    if (e.key === 'F5') return run(goToDialog);
    if (e.key === 'F11' && !e.shiftKey) return run(() => A.insertChart('column'));
  }
  const selObj = () => A.selObj;

  // ================================================================ Arabic interface
  FW.addTranslations({
    'Formulas': 'الصيغ', 'Data': 'بيانات', 'Chart Design': 'تصميم المخطط', 'Chart Tools': 'أدوات المخطط', 'Book': 'مصنف',
    'Alignment': 'محاذاة', 'Number': 'رقم', 'Cells': 'خلايا', 'Styles': 'أنماط', 'Editing': 'تحرير', 'Tables': 'جداول', 'Illustrations': 'رسومات توضيحية', 'Charts': 'مخططات', 'Text': 'نص',
    'Top Align': 'محاذاة لأعلى', 'Middle Align': 'محاذاة في المنتصف', 'Bottom Align': 'محاذاة لأسفل', 'Wrap Text': 'التفاف النص', 'Merge & Center': 'دمج وتوسيط', 'Merge Across': 'دمج عبر', 'Merge Cells': 'دمج الخلايا', 'Unmerge Cells': 'إلغاء دمج الخلايا',
    'Fill Color': 'لون التعبئة', 'No Fill': 'بلا تعبئة', 'Automatic': 'تلقائي', 'Number Format': 'تنسيق الأرقام', 'Currency Format': 'تنسيق العملة', 'Percent Style': 'نمط النسبة المئوية', 'Comma Style': 'نمط الفاصلة',
    'Increase Decimal': 'زيادة المنازل العشرية', 'Decrease Decimal': 'إنقاص المنازل العشرية', 'Increase Font Size': 'تكبير حجم الخط', 'Decrease Font Size': 'تصغير حجم الخط',
    'Conditional|Formatting': 'التنسيق|الشرطي', 'Format|as Table': 'تنسيق|كجدول', 'Cell|Styles': 'أنماط|الخلايا', 'Conditional Formatting': 'التنسيق الشرطي', 'Format as Table': 'تنسيق كجدول', 'Cell Styles': 'أنماط الخلايا',
    'Insert': 'إدراج', 'Delete': 'حذف', 'Format': 'تنسيق', 'AutoSum': 'جمع تلقائي', 'Fill': 'تعبئة', 'Clear': 'مسح', 'Sort &|Filter': 'فرز|وتصفية', 'Find &|Select': 'بحث|وتحديد',
    'Table': 'جدول', 'Picture': 'صورة', 'Column': 'عمودي', 'Line': 'خطي', 'Pie': 'دائري', 'Bar': 'شريطي', 'Area': 'مساحي', 'Scatter': 'مبعثر', 'Doughnut': 'كعكة دائرية', 'Comment': 'تعليق', 'Symbol': 'رمز',
    'Sheet|Right-to-Left': 'ورقة من|اليمين لليسار', 'Sheet Right-to-Left': 'ورقة من اليمين لليسار', 'Direction': 'الاتجاه', 'Margins': 'الهوامش', 'Orientation': 'الاتجاه', 'Size': 'الحجم', 'Print|Area': 'ناحية|الطباعة', 'Page Setup': 'إعداد الصفحة',
    'Scale': 'المقياس', 'Scale to Fit': 'تغيير الحجم للاحتواء', 'No Scaling': 'بلا تغيير حجم', 'Fit All Columns on One Page': 'احتواء كافة الأعمدة في صفحة واحدة', 'Fit Sheet on One Page': 'احتواء الورقة في صفحة واحدة',
    'Gridlines': 'خطوط الشبكة', 'Headings': 'العناوين', 'View': 'عرض', 'Print': 'طباعة', 'Sheet Options': 'خيارات الورقة',
    'Insert|Function': 'إدراج|دالة', 'Financial': 'مالية', 'Logical': 'منطقية', 'Date &|Time': 'التاريخ|والوقت', 'Lookup &|Reference': 'بحث|ومراجع', 'Math|& Trig': 'رياضيات|ومثلثات', 'More|Functions': 'دالات|إضافية', 'Function Library': 'مكتبة الدالات',
    'Name|Manager': 'إدارة|الأسماء', 'Define Name': 'تعريف اسم', 'Use in Formula': 'استخدام في الصيغة', 'Defined Names': 'الأسماء المعرفة', 'Show|Formulas': 'إظهار|الصيغ', 'Calculation|Options': 'خيارات|الحساب', 'Calculate|Now': 'حساب|الآن', 'Calculation': 'الحساب',
    'Sort A to Z': 'فرز من أ إلى ي', 'Sort Z to A': 'فرز من ي إلى أ', 'Sort': 'فرز', 'Filter': 'تصفية', 'Sort & Filter': 'فرز وتصفية', 'Text to|Columns': 'النص إلى|أعمدة', 'Remove|Duplicates': 'إزالة|التكرارات', 'Data|Validation': 'التحقق من|صحة البيانات', 'Data Tools': 'أدوات البيانات',
    'New|Comment': 'تعليق|جديد', 'Previous': 'السابق', 'Next': 'التالي', 'Comments': 'التعليقات', 'Formula Bar': 'شريط الصيغة', 'Show': 'إظهار', 'Zoom': 'تكبير/تصغير', 'Zoom to|Selection': 'تكبير/تصغير|للتحديد', 'New|Window': 'إطار|جديد', 'Freeze|Panes': 'تجميد|الأجزاء', 'Window': 'إطار',
    'Change|Chart Type': 'تغيير نوع|المخطط', 'Type': 'النوع', 'Switch|Row/Column': 'تبديل|صف/عمود', 'Select|Data': 'تحديد|البيانات', 'Chart|Title': 'عنوان|المخطط', 'Legend': 'وسيلة الإيضاح', 'Stacked': 'مكدس', 'Labels': 'التسميات', 'Chart Styles': 'أنماط المخطط', 'Chart': 'مخطط',
    'Cancel': 'إلغاء الأمر', 'Enter': 'إدخال', 'Insert Function': 'إدراج دالة', 'Name Box': 'مربع الاسم', 'First sheet': 'الورقة الأولى', 'Previous sheet': 'الورقة السابقة', 'Next sheet': 'الورقة التالية', 'Last sheet': 'الورقة الأخيرة', 'Insert Worksheet (Shift+F11)': 'إدراج ورقة عمل (Shift+F11)',
    'Ready': 'جاهز', 'Edit': 'تحرير', 'Average': 'المتوسط', 'Count': 'العدد', 'Sum': 'المجموع', 'Zoom level': 'مستوى التكبير/التصغير', 'Zoom Out': 'تصغير', 'Zoom In': 'تكبير',
    'General': 'عام', 'Currency': 'عملة', 'Accounting': 'محاسبة', 'Short Date': 'تاريخ قصير', 'Long Date': 'تاريخ طويل', 'Time': 'الوقت', 'Percentage': 'نسبة مئوية', 'Fraction': 'كسر', 'Scientific': 'علمي', 'More Number Formats...': 'تنسيقات أرقام إضافية...', 'Date': 'التاريخ', 'Custom': 'مخصص',
    'Insert Sheet': 'إدراج ورقة', 'Rename': 'إعادة تسمية', 'Duplicate Sheet': 'تكرار الورقة', 'Move Left': 'نقل لليسار', 'Move Right': 'نقل لليمين', 'Tab Color': 'لون علامة التبويب', 'No Color': 'بلا لون', 'Hide': 'إخفاء', 'Unhide...': 'إظهار...', 'Unhide': 'إظهار', 'Unhide sheet:': 'إظهار الورقة:',
    'The selected sheet will be permanently deleted. Do you want to continue?': 'سيتم حذف الورقة المحددة نهائياً. هل تريد المتابعة؟', 'A sheet name cannot contain these characters: \\ / ? * [ ] :': 'لا يمكن أن يحتوي اسم الورقة على هذه الأحرف: \\ / ? * [ ] :', 'That name is already taken. Try a different one.': 'هذا الاسم مستخدم بالفعل. جرّب اسماً آخر.',
    'Insert Cells...': 'إدراج خلايا...', 'Insert Sheet Rows': 'إدراج صفوف الورقة', 'Insert Sheet Columns': 'إدراج أعمدة الورقة', 'Delete Cells...': 'حذف خلايا...', 'Delete Sheet Rows': 'حذف صفوف الورقة', 'Delete Sheet Columns': 'حذف أعمدة الورقة', 'Delete Sheet': 'حذف الورقة',
    'Shift cells right': 'إزاحة الخلايا لليمين', 'Shift cells down': 'إزاحة الخلايا للأسفل', 'Shift cells left': 'إزاحة الخلايا لليسار', 'Shift cells up': 'إزاحة الخلايا للأعلى', 'Entire row': 'صف بأكمله', 'Entire column': 'عمود بأكمله',
    'Cell Size': 'حجم الخلية', 'Row Height...': 'ارتفاع الصف...', 'AutoFit Row Height': 'احتواء تلقائي لارتفاع الصف', 'Column Width...': 'عرض العمود...', 'AutoFit Column Width': 'احتواء تلقائي لعرض العمود', 'Default Width...': 'العرض الافتراضي...', 'Visibility': 'الرؤية',
    'Hide & Unhide': 'إخفاء وإظهار', 'Hide Rows': 'إخفاء الصفوف', 'Hide Columns': 'إخفاء الأعمدة', 'Hide Sheet': 'إخفاء الورقة', 'Unhide Rows': 'إظهار الصفوف', 'Unhide Columns': 'إظهار الأعمدة', 'Unhide Sheet...': 'إظهار الورقة...', 'Organize Sheets': 'تنظيم الأوراق', 'Rename Sheet': 'إعادة تسمية الورقة', 'Format Cells...': 'تنسيق الخلايا...',
    'Count Numbers': 'عدّ الأرقام', 'Max': 'الحد الأقصى', 'Min': 'الحد الأدنى', 'More Functions...': 'دالات إضافية...', 'Down': 'لأسفل', 'Right': 'لليمين', 'Up': 'لأعلى', 'Left': 'لليسار', 'Series...': 'سلسلة...', 'Series': 'سلسلة',
    'Clear All': 'مسح الكل', 'Clear Formats': 'مسح التنسيقات', 'Clear Contents': 'مسح المحتويات', 'Clear Comments': 'مسح التعليقات', 'Custom Sort...': 'فرز مخصص...', 'Reapply': 'إعادة تطبيق', 'Find...': 'بحث...', 'Replace...': 'استبدال...', 'Go To...': 'انتقال إلى...',
    'Paste': 'لصق', 'Values': 'القيم', 'Formatting': 'التنسيق', 'Transpose': 'تبديل الموضع', 'Paste Special': 'لصق خاص', 'Insert...': 'إدراج...', 'Delete...': 'حذف...', 'Insert Comment': 'إدراج تعليق', 'Edit Comment': 'تحرير التعليق', 'Delete Comment': 'حذف التعليق', 'New Comment': 'تعليق جديد',
    'Pick From Drop-down List...': 'الانتقاء من القائمة المنسدلة...', 'Define Name...': 'تعريف اسم...', 'Bottom Border': 'حد سفلي', 'Top Border': 'حد علوي', 'Left Border': 'حد أيسر', 'Right Border': 'حد أيمن', 'No Border': 'بلا حدود', 'All Borders': 'كافة الحدود', 'Outside Borders': 'حدود خارجية', 'Thick Box Border': 'حد مربع سميك', 'Inside Borders': 'حدود داخلية',
    'Bottom Double Border': 'حد سفلي مزدوج', 'Thick Bottom Border': 'حد سفلي سميك', 'Top and Bottom Border': 'حد علوي وسفلي', 'Top and Double Bottom Border': 'حد علوي وحد سفلي مزدوج', 'More Borders...': 'حدود إضافية...',
    'Highlight Cells Rules': 'قواعد تمييز الخلايا', 'Greater Than...': 'أكبر من...', 'Less Than...': 'أقل من...', 'Between...': 'بين...', 'Equal To...': 'يساوي...', 'Text that Contains...': 'نص يحتوي على...', 'Duplicate Values...': 'القيم المكررة...',
    'Top/Bottom Rules': 'قواعد الأعلى/الأسفل', 'Top 10 Items...': 'أعلى 10 عناصر...', 'Bottom 10 Items...': 'أدنى 10 عناصر...', 'Above Average': 'أعلى من المتوسط', 'Below Average': 'أقل من المتوسط', 'Data Bars': 'أشرطة البيانات', 'Color Scales': 'تدرجات الألوان', '3-Color Scale': 'تدرج من 3 ألوان', '2-Color Scale': 'تدرج من لونين',
    'Clear Rules from Selected Cells': 'مسح القواعد من الخلايا المحددة', 'Clear Rules from Entire Sheet': 'مسح القواعد من الورقة بأكملها', 'Blue Data Bar': 'شريط بيانات أزرق', 'Green Data Bar': 'شريط بيانات أخضر', 'Red Data Bar': 'شريط بيانات أحمر', 'Orange Data Bar': 'شريط بيانات برتقالي', 'Light Blue Data Bar': 'شريط بيانات أزرق فاتح', 'Purple Data Bar': 'شريط بيانات بنفسجي',
    'Format cells that are GREATER THAN:': 'تنسيق الخلايا الأكبر من:', 'Format cells that are LESS THAN:': 'تنسيق الخلايا الأقل من:', 'Format cells that are BETWEEN:': 'تنسيق الخلايا الواقعة بين:', 'Format cells that are EQUAL TO:': 'تنسيق الخلايا التي تساوي:', 'Format cells that contain the text:': 'تنسيق الخلايا التي تحتوي على النص:', 'Format cells that contain:': 'تنسيق الخلايا التي تحتوي على:', 'Format cells that rank in the TOP:': 'تنسيق الخلايا ذات الترتيب الأعلى:', 'Format cells that rank in the BOTTOM:': 'تنسيق الخلايا ذات الترتيب الأدنى:',
    'with': 'مع', 'and': 'و', 'Duplicate': 'مكرر', 'Unique': 'فريد', 'Light Red Fill with Dark Red Text': 'تعبئة حمراء فاتحة مع نص أحمر داكن', 'Yellow Fill with Dark Yellow Text': 'تعبئة صفراء مع نص أصفر داكن', 'Green Fill with Dark Green Text': 'تعبئة خضراء مع نص أخضر داكن', 'Light Red Fill': 'تعبئة حمراء فاتحة', 'Red Text': 'نص أحمر', 'Bold Text': 'نص غامق',
    'Good, Bad and Neutral': 'جيد وسيئ ومحايد', 'Bad': 'سيئ', 'Good': 'جيد', 'Neutral': 'محايد', 'Data and Model': 'البيانات والنموذج', 'Check Cell': 'خلية التدقيق', 'Input': 'الإدخال', 'Output': 'الإخراج', 'Note': 'ملاحظة', 'Warning Text': 'نص التحذير', 'Explanatory Text': 'نص توضيحي', 'Linked Cell': 'خلية مرتبطة',
    'Titles and Headings': 'العناوين والرؤوس', 'Total': 'الإجمالي', 'Themed Cell Styles': 'أنماط خلايا النسق', 'Accent 1': 'تمييز 1', 'Accent 2': 'تمييز 2', 'Accent 3': 'تمييز 3', 'Accent 4': 'تمييز 4', '20% - Accent 1': '20% - تمييز 1', '20% - Accent 2': '20% - تمييز 2', '20% - Accent 3': '20% - تمييز 3', '20% - Accent 4': '20% - تمييز 4',
    'Format Cells': 'تنسيق الخلايا', 'Border': 'الحدود', 'Category:': 'الفئة:', 'Sample': 'نموذج', 'Decimal places:': 'المنازل العشرية:', 'Use 1000 Separator (,)': 'استخدام فاصل الآلاف (,)', 'Negative numbers:': 'الأرقام السالبة:', 'red': 'أحمر', 'Symbol:': 'الرمز:', 'Type:': 'النوع:',
    'Text format cells are treated as text even when a number is in the cell.': 'تُعامل خلايا التنسيق النصي كنص حتى عند وجود رقم في الخلية.', 'Shows numbers as fractions.': 'يعرض الأرقام ككسور.', 'General format cells have no specific number format.': 'لا تحتوي خلايا التنسيق العام على تنسيق أرقام معين.',
    'Horizontal:': 'أفقي:', 'Vertical:': 'عمودي:', 'Indent:': 'المسافة البادئة:', 'Justify': 'ضبط', 'Center': 'توسيط', 'Top': 'أعلى', 'Bottom': 'أسفل', 'Text control': 'التحكم في النص', 'Wrap text': 'التفاف النص', 'Shrink to fit': 'احتواء بالتصغير', 'Merge cells': 'دمج الخلايا', 'Right-to-left': 'من اليمين إلى اليسار', 'Text direction:': 'اتجاه النص:', 'Context': 'السياق', 'Left-to-Right': 'من اليسار إلى اليمين', 'Right-to-Left': 'من اليمين إلى اليسار',
    'Font:': 'الخط:', 'Font style:': 'نمط الخط:', 'Size:': 'الحجم:', 'Regular': 'عادي', 'Bold Italic': 'غامق مائل', 'Underline:': 'التسطير:', 'None': 'بلا', 'Single': 'مفرد', 'Double': 'مزدوج', 'Color:': 'اللون:', 'Presets:': 'إعدادات مسبقة:', 'Outline': 'مخطط تفصيلي', 'Inside': 'داخلي', 'Border:': 'الحد:', 'Style:': 'النمط:', 'Thin': 'رفيع', 'Medium': 'متوسط', 'Thick': 'سميك', 'Dashed': 'متقطع', 'Dotted': 'منقط', 'Hair': 'شعري',
    'Click a preset or a side to apply it to the selected cells.': 'انقر فوق إعداد مسبق أو جانب لتطبيقه على الخلايا المحددة.', 'Background Color:': 'لون الخلفية:',
    'Search for a function:': 'البحث عن دالة:', 'Or select a category:': 'أو تحديد فئة:', 'All': 'الكل', 'Select a function:': 'تحديد دالة:', 'Math & Trig': 'رياضيات ومثلثات', 'Statistical': 'إحصائية', 'Date & Time': 'التاريخ والوقت', 'Lookup & Reference': 'بحث ومراجع', 'Information': 'معلومات',
    'Find and Replace': 'بحث واستبدال', 'Find': 'بحث', 'Replace All': 'استبدال الكل', 'Replace': 'استبدال', 'Find All': 'بحث عن الكل', 'Find Next': 'بحث عن التالي', 'Find what:': 'البحث عن:', 'Replace with:': 'استبدال بـ:', 'Within:': 'ضمن:', 'Sheet': 'ورقة', 'Workbook': 'مصنف', 'Look in:': 'البحث في:', 'Match case': 'مطابقة حالة الأحرف', 'Match entire cell contents': 'مطابقة محتويات الخلية بأكملها',
    'Noon Sheets cannot find the data you are searching for.': 'تعذر على Noon Sheets العثور على البيانات التي تبحث عنها.', 'All done. We made': 'تم. أجرينا', 'replacements.': 'عملية استبدال.', 'Go To': 'انتقال إلى', 'Go to:': 'انتقال إلى:', 'Reference:': 'المرجع:', 'Reference is not valid.': 'المرجع غير صالح.',
    'Column width:': 'عرض العمود:', 'Row height:': 'ارتفاع الصف:', 'Column Width': 'عرض العمود', 'Row Height': 'ارتفاع الصف', 'Standard column width:': 'عرض العمود القياسي:', 'Standard Width': 'العرض القياسي', 'Width': 'العرض', 'Height': 'الارتفاع',
    'Data Validation': 'التحقق من صحة البيانات', 'Allow:': 'السماح بـ:', 'Any value': 'أية قيمة', 'List': 'قائمة', 'Source:': 'المصدر:', 'e.g. Yes,No or =$A$1:$A$5': 'مثلاً: نعم,لا أو ‎=$A$1:$A$5', 'The value you entered is not valid. Choose a value from the list.': 'القيمة التي أدخلتها غير صالحة. اختر قيمة من القائمة.',
    'Convert Text to Columns': 'تحويل النص إلى أعمدة', 'Delimiters:': 'المحددات:', 'Tab': 'جدولة', 'Comma': 'فاصلة', 'Semicolon': 'فاصلة منقوطة', 'Space': 'مسافة', 'Other:': 'غير ذلك:', 'Remove Duplicates': 'إزالة التكرارات', 'My data has headers': 'تحتوي بياناتي على رؤوس', 'Columns:': 'الأعمدة:', 'duplicate values found and removed.': 'قيم مكررة تم العثور عليها وإزالتها.', 'No duplicate values found.': 'لم يتم العثور على قيم مكررة.',
    'New Name': 'اسم جديد', 'Name:': 'الاسم:', 'Refers to:': 'يشير إلى:', 'The name that you entered is not valid.': 'الاسم الذي أدخلته غير صالح.', 'Name Manager': 'إدارة الأسماء', 'New...': 'جديد...', 'No names defined.': 'لا توجد أسماء معرفة.',
    'Fit selection': 'احتواء التحديد', 'Custom:': 'مخصص:', 'Orientation:': 'الاتجاه:', 'Portrait': 'عمودي', 'Landscape': 'أفقي', 'Paper size:': 'حجم الورق:', 'Margins:': 'الهوامش:', 'Normal': 'عادي', 'Wide': 'عريض', 'Narrow': 'ضيق', 'Scaling:': 'تغيير الحجم:', 'Print gridlines': 'طباعة خطوط الشبكة', 'Print row and column headings': 'طباعة عناوين الصفوف والأعمدة', 'Center on page horizontally': 'توسيط في الصفحة أفقياً', 'Page numbers in the footer': 'أرقام الصفحات في التذييل',
    'Set Print Area': 'تعيين ناحية الطباعة', 'Clear Print Area': 'مسح ناحية الطباعة', 'Freeze Panes': 'تجميد الأجزاء', 'Freeze Top Row': 'تجميد الصف العلوي', 'Freeze First Column': 'تجميد العمود الأول', 'Unfreeze Panes': 'إلغاء تجميد الأجزاء', 'Manual': 'يدوي',
    'Show Legend at Right': 'إظهار وسيلة الإيضاح في اليمين', 'Show Legend at Top': 'إظهار وسيلة الإيضاح في الأعلى', 'Show Legend at Left': 'إظهار وسيلة الإيضاح في اليسار', 'Show Legend at Bottom': 'إظهار وسيلة الإيضاح في الأسفل', 'Chart title:': 'عنوان المخطط:', 'Chart Title': 'عنوان المخطط', 'Chart data range:': 'نطاق بيانات المخطط:', 'Select Data': 'تحديد البيانات', 'Style': 'نمط',
    'Select the data for the chart first, for example a column of names and a column of numbers.': 'حدد بيانات المخطط أولاً، مثلاً عموداً للأسماء وعموداً للأرقام.', 'Merging cells only keeps the upper-left value and discards other values.': 'يحتفظ دمج الخلايا بالقيمة العلوية فقط ويتجاهل القيم الأخرى.',
    'There is a problem with this formula.': 'توجد مشكلة في هذه الصيغة.', 'Series in:': 'السلسلة في:', 'Columns': 'أعمدة', 'Rows': 'صفوف', 'Step value:': 'قيمة الخطوة:', 'Stop value:': 'قيمة الإيقاف:', 'Search': 'بحث', 'Select All': 'تحديد الكل', 'Blanks': 'الفراغات', 'Sort by': 'فرز حسب', 'Then by': 'ثم حسب', '(none)': '(بلا)', 'A to Z / Smallest to Largest': 'أ إلى ي / من الأصغر للأكبر', 'Z to A / Largest to Smallest': 'ي إلى أ / من الأكبر للأصغر',
    'Click the cells to apply the formatting.': 'انقر فوق الخلايا لتطبيق التنسيق.', 'Blank workbook': 'مصنف فارغ', 'Monthly budget': 'الميزانية الشهرية', 'Invoice': 'فاتورة', 'Attendance sheet': 'سجل الحضور', 'Student grades': 'درجات الطلاب', 'Loan calculator': 'حاسبة القرض',
    'Excel Workbook': 'مصنف Excel', 'Save the workbook in the Excel format.': 'حفظ المصنف بتنسيق Excel.', 'Excel 97-2003 Workbook': 'مصنف Excel 97-2003', 'Save a copy that works with older versions of Excel.': 'حفظ نسخة تعمل مع الإصدارات القديمة من Excel.', 'CSV UTF-8 (Comma delimited)': 'CSV UTF-8 (محدد بفواصل)', 'Save the active sheet as text separated by commas.': 'حفظ الورقة النشطة كنص مفصول بفواصل.', 'PDF': 'PDF', 'Save the sheet as a PDF file.': 'حفظ الورقة كملف PDF.',
    'Sheets': 'الجداول', 'Date order for typed dates:': 'ترتيب التاريخ عند الكتابة:', 'Day/Month/Year': 'يوم/شهر/سنة', 'Month/Day/Year': 'شهر/يوم/سنة', 'After pressing Enter, move selection:': 'بعد الضغط على Enter، نقل التحديد:', 'New sheets read:': 'اتجاه الأوراق الجديدة:', 'Same as the display language': 'حسب لغة العرض', 'Month names:': 'أسماء الأشهر:', 'Iraq and the Levant (كانون الثاني)': 'العراق والشام (كانون الثاني)', 'Egypt and the Gulf (يناير)': 'مصر والخليج (يناير)', 'Maghreb (جانفي)': 'المغرب العربي (جانفي)', 'Include this many sheets in a new workbook:': 'عدد الأوراق في المصنف الجديد:',
    'Print what:': 'ما سيتم طباعته:', 'Active Sheet': 'الورقة النشطة', 'Entire Workbook': 'المصنف بأكمله', 'Selection': 'التحديد', 'Saving in the Excel 97-2003 format (.xls) needs the desktop app with Microsoft Excel or LibreOffice installed. Save as Excel Workbook (.xlsx) instead.': 'يتطلب الحفظ بتنسيق Excel 97-2003 ‏(.xls) تطبيق سطح المكتب مع تثبيت Microsoft Excel أو LibreOffice. احفظ كمصنف Excel ‏(.xlsx) بدلاً من ذلك.',
    'Neither Microsoft Excel nor LibreOffice could convert the workbook. Save it as an Excel Workbook (.xlsx) instead.': 'تعذر على Microsoft Excel و LibreOffice تحويل المصنف. احفظه كمصنف Excel ‏(.xlsx) بدلاً من ذلك.', 'This workbook was opened with the built-in reader for Excel 97-2003 files. Values and basic formatting were imported; formulas show their last results. Install Microsoft Excel or LibreOffice for a full conversion.': 'تم فتح هذا المصنف بالقارئ المدمج لملفات Excel 97-2003. تم استيراد القيم والتنسيق الأساسي، وتظهر الصيغ بآخر نتائجها. ثبّت Microsoft Excel أو LibreOffice لتحويل كامل.',
    'Sheets in the workbook': 'أوراق المصنف', 'Active sheet': 'الورقة النشطة', 'Sum of selected cells': 'مجموع الخلايا المحددة', 'Edit the active cell': 'تحرير الخلية النشطة', 'Insert the current date': 'إدراج التاريخ الحالي', 'Format cells': 'تنسيق الخلايا', 'Fill down': 'تعبئة لأسفل', 'Fill right': 'تعبئة لليمين', 'Toggle absolute references': 'تبديل المراجع المطلقة', 'New line in a cell': 'سطر جديد داخل الخلية', 'Next / previous sheet': 'الورقة التالية / السابقة', 'Insert a chart': 'إدراج مخطط', 'Turn filters on or off': 'تشغيل التصفية أو إيقافها', 'Select the column / row': 'تحديد العمود / الصف',
  }, [[/^(\d+) pages?$/, '$1 صفحة']]);

  // ================================================================ the app for the shell
  const App = {
    kind: 'sheets', name: 'Noon Sheets', docWord: 'Book', tagline: 'A spreadsheet program for Windows with full Arabic support',
    defaultFormat: 'xlsx', nativeFormats: ['xlsx', 'csv'],
    legacy: { xls: { via: 'xlsx', webMessage: 'Saving in the Excel 97-2003 format (.xls) needs the desktop app with Microsoft Excel or LibreOffice installed. Save as Excel Workbook (.xlsx) instead.', failMessage: 'Neither Microsoft Excel nor LibreOffice could convert the workbook. Save it as an Excel Workbook (.xlsx) instead.' } },
    templates: TPL,
    saveFormats: [{ fmt: 'xlsx', label: 'Excel Workbook', desc: 'Save the workbook in the Excel format.', icon: 'sheetsIcon' }, { fmt: 'xls', label: 'Excel 97-2003 Workbook', desc: 'Save a copy that works with older versions of Excel.' }, { fmt: 'csv', label: 'CSV UTF-8 (Comma delimited)', desc: 'Save the active sheet as text separated by commas.', icon: 'textToCols' }, { fmt: 'pdf', label: 'PDF', desc: 'Save the sheet as a PDF file.', icon: 'pdf' }],
    shortcuts: [['F2', 'Edit the active cell'], ['Alt+=', 'Sum of selected cells'], ['Ctrl+;', 'Insert the current date'], ['Ctrl+1', 'Format cells'], ['Ctrl+D', 'Fill down'], ['Ctrl+R', 'Fill right'], ['F4', 'Toggle absolute references'], ['Alt+Enter', 'New line in a cell'], ['Ctrl+PgDn / Ctrl+PgUp', 'Next / previous sheet'], ['F11', 'Insert a chart'], ['Ctrl+Shift+L', 'Turn filters on or off'], ['Ctrl+Space / Shift+Space', 'Select the column / row'], ['Shift+F11', 'Insert Sheet']],
    properties: () => [['Sheets in the workbook', Suite.digits(book().sheets.length, AR())], ['Active sheet', sh().name]],
    isPristine: () => !book() || (book().undoStack.length === 0 && book().sheets.every(s => s.cells.size === 0)),
    async init() {
      A.fillNfSelect();
      // view toggles in the ribbon
      const chk = (id, fn) => $(id).addEventListener('change', (e) => { fn(e.target.checked); G.focus(); });
      chk('#pl-grid-view', (v) => A.change('Gridlines', () => { sh().grid = v; })); chk('#v-grid', (v) => A.change('Gridlines', () => { sh().grid = v; }));
      chk('#pl-head-view', (v) => A.change('Headings', () => { sh().headings = v; })); chk('#v-head', (v) => A.change('Headings', () => { sh().headings = v; }));
      chk('#pl-grid-print', (v) => A.change('Print Gridlines', () => { sh().print.gridlines = v; })); chk('#pl-head-print', (v) => A.change('Print Headings', () => { sh().print.headings = v; }));
      chk('#v-fx', (v) => { document.body.classList.toggle('no-fx', !v); G.drawNow(); });
      $('#fit-select').addEventListener('change', (e) => A.change('Scale to Fit', () => { sh().print.fit = e.target.value; }));
    },
    async newDoc(tpl) { A.setBook(tpl && TPL[tpl] && tpl !== 'blank' ? buildTemplate(tpl) : A.newBook()); },
    async load({ data, name, ext, path }) {
      let b, info = {};
      if (ext === 'csv' || ext === 'txt') b = IO.readCSV(data);
      else if (ext === 'xls') {
        let converted = null;
        if (host.convertDoc && path && !host.isWeb) { try { const r = await host.convertDoc({ input: path, to: 'xlsx' }); if (r && r.ok && r.data) converted = new Uint8Array(r.data); } catch {} }
        if (converted) { b = await IO.readXLSX(converted); info.saveAsFormat = 'xls'; }
        else { b = IO.readXLS(data); info.message = 'This workbook was opened with the built-in reader for Excel 97-2003 files. Values and basic formatting were imported; formulas show their last results. Install Microsoft Excel or LibreOffice for a full conversion.'; info.saveAsFormat = 'xls'; }
      } else b = await IO.readXLSX(data);
      for (const s of b.sheets) { if (s.filter) { s.filter.hidden = []; } }
      A.setBook(b);
      for (let i = 0; i < b.sheets.length; i++) { const s = b.sheets[i]; if (s.filter && Object.keys(s.filter.crit || {}).length) { const keep = b.active; b.active = i; A.reapplyFilter(); b.active = keep; } }
      G.loadSheetView();
      void name;
      return info;
    },
    async serialize(fmt) {
      if (fmt === 'csv') return { data: IO.writeCSV(book()), isText: true };
      return { data: await IO.writeXLSX(book()) };
    },
    async beforeSave(fmt) {
      if (fmt === 'csv' && book().sheets.length > 1) return FW.confirm(esc(AR() ? 'يحفظ تنسيق CSV الورقة النشطة فقط. هل تريد المتابعة؟' : 'The CSV format saves only the active sheet. Do you want to continue?'), t('Noon Sheets'), t('OK'), t('Cancel'));
      if (G.editing) G.commitEdit(null);
      return true;
    },
    snapshot: () => { try { return JSON.stringify({ csv: IO.writeCSV(book()) }); } catch { return ''; } },
    async restore(json) { try { const o = JSON.parse(json); A.setBook(IO.readCSV(new TextEncoder().encode(o.csv))); } catch {} },
    printPages, printSettingsHTML: () => `<div class="fld-row"><label>${esc(t('Print what:'))}</label><select id="pp-what"><option value="sheet">${esc(t('Active Sheet'))}</option><option value="book">${esc(t('Entire Workbook'))}</option><option value="selection">${esc(t('Selection'))}</option></select></div><div class="fld-row"><label>${esc(t('Orientation:'))}</label><select id="pp-o"><option value="portrait">${esc(t('Portrait'))}</option><option value="landscape"${sh().print.orient === 'landscape' ? ' selected' : ''}>${esc(t('Landscape'))}</option></select></div><div class="fld-row"><label>${esc(t('Scaling:'))}</label><select id="pp-f"><option value="none">${esc(t('No Scaling'))}</option><option value="width"${sh().print.fit === 'width' ? ' selected' : ''}>${esc(t('Fit All Columns on One Page'))}</option><option value="page"${sh().print.fit === 'page' ? ' selected' : ''}>${esc(t('Fit Sheet on One Page'))}</option></select></div>`,
    readPrintSettings: (el) => { const o = el.querySelector('#pp-o'), f = el.querySelector('#pp-f'); if (o) { sh().print.orient = o.value; sh().print.fit = f.value; } return { what: (el.querySelector('#pp-what') || {}).value }; },
    optionPages: [{ id: 'sheetsOpts', label: 'Sheets', html: (s) => `<div class="opt-sec">${esc(t('Sheets'))}</div>
      <div class="opt-row"><label>${esc(t('Date order for typed dates:'))}</label><select data-k="dateOrder"><option value="dmy">${esc(t('Day/Month/Year'))}</option><option value="mdy"${s.dateOrder === 'mdy' ? ' selected' : ''}>${esc(t('Month/Day/Year'))}</option></select></div>
      <div class="opt-row"><label>${esc(t('Month names:'))}</label><select data-k="monthNames"><option value="arabic">${esc(t('Iraq and the Levant (كانون الثاني)'))}</option><option value="english"${s.monthNames === 'english' ? ' selected' : ''}>${esc(t('Egypt and the Gulf (يناير)'))}</option><option value="french"${s.monthNames === 'french' ? ' selected' : ''}>${esc(t('Maghreb (جانفي)'))}</option></select></div>
      <div class="opt-row"><label>${esc(t('After pressing Enter, move selection:'))}</label><select data-k="enterMove"><option value="down">${esc(t('Down'))}</option><option value="right"${s.enterMove === 'right' ? ' selected' : ''}>${esc(t('Right'))}</option><option value="none"${s.enterMove === 'none' ? ' selected' : ''}>${esc(t('None'))}</option></select></div>
      <div class="opt-row"><label>${esc(t('New sheets read:'))}</label><select data-k="newSheetDir"><option value="auto">${esc(t('Same as the display language'))}</option><option value="rtl"${s.newSheetDir === 'rtl' ? ' selected' : ''}>${esc(t('Right-to-Left'))}</option><option value="ltr"${s.newSheetDir === 'ltr' ? ' selected' : ''}>${esc(t('Left-to-Right'))}</option></select></div>
      <div class="opt-row"><label>${esc(t('Include this many sheets in a new workbook:'))}</label><input type="number" data-k="sheetsNew" min="1" max="20" value="${+s.sheetsNew || 1}" style="width:56px"></div>`,
      apply: (el, s) => { E.dateOrder = s.dateOrder || 'dmy'; E.monthStyle = s.monthNames || 'arabic'; G.drawNow(); } }],
    keydown,
    cmds, menus,
    onLook() { A.fillNfSelect && A.fillNfSelect(); A.updateRibbon && book() && A.updateRibbon(); if (book()) { A.renderTabs(); G.drawNow(); A.renderObjects(); } },
    onBackstageClose() { G.focus(); },
    onResize() { G.drawNow(); },
    onTab() { G.drawNow(); },
    async dropFile(f) { if (/^image\//.test(f.type)) { const fr = new FileReader(); fr.onload = () => A.addImage(fr.result); fr.readAsDataURL(f); return true; } return false; },
  };
  // Enter moves the selection the way the options say
  const origMove = G.move;
  G.move = (dr, dc, extend, fromEdit) => { if (fromEdit && dr === 1 && dc === 0) { const m = FW.settings.enterMove || 'down'; if (m === 'none') { G.select(sh().sel.r, sh().sel.c); return; } if (m === 'right') { dr = 0; dc = 1; } } origMove(dr, dc, extend, fromEdit); };
  Suite.version = '2.0';
  Suite.start(App).then(() => { A.renderTabs(); G.drawNow(); G.focus(); }).catch(e => console.error(e));
})();
