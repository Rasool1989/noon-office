/* Noon Sheets — Data tab, part 1: getting external data (text files, web pages, Access databases, XML, JSON, other workbooks),
   connections and refreshing, links to other workbooks, advanced filter, data validation, text to columns */
(function () {
  'use strict';
  const { esc } = FW;
  const E = Calc, M = Model, G = Grid, IO = SheetIO, A = window.SheetsApp;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const book = () => A.book, sh = () => A.book.sheet, si = () => A.book.active;
  const range = A.range;
  const TITLE = () => t('Noon Sheets');
  const say = (text) => FW.alert(esc(t(text)), TITLE());
  const D = window.SheetsData = { cmds: {}, menus: {}, u: {} };

  // ================================================================ references typed in dialogs
  /** "Sheet2!$A$1:$C$9", "=$B$4" or a defined name → { si, g } */
  function refOf(text, defSi = si()) {
    let s = String(text || '').trim().replace(/^=/, ''); if (!s) return null;
    let idx = defSi;
    const m = /^(?:'((?:[^']|'')+)'|([^!]+))!(.+)$/.exec(s);
    if (m) { idx = book().sheetIndex((m[1] || m[2]).replace(/''/g, "'")); s = m[3]; if (idx < 0 || idx >= M.Book.EXT) return null; }
    const g = E.parseRef(s.replace(/\$/g, ''));
    if (g) return { si: idx, g };
    if (!m) { const nm = book().names.find(n => n.name.toLowerCase() === s.toLowerCase()); if (nm && nm.ref !== text) return refOf(nm.ref, defSi); }
    return null;
  }
  const refText = (s2, g, withSheet) => (withSheet ? E.quoteSheet(book().sheets[s2].name) + '!' : '') + A.absRange(g);
  const oneCell = (x) => x && x.g.r1 === x.g.r2 && x.g.c1 === x.g.c2;
  D.u.refOf = refOf; D.u.refText = refText;

  // a reference box can be filled by selecting cells: the dialog folds into a small bar until OK or Enter
  const modal = document.getElementById('modal-layer');
  const PICK = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="1.5" y="3.5" width="13" height="9" fill="#fff" stroke="#5c6b69"/><rect x="3" y="7" width="6" height="4" fill="#0f6b6f"/><path d="M11 9.5l2.5 2.5" stroke="#5c6b69"/></svg>';
  function wireRefs(d, home) {
    d.querySelectorAll('input[data-ref]').forEach((inp) => {
      if (inp.nextElementSibling && inp.nextElementSibling.classList.contains('ref-pick')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ref-pick'; b.title = t('Select cells on the sheet'); b.innerHTML = PICK;
      inp.after(b); b.onclick = () => foldDialog(d, inp, home);
    });
  }
  function foldDialog(d, inp, home) {
    modal.classList.remove('open');
    const bar = document.createElement('div'); bar.className = 'ref-bar';
    bar.innerHTML = `<b>${esc(d.querySelector('.dlg-title span').textContent)}</b><input data-notr spellcheck="false" dir="ltr"><button class="btn default">${esc(t('OK'))}</button>`;
    document.body.appendChild(bar);
    const bi = bar.querySelector('input'); bi.value = inp.value;
    const prev = G.onSelect;
    G.onSelect = () => { if (prev) prev(); bi.value = refText(si(), A.sel(), si() !== home || inp.dataset.ref === 'sheet'); };
    const done = (keep) => {
      G.onSelect = prev; window.removeEventListener('keydown', onKey, true);
      if (keep) inp.value = bi.value;
      bar.remove();
      if (si() !== home) A.switchSheet(home);
      modal.classList.add('open');
      inp.focus(); inp.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const onKey = (e) => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      if (G.editing && document.activeElement !== bi) return;
      e.preventDefault(); e.stopPropagation(); done(e.key === 'Enter');
    };
    window.addEventListener('keydown', onKey, true);
    bar.querySelector('button').onclick = () => done(true);
    G.focus();
  }
  /** FW.dialog with reference boxes that can pick cells */
  const dlg = (o) => { const home = si(); const init = o.onInit; return FW.dialog({ ...o, onInit: (d) => { wireRefs(d, home); if (init) init(d); } }); };
  D.u.dlg = dlg;
  const after = () => { G.relayout(); if (A.refresh) A.refresh(); A.renderTabs(); A.renderObjects(); G.drawNow(); };
  D.u.after = after;

  // ================================================================ reading files and web pages
  const pickFile = async (kind) => (host.dataPick ? host.dataPick(kind) : host.openDialog());
  const readFile = async (p) => { const f = host.dataRead ? await host.dataRead(p) : await host.readFile(p); return { ...f, data: f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data) }; };
  const nameOf = (p) => String(p || '').split(/[\\/]/).pop();
  async function fetchURL(url) {
    url = String(url || '').trim(); if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    let r;
    try {
      if (host.fetchUrl) r = await host.fetchUrl(url);
      else { const res = await fetch(url); r = { ok: res.ok, status: res.status, type: res.headers.get('content-type') || '', data: new Uint8Array(await res.arrayBuffer()) }; }
    } catch (e) {
      throw new Error(host.isWeb ? t('The page could not be read from inside the browser: the site does not allow it. The desktop version of Noon Sheets can read it.') : t('The page could not be reached. Check the address and your internet connection.'));
    }
    if (!r.ok) throw new Error(`${t('The server answered with error')} ${r.status}.`);
    return { ...r, url, data: r.data instanceof Uint8Array ? r.data : new Uint8Array(r.data) };
  }
  D.u.fetchURL = fetchURL;
  const ENCODINGS = [['auto', 'Detect automatically'], ['utf-8', 'Unicode (UTF-8)'], ['windows-1256', 'Arabic (Windows-1256)'], ['iso-8859-6', 'Arabic (ISO 8859-6)'], ['utf-16le', 'Unicode (UTF-16)'], ['windows-1252', 'Western European (Windows-1252)']];
  function textOf(bytes, enc = 'auto', contentType = '') {
    if (enc === 'auto') {
      if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return new TextDecoder('utf-8').decode(bytes.subarray(3));
      if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
      if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
      const cs = /charset=["']?([\w-]+)/i.exec(contentType) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 4096)));
      if (cs) { try { return new TextDecoder(cs[1].toLowerCase()).decode(bytes); } catch {} }
      try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1256').decode(bytes); }
    }
    return new TextDecoder(enc).decode(bytes).replace(/^\uFEFF/, '');
  }
  D.u.textOf = textOf;

  // ================================================================ splitting text into columns
  function splitDelimited(text, o) {
    const rows = []; let row = [], cur = '', i = 0, q = false; const n = text.length;
    while (i < n) {
      const ch = text[i];
      if (q) { if (ch === o.qual) { if (text[i + 1] === o.qual) { cur += ch; i += 2; continue; } q = false; i++; continue; } cur += ch; i++; continue; }
      if (o.qual && ch === o.qual && cur === '') { q = true; i++; continue; }
      if (o.delims.has(ch)) { row.push(cur); cur = ''; i++; if (o.merge) while (i < n && o.delims.has(text[i])) i++; continue; }
      if (ch === '\r' || ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; if (ch === '\r' && text[i + 1] === '\n') i++; i++; continue; }
      cur += ch; i++;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  const linesOf = (text) => { const l = text.split(/\r\n|\n|\r/); if (l.length && l[l.length - 1] === '') l.pop(); return l; };
  function splitFixed(lines, breaks) { const bs = breaks.slice().sort((a, b) => a - b); return lines.map(l => { const out = []; let p = 0; for (const b of bs) { out.push(l.slice(p, b).trim()); p = b; } out.push(l.slice(p).trim()); return out; }); }
  function guessBreaks(lines) {
    const L = lines.filter(l => l.trim()); if (L.length < 2) return [];
    const max = Math.max(...L.map(l => l.length)); const out = [];
    for (let i = 1; i < max; i++) { if (L.every(l => i - 1 >= l.length || l[i - 1] === ' ') && L.some(l => i < l.length && l[i] !== ' ')) out.push(i); }
    return out;
  }
  function guessSettings(text) {
    const sample = linesOf(text).slice(0, 25).filter(l => l.trim());
    let best = null, bs = 0;
    for (const [k, re] of [['tab', /\t/g], ['semi', /[;؛]/g], ['comma', /[,،]/g]]) {
      const counts = sample.map(l => (l.match(re) || []).length); if (!counts.length || Math.min(...counts) === 0) continue;
      const sc = counts.filter(x => x === counts[0]).length * 10 + Math.min(...counts);
      if (sc > bs) { bs = sc; best = k; }
    }
    if (best) return { mode: 'delim', delims: [best] };
    const br = guessBreaks(sample);
    if (br.length && sample.length > 1) return { mode: 'fixed', breaks: br };
    return { mode: 'delim', delims: ['tab'] };
  }
  const DCH = { tab: '\t', semi: ';؛', comma: ',،', space: ' ' };
  function parseText(text, st) {
    let rows;
    if (st.mode === 'fixed') rows = splitFixed(linesOf(text), st.breaks || []);
    else {
      const ds = new Set(); for (const k of st.delims || []) for (const ch of DCH[k] || '') ds.add(ch); if (st.other) ds.add(st.other);
      rows = ds.size ? splitDelimited(text, { delims: ds, qual: st.qual == null ? '"' : st.qual, merge: !!st.merge }) : linesOf(text).map(l => [l]);
    }
    return rows.slice(Math.max(0, (+st.start || 1) - 1));
  }
  D.u.parseText = parseText;

  /** the Text Import / Text to Columns wizard, on one page with a live preview */
  async function textWizard({ title, mode, bytes, text: text0, st0, dest }) {
    const st = { mode: 'delim', delims: ['tab'], other: '', merge: false, qual: '"', breaks: [], start: 1, enc: 'auto', fmts: {}, ...(st0 || {}) };
    let text = bytes ? textOf(bytes, st.enc) : text0;
    if (!st0) Object.assign(st, guessSettings(text));
    let selCol = 0;
    const FMT_LABEL = { general: 'General', text: 'Text', dmy: 'DMY', mdy: 'MDY', ymd: 'YMD', skip: 'Skip' };
    const body = `<div class="tw">
      <div class="tw-cols">
        <fieldset><legend>${esc(t('Original data type'))}</legend>
          <label class="chk tw-block"><input type="radio" name="tw-m" value="delim"> <b>${esc(t('Delimited'))}</b> — ${esc(t('characters such as commas or tabs separate each field'))}</label>
          <label class="chk tw-block"><input type="radio" name="tw-m" value="fixed"> <b>${esc(t('Fixed width'))}</b> — ${esc(t('fields are lined up in columns with spaces between them'))}</label>
          ${mode === 'import' ? `<div class="fld-row"><label>${esc(t('File origin:'))}</label><select id="tw-enc">${ENCODINGS.map(([v, l]) => `<option value="${v}">${esc(t(l))}</option>`).join('')}</select></div><div class="fld-row"><label>${esc(t('Start import at row:'))}</label><input type="number" id="tw-start" min="1" value="1" style="width:64px"></div>` : ''}
        </fieldset>
        <fieldset id="tw-delim"><legend>${esc(t('Delimiters'))}</legend>
          <div class="tw-row">${[['tab', 'Tab'], ['semi', 'Semicolon'], ['comma', 'Comma'], ['space', 'Space']].map(([k, l]) => `<label class="chk"><input type="checkbox" data-d="${k}"> ${esc(t(l))}</label>`).join('')}<label class="chk"><input type="checkbox" id="tw-oth-on"> ${esc(t('Other:'))}</label><input id="tw-oth" maxlength="1" style="width:30px"></div>
          <div class="tw-row"><label class="chk"><input type="checkbox" id="tw-merge"> ${esc(t('Treat consecutive delimiters as one'))}</label></div>
          <div class="tw-row"><label>${esc(t('Text qualifier:'))}</label><select id="tw-q"><option value='"'>"</option><option value="'">'</option><option value="">${esc(t('{none}'))}</option></select></div>
        </fieldset>
        <fieldset id="tw-fixed"><legend>${esc(t('Column breaks'))}</legend>
          <div class="tw-hint">${esc(t('Click the preview to add a break; click a break to remove it.'))}</div>
          <div class="fld-row"><label>${esc(t('Break positions:'))}</label><input id="tw-breaks" style="flex:1" dir="ltr" placeholder="10, 24"></div>
        </fieldset>
      </div>
      <fieldset><legend>${esc(t('Column data format'))} — <span id="tw-colname"></span></legend><div class="tw-row">
        <label class="chk"><input type="radio" name="tw-f" value="general"> ${esc(t('General'))}</label>
        <label class="chk"><input type="radio" name="tw-f" value="text"> ${esc(t('Text'))}</label>
        <label class="chk"><input type="radio" name="tw-f" value="date"> ${esc(t('Date:'))}</label><select id="tw-dord"><option value="dmy">${esc(t('DMY'))}</option><option value="mdy">${esc(t('MDY'))}</option><option value="ymd">${esc(t('YMD'))}</option></select>
        <label class="chk"><input type="radio" name="tw-f" value="skip"> ${esc(t('Do not import column (skip)'))}</label>
      </div><div class="tw-hint">${esc(t('General turns numbers and dates into values and leaves everything else as text. Click a column in the preview to choose its format.'))}</div></fieldset>
      <div class="tw-prev-lbl">${esc(t('Data preview'))}</div>
      <div class="tw-prev" id="tw-prev" data-notr></div>
      ${mode === 'import'
    ? `<fieldset><legend>${esc(t('Where do you want to put the data?'))}</legend><div class="tw-row"><label class="chk"><input type="radio" name="tw-w" value="here" checked> ${esc(t('Existing worksheet:'))}</label><input id="tw-dest" data-ref dir="ltr" value="${esc(dest)}" style="width:150px"><label class="chk"><input type="radio" name="tw-w" value="new"> ${esc(t('New worksheet'))}</label></div><label class="chk"><input type="checkbox" id="tw-keep" checked> ${esc(t('Keep a connection so the data can be refreshed'))}</label></fieldset>`
    : `<div class="fld-row"><label>${esc(t('Destination:'))}</label><input id="tw-dest" data-ref dir="ltr" value="${esc(dest)}" style="width:150px"></div>`}
    </div>`;
    let out = null;
    const r = await dlg({
      title, width: 700, body,
      buttons: [{ label: t(mode === 'import' ? 'Import' : 'Finish'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }],
      onInit: (d) => {
        const q = (x) => d.querySelector(x), qa = (x) => Array.from(d.querySelectorAll(x));
        const prev = q('#tw-prev');
        const fmtOf = (j) => st.fmts[j] || 'general';
        const read = () => {
          st.mode = q('input[name=tw-m]:checked').value;
          st.delims = qa('[data-d]').filter(x => x.checked).map(x => x.dataset.d);
          st.other = q('#tw-oth-on').checked ? q('#tw-oth').value : '';
          st.merge = q('#tw-merge').checked; st.qual = q('#tw-q').value;
          st.breaks = q('#tw-breaks').value.split(/[,\s؛،]+/).map(x => parseInt(FW.fromHindi(x), 10)).filter(x => x > 0).sort((a, b) => a - b).filter((x, i, a) => a.indexOf(x) === i);
          if (q('#tw-start')) st.start = Math.max(1, +q('#tw-start').value || 1);
        };
        const fill = () => {
          q(`input[name=tw-m][value=${st.mode}]`).checked = true;
          qa('[data-d]').forEach(x => { x.checked = (st.delims || []).includes(x.dataset.d); });
          q('#tw-oth-on').checked = !!st.other; q('#tw-oth').value = st.other || '';
          q('#tw-merge').checked = !!st.merge; q('#tw-q').value = st.qual == null ? '"' : st.qual;
          q('#tw-breaks').value = (st.breaks || []).join(', ');
          if (q('#tw-enc')) q('#tw-enc').value = st.enc;
        };
        const fmtUI = () => {
          const f = fmtOf(selCol);
          q('#tw-colname').textContent = t('Column') + ' ' + (selCol + 1);
          q(`input[name=tw-f][value=${/^(dmy|mdy|ymd)$/.test(f) ? 'date' : f}]`).checked = true;
          if (/^(dmy|mdy|ymd)$/.test(f)) q('#tw-dord').value = f;
        };
        const render = () => {
          q('#tw-delim').style.display = st.mode === 'delim' ? '' : 'none';
          q('#tw-fixed').style.display = st.mode === 'fixed' ? '' : 'none';
          const rows = parseText(text, st).slice(0, 14);
          const ncol = Math.max(1, ...rows.map(x => x.length));
          if (selCol >= ncol) selCol = 0;
          let html = '';
          if (st.mode === 'fixed') {
            const lines = linesOf(text).slice(Math.max(0, st.start - 1), Math.max(0, st.start - 1) + 14);
            html += `<div class="tw-fx" dir="ltr">${lines.map(l => `<div>${esc(l) || '&nbsp;'}</div>`).join('')}<span class="tw-meas">0000000000</span></div>`;
          }
          html += `<table class="tw-tab"><thead><tr>${range(0, ncol - 1).map(j => `<th data-j="${j}" class="${j === selCol ? 'sel' : ''}${fmtOf(j) === 'skip' ? ' skip' : ''}">${esc(t(FMT_LABEL[fmtOf(j)]))}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${range(0, ncol - 1).map(j => `<td data-j="${j}" class="${j === selCol ? 'sel' : ''}${fmtOf(j) === 'skip' ? ' skip' : ''}" dir="auto">${esc(row[j] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
          prev.innerHTML = html;
          const fx = prev.querySelector('.tw-fx');
          if (fx) {
            const cw = fx.querySelector('.tw-meas').getBoundingClientRect().width / 10 || 7.2;
            for (const b of st.breaks || []) { const m = document.createElement('i'); m.className = 'tw-brk'; m.style.left = (6 + b * cw) + 'px'; m.dataset.b = b; fx.appendChild(m); }
            fx.onclick = (e) => {
              const R = fx.getBoundingClientRect(); const pos = Math.round((e.clientX - R.left + fx.scrollLeft - 6) / cw);
              if (pos <= 0) return;
              const near = (st.breaks || []).find(b => Math.abs(b - pos) <= 1);
              st.breaks = near != null ? st.breaks.filter(b => b !== near) : (st.breaks || []).concat(pos).sort((a, b) => a - b);
              q('#tw-breaks').value = st.breaks.join(', '); render();
            };
          }
          prev.querySelectorAll('[data-j]').forEach(c => { c.onclick = () => { selCol = +c.dataset.j; fmtUI(); render(); }; });
          fmtUI();
        };
        fill(); render();
        d.querySelectorAll('input:not([name=tw-f]):not([name=tw-w]):not(#tw-dest):not(#tw-keep),select:not(#tw-dord):not(#tw-enc)').forEach(x => x.addEventListener(x.type === 'text' || x.type === 'number' || x.tagName === 'INPUT' && !x.type ? 'input' : 'change', () => { read(); render(); }));
        q('#tw-oth').addEventListener('input', () => { q('#tw-oth-on').checked = !!q('#tw-oth').value; read(); render(); });
        if (q('#tw-enc')) q('#tw-enc').addEventListener('change', () => { st.enc = q('#tw-enc').value; text = textOf(bytes, st.enc); render(); });
        const setFmt = () => { const v = q('input[name=tw-f]:checked').value; st.fmts[selCol] = v === 'date' ? q('#tw-dord').value : v; if (st.fmts[selCol] === 'general') delete st.fmts[selCol]; render(); };
        qa('input[name=tw-f]').forEach(x => x.addEventListener('change', setFmt));
        q('#tw-dord').addEventListener('change', () => { q('input[name=tw-f][value=date]').checked = true; setFmt(); });
        const dst = q('#tw-dest'); if (dst && q('input[name=tw-w]')) dst.addEventListener('focus', () => { q('input[name=tw-w][value=here]').checked = true; });
      },
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const newSheet = !!d.querySelector('input[name=tw-w][value=new]:checked');
        const x = newSheet ? null : refOf(d.querySelector('#tw-dest').value);
        if (!newSheet && !x) { say('Reference is not valid.'); return false; }
        out = { st: JSON.parse(JSON.stringify(st)), rows: parseText(text, st), where: newSheet ? { newSheet: true, r: 0, c: 0 } : { si: x.si, r: x.g.r1, c: x.g.c1 }, keep: !d.querySelector('#tw-keep') || d.querySelector('#tw-keep').checked };
        return true;
      },
    });
    return r.value === 'ok' ? out : null;
  }

  // ================================================================ writing imported data into a sheet
  function dateIn(text, ord) {
    const p = FW.fromHindi(String(text)).trim().split(/[/\-.\s]+/).map(Number);
    if (p.length < 3 || p.slice(0, 3).some(isNaN)) return null;
    let d, m, y; if (ord === 'dmy') [d, m, y] = p; else if (ord === 'mdy') [m, d, y] = p; else [y, m, d] = p;
    if (y < 100) y += y < 30 ? 2000 : 1900;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    return E.dateToSerial(y, m, d);
  }
  function putText(s, r, c, text, fmt) {
    const old = s.get(r, c); const os = old && old.s;
    text = String(text ?? '');
    if (text === '') { s.set(r, c, os ? { s: os } : null); return; }
    if (fmt === 'text') { s.set(r, c, { s: M.mergeStyle(os, { nf: '@' }), v: text }); return; }
    if (/^(dmy|mdy|ymd)$/.test(fmt)) { const v = dateIn(text, fmt); if (v != null) { s.set(r, c, { s: os && os.nf ? os : M.mergeStyle(os, { nf: 'dd/mm/yyyy' }), v }); return; } }
    // text that looks like a formula stays text: imported files never run formulas
    if (text[0] === '=' || text[0] === '@' || ((text[0] === '+' || text[0] === '-') && E.parseInput(text).t === 'f')) { s.set(r, c, { s: os, v: text }); return; }
    book().input(s, r, c, text);
  }
  function writeText(s, r0, c0, rows, fmts) {
    const ncol = rows.reduce((m, x) => Math.max(m, x.length), 0);
    const cols = range(0, ncol - 1).filter(j => ((fmts || {})[j] || 'general') !== 'skip');
    rows.forEach((row, i) => cols.forEach((j, k) => putText(s, r0 + i, c0 + k, row[j], (fmts || {})[j] || 'general')));
    return { rows: rows.length, cols: rows.length ? cols.length : 0 };
  }
  function writeValues(s, r0, c0, rows) {
    rows.forEach((row, i) => row.forEach((v0, j) => {
      const r = r0 + i, c = c0 + j; const old = s.get(r, c); const os = old && old.s;
      let v = v0, nf = null;
      if (v && typeof v === 'object' && !(v instanceof Date) && 'v' in v) { nf = v.nf || null; v = v.v; }
      if (v == null || v === '') { s.set(r, c, os ? { s: os } : null); return; }
      if (v instanceof Date) { if (isNaN(v)) { s.set(r, c, { s: os, v: '' }); return; } nf = nf || (v.getHours() || v.getMinutes() ? 'dd/mm/yyyy h:mm' : 'dd/mm/yyyy'); v = E.jsToSerial(v); }
      if (typeof v === 'bigint') v = Number(v);
      if (typeof v === 'object') v = E.isErr(v) ? v : JSON.stringify(v);
      s.set(r, c, { s: nf && !(os && os.nf) ? M.mergeStyle(os, { nf }) : os, v });
    }));
    return { rows: rows.length, cols: rows.reduce((m, x) => Math.max(m, x.length), 0) };
  }
  const meas = document.createElement('canvas').getContext('2d');
  function fitCols(s, c0, n, r0, nr) {
    const siIdx = book().sheets.indexOf(s);
    for (let c = c0; c < c0 + n; c++) {
      let best = 0;
      for (let r = r0; r < r0 + Math.min(nr, 400); r++) { const cell = s.get(r, c); if (!cell) continue; const d = G.display(siIdx, r, c, cell); if (!d) continue; meas.font = G.cellFont(cell.s || {}, 1); best = Math.max(best, meas.measureText(d.text).width); }
      if (best) s.colW.set(c, Math.min(420, Math.max(40, Math.ceil(best + 14))));
    }
  }
  function styleHeader(s, r, c, n) { book().setStyle(s, { r1: r, c1: c, r2: r, c2: c + n - 1 }, (o) => ({ ...o, b: true, fill: o.fill || '#DCEBE8', bd: { ...(o.bd || {}), b: { s: 'thin', c: '#0F6B6F' } } })); }

  // ================================================================ sources → rows
  const typed = (v) => {
    if (typeof v !== 'string') return v;
    if (/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(v)) { const d = new Date(v.length === 10 ? v + 'T00:00:00' : v); if (!isNaN(d)) return d; }
    return v;
  };
  const typedText = (s) => { const x = String(s ?? '').trim(); if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(x) && x.length < 16) return +x; if (/^(true|false)$/i.test(x)) return /^true$/i.test(x); return typed(x); };
  function htmlTables(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const out = [];
    doc.querySelectorAll('table').forEach((tb, i) => {
      const grid = []; let ri = 0;
      for (const tr of Array.from(tb.rows)) {
        grid[ri] = grid[ri] || []; let ci = 0;
        for (const cell of Array.from(tr.cells)) {
          while (grid[ri][ci] !== undefined) ci++;
          const txt = (cell.innerText || cell.textContent || '').replace(/\s+/g, ' ').trim();
          const cs = Math.min(60, Math.max(1, +cell.getAttribute('colspan') || 1)), rs = Math.min(400, Math.max(1, +cell.getAttribute('rowspan') || 1));
          for (let a = 0; a < rs; a++) { grid[ri + a] = grid[ri + a] || []; for (let b = 0; b < cs; b++) grid[ri + a][ci + b] = a === 0 && b === 0 ? txt : ''; }
          ci += cs;
        }
        ri++;
      }
      const rows = grid.map(r => Array.from(r || [], x => x ?? '')).filter(r => r.some(x => x !== ''));
      if (!rows.length) return;
      const cap = tb.caption ? tb.caption.textContent.trim() : '';
      out.push({ index: i, id: tb.id || '', caption: cap, rows, cols: rows.reduce((m, x) => Math.max(m, x.length), 0), sig: rows[0].join('|').slice(0, 200) });
    });
    const pre = doc.querySelector('pre'); if (!out.length && pre) out.push({ index: 0, id: '', caption: 'pre', rows: linesOf(pre.textContent).map(l => l.split(/\t|\s{2,}/)), cols: 1, sig: '' });
    return out;
  }
  const pickTable = (tables, o) => (o.id && tables.find(x => x.id === o.id)) || (o.sig && tables.find(x => x.sig === o.sig)) || tables.find(x => x.index === o.index) || null;
  function openAccess(bytes, password) {
    if (!window.NoonMDB) throw new Error(t('The Access database reader is not available.'));
    try { return NoonMDB.read(bytes, password); } catch (e) { if (/password|encrypt/i.test(String(e && e.message))) { const er = new Error(t('This database is protected with a password.')); er.password = true; throw er; } throw e; }
  }
  // Access keeps dates without a time zone (read as UTC midnight) and money as text with four decimals
  const cleanVal = (v) => {
    if (v instanceof Date) { if (isNaN(v)) return null; const t2 = v.getUTCHours() * 3600 + v.getUTCMinutes() * 60 + v.getUTCSeconds(); return { v: E.dateToSerial(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate()) + t2 / 86400, nf: t2 ? 'dd/mm/yyyy h:mm' : 'dd/mm/yyyy' }; }
    if (typeof v === 'string' && /^-?\d+\.\d{4}$/.test(v)) return { v: +v, nf: '#,##0.00' };
    return cleanVal0(v);
  };
  const cleanVal0 = (v) => { if (v == null) return null; if (v instanceof Date || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v; if (typeof v === 'bigint') return Number(v); if (v instanceof Uint8Array || (v && v.buffer instanceof ArrayBuffer)) return '[' + t('binary data') + ']'; return String(v); };
  function accessRows(bytes, table, password) {
    const db = openAccess(bytes, password); const tb = db.getTable(table);
    const cols = tb.getColumnNames(); const data = tb.getData({ rowLimit: 1048575 });
    return [cols, ...data.map(rw => cols.map(c => cleanVal(rw[c])))];
  }
  function xmlRows(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror') || !doc.documentElement) throw new Error(t('The XML file could not be read.'));
    // records: the child element that repeats most often under one parent
    let best = null, bestN = 0;
    const walk = (el, depth) => {
      if (depth > 12) return;
      const counts = new Map(); for (const k of el.children) counts.set(k.tagName, (counts.get(k.tagName) || 0) + 1);
      for (const [n, cnt] of counts) if (cnt > bestN || (cnt === bestN && !best)) { const sample = Array.from(el.children).find(k => k.tagName === n); if (sample.children.length || sample.attributes.length || cnt > 1) { best = { parent: el, tag: n }; bestN = cnt; } }
      for (const k of el.children) walk(k, depth + 1);
    };
    walk(doc.documentElement, 0);
    const recs = best ? Array.from(best.parent.children).filter(k => k.tagName === best.tag) : [doc.documentElement];
    const cols = []; const rows = [];
    const add = (k) => { if (!cols.includes(k)) cols.push(k); };
    const flat = (el, pre, o) => {
      for (const a of el.attributes) { add(pre + a.name); o[pre + a.name] = a.value; }
      if (!el.children.length) { if (pre && el.textContent.trim()) { add(pre.replace(/\.$/, '')); o[pre.replace(/\.$/, '')] = el.textContent.trim(); } return; }
      const seen = new Map();
      for (const k of el.children) {
        const n = k.tagName.replace(/^.*:/, ''); const c2 = (seen.get(n) || 0) + 1; seen.set(n, c2);
        const key = pre + n + (c2 > 1 ? c2 : '');
        if (k.children.length && pre.split('.').length < 3) flat(k, key + '.', o);
        else { for (const a of k.attributes) { add(key + '.' + a.name); o[key + '.' + a.name] = a.value; } add(key); o[key] = k.textContent.trim(); }
      }
    };
    for (const r of recs) { const o = {}; flat(r, '', o); rows.push(o); }
    return [cols, ...rows.map(o => cols.map(k => (o[k] == null ? null : typedText(o[k]))))];
  }
  function jsonRows(j) {
    let arr = Array.isArray(j) ? j : null;
    if (!arr && j && typeof j === 'object') {
      if (Array.isArray(j.value)) arr = j.value; else if (j.d && Array.isArray(j.d.results)) arr = j.d.results; else if (j.d && Array.isArray(j.d)) arr = j.d;
      else { const k = Object.keys(j).find(x => Array.isArray(j[x]) && j[x].length && typeof j[x][0] === 'object'); arr = k ? j[k] : [j]; }
    }
    if (!arr) arr = [j];
    const flat = (o, pre, out) => {
      if (o && typeof o === 'object' && !Array.isArray(o)) {
        for (const [k, v] of Object.entries(o)) {
          if (k === '__metadata' || k.startsWith('@odata') || k.startsWith('odata.')) continue;
          if (v && typeof v === 'object' && !Array.isArray(v) && pre.split('.').length < 3) flat(v, pre + k + '.', out);
          else out[pre + k] = Array.isArray(v) ? v.map(x => (x && typeof x === 'object' ? JSON.stringify(x) : x)).join(', ') : v;
        }
      } else out[pre.replace(/\.$/, '') || t('Value')] = o;
      return out;
    };
    const recs = arr.map(x => flat(x, '', {})); const cols = [];
    for (const r of recs) for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
    return [cols, ...recs.map(r => cols.map(k => typed(r[k] === undefined ? null : r[k])))];
  }
  async function readWorkbook(bytes, name) {
    const ext = (String(name).split('.').pop() || '').toLowerCase();
    if (ext === 'csv' || ext === 'txt') return IO.readCSV(bytes);
    if (ext === 'xls') return IO.readXLS(bytes);
    return IO.readXLSX(bytes);
  }
  D.u.readWorkbook = readWorkbook;
  async function workbookRows(bytes, name, sheetName) {
    const b = await readWorkbook(bytes, name);
    const i = sheetName ? b.sheetIndex(sheetName) : 0; if (i < 0 || i >= b.sheets.length) throw new Error(t('The sheet was not found in the workbook.'));
    const u = b.sheets[i].used(); if (u.empty) return [];
    const rows = [];
    for (let r = u.r1; r <= u.r2; r++) { const row = []; for (let c = u.c1; c <= u.c2; c++) { let v = b.value(i, r, c); if (E.isErr(v)) v = v.err; const cell = b.sheets[i].get(r, c); row.push(cell && cell.s && cell.s.nf && typeof v === 'number' ? { v, nf: cell.s.nf } : v); } rows.push(row); }
    return rows;
  }

  // ================================================================ connections
  const conns = () => book().connections || (book().connections = []);
  const newId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const uniqueConn = (base) => { let n = base, i = 1; while (conns().some(c => c.name.toLowerCase() === n.toLowerCase())) n = base + ' (' + (++i) + ')'; return n; };
  const uniqueSheet = (base) => { const b0 = String(base || t('Data')).replace(/[[\]:*?/\\]/g, ' ').replace(/\.[a-z0-9]{2,5}$/i, '').trim().slice(0, 28) || t('Data'); let n = b0, i = 1; while (book().sheetIndex(n) >= 0) n = b0.slice(0, 26) + ' ' + (++i); return n; };
  const TYPE_LABEL = { text: 'Text file', web: 'Web page', access: 'Access database', xml: 'XML file', json: 'JSON file', feed: 'Data feed', workbook: 'Workbook' };
  D.u.TYPE_LABEL = TYPE_LABEL;
  async function fetchData(cn) {
    const o = cn.opts || {};
    switch (cn.type) {
      case 'text': { const f = await readFile(cn.source); return { text: parseText(textOf(f.data, o.enc || 'auto'), o), fmts: o.fmts || {} }; }
      case 'web': { const r = await fetchURL(cn.source); const tb = pickTable(htmlTables(textOf(r.data, 'auto', r.type)), o); if (!tb) throw new Error(t('The table was not found on the page any more.')); return { text: tb.rows }; }
      case 'access': { const f = await readFile(cn.source); return { values: accessRows(f.data, o.table, o.password) }; }
      case 'xml': { const f = await readFile(cn.source); return { values: xmlRows(textOf(f.data)) }; }
      case 'json': { const f = await readFile(cn.source); return { values: jsonRows(JSON.parse(textOf(f.data))) }; }
      case 'feed': { const r = await fetchURL(cn.source); const txt = textOf(r.data, 'auto', r.type); return { values: /^\s*</.test(txt) ? xmlRows(txt) : jsonRows(JSON.parse(txt)) }; }
      case 'workbook': { const f = await readFile(cn.source); return { values: await workbookRows(f.data, f.name, o.sheet) }; }
    }
    throw new Error(t('This kind of connection is not supported.'));
  }
  function placeData(cn, p, data, first) {
    const idx = book().sheetIndex(p.sheet); if (idx < 0 || idx >= M.Book.EXT) return false;
    const s = book().sheets[idx];
    if (p.rows && p.cols) for (let r = p.r; r < p.r + p.rows; r++) for (let c = p.c; c < p.c + p.cols; c++) { const old = s.get(r, c); s.set(r, c, old && old.s && cn.keepFmt !== false ? { s: old.s } : null); }
    let size;
    if (data.text) size = writeText(s, p.r, p.c, data.text, data.fmts);
    else { const rows = cn.header === false ? data.values.slice(1) : data.values; size = writeValues(s, p.r, p.c, rows); if (first && cn.header !== false && rows.length) styleHeader(s, p.r, p.c, size.cols); }
    p.rows = size.rows; p.cols = size.cols;
    if (cn.adjust !== false && size.cols) fitCols(s, p.c, size.cols, p.r, size.rows);
    s.invalidate();
    return true;
  }
  async function refreshConn(cn, opts = {}) {
    FW.status(`${t('Refreshing')} ${cn.name}…`, 0);
    try {
      const data = await fetchData(cn);
      book().change('Refresh', () => { for (const p of cn.ranges || []) placeData(cn, p, data, false); cn.last = new Date().toISOString(); }, 'book');
      after(); FW.status(`${cn.name}: ${t('refreshed')}`);
      return true;
    } catch (e) {
      FW.status('');
      if (!opts.quiet) await FW.alert(esc(`${t('Could not refresh')} “${cn.name}”.`) + '<br><br>' + esc((e && e.message) || String(e)), TITLE());
      return false;
    }
  }
  D.u.refreshConn = refreshConn;
  async function refreshAll(quiet) {
    const list = conns().slice(); let ok = 0;
    for (const cn of list) if (await refreshConn(cn, { quiet })) ok++;
    book().recalc(); after();
    if (!list.length && !quiet) FW.status(t('All formulas were recalculated. This workbook has no data connections.'));
    return ok;
  }
  function importInto(cn, data, where) {
    book().change('Import Data', () => {
      let s2;
      if (where.newSheet) { s2 = book().addSheet(book().active + 1, uniqueSheet(cn.name)); s2.rtl = sh().rtl; book().active = book().sheets.indexOf(s2); }
      else s2 = book().sheets[where.si];
      const p = { sheet: s2.name, r: where.r, c: where.c, rows: 0, cols: 0 };
      placeData(cn, p, data, true);
      cn.last = new Date().toISOString();
      if (where.keep !== false) { cn.ranges = [p]; conns().push(cn); }
      book().active = book().sheets.indexOf(s2);
      cn._place = p;
    }, 'book');
    A.switchSheet(book().active); G.loadSheetView(); after();
    const p = cn._place; delete cn._place;
    if (p && p.rows) { G.select(p.r, p.c, p.r + p.rows - 1, p.c + Math.max(0, p.cols - 1)); G.scrollIntoView(p.r, p.c); }
  }
  /** "Import Data": where the rows go */
  async function askWhere(opts = {}) {
    const cur = A.absRange({ r1: sh().sel.r, c1: sh().sel.c, r2: sh().sel.r, c2: sh().sel.c });
    let out = null;
    const r = await dlg({
      title: t('Import Data'), width: 420,
      body: `<p style="margin-top:0">${esc(t('Where do you want to put the data?'))}</p>
        <label class="chk tw-block"><input type="radio" name="iw" value="here" checked> ${esc(t('Existing worksheet:'))}</label>
        <div class="fld-row" style="margin-inline-start:24px"><input id="iw-ref" data-ref dir="ltr" value="=${esc(cur)}" style="flex:1"></div>
        <label class="chk tw-block"><input type="radio" name="iw" value="new"> ${esc(t('New worksheet'))}</label><hr>
        ${opts.header ? `<label class="chk tw-block"><input type="checkbox" id="iw-head" checked> ${esc(t('Include field names'))}</label>` : ''}
        <label class="chk tw-block"><input type="checkbox" id="iw-keep" checked> ${esc(t('Keep a connection so the data can be refreshed'))}</label>`,
      onInit: (d) => { d.querySelector('#iw-ref').addEventListener('focus', () => { d.querySelector('input[name=iw][value=here]').checked = true; }); },
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const nw = d.querySelector('input[name=iw][value=new]').checked;
        const x = nw ? null : refOf(d.querySelector('#iw-ref').value);
        if (!nw && !x) { say('Reference is not valid.'); return false; }
        out = nw ? { newSheet: true, r: 0, c: 0 } : { si: x.si, r: x.g.r1, c: x.g.c1 };
        out.keep = d.querySelector('#iw-keep').checked; out.header = d.querySelector('#iw-head') ? d.querySelector('#iw-head').checked : true;
        return true;
      },
    });
    return r.value === 'ok' ? out : null;
  }
  const busy = (label) => FW.status(t(label) + '…', 0);
  const failed = (e) => { FW.status(''); FW.alert(esc((e && e.message) || String(e)), TITLE()); };

  // ---------------------------------------------------------------- From Text
  async function fromText(path0) {
    const p = path0 || await pickFile('text'); if (!p) return;
    let f; try { f = await readFile(p); } catch (e) { failed(e); return; }
    const cur = '=' + A.absRange({ r1: sh().sel.r, c1: sh().sel.c, r2: sh().sel.r, c2: sh().sel.c });
    const w = await textWizard({ title: `${t('Text Import')} — ${f.name}`, mode: 'import', bytes: f.data, dest: cur });
    if (!w) return;
    const cn = { id: newId(), name: uniqueConn(f.name.replace(/\.[^.]+$/, '')), type: 'text', source: f.path || p, opts: { ...w.st }, adjust: true, header: true, desc: '' };
    importInto(cn, { text: w.rows, fmts: w.st.fmts }, { ...w.where, keep: w.keep });
  }
  // ---------------------------------------------------------------- From Web
  async function fromWeb() {
    let tables = [], url = '', cur = 0;
    const r = await dlg({
      title: t('New Web Query'), width: 720,
      buttons: [{ label: t('Import'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }],
      body: `<div class="fld-row"><label>${esc(t('Address:'))}</label><input id="wq-url" dir="ltr" style="flex:1" placeholder="https://" spellcheck="false"><button class="btn" id="wq-go">${esc(t('Go'))}</button></div>
        <div class="tw-hint" id="wq-msg">${esc(t('Type the address of a page that has a table, then choose Go.'))}</div>
        <div class="wq-wrap"><div class="list-box wq-list" id="wq-list"></div><div class="tw-prev wq-prev" id="wq-prev" data-notr></div></div>`,
      onInit: (d) => {
        const q = (x) => d.querySelector(x);
        const show = () => {
          q('#wq-list').innerHTML = tables.map((tb, i) => `<div data-i="${i}" class="${i === cur ? 'sel' : ''}"><b>${esc(t('Table'))} ${i + 1}</b> <span class="wq-dim">${tb.rows.length} × ${tb.cols}</span>${tb.caption || tb.id ? `<br><small dir="auto">${esc((tb.caption || tb.id).slice(0, 60))}</small>` : ''}</div>`).join('');
          const tb = tables[cur];
          q('#wq-prev').innerHTML = tb ? `<table class="tw-tab"><tbody>${tb.rows.slice(0, 12).map(row => `<tr>${row.map(x => `<td dir="auto">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
          q('#wq-list').querySelectorAll('[data-i]').forEach(x => { x.onclick = () => { cur = +x.dataset.i; show(); }; });
        };
        const go = async () => {
          url = q('#wq-url').value.trim(); if (!url) return;
          q('#wq-msg').textContent = t('Reading the page…'); tables = []; show();
          try { const res = await fetchURL(url); url = res.url; tables = htmlTables(textOf(res.data, 'auto', res.type)); cur = 0; q('#wq-msg').textContent = tables.length ? `${tables.length} ${t('tables found. Choose the one to import.')}` : t('No tables were found on this page.'); }
          catch (e) { q('#wq-msg').textContent = (e && e.message) || String(e); }
          show();
        };
        q('#wq-go').onclick = go;
        q('#wq-url').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } }, true);
      },
      onButton: (v) => { if (v === 'ok' && !tables[cur]) { say('Choose a table first.'); return false; } return true; },
    });
    if (r.value !== 'ok') return;
    const tb = tables[cur];
    const where = await askWhere(); if (!where) return;
    let host2 = url; try { host2 = new URL(/^https?:/i.test(url) ? url : 'https://' + url).hostname; } catch {}
    const cn = { id: newId(), name: uniqueConn(`${host2} — ${t('Table')} ${cur + 1}`), type: 'web', source: /^https?:/i.test(url) ? url : 'https://' + url, opts: { index: tb.index, id: tb.id, sig: tb.sig }, adjust: true, header: true, desc: '' };
    importInto(cn, { text: tb.rows }, where);
  }
  // ---------------------------------------------------------------- From Access
  async function fromAccess(path0) {
    const p = path0 || await pickFile('access'); if (!p) return;
    let f, db, password = '';
    try { busy('Opening the database'); f = await readFile(p); } catch (e) { failed(e); return; }
    for (;;) {
      try { db = openAccess(f.data, password || undefined); break; }
      catch (e) {
        FW.status('');
        if (e.password) { const pw = await FW.prompt(esc(t('Password:')), '', t('This database is protected with a password.')); if (pw == null) return; password = pw; continue; }
        failed(e); return;
      }
    }
    FW.status('');
    const names = db.getTableNames();
    if (!names.length) { say('This database has no tables.'); return; }
    const info = names.map(n => { try { const tb = db.getTable(n); return { n, rows: tb.rowCount, cols: tb.columnCount }; } catch { return { n, rows: '?', cols: '?' }; } });
    let pick = 0;
    const r = await FW.dialog({
      title: t('Select Table'), width: 440,
      body: `<div class="list-box" style="height:240px" data-notr>${info.map((x, i) => `<div data-i="${i}" class="${i ? '' : 'sel'}" style="display:flex;gap:10px"><b style="flex:1" dir="auto">${esc(x.n)}</b><span class="wq-dim">${x.rows} ${esc(t('rows'))}, ${x.cols} ${esc(t('columns'))}</span></div>`).join('')}</div>`,
      onInit: (d) => d.querySelectorAll('[data-i]').forEach(x => { x.onclick = () => { pick = +x.dataset.i; d.querySelectorAll('[data-i]').forEach(y => y.classList.toggle('sel', y === x)); }; x.ondblclick = () => d.finish('ok'); }),
    });
    if (r.value !== 'ok') return;
    const where = await askWhere({ header: true }); if (!where) return;
    let values;
    try { busy('Reading the table'); values = accessRows(f.data, names[pick], password || undefined); } catch (e) { failed(e); return; }
    FW.status('');
    const cn = { id: newId(), name: uniqueConn(`${f.name.replace(/\.[^.]+$/, '')} — ${names[pick]}`), type: 'access', source: f.path || p, opts: { table: names[pick], password: password || undefined }, adjust: true, header: where.header, desc: '' };
    importInto(cn, { values }, where);
  }
  // ---------------------------------------------------------------- XML, JSON, data feeds, other workbooks
  async function fromFileKind(type, path0) {
    const p = path0 || await pickFile(type); if (!p) return;
    let f; try { f = await readFile(p); } catch (e) { failed(e); return; }
    let values, opts = {};
    try {
      if (type === 'xml') values = xmlRows(textOf(f.data));
      else if (type === 'json') values = jsonRows(JSON.parse(textOf(f.data)));
      else {
        const b = await readWorkbook(f.data, f.name);
        let pick = 0;
        if (b.sheets.length > 1) {
          const r0 = await FW.dialog({ title: t('Select Table'), width: 360, body: `<div class="list-box" style="height:200px" data-notr>${b.sheets.map((s2, i) => `<div data-i="${i}" class="${i ? '' : 'sel'}" dir="auto">${esc(s2.name)}</div>`).join('')}</div>`, onInit: (d) => d.querySelectorAll('[data-i]').forEach(x => { x.onclick = () => { pick = +x.dataset.i; d.querySelectorAll('[data-i]').forEach(y => y.classList.toggle('sel', y === x)); }; x.ondblclick = () => d.finish('ok'); }) });
          if (r0.value !== 'ok') return;
        }
        opts = { sheet: b.sheets[pick].name };
        values = await workbookRows(f.data, f.name, opts.sheet);
      }
    } catch (e) { failed(e); return; }
    if (!values.length) { say('No data was found in this file.'); return; }
    const where = await askWhere({ header: true }); if (!where) return;
    const base = f.name.replace(/\.[^.]+$/, '');
    const cn = { id: newId(), name: uniqueConn(type === 'workbook' ? `${base} — ${opts.sheet}` : base), type, source: f.path || p, opts, adjust: true, header: where.header, desc: '' };
    importInto(cn, { values }, where);
  }
  async function fromFeed() {
    const url = await FW.prompt(esc(t('Address of the data feed (OData, JSON or XML):')), 'https://', t('From Data Feed'));
    if (!url || url === 'https://') return;
    let values;
    try { busy('Reading the feed'); const r = await fetchURL(url); const txt = textOf(r.data, 'auto', r.type); values = /^\s*</.test(txt) ? xmlRows(txt) : jsonRows(JSON.parse(txt)); } catch (e) { failed(e); return; }
    FW.status('');
    const where = await askWhere({ header: true }); if (!where) return;
    let name = url; try { name = new URL(/^https?:/i.test(url) ? url : 'https://' + url).hostname; } catch {}
    const cn = { id: newId(), name: uniqueConn(name), type: 'feed', source: url, opts: {}, adjust: true, header: where.header, desc: '' };
    importInto(cn, { values }, where);
  }
  /** a file picked with "Browse for More…": choose the importer by its extension */
  async function importAnyFile() {
    const p = await pickFile('any'); if (!p) return;
    const ext = (nameOf(p).split('.').pop() || '').toLowerCase();
    if (['mdb', 'accdb'].includes(ext)) return fromAccess(p);
    if (['txt', 'csv', 'prn', 'tsv', 'tab'].includes(ext)) return fromText(p);
    if (ext === 'xml') return fromFileKind('xml', p);
    if (ext === 'json') return fromFileKind('json', p);
    if (['xlsx', 'xlsm', 'xls'].includes(ext)) return fromFileKind('workbook', p);
    say('Noon Sheets cannot import this kind of file.');
  }

  // ---------------------------------------------------------------- Existing Connections, Connections, Properties
  async function existingConnections() {
    let pick = 0;
    const list = conns();
    const r = await FW.dialog({
      title: t('Existing Connections'), width: 520,
      buttons: [{ label: t('Browse for More...'), value: 'browse', left: true }, { label: t('Open'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }],
      body: `<p style="margin-top:0">${esc(t('Connections in this workbook:'))}</p><div class="list-box" style="height:220px" data-notr>${list.length ? list.map((cn, i) => `<div data-i="${i}" class="${i ? '' : 'sel'}"><b dir="auto">${esc(cn.name)}</b><br><small class="wq-dim">${esc(t(TYPE_LABEL[cn.type] || cn.type))} — <span dir="ltr">${esc(cn.source)}</span></small></div>`).join('') : `<div class="wq-dim">${esc(t('This workbook has no connections yet.'))}</div>`}</div>`,
      onInit: (d) => d.querySelectorAll('[data-i]').forEach(x => { x.onclick = () => { pick = +x.dataset.i; d.querySelectorAll('[data-i]').forEach(y => y.classList.toggle('sel', y === x)); }; x.ondblclick = () => d.finish('ok'); }),
    });
    if (r.value === 'browse') return importAnyFile();
    if (r.value !== 'ok' || !list[pick]) return;
    const cn = list[pick];
    const where = await askWhere({ header: cn.type !== 'text' && cn.type !== 'web' }); if (!where) return;
    let data; try { busy('Reading the data'); data = await fetchData(cn); } catch (e) { failed(e); return; } FW.status('');
    book().change('Import Data', () => {
      let s2 = where.newSheet ? book().addSheet(book().active + 1, uniqueSheet(cn.name)) : book().sheets[where.si];
      if (where.newSheet) s2.rtl = sh().rtl;
      const p = { sheet: s2.name, r: where.r, c: where.c, rows: 0, cols: 0 };
      placeData(cn, p, data, true);
      if (where.keep !== false) (cn.ranges = cn.ranges || []).push(p);
      book().active = book().sheets.indexOf(s2);
    }, 'book');
    A.switchSheet(book().active); G.loadSheetView(); after();
  }
  const connAt = (r, c, s2) => conns().find(cn => (cn.ranges || []).some(p => p.sheet === (s2 || sh()).name && r >= p.r && r < p.r + Math.max(1, p.rows) && c >= p.c && c < p.c + Math.max(1, p.cols)));
  async function connProps(cn0) {
    const cn = cn0 || connAt(sh().sel.r, sh().sel.c);
    if (!cn) { say('Select a cell in imported data first. Use Connections to see every connection of this workbook.'); return false; }
    const o = cn.opts || {};
    const cmdText = cn.type === 'access' ? o.table : cn.type === 'workbook' ? o.sheet : cn.type === 'web' ? `${t('Table')} ${(o.index || 0) + 1}` : '';
    const r = await FW.dialog({
      title: t('Connection Properties'), width: 520,
      body: `<div class="fld-row"><label style="min-width:130px">${esc(t('Connection name:'))}</label><input id="cp-name" style="flex:1" dir="auto" value="${esc(cn.name)}"></div>
        <div class="fld-row"><label style="min-width:130px">${esc(t('Description:'))}</label><input id="cp-desc" style="flex:1" dir="auto" value="${esc(cn.desc || '')}"></div>
        <fieldset><legend>${esc(t('Refresh control'))}</legend>
          <div class="tw-hint">${esc(t('Last refreshed:'))} ${esc(cn.last ? new Date(cn.last).toLocaleString(FW.lang && FW.lang() === 'ar' ? 'ar-IQ' : undefined) : '—')}</div>
          <div class="tw-row"><label class="chk"><input type="checkbox" id="cp-every-on"${cn.every ? ' checked' : ''}> ${esc(t('Refresh every'))}</label><input type="number" id="cp-every" min="1" max="1440" value="${cn.every || 60}" style="width:64px"> ${esc(t('minutes'))}</div>
          <label class="chk tw-block"><input type="checkbox" id="cp-open"${cn.onOpen ? ' checked' : ''}> ${esc(t('Refresh data when opening the file'))}</label>
        </fieldset>
        <fieldset><legend>${esc(t('Definition'))}</legend>
          <div class="fld-row"><label style="min-width:130px">${esc(t('Connection type:'))}</label><span>${esc(t(TYPE_LABEL[cn.type] || cn.type))}</span></div>
          <div class="fld-row"><label style="min-width:130px">${esc(t(cn.type === 'web' || cn.type === 'feed' ? 'Address:' : 'Connection file:'))}</label><input id="cp-src" style="flex:1" dir="ltr" value="${esc(cn.source)}"></div>
          ${cmdText ? `<div class="fld-row"><label style="min-width:130px">${esc(t('Command text:'))}</label><span dir="auto">${esc(cmdText)}</span></div>` : ''}
        </fieldset>
        <fieldset><legend>${esc(t('Data formatting and layout'))}</legend>
          ${cn.type === 'text' || cn.type === 'web' ? '' : `<label class="chk tw-block"><input type="checkbox" id="cp-head"${cn.header !== false ? ' checked' : ''}> ${esc(t('Include field names'))}</label>`}
          <label class="chk tw-block"><input type="checkbox" id="cp-adj"${cn.adjust !== false ? ' checked' : ''}> ${esc(t('Adjust column width'))}</label>
          <label class="chk tw-block"><input type="checkbox" id="cp-fmt"${cn.keepFmt !== false ? ' checked' : ''}> ${esc(t('Preserve cell formatting'))}</label>
        </fieldset>`,
    });
    if (r.value !== 'ok') return false;
    const q = (x) => r.el.querySelector(x);
    const name = q('#cp-name').value.trim() || cn.name;
    book().change('Connection Properties', () => {
      cn.name = name; cn.desc = q('#cp-desc').value; cn.every = q('#cp-every-on').checked ? Math.max(1, +q('#cp-every').value || 60) : 0; cn.onOpen = q('#cp-open').checked;
      cn.source = q('#cp-src').value.trim() || cn.source; if (q('#cp-head')) cn.header = q('#cp-head').checked; cn.adjust = q('#cp-adj').checked; cn.keepFmt = q('#cp-fmt').checked;
    }, 'book');
    return true;
  }
  async function connectionsDialog() {
    let pick = 0;
    const r = await FW.dialog({
      title: t('Workbook Connections'), width: 720,
      buttons: [{ label: t('Add...'), value: 'add', left: true }, { label: t('Remove'), value: 'remove', left: true }, { label: t('Properties...'), value: 'props', left: true }, { label: t('Refresh'), value: 'refresh', left: true }, { label: t('Refresh All'), value: 'all', left: true }, { label: t('Close'), value: 'close', default: true, cancel: true }],
      body: `<div class="list-box cn-list" id="cn-list" style="height:170px" data-notr></div><p style="margin:10px 0 4px">${esc(t('Locations where the selected connection is used:'))}</p><div class="list-box" id="cn-where" style="height:90px" data-notr></div>`,
      onInit: (d) => {
        const draw = () => {
          const list = conns();
          d.querySelector('#cn-list').innerHTML = list.length ? `<div class="cn-row cn-head"><b>${esc(t('Name'))}</b><b>${esc(t('Description'))}</b><b>${esc(t('Last Refreshed'))}</b></div>` + list.map((cn, i) => `<div data-i="${i}" class="cn-row${i === pick ? ' sel' : ''}"><span dir="auto">${esc(cn.name)}</span><span dir="auto">${esc(cn.desc || t(TYPE_LABEL[cn.type] || ''))}</span><span>${esc(cn.last ? new Date(cn.last).toLocaleString() : '')}</span></div>`).join('') : `<div class="wq-dim">${esc(t('This workbook has no connections yet.'))}</div>`;
          const cn = list[pick];
          d.querySelector('#cn-where').innerHTML = cn ? (cn.ranges || []).map(p => `<div><span dir="auto">${esc(p.sheet)}</span> — <span dir="ltr">${esc(p.rows ? E.rangeName({ r1: p.r, c1: p.c, r2: p.r + p.rows - 1, c2: p.c + Math.max(0, p.cols - 1) }) : E.cellName(p.r, p.c))}</span></div>`).join('') || `<div class="wq-dim">${esc(t('Not used in any sheet.'))}</div>` : '';
          d.querySelectorAll('#cn-list [data-i]').forEach(x => { x.onclick = () => { pick = +x.dataset.i; draw(); }; });
        };
        d.redraw = draw; draw();
      },
      onButton: (v, d) => {
        const cn = conns()[pick];
        if (v === 'remove' && cn) { FW.confirm(esc(t('Removing the connection keeps the data in the sheet but it can no longer be refreshed. Continue?')), TITLE(), t('OK'), t('Cancel')).then(ok => { if (!ok) return; book().change('Remove Connection', () => { book().connections = conns().filter(x => x !== cn); }, 'book'); pick = 0; d.redraw(); }); return false; }
        if (v === 'props' && cn) { connProps(cn).then(() => d.redraw()); return false; }
        if (v === 'refresh' && cn) { refreshConn(cn).then(() => d.redraw()); return false; }
        if (v === 'all') { refreshAll().then(() => d.redraw()); return false; }
        if (v === 'add') { FW.openMenu(d.querySelector('.dlg-foot .btn'), addMenu(() => { d.finish('close'); })); return false; }
        return true;
      },
    });
    void r;
  }
  const addMenu = (close) => [
    { label: t('From Text...'), icon: 'dtText', action: () => { close(); fromText(); } },
    { label: t('From Web...'), icon: 'dtWeb', action: () => { close(); fromWeb(); } },
    { label: t('From Access...'), icon: 'dtAccess', action: () => { close(); fromAccess(); } },
    { sep: true }, ...otherSourcesMenu().map(x => (x.action ? { ...x, action: () => { close(); x.action(); } } : x)),
  ];
  function otherSourcesMenu() {
    return [
      { label: t('From XML Data Import'), icon: 'dtOther', action: () => fromFileKind('xml') },
      { label: t('From JSON File'), icon: 'dtOther', action: () => fromFileKind('json') },
      { label: t('From Data Feed (OData, JSON, XML)'), icon: 'dtWeb', action: fromFeed },
      { label: t('From Another Workbook'), icon: 'sheets', action: () => fromFileKind('workbook') },
    ];
  }
  // refreshing on a timer and when a workbook opens
  let lastBook = null;
  setInterval(() => {
    const b = book(); if (!b) return;
    if (b !== lastBook) { lastBook = b; for (const cn of b.connections || []) cn._next = cn.every ? Date.now() + cn.every * 60000 : 0; const open = (b.connections || []).filter(cn => cn.onOpen); if (open.length) setTimeout(async () => { for (const cn of open) await refreshConn(cn, { quiet: true }); }, 400); return; }
    for (const cn of b.connections || []) { if (!cn.every) { cn._next = 0; continue; } if (!cn._next) cn._next = Date.now() + cn.every * 60000; if (Date.now() >= cn._next && !FW.dialogOpen() && !G.editing) { cn._next = Date.now() + cn.every * 60000; refreshConn(cn, { quiet: true }); } }
  }, 2000);

  // ================================================================ links to other workbooks ([Book2.xlsx]Sheet1!A1)
  function linkList() {
    const found = new Map();
    const scan = (f) => {
      if (!f || !f.includes('[')) return;
      let toks; try { toks = E.tokenize(f); } catch { return; }
      for (const tk of toks) if ((tk.type === 'ref' || tk.type === 'range' || tk.type === 'name') && tk.sheet) { const m = /^(.*?)\[([^\]]+)\]/.exec(tk.sheet); if (m) { const k = m[2].toLowerCase(); if (!found.has(k)) found.set(k, { name: m[2], dir: m[1], count: 0 }); found.get(k).count++; } }
    };
    for (const s of book().sheets) for (const cell of s.cells.values()) if (cell.f) scan(cell.f);
    for (const n of book().names) scan(n.ref);
    return Array.from(found.values()).map(x => { const ex = book().externalFor(x.name); return { ...x, path: (ex && ex.path) || (x.dir ? x.dir + x.name : x.name), ext: ex }; });
  }
  D.u.linkList = linkList;
  function resolvePath(p) {
    if (/^([A-Za-z]:[\\/]|\/|\\\\)/.test(p) || host.isWeb) return p;
    const doc = Suite.doc && Suite.doc.path;
    if (doc) { const sep = doc.includes('\\') ? '\\' : '/'; return doc.slice(0, doc.lastIndexOf(sep) + 1) + p.replace(/[\\/]/g, sep); }
    return p;
  }
  async function loadLink(L, path) {
    const p = resolvePath(path || L.path);
    if (!host.isWeb && host.exists && !(await host.exists(p))) throw new Error(t('Source not found.'));
    const f = await readFile(p);
    const b = await readWorkbook(f.data, f.name);
    const ex = book().externalFor(L.name);
    if (ex) Object.assign(ex, { book: b, cached: false, path: path || ex.path }); else book().externals.push({ name: L.name, path: path || L.path, book: b, cached: false });
    book().extSheets = []; book().dirtyCalc = true; book().recalc();
  }
  function renameLink(oldName, newName) {
    const lo = oldName.toLowerCase();
    const fix = (f) => {
      let toks; try { toks = E.tokenize(f); } catch { return f; }
      return toks.map(tk => { if ((tk.type === 'ref' || tk.type === 'range' || tk.type === 'name') && tk.sheet) { const m = /^(.*?)\[([^\]]+)\](.*)$/.exec(tk.sheet); if (m && m[2].toLowerCase() === lo) return E.quoteSheet('[' + newName + ']' + m[3]) + '!' + tk.text.slice(tk.text.lastIndexOf('!') + 1); } return tk.text; }).join('');
    };
    for (const s of book().sheets) for (const [k, cell] of s.cells) if (cell.f && cell.f.toLowerCase().includes('[' + lo + ']')) s.cells.set(k, { ...cell, f: fix(cell.f), ast: null });
    for (const n of book().names) if (n.ref.toLowerCase().includes('[' + lo + ']')) { n.ref = fix(n.ref); n.ast = null; }
  }
  async function editLinks() {
    if (!linkList().length) { say('This workbook has no links to other workbooks.'); return; }
    let pick = 0; const status = new Map();
    await FW.dialog({
      title: t('Edit Links'), width: 780,
      buttons: [{ label: t('Update Values'), value: 'update', left: true }, { label: t('Change Source...'), value: 'change', left: true }, { label: t('Open Source'), value: 'open', left: true }, { label: t('Break Link'), value: 'break', left: true }, { label: t('Check Status'), value: 'check', left: true }, { label: t('Close'), value: 'close', default: true, cancel: true }],
      body: `<div class="list-box cn-list" id="el-list" style="height:180px" data-notr></div><div class="tw-hint" id="el-info"></div>`,
      onInit: (d) => {
        const draw = () => {
          const list = linkList(); if (pick >= list.length) pick = 0;
          const st = (L) => status.get(L.name.toLowerCase()) || (L.ext ? (L.ext.cached ? t('Values from the last save') : t('OK')) : t('Not updated'));
          d.querySelector('#el-list').innerHTML = list.length ? `<div class="cn-row cn-head"><b>${esc(t('Source'))}</b><b>${esc(t('Type'))}</b><b>${esc(t('Status'))}</b></div>` + list.map((L, i) => `<div data-i="${i}" class="cn-row${i === pick ? ' sel' : ''}"><span dir="ltr">${esc(L.name)}</span><span>${esc(t('Worksheet'))}</span><span>${esc(st(L))}</span></div>`).join('') : `<div class="wq-dim">${esc(t('This workbook has no links to other workbooks.'))}</div>`;
          const L = list[pick];
          d.querySelector('#el-info').innerHTML = L ? `${esc(t('Location:'))} <span dir="ltr">${esc(resolvePath(L.path))}</span> — ${L.count} ${esc(t('formulas'))}` : '';
          d.querySelectorAll('#el-list [data-i]').forEach(x => { x.onclick = () => { pick = +x.dataset.i; draw(); }; });
        };
        d.redraw = draw; draw();
      },
      onButton: (v, d) => {
        const L = linkList()[pick]; if (!L && v !== 'close') return false;
        const k = L && L.name.toLowerCase();
        if (v === 'update' || v === 'check') {
          (async () => {
            try {
              if (host.isWeb) { const p = await pickFile('workbook'); if (!p) return; await loadLink(L, p); }
              else if (v === 'check') { status.set(k, (await host.exists(resolvePath(L.path))) ? (L.ext && !L.ext.cached ? t('OK') : t('Source found; values not updated')) : t('Error: Source not found')); d.redraw(); return; }
              else await loadLink(L);
              status.set(k, t('OK')); after();
            } catch (e) { status.set(k, t('Error: Source not found')); if (v === 'update') FW.alert(esc(t('The values could not be updated.')) + '<br><br>' + esc((e && e.message) || String(e)), TITLE()); }
            d.redraw();
          })();
          return false;
        }
        if (v === 'change') {
          (async () => {
            const p = await pickFile('workbook'); if (!p) return;
            const nn = nameOf((await readFile(p)).name || p);
            book().change('Change Source', () => { renameLink(L.name, nn); const ex = book().externalFor(L.name); if (ex) { ex.name = nn; ex.path = p; } }, 'book');
            try { await loadLink({ name: nn, path: p }, p); status.set(nn.toLowerCase(), t('OK')); } catch {}
            after(); d.redraw();
          })();
          return false;
        }
        if (v === 'open') { if (host.isWeb || !host.newWindow) say('Open the source workbook from the File tab.'); else host.newWindow(resolvePath(L.path), 'sheets'); return false; }
        if (v === 'break') {
          FW.confirm(esc(t('Breaking links turns every formula that refers to this workbook into its current value. This cannot be undone with the Edit Links dialog. Continue?')), TITLE(), t('Break Links'), t('Cancel')).then(ok => {
            if (!ok) return;
            const lo = '[' + L.name.toLowerCase() + ']';
            book().change('Break Link', () => {
              book().sheets.forEach((s, i) => { for (const [kk, cell] of Array.from(s.cells)) if (cell.f && cell.f.toLowerCase().includes(lo)) { const [r, c] = M.rc(kk); const v2 = book().value(i, r, c); s.cells.set(kk, { s: cell.s, v: v2 }); } });
              book().externals = book().externals.filter(x => x.name.toLowerCase() !== L.name.toLowerCase());
            }, 'book');
            after(); d.redraw();
            if (!linkList().length) d.finish('close');
          });
          return false;
        }
        return true;
      },
    });
  }

  // ================================================================ advanced filter
  const wildRe = (s) => s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/~\*/g, '\u0001').replace(/~\?/g, '\u0002').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/\u0001/g, '\\*').replace(/\u0002/g, '\\?');
  function critTest(cv) {
    if (typeof cv === 'number' || typeof cv === 'boolean') return (v) => v === cv || (typeof v === 'string' && v.trim() !== '' && +v === cv);
    let s = String(cv ?? ''); let op = null;
    const m = /^(<=|>=|<>|=|<|>)(.*)$/.exec(s); if (m) { op = m[1]; s = m[2]; }
    if (op && s === '') return op === '=' ? (v) => v == null || v === '' : op === '<>' ? (v) => !(v == null || v === '') : () => false;
    const p = E.parseInput(s); const num = p.t === 'n' ? p.v : null;
    const low = (v) => String(v ?? '').toLowerCase();
    if (!op) {
      if (num != null) return (v) => (typeof v === 'number' ? v === num : low(v).startsWith(s.toLowerCase()));
      const re = new RegExp('^' + wildRe(s), 'i'); return (v) => re.test(String(v ?? ''));
    }
    const exact = new RegExp('^' + wildRe(s) + '$', 'i');
    const cmp = (v) => { if (num != null) return typeof v === 'number' ? v - num : null; if (typeof v === 'number') return null; return low(v).localeCompare(s.toLowerCase()); };
    switch (op) {
      case '=': return (v) => (num != null && typeof v === 'number' ? v === num : exact.test(String(v ?? '')));
      case '<>': return (v) => !(num != null && typeof v === 'number' ? v === num : exact.test(String(v ?? '')));
      case '<': return (v) => { const x = cmp(v); return x != null && x < 0; };
      case '>': return (v) => { const x = cmp(v); return x != null && x > 0; };
      case '<=': return (v) => { const x = cmp(v); return x != null && x <= 0; };
      default: return (v) => { const x = cmp(v); return x != null && x >= 0; };
    }
  }
  function buildCriteria(listSi, list, crit) {
    if (!crit) return null;
    const b = book();
    const heads = range(list.c1, list.c2).map(c => String(b.value(listSi, list.r1, c) ?? '').trim().toLowerCase());
    const rows = [];
    for (let r = crit.g.r1 + 1; r <= crit.g.r2; r++) {
      const conds = [];
      for (let c = crit.g.c1; c <= crit.g.c2; c++) {
        const head = String(b.value(crit.si, crit.g.r1, c) ?? '').trim().toLowerCase();
        const cell = b.sheets[crit.si].get(r, c); if (!cell || (cell.v == null && !cell.f) || cell.v === '') continue;
        const col = heads.indexOf(head);
        if (cell.f && col < 0) { conds.push({ formula: cell.f, r, c }); continue; }
        if (col < 0) continue;
        conds.push({ col: list.c1 + col, test: critTest(cell.f ? b.value(crit.si, r, c) : cell.v) });
      }
      rows.push(conds);
    }
    return rows.length ? rows : null;
  }
  function rowOk(listSi, list, crit, critSi, r) {
    if (!crit) return true;
    return crit.some(conds => conds.every(cd => {
      if (cd.formula) { try { const f = E.shiftFormula(cd.formula, r - (list.r1 + 1), 0); let v = E.evaluate(E.parse(f), { book: book(), si: critSi, r: cd.r, c: cd.c }); if (v instanceof E.Range) v = v.get(0, 0); return v === true || (typeof v === 'number' && v !== 0); } catch { return false; } }
      return cd.test(book().value(listSi, r, cd.col));
    }));
  }
  function runAdvanced(listSi, list, critRef, unique) {
    const crit = buildCriteria(listSi, list, critRef);
    const keep = []; const seen = new Set();
    for (let r = list.r1 + 1; r <= list.r2; r++) {
      if (!rowOk(listSi, list, crit, critRef ? critRef.si : listSi, r)) continue;
      if (unique) { const k = range(list.c1, list.c2).map(c => { const v = book().value(listSi, r, c); return typeof v === 'string' ? v.toLowerCase() : String(v); }).join('\u0001'); if (seen.has(k)) continue; seen.add(k); }
      keep.push(r);
    }
    return keep;
  }
  function unhideAdvanced(s) { if (s.advFilter) { for (const r of s.advFilter.hidden || []) s.hiddenR.delete(r); } }
  function applyAdvancedInPlace(s, af) {
    const listSi = book().sheets.indexOf(s);
    const critRef = af.crit ? refOf(af.crit, listSi) : null;
    unhideAdvanced(s);
    const keep = new Set(runAdvanced(listSi, af.g, critRef, af.unique));
    const hidden = [];
    for (let r = af.g.r1 + 1; r <= af.g.r2; r++) if (!keep.has(r)) { s.hiddenR.add(r); hidden.push(r); }
    s.advFilter = { ...af, hidden };
    s.invalidate();
    return keep.size;
  }
  async function advancedFilter() {
    const s = sh(); const home = si();
    const af = s.advFilter;
    const g0 = af ? af.g : A.dataRange();
    const critName = book().names.find(n => n.name.toLowerCase() === 'criteria' && (n.local == null || n.local === home));
    let res = null;
    const r = await dlg({
      title: t('Advanced Filter'), width: 440,
      body: `<fieldset><legend>${esc(t('Action'))}</legend><label class="chk tw-block"><input type="radio" name="af-a" value="in" checked> ${esc(t('Filter the list, in-place'))}</label><label class="chk tw-block"><input type="radio" name="af-a" value="copy"> ${esc(t('Copy to another location'))}</label></fieldset>
        <div class="fld-row"><label style="min-width:110px">${esc(t('List range:'))}</label><input id="af-list" data-ref dir="ltr" style="flex:1" value="${esc(A.absRange(g0))}"></div>
        <div class="fld-row"><label style="min-width:110px">${esc(t('Criteria range:'))}</label><input id="af-crit" data-ref dir="ltr" style="flex:1" value="${esc(af && af.crit ? af.crit : critName ? critName.ref.replace(/^=/, '') : '')}"></div>
        <div class="fld-row"><label style="min-width:110px">${esc(t('Copy to:'))}</label><input id="af-copy" data-ref dir="ltr" style="flex:1" disabled></div>
        <label class="chk tw-block"><input type="checkbox" id="af-uni"${af && af.unique ? ' checked' : ''}> ${esc(t('Unique records only'))}</label>`,
      onInit: (d) => { d.querySelectorAll('input[name=af-a]').forEach(x => x.addEventListener('change', () => { const on = d.querySelector('input[name=af-a][value=copy]').checked; d.querySelector('#af-copy').disabled = !on; const pk = d.querySelector('#af-copy + .ref-pick'); if (pk) pk.disabled = !on; })); const pk = d.querySelector('#af-copy + .ref-pick'); if (pk) pk.disabled = true; },
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const list = refOf(d.querySelector('#af-list').value, home);
        if (!list || list.si !== home || list.g.r2 <= list.g.r1) { say('The list range must be on the active sheet and have a header row and at least one row of data.'); return false; }
        const ct = d.querySelector('#af-crit').value.trim(); const crit = ct ? refOf(ct, home) : null;
        if (ct && (!crit || crit.g.r2 <= crit.g.r1)) { say('The criteria range must have a header row and at least one row of conditions.'); return false; }
        const copy = d.querySelector('input[name=af-a][value=copy]').checked;
        const to = copy ? refOf(d.querySelector('#af-copy').value, home) : null;
        if (copy && (!to || to.si !== home)) { say('Choose where to copy the results, on the active sheet.'); return false; }
        res = { list, ct: crit ? refText(crit.si, crit.g, crit.si !== home) : '', crit, copy, to, unique: d.querySelector('#af-uni').checked };
        return true;
      },
    });
    if (r.value !== 'ok' || !res) return;
    if (!res.copy) {
      let n = 0;
      book().change('Advanced Filter', () => { n = applyAdvancedInPlace(s, { g: res.list.g, crit: res.ct, unique: res.unique }); });
      after(); FW.status(`${n} ${t('of')} ${res.list.g.r2 - res.list.g.r1} ${t('records found')}`);
      return;
    }
    // copy: the header labels in the "copy to" row choose the columns, otherwise all of them
    const L = res.list.g; const b = book();
    const heads = range(L.c1, L.c2).map(c => String(b.value(home, L.r1, c) ?? '').trim().toLowerCase());
    let cols = range(L.c1, L.c2);
    const to = res.to.g;
    if (to.c2 > to.c1) { const want = range(to.c1, to.c2).map(c => String(b.value(home, to.r1, c) ?? '').trim().toLowerCase()); const m = want.map(h => heads.indexOf(h)); if (m.every(x => x >= 0)) cols = m.map(x => L.c1 + x); }
    const keep = runAdvanced(home, L, res.crit, res.unique);
    book().change('Advanced Filter', () => {
      const old = s.advFilter && s.advFilter.extract;
      if (old) for (let rr = old.r1; rr <= old.r2; rr++) for (let cc = old.c1; cc <= old.c2; cc++) { const x = s.get(rr, cc); s.set(rr, cc, x && x.s ? { s: x.s } : null); }
      const rows = [L.r1, ...keep];
      rows.forEach((sr, i) => cols.forEach((sc, j) => { const src = s.get(sr, sc); const v = b.value(home, sr, sc); s.set(to.r1 + i, to.c1 + j, src || v != null ? { s: src && src.s, v: E.isErr(v) ? v : v } : null); }));
      s.advFilter = { ...(s.advFilter || {}), extract: { r1: to.r1, c1: to.c1, r2: to.r1 + rows.length - 1, c2: to.c1 + cols.length - 1 }, hidden: (s.advFilter && s.advFilter.hidden) || [], g: (s.advFilter && s.advFilter.g) || L, copyOnly: !(s.advFilter && s.advFilter.hidden && s.advFilter.hidden.length) };
      s.invalidate();
    });
    after(); FW.status(`${keep.length} ${t('records copied')}`);
  }
  function reapply() {
    const s = sh();
    if (s.filter) A.reapplyFilter();
    if (s.advFilter && !s.advFilter.copyOnly) { book().change('Reapply', () => applyAdvancedInPlace(s, s.advFilter)); }
    after();
  }
  function clearFilters() {
    const s = sh(); const f = s.filter;
    if (!f && !(s.advFilter && (s.advFilter.hidden || []).length)) return;
    book().change('Clear Filter', () => {
      if (f) { f.crit = {}; for (const r of f.hidden || []) s.hiddenR.delete(r); f.hidden = []; }
      if (s.advFilter) { unhideAdvanced(s); s.advFilter = null; }
      s.invalidate();
    });
    if (f) A.reapplyFilter();
    after();
  }

  // ================================================================ data validation
  const OPS = [['between', 'between'], ['notBetween', 'not between'], ['equal', 'equal to'], ['notEqual', 'not equal to'], ['greaterThan', 'greater than'], ['lessThan', 'less than'], ['greaterThanOrEqual', 'greater than or equal to'], ['lessThanOrEqual', 'less than or equal to']];
  const ALLOW = [['any', 'Any value'], ['whole', 'Whole number'], ['decimal', 'Decimal'], ['list', 'List'], ['date', 'Date'], ['time', 'Time'], ['textLength', 'Text length'], ['custom', 'Custom']];
  const num = (v) => (typeof v === 'number' ? v : typeof v === 'boolean' ? null : typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? +v : null);
  function evalSrc(src, v, r, c) {
    const s = String(src ?? '').trim(); if (s === '') return null;
    if (/^-?\d+(\.\d+)?(E[-+]?\d+)?$/i.test(s)) return +s;
    if (/^"(?:[^"]|"")*"$/.test(s)) return s.slice(1, -1).replace(/""/g, '"');
    try {
      const f = E.shiftFormula(s, r - v.g.r1, c - v.g.c1);
      let x = E.evaluate(E.parse(f), { book: book(), si: si(), r, c });
      if (x instanceof E.Range) x = x.get(0, 0); else if (x && x.arr) x = x.arr[0][0];
      return x;
    } catch (e) { return E.isErr(e) ? e : null; }
  }
  const cmpOp = (x, op, a, b) => {
    switch (op) {
      case 'notBetween': return x < Math.min(a, b) || x > Math.max(a, b);
      case 'equal': return x === a; case 'notEqual': return x !== a;
      case 'greaterThan': return x > a; case 'lessThan': return x < a;
      case 'greaterThanOrEqual': return x >= a; case 'lessThanOrEqual': return x <= a;
      default: return x >= Math.min(a, b) && x <= Math.max(a, b);
    }
  };
  function customOk(v, r, c, val) {
    const s = sh(); const k = M.key(r, c); const old = s.cells.get(k); const cache = book().cache;
    try { s.cells.set(k, { s: old && old.s, v: val }); book().cache = new Map(); const res = evalSrc(v.source, v, r, c); return res === true || (typeof res === 'number' && res !== 0); }
    finally { if (old) s.cells.set(k, old); else s.cells.delete(k); book().cache = cache; }
  }
  /** is the value allowed by the rule? */
  function isValid(v, r, c, val) {
    const type = v.type || 'list';
    if (type === 'any' || val == null || val === '') return true;
    if (E.isErr(val)) return false;
    if (type === 'list') { const items = A.listItems(v); if (typeof val === 'number') return items.some(x => x === E.generalNumber(val) || (x.trim() !== '' && +x === val)); const lv = String(val).toLowerCase(); return items.some(x => x.toLowerCase() === lv); }
    if (type === 'custom') return customOk(v, r, c, val);
    const a = num(evalSrc(v.source, v, r, c)), b0 = num(evalSrc(v.f2, v, r, c));
    let x;
    if (type === 'textLength') x = String(typeof val === 'number' ? E.generalNumber(val) : val).length;
    else {
      if (typeof val !== 'number') return false;
      x = val;
      if (type === 'whole' && !Number.isInteger(x)) return false;
      if (type === 'date' && x < 0) return false;
      if (type === 'time') { if (x < 0) return false; x = x - Math.floor(x); }
    }
    if (a == null) return true;
    return cmpOp(x, v.op || 'between', a, b0 == null ? a : b0);
  }
  D.u.isValid = isValid;
  /** what the typed text becomes when it is entered */
  function typedValue(text, r, c) {
    const p = E.parseInput(text);
    if (p.t === 'f') { try { let x = E.evaluate(E.parse(p.v), { book: book(), si: si(), r, c }); if (x instanceof E.Range) x = x.get(0, 0); else if (x && x.arr) x = x.arr[0][0]; return x; } catch (e) { return E.isErr(e) ? e : null; } }
    return p.t === 'empty' ? null : p.v;
  }
  G.validateInput = (r, c, text) => {
    if (G._dvBypass) { G._dvBypass = false; return true; }
    const v = A.validationAt(r, c);
    if (!v || v.type === 'any' || (v.err && v.err.show === false)) return true;
    if (isValid(v, r, c, typedValue(text, r, c))) return true;
    showError(v);
    return false;
  };
  async function showError(v) {
    const er = v.err || {}; const style = er.style || 'stop';
    const text = er.text || t(v.type === 'list' || !v.type ? 'The value you entered is not valid. Choose a value from the list.' : 'The value you entered is not valid. This cell only accepts values that match its data validation rule.');
    const ico = { stop: ['#c62828', '✕'], warning: ['#c98a00', '!'], information: ['#1565c0', 'i'] }[style] || ['#c62828', '✕'];
    const msg = `<div style="display:flex;gap:12px;align-items:flex-start;max-width:440px;line-height:1.5"><span class="dv-ico" style="background:${ico[0]}">${ico[1]}</span><div dir="auto">${esc(text).replace(/\n/g, '<br>')}${style === 'warning' ? `<br><br>${esc(t('Continue?'))}` : ''}</div></div>`;
    const buttons = style === 'stop' ? [{ label: t('Retry'), value: 'retry', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }]
      : style === 'warning' ? [{ label: t('Yes'), value: 'yes' }, { label: t('No'), value: 'retry', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }]
        : [{ label: t('OK'), value: 'yes', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }];
    const r = await FW.dialog({ title: er.title || TITLE(), body: msg, buttons, restoreFocus: false });
    if (r.value === 'yes') { G._dvBypass = true; G.commitEdit(null); G.focus(); }
    else if (r.value === 'cancel') { G.cancelEdit(); G.focus(); }
    else { const el = G.activeEditBox && G.activeEditBox(); if (el) { el.focus(); el.select && el.select(); } }
  }
  // the input message shown next to the selected cell
  const tip = document.createElement('div'); tip.className = 'dv-tip'; tip.hidden = true; document.getElementById('grid-area').appendChild(tip);
  function showTip() {
    if (!book()) return;
    const s = sh(); const v = A.validationAt(s.sel.r, s.sel.c);
    if (!v || !v.inMsg || v.inMsg.show === false || (!v.inMsg.title && !v.inMsg.text)) { tip.hidden = true; return; }
    const b = G.cellBox(s.sel.r, s.sel.c); const W = document.getElementById('grid-area').clientWidth;
    tip.innerHTML = `${v.inMsg.title ? `<b dir="auto">${esc(v.inMsg.title)}</b>` : ''}<div dir="auto">${esc(v.inMsg.text || '').replace(/\n/g, '<br>')}</div>`;
    tip.hidden = false;
    tip.style.top = (b.y + b.h + 6) + 'px';
    const x = b.x + Math.min(b.w, 60) + 8;
    if (s.rtl) { tip.style.left = ''; tip.style.right = x + 'px'; } else { tip.style.right = ''; tip.style.left = Math.min(x, W - 240) + 'px'; }
  }
  const prevPaint = G.onPaint; G.onPaint = () => { if (prevPaint) prevPaint(); showTip(); if (G.circles) recheckCircles(); };
  let circleStamp = -1;
  function findInvalid() {
    const out = []; const s = sh(); const u = s.used(); const idx = si();
    for (const v of s.validations) {
      if (!v.type || v.type === 'any') { if (v.type === 'any') continue; }
      for (let r = v.g.r1; r <= Math.min(v.g.r2, u.r2); r++) for (let c = v.g.c1; c <= Math.min(v.g.c2, u.c2); c++) {
        const cell = s.get(r, c); if (!cell || (cell.v == null && !cell.f)) continue;
        if (!isValid(v, r, c, book().value(idx, r, c))) out.push({ si: idx, r, c });
        if (out.length >= 1000) return out;
      }
    }
    return out;
  }
  function recheckCircles() {
    const stamp = book().undoStack.length + book().redoStack.length * 1000;
    if (stamp === circleStamp) return; circleStamp = stamp;
    const before = G.circles.length;
    G.circles = G.circles.filter(p => { if (p.si !== si()) return true; const v = A.validationAt(p.r, p.c); return v && !isValid(v, p.r, p.c, book().value(p.si, p.r, p.c)); });
    if (G.circles.length !== before) setTimeout(() => G.drawNow(), 0);
  }
  function circleInvalid() { G.circles = findInvalid(); circleStamp = book().undoStack.length + book().redoStack.length * 1000; G.drawNow(); if (!G.circles.length) FW.status(t('No invalid data was found.')); }
  function clearCircles() { G.circles = null; G.drawNow(); }
  // rule values as typed in the dialog ↔ as stored (the same text Excel keeps in formula1/formula2)
  function toStored(text, type) {
    const s = String(text ?? '').trim(); if (!s) return '';
    if (s[0] === '=') return s.slice(1);
    if (type === 'list') return '"' + s.replace(/[،؛;]/g, ',') + '"';
    if (type === 'custom') return s;
    const p = E.parseInput(s);
    if (p.t === 'n') return String(p.v);
    if (p.t === 'f') return p.v;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function fromStored(src, type) {
    const s = String(src ?? ''); if (!s) return '';
    if (type === 'list') return /^".*"$/.test(s) ? s.slice(1, -1) : '=' + s;
    if (type === 'custom') return '=' + s;
    if (/^-?\d+(\.\d+)?(E[-+]?\d+)?$/i.test(s)) { const n = +s; if (type === 'date') return E.formatValue(n, 'dd/mm/yyyy').text; if (type === 'time') return E.formatValue(n, 'h:mm:ss').text; return s; }
    if (/^".*"$/.test(s)) return s.slice(1, -1);
    return '=' + s;
  }
  const ruleSig = (v) => JSON.stringify([v.type, v.op, v.source, v.f2, v.blank, v.drop, v.inMsg, v.err]);
  async function dataValidation() {
    const g = A.sel(); const s = sh(); const cur = A.validationAt(s.sel.r, s.sel.c);
    const v0 = cur ? { type: 'list', op: 'between', blank: true, drop: true, ...cur } : { type: 'any', op: 'between', source: '', f2: '', blank: true, drop: true };
    const inM = v0.inMsg || { show: true, title: '', text: '' }, er = v0.err || { show: true, style: 'stop', title: '', text: '' };
    const body = `<div class="tabs">${[['set', 'Settings'], ['in', 'Input Message'], ['err', 'Error Alert']].map(([k, l]) => `<button data-t="${k}">${esc(t(l))}</button>`).join('')}</div>
      <div class="tabpage" data-p="set">
        <p style="margin:4px 0 8px"><b>${esc(t('Validation criteria'))}</b></p>
        <div class="dv-grid">
          <label>${esc(t('Allow:'))}</label><select id="dv-type">${ALLOW.map(([k, l]) => `<option value="${k}">${esc(t(l))}</option>`).join('')}</select>
          <label class="chk"><input type="checkbox" id="dv-blank"> ${esc(t('Ignore blank'))}</label>
          <label class="dv-op-l">${esc(t('Data:'))}</label><select id="dv-op">${OPS.map(([k, l]) => `<option value="${k}">${esc(t(l))}</option>`).join('')}</select>
          <label class="chk" id="dv-drop-l"><input type="checkbox" id="dv-drop"> ${esc(t('In-cell dropdown'))}</label>
        </div>
        <div class="fld-row" id="dv-r1"><label id="dv-l1" style="min-width:110px"></label><input id="dv-f1" data-ref dir="auto" style="flex:1"></div>
        <div class="fld-row" id="dv-r2"><label id="dv-l2" style="min-width:110px"></label><input id="dv-f2" data-ref dir="auto" style="flex:1"></div>
        <div class="tw-hint" id="dv-hint"></div>
        ${cur ? `<hr><label class="chk"><input type="checkbox" id="dv-all"> ${esc(t('Apply these changes to all other cells with the same settings'))}</label>` : ''}
      </div>
      <div class="tabpage" data-p="in">
        <label class="chk tw-block"><input type="checkbox" id="dv-in-show"${inM.show !== false ? ' checked' : ''}> ${esc(t('Show input message when cell is selected'))}</label>
        <p>${esc(t('When cell is selected, show this input message:'))}</p>
        <div class="fld-row"><label style="min-width:110px">${esc(t('Title:'))}</label><input id="dv-in-t" dir="auto" style="flex:1" maxlength="32" value="${esc(inM.title || '')}"></div>
        <label>${esc(t('Input message:'))}</label><textarea id="dv-in-m" dir="auto" rows="5" style="width:100%" maxlength="255">${esc(inM.text || '')}</textarea>
      </div>
      <div class="tabpage" data-p="err">
        <label class="chk tw-block"><input type="checkbox" id="dv-er-show"${er.show !== false ? ' checked' : ''}> ${esc(t('Show error alert after invalid data is entered'))}</label>
        <p>${esc(t('When user enters invalid data, show this error alert:'))}</p>
        <div style="display:flex;gap:14px"><div><label>${esc(t('Style:'))}</label><br><select id="dv-er-s"><option value="stop">${esc(t('Stop'))}</option><option value="warning">${esc(t('Warning'))}</option><option value="information">${esc(t('Information'))}</option></select><div id="dv-er-ico" style="margin:12px 0 0 14px"></div></div>
          <div style="flex:1"><label>${esc(t('Title:'))}</label><input id="dv-er-t" dir="auto" style="width:100%" maxlength="32" value="${esc(er.title || '')}"><label>${esc(t('Error message:'))}</label><textarea id="dv-er-m" dir="auto" rows="5" style="width:100%" maxlength="255">${esc(er.text || '')}</textarea></div></div>
      </div>`;
    let rule = null;
    const r = await dlg({
      title: t('Data Validation'), width: 500, body,
      buttons: [{ label: t('Clear All'), value: 'clear', left: true }, { label: t('OK'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }],
      onInit: (d) => {
        const q = (x) => d.querySelector(x);
        const showTab = (k) => { d.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.t === k)); d.querySelectorAll('.tabpage').forEach(p => { p.style.display = p.dataset.p === k ? 'block' : 'none'; }); };
        d.querySelectorAll('.tabs button').forEach(b => { b.onclick = () => showTab(b.dataset.t); }); showTab('set');
        q('#dv-type').value = v0.type || 'list'; q('#dv-op').value = v0.op || 'between';
        q('#dv-blank').checked = v0.blank !== false; q('#dv-drop').checked = v0.drop !== false;
        q('#dv-f1').value = fromStored(v0.source, v0.type || 'list'); q('#dv-f2').value = fromStored(v0.f2, v0.type || 'list');
        q('#dv-er-s').value = er.style || 'stop';
        const icoUI = () => { const st = q('#dv-er-s').value; const ic = { stop: ['#c62828', '✕'], warning: ['#c98a00', '!'], information: ['#1565c0', 'i'] }[st]; q('#dv-er-ico').innerHTML = `<span class="dv-ico" style="background:${ic[0]}">${ic[1]}</span>`; };
        q('#dv-er-s').onchange = icoUI; icoUI();
        const ui = () => {
          const type = q('#dv-type').value, op = q('#dv-op').value;
          const hasOp = !['any', 'list', 'custom'].includes(type), two = hasOp && /between/i.test(op);
          q('.dv-op-l').style.visibility = q('#dv-op').style.visibility = hasOp ? '' : 'hidden';
          q('#dv-drop-l').style.visibility = type === 'list' ? '' : 'hidden';
          q('#dv-blank').parentElement.style.visibility = type === 'any' ? 'hidden' : '';
          q('#dv-r1').style.display = type === 'any' ? 'none' : '';
          q('#dv-r2').style.display = two ? '' : 'none';
          const word = { date: ['Start date:', 'End date:', 'Date:'], time: ['Start time:', 'End time:', 'Time:'], textLength: ['Minimum:', 'Maximum:', 'Length:'] }[type] || ['Minimum:', 'Maximum:', 'Value:'];
          q('#dv-l1').textContent = t(type === 'list' ? 'Source:' : type === 'custom' ? 'Formula:' : two ? word[0] : /^(greaterThan|greaterThanOrEqual)$/.test(op) ? word[0] : /^(lessThan|lessThanOrEqual)$/.test(op) ? word[1] : word[2]);
          if (type !== 'list' && type !== 'custom' && !two && /^(lessThan|lessThanOrEqual)$/.test(op)) q('#dv-l1').textContent = t(word[1]);
          q('#dv-l2').textContent = t(word[1]);
          q('#dv-hint').textContent = t(type === 'list' ? 'Type the items separated by commas, or =$A$1:$A$9 for a range of cells.' : type === 'custom' ? 'A formula that is TRUE for allowed values, for example =AND(A1>0,A1<100).' : type === 'date' ? 'Type a date such as 1/1/2026, or = and a cell or formula.' : type === 'any' ? '' : 'Type a number, or = and a cell or formula.');
        };
        q('#dv-type').addEventListener('change', ui); q('#dv-op').addEventListener('change', ui); ui();
      },
      onButton: (v, d) => {
        if (v !== 'ok') return true;
        const q = (x) => d.querySelector(x);
        const type = q('#dv-type').value; const op = q('#dv-op').value;
        const f1 = toStored(q('#dv-f1').value, type), f2 = toStored(q('#dv-f2').value, type);
        const hasOp = !['any', 'list', 'custom'].includes(type);
        if (type !== 'any' && !f1) { say(type === 'list' ? 'Type the list items or the cells that hold them.' : type === 'custom' ? 'Type a formula.' : 'Type a value.'); return false; }
        if (hasOp && /between/i.test(op) && !f2) { say('Type the maximum value.'); return false; }
        rule = { type, op: hasOp ? op : 'between', source: type === 'any' ? '' : f1, f2: hasOp && /between/i.test(op) ? f2 : '', blank: q('#dv-blank').checked, drop: q('#dv-drop').checked,
          inMsg: { show: q('#dv-in-show').checked, title: q('#dv-in-t').value, text: q('#dv-in-m').value },
          err: { show: q('#dv-er-show').checked, style: q('#dv-er-s').value, title: q('#dv-er-t').value, text: q('#dv-er-m').value }, all: !!(q('#dv-all') && q('#dv-all').checked) };
        return true;
      },
    });
    if (r.value === 'cancel') return;
    const outside = (x) => x.g.r2 < g.r1 || x.g.r1 > g.r2 || x.g.c2 < g.c1 || x.g.c1 > g.c2;
    // cut the selection out of existing rules (rules that overlap it keep their other parts)
    const carve = (list) => {
      const out = [];
      for (const x of list) {
        if (outside(x)) { out.push(x); continue; }
        const G2 = x.g; const parts = [];
        if (G2.r1 < g.r1) parts.push({ ...G2, r2: g.r1 - 1 });
        if (G2.r2 > g.r2) parts.push({ ...G2, r1: g.r2 + 1 });
        const r1 = Math.max(G2.r1, g.r1), r2 = Math.min(G2.r2, g.r2);
        if (G2.c1 < g.c1) parts.push({ r1, r2, c1: G2.c1, c2: g.c1 - 1 });
        if (G2.c2 > g.c2) parts.push({ r1, r2, c1: g.c2 + 1, c2: G2.c2 });
        for (const p of parts) out.push({ ...x, g: p });
      }
      return out;
    };
    A.change('Data Validation', () => {
      const sig = cur ? ruleSig(cur) : null;
      s.validations = carve(s.validations);
      if (r.value === 'ok' && rule) {
        const { all, ...rl } = rule;
        if (all && sig) s.validations = s.validations.map(x => (ruleSig(x) === sig ? { ...x, ...rl, g: x.g } : x));
        if (rl.type !== 'any' || rl.inMsg.text || rl.inMsg.title) s.validations.push({ g, ...rl });
      }
    });
    if (G.circles) recheckCircles();
    G.drawNow();
  }

  // ================================================================ text to columns
  async function textToColumns() {
    const g = A.sel(); const s = sh(); const u = s.used();
    if (g.c2 > g.c1) { say('Text to Columns works on one column at a time. Select cells in a single column.'); return; }
    const r2 = Math.min(g.r2, u.r2);
    const lines = []; for (let r = g.r1; r <= r2; r++) { const v = book().value(si(), r, g.c1); lines.push(v == null ? '' : typeof v === 'string' ? v : G.display(si(), r, g.c1) ? G.display(si(), r, g.c1).text : String(v)); }
    if (!lines.some(x => x)) { say('There is no text in the selected cells to split.'); return; }
    const text = lines.map(l => l.replace(/\r?\n/g, ' ')).join('\n');
    const w = await textWizard({ title: t('Convert Text to Columns'), mode: 'ttc', text, dest: '=' + A.absRange({ r1: g.r1, c1: g.c1, r2: g.r1, c2: g.c1 }) });
    if (!w) return;
    const dest = w.where;
    const target = book().sheets[dest.si];
    // splitting one cell per line keeps lines and rows in step, even when a field is empty
    const rows = lines.map(l => parseText(l.replace(/\r?\n/g, ' '), { ...w.st, start: 1 })[0] || ['']);
    const ncol = rows.reduce((m, x) => Math.max(m, x.length), 0);
    let filled = false;
    for (let i = 0; i < rows.length && !filled; i++) for (let j = 1; j < ncol; j++) { const x = target.get(dest.r + i, dest.c + j); if (x && (x.v != null || x.f) && !(dest.r + i <= r2 && dest.c + j === g.c1)) { filled = true; break; } }
    if (filled && !(await FW.confirm(esc(t('There is already data here. Do you want to replace it?')), TITLE(), t('OK'), t('Cancel')))) return;
    A.change('Text to Columns', () => { writeText(target, dest.r, dest.c, rows, w.st.fmts); target.invalidate(); });
    after();
  }

  // ================================================================ commands and menus
  Object.assign(D.cmds, {
    fromAccess: () => fromAccess(), fromWeb: () => fromWeb(), fromText: () => fromText(), existingConnections,
    refreshAll: () => refreshAll(false), connections: connectionsDialog, connProps: () => connProps(), editLinks,
    reapplyFilter: reapply, advancedFilter, clearFilter: clearFilters,
    textToColumns, dataValidation, circleInvalid, clearCircles,
  });
  Object.assign(D.menus, {
    otherSourcesMenu,
    getDataMenu: () => [{ label: t('From Access...'), icon: 'dtAccess', action: () => fromAccess() }, { label: t('From Web...'), icon: 'dtWeb', action: () => fromWeb() }, { label: t('From Text...'), icon: 'dtText', action: () => fromText() }, { label: t('From Other Sources'), icon: 'dtOther', sub: otherSourcesMenu }, { sep: true }, { label: t('Existing Connections...'), icon: 'dtExisting', action: existingConnections }],
    refreshMenu: () => [{ label: t('Refresh All'), icon: 'dtRefresh', key: 'Ctrl+Alt+F5', action: () => refreshAll(false) }, { label: t('Refresh'), action: () => { const cn = connAt(sh().sel.r, sh().sel.c); if (cn) refreshConn(cn); else say('Select a cell in imported data first.'); } }, { sep: true }, { label: t('Connection Properties...'), icon: 'dtProps', action: () => connProps() }],
    validationMenu: () => [{ label: t('Data Validation...'), icon: 'validation', action: dataValidation }, { label: t('Circle Invalid Data'), icon: 'dtCircle', action: circleInvalid }, { label: t('Clear Validation Circles'), icon: 'dtCircleClear', action: clearCircles, disabled: !G.circles }],
  });
  D.u.fromText = fromText; D.u.fromAccess = fromAccess; D.u.fromFileKind = fromFileKind; D.u.fromWeb = fromWeb; D.u.textWizard = textWizard;
  D.u.connAt = connAt; D.u.refreshAll = refreshAll; D.u.critTest = critTest; D.u.writeText = writeText; D.u.writeValues = writeValues;
  D.u.htmlTables = htmlTables; D.u.xmlRows = xmlRows; D.u.jsonRows = jsonRows; D.u.accessRows = accessRows; D.u.placeData = placeData; D.u.importInto = importInto;
  D.u.loadLink = loadLink; D.u.applyAdvancedInPlace = applyAdvancedInPlace; D.u.runAdvanced = runAdvanced; D.u.findInvalid = findInvalid; D.u.toStored = toStored;
})();
