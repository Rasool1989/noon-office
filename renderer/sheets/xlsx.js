/* Noon Sheets — file formats: Office Open XML workbooks (.xlsx) read and write, CSV, and a built-in reader for Excel 97-2003 (.xls) */
(function () {
  'use strict';
  const E = Calc, M = Model;
  const { kids, kid, desc, desc1, attr, xmlEsc: X } = FW;
  const IO = window.SheetIO = {};

  // ================================================================ colours
  const INDEXED = ['000000', 'FFFFFF', 'FF0000', '00FF00', '0000FF', 'FFFF00', 'FF00FF', '00FFFF', '000000', 'FFFFFF', 'FF0000', '00FF00', '0000FF', 'FFFF00', 'FF00FF', '00FFFF', '800000', '008000', '000080', '808000', '800080', '008080', 'C0C0C0', '808080', '9999FF', '993366', 'FFFFCC', 'CCFFFF', '660066', 'FF8080', '0066CC', 'CCCCFF', '000080', 'FF00FF', 'FFFF00', '00FFFF', '800080', '800000', '008080', '0000FF', '00CCFF', 'CCFFFF', 'CCFFCC', 'FFFF99', '99CCFF', 'FF99CC', 'CC99FF', 'FFCC99', '3366FF', '33CCCC', '99CC00', 'FFCC00', 'FF9900', 'FF6600', '666699', '969696', '003366', '339966', '003300', '333300', '993300', '993366', '333399', '333333'];
  const DEFAULT_THEME = ['FFFFFF', '000000', 'EEECE1', '1F497D', '4F81BD', 'C0504D', '9BBB59', '8064A2', '4BACC6', 'F79646', '0000FF', '800080'];
  function tint(hex, t) {
    if (!t) return hex;
    let [r, g, b] = [0, 2, 4].map(i => parseInt(hex.substr(i, 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    l = t < 0 ? l * (1 + t) : l * (1 - t) + t;
    const f = (p, q, x) => { if (x < 0) x += 1; if (x > 1) x -= 1; if (x < 1 / 6) return p + (q - p) * 6 * x; if (x < 1 / 2) return q; if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6; return p; };
    if (s === 0) r = g = b = l; else { const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; r = f(p, q, h + 1 / 3); g = f(p, q, h); b = f(p, q, h - 1 / 3); }
    return [r, g, b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const colorOf = (el, theme) => {
    if (!el) return null;
    const rgb = attr(el, 'rgb'); if (rgb) return '#' + rgb.slice(-6).toUpperCase();
    const th = attr(el, 'theme'); if (th != null) return '#' + tint((theme || DEFAULT_THEME)[+th] || '000000', +(attr(el, 'tint') || 0));
    const ix = attr(el, 'indexed'); if (ix != null) { if (+ix === 64) return null; return '#' + (INDEXED[+ix] || '000000'); }
    return null;
  };

  const BUILTIN_FMT = { 0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 5: '$#,##0;($#,##0)', 6: '$#,##0;[Red]($#,##0)', 7: '$#,##0.00;($#,##0.00)', 8: '$#,##0.00;[Red]($#,##0.00)', 9: '0%', 10: '0.00%', 11: '0.00E+00', 12: '# ?/?', 13: '# ??/??', 14: 'dd/mm/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: 'dd/mm/yyyy h:mm', 37: '#,##0 ;(#,##0)', 38: '#,##0 ;[Red](#,##0)', 39: '#,##0.00;(#,##0.00)', 40: '#,##0.00;[Red](#,##0.00)', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mmss.0', 48: '##0.0E+0', 49: '@' };
  const BORDER_STYLES = ['thin', 'medium', 'thick', 'double', 'dashed', 'dotted', 'hair', 'mediumDashed', 'dashDot', 'mediumDashDot', 'dashDotDot', 'mediumDashDotDot', 'slantDashDot'];
  const pxFromWidth = (w) => Math.round(w * 7 + 5);
  const widthFromPx = (px) => Math.max(0, Math.round(((px - 5) / 7) * 100) / 100);
  const XLFN = new Set(['CONCAT', 'TEXTJOIN', 'IFS', 'SWITCH', 'XLOOKUP', 'XMATCH', 'MAXIFS', 'MINIFS', 'UNIQUE', 'SORT', 'FILTER', 'SEQUENCE', 'STDEV.S', 'STDEV.P', 'VAR.S', 'VAR.P', 'CEILING.MATH', 'FLOOR.MATH', 'AGGREGATE', 'RANK.EQ', 'MODE.SNGL', 'PERCENTILE.INC', 'QUARTILE.INC', 'XOR', 'DAYS', 'UNICHAR', 'UNICODE', 'ISFORMULA', 'IFNA', 'NUMBERVALUE']);
  const toFileFormula = (f) => { try { return E.tokenize(f).map(t => (t.type === 'fn' && XLFN.has(t.v) ? '_xlfn.' + t.v : t.type === ',' ? ',' : t.text)).join(''); } catch { return f; } };

  // ================================================================ read .xlsx
  IO.readXLSX = async function (data) {
    const zip = await JSZip.loadAsync(data);
    const read = async (p) => { const f = zip.file(p.replace(/^\//, '')); return f ? await f.async('string') : null; };
    const readBin = async (p) => { const f = zip.file(p.replace(/^\//, '')); return f ? await f.async('base64') : null; };
    const rels = async (p) => {
      const dir = p.slice(0, p.lastIndexOf('/') + 1), base = p.slice(p.lastIndexOf('/') + 1);
      const x = await read(dir + '_rels/' + base + '.rels'); const out = {};
      if (!x) return out;
      for (const r of desc(FW.parseXML(x), 'Relationship')) {
        let t = attr(r, 'Target'); if (attr(r, 'TargetMode') === 'External') { out[attr(r, 'Id')] = { target: t, type: attr(r, 'Type'), ext: true }; continue; }
        if (t.startsWith('/')) t = t.slice(1); else { const parts = (dir + t).split('/'); const st = []; for (const s of parts) { if (s === '..') st.pop(); else if (s !== '.') st.push(s); } t = st.join('/'); }
        out[attr(r, 'Id')] = { target: t, type: attr(r, 'Type') };
      }
      return out;
    };
    const ct = await read('[Content_Types].xml');
    let wbPath = 'xl/workbook.xml';
    if (ct) { const o = desc(FW.parseXML(ct), 'Override').find(x => /sheet\.main\+xml|macroEnabled\.main/.test(attr(x, 'ContentType'))); if (o) wbPath = attr(o, 'PartName').replace(/^\//, ''); }
    const wbx = FW.parseXML(await read(wbPath));
    const wbRels = await rels(wbPath);
    // theme colours
    let theme = DEFAULT_THEME.slice();
    const themeRel = Object.values(wbRels).find(r => /theme$/.test(r.type));
    if (themeRel) {
      const tx = await read(themeRel.target);
      if (tx) {
        const cs = desc1(FW.parseXML(tx), 'clrScheme');
        if (cs) {
          const get = (n) => { const e = kid(cs, n); if (!e) return null; const c = e.firstElementChild; return c ? (attr(c, 'val') && c.localName === 'srgbClr' ? attr(c, 'val') : attr(c, 'lastClr') || null) : null; };
          const order = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
          theme = order.map((n, i) => get(n) || DEFAULT_THEME[i]);
        }
      }
    }
    // shared strings
    const sst = [];
    const ssRel = Object.values(wbRels).find(r => /sharedStrings$/.test(r.type));
    if (ssRel) { const x = await read(ssRel.target); if (x) for (const si of kids(FW.parseXML(x).documentElement, 'si')) sst.push(desc(si, 't').filter(t => !t.closest || t.parentElement.localName !== 'rPh').map(t => t.textContent).join('')); }
    // styles
    const xfs = []; const dxfs = [];
    const stRel = Object.values(wbRels).find(r => /styles$/.test(r.type));
    if (stRel) {
      const sx = FW.parseXML(await read(stRel.target));
      const numFmts = { ...BUILTIN_FMT };
      for (const n of desc(sx, 'numFmt')) numFmts[attr(n, 'numFmtId')] = attr(n, 'formatCode');
      const fontOf = (f) => { if (!f) return {}; const o = {}; const nm = kid(f, 'name'); if (nm) o.font = attr(nm, 'val'); const sz = kid(f, 'sz'); if (sz) o.sz = +attr(sz, 'val'); if (kid(f, 'b') && attr(kid(f, 'b'), 'val') !== '0') o.b = true; if (kid(f, 'i') && attr(kid(f, 'i'), 'val') !== '0') o.i = true; const u = kid(f, 'u'); if (u && attr(u, 'val') !== 'none') o.u = attr(u, 'val') === 'double' ? 'double' : true; if (kid(f, 'strike') && attr(kid(f, 'strike'), 'val') !== '0') o.st = true; const c = colorOf(kid(f, 'color'), theme); if (c && c !== '#000000') o.color = c; return o; };
      const fillOf = (f) => { if (!f) return null; const p = kid(f, 'patternFill'); if (p && attr(p, 'patternType') && attr(p, 'patternType') !== 'none') return colorOf(kid(p, 'fgColor'), theme) || colorOf(kid(p, 'bgColor'), theme); const g = kid(f, 'gradientFill'); if (g) { const st = desc(g, 'stop'); if (st.length) return colorOf(kid(st[0], 'color'), theme); } return null; };
      const borderOf = (b) => { if (!b) return null; const o = {}; for (const [side, k] of [['top', 't'], ['bottom', 'b'], ['left', 'l'], ['right', 'r'], ['start', 'l'], ['end', 'r']]) { const e = kid(b, side); if (e && attr(e, 'style') && attr(e, 'style') !== 'none') o[k] = { s: attr(e, 'style'), c: colorOf(kid(e, 'color'), theme) || '#000000' }; } return Object.keys(o).length ? o : null; };
      const fonts = kids(kid(sx.documentElement, 'fonts'), 'font').map(fontOf);
      const fills = kids(kid(sx.documentElement, 'fills'), 'fill').map(fillOf);
      const borders = kids(kid(sx.documentElement, 'borders'), 'border').map(borderOf);
      const baseFont = fonts[0] || {};
      for (const xf of kids(kid(sx.documentElement, 'cellXfs'), 'xf')) {
        const o = {};
        const f = fonts[+(attr(xf, 'fontId') || 0)] || {};
        for (const [k, v] of Object.entries(f)) if (!(k in baseFont && baseFont[k] === v)) o[k] = v;
        const fi = fills[+(attr(xf, 'fillId') || 0)]; if (fi) o.fill = fi;
        const bd = borders[+(attr(xf, 'borderId') || 0)]; if (bd) o.bd = bd;
        const nf = numFmts[attr(xf, 'numFmtId') || 0]; if (nf && nf !== 'General') o.nf = nf;
        const al = kid(xf, 'alignment');
        if (al) {
          const h = attr(al, 'horizontal'); if (h && h !== 'general') o.ha = h === 'centerContinuous' ? 'center' : h === 'distributed' ? 'justify' : h;
          const v = attr(al, 'vertical'); if (v) o.va = v === 'center' ? 'middle' : v === 'top' ? 'top' : v === 'bottom' ? null : 'middle';
          if (attr(al, 'wrapText') === '1' || attr(al, 'wrapText') === 'true') o.wrap = true;
          if (attr(al, 'shrinkToFit') === '1') o.shrink = true;
          if (attr(al, 'indent')) o.ind = +attr(al, 'indent');
          if (attr(al, 'textRotation')) o.rot = +attr(al, 'textRotation');
          const ro = attr(al, 'readingOrder'); if (ro === '2') o.dir = 'rtl'; else if (ro === '1') o.dir = 'ltr';
        }
        xfs.push(M.style(o));
      }
      IO._baseFont = baseFont;
      for (const d of kids(kid(sx.documentElement, 'dxfs'), 'dxf')) {
        const o = {}; const f = kid(d, 'font'); if (f) { const ff = fontOf(f); if (ff.color) o.color = ff.color; if (ff.b) o.b = true; if (ff.i) o.i = true; }
        const fi = kid(d, 'fill'); if (fi) { const p = kid(fi, 'patternFill'); if (p) { const c = colorOf(kid(p, 'bgColor'), theme) || colorOf(kid(p, 'fgColor'), theme); if (c) o.fill = c; } }
        dxfs.push(o);
      }
    }
    const book = new M.Book();
    // other workbooks that formulas refer to ([1]Sheet1!A1 in the file → [Book2.xlsx]Sheet1!A1), with the values Excel kept for them
    const extNames = {};
    let extNo = 0;
    for (const er of desc(wbx, 'externalReference')) {
      extNo++;
      const rel = wbRels[attr(er, 'id')]; if (!rel) continue;
      const lx = await read(rel.target); if (!lx) continue;
      const lRels = await rels(rel.target);
      const eb = desc1(FW.parseXML(lx), 'externalBook'); if (!eb) continue;
      const pr = lRels[attr(eb, 'id')]; let path = pr ? pr.target : '';
      try { path = decodeURIComponent(path.replace(/^file:\/\/\/?/i, '')); } catch {}
      const name = path.split(/[\\/]/).pop() || ('Link' + extNo);
      const cache = new M.Book();
      const sns = desc(eb, 'sheetName').map(x => attr(x, 'val'));
      sns.forEach(n => cache.sheets.push(new M.Sheet(n)));
      for (const sd of desc(eb, 'sheetData')) {
        const sh2 = cache.sheets[+attr(sd, 'sheetId')]; if (!sh2) continue;
        for (const cEl of desc(sd, 'cell')) { const g = E.parseRef(attr(cEl, 'r') || ''); const vEl = kid(cEl, 'v'); if (!g || !vEl) continue; const t2 = attr(cEl, 't'); const tx = vEl.textContent; sh2.set(g.r1, g.c1, { v: t2 === 'str' || t2 === 's' ? tx : t2 === 'b' ? tx === '1' : t2 === 'e' ? (E.ERR[tx] || tx) : +tx }); }
      }
      if (!cache.sheets.length) cache.sheets.push(new M.Sheet('Sheet1'));
      extNames[extNo] = name;
      book.externals.push({ name, path, book: cache, cached: true });
    }
    const fixExt = (f) => {
      if (!extNo || !/\[\d+\]/.test(f)) return f;
      try { return E.tokenize(f).map(t => { if ((t.type === 'ref' || t.type === 'range' || t.type === 'name') && t.sheet && /^\[(\d+)\]/.test(t.sheet)) { const sheet = t.sheet.replace(/^\[(\d+)\]/, (m, n) => '[' + (extNames[n] || n) + ']'); return E.quoteSheet(sheet) + '!' + t.text.slice(t.text.lastIndexOf('!') + 1); } return t.text; }).join(''); } catch { return f; }
    };
    const wbPr = desc1(wbx, 'workbookPr'); const date1904 = wbPr && /^(1|true)$/.test(attr(wbPr, 'date1904') || '');
    const sheetEls = desc(wbx, 'sheet');
    for (const se of sheetEls) {
      const sh = new M.Sheet(attr(se, 'name'));
      if (attr(se, 'state') === 'hidden' || attr(se, 'state') === 'veryHidden') sh.hidden = true;
      book.sheets.push(sh);
      const rel = wbRels[attr(se, 'id')];
      if (!rel) continue;
      const sxText = await read(rel.target); if (!sxText) continue;
      const sx = FW.parseXML(sxText);
      const sRels = await rels(rel.target);
      await readSheet(sh, sx, { sst, xfs, dxfs, date1904, theme, read, readBin, rels, sRels, sheetPath: rel.target, book, fixExt });
    }
    const bv = desc1(wbx, 'workbookView'); if (bv && attr(bv, 'activeTab')) book.active = Math.min(+attr(bv, 'activeTab'), book.sheets.length - 1);
    if (book.sheets[book.active] && book.sheets[book.active].hidden) book.active = Math.max(0, book.sheets.findIndex(s => !s.hidden));
    for (const dn of desc(wbx, 'definedName')) {
      const name = attr(dn, 'name'); const ref = dn.textContent; const local = attr(dn, 'localSheetId');
      if (/^_xlnm\.Print_Area$/i.test(name) && local != null) { const sh = book.sheets[+local]; const g = ref && E.parseRef(ref.replace(/^.*!/, '').replace(/\$/g, '')); if (sh && g) sh.print.area = g; continue; }
      if (/^_xlnm\./.test(name) || attr(dn, 'hidden') === '1') continue;
      book.names.push({ name, ref: fixExt(ref), local: local != null ? +local : null });
    }
    // Noon's own saved settings: external data connections (Data › Connections)
    const custom = await read('docProps/custom.xml');
    if (custom) { for (const pEl of desc(FW.parseXML(custom), 'property')) if (attr(pEl, 'name') === 'NoonConnections') { try { const v = JSON.parse(pEl.textContent); if (Array.isArray(v)) book.connections = v; } catch {} } }
    const core = await read('docProps/core.xml');
    if (core) { const c = FW.parseXML(core); const t = desc1(c, 'title'), a = desc1(c, 'creator'); book.props = { title: t ? t.textContent : '', author: a ? a.textContent : '' }; }
    if (!book.sheets.length) book.sheets.push(new M.Sheet('Sheet1'));
    return book;
  };

  async function readSheet(sh, sx, ctx) {
    const root = sx.documentElement;
    const sp = kid(root, 'sheetPr'); if (sp) { const tc = kid(sp, 'tabColor'); if (tc) sh.tabColor = colorOf(tc, ctx.theme); const op = kid(sp, 'outlinePr'); if (op) { if (/^(0|false)$/.test(attr(op, 'summaryBelow') || '')) sh.summaryBelow = false; if (/^(0|false)$/.test(attr(op, 'summaryRight') || '')) sh.summaryRight = false; } }
    const sv = desc1(root, 'sheetView');
    if (sv) {
      if (/^(1|true)$/.test(attr(sv, 'rightToLeft') || '')) sh.rtl = true;
      if (/^(0|false)$/.test(attr(sv, 'showGridLines') || '')) sh.grid = false;
      if (/^(0|false)$/.test(attr(sv, 'showRowColHeaders') || '')) sh.headings = false;
      if (attr(sv, 'zoomScale')) sh.zoom = FW.clamp(+attr(sv, 'zoomScale') / 100, 0.1, 4);
      const pane = kid(sv, 'pane');
      if (pane && /frozen/.test(attr(pane, 'state') || '')) sh.freeze = { r: +(attr(pane, 'ySplit') || 0), c: +(attr(pane, 'xSplit') || 0) };
      const sel = kid(sv, 'selection');
      if (sel && attr(sel, 'activeCell')) { const g = E.parseRef(attr(sel, 'activeCell')); if (g) sh.sel = { r: g.r1, c: g.c1, r1: g.r1, c1: g.c1, r2: g.r1, c2: g.c1 }; }
    }
    const fp = kid(root, 'sheetFormatPr');
    if (fp) { if (attr(fp, 'defaultRowHeight')) sh.defH = Math.round(+attr(fp, 'defaultRowHeight') * 96 / 72); if (attr(fp, 'defaultColWidth')) sh.defW = pxFromWidth(+attr(fp, 'defaultColWidth') - 0.71); else if (attr(fp, 'baseColWidth')) sh.defW = pxFromWidth(+attr(fp, 'baseColWidth') + 0.43); }
    for (const col of desc(kid(root, 'cols'), 'col')) {
      const a = +attr(col, 'min') - 1, b = Math.min(+attr(col, 'max') - 1, a + 300);
      const w = attr(col, 'width'); const hid = /^(1|true)$/.test(attr(col, 'hidden') || '');
      const st = attr(col, 'style');
      const ol = +(attr(col, 'outlineLevel') || 0);
      for (let c = a; c <= b; c++) { if (w != null && (attr(col, 'customWidth') || Math.abs(pxFromWidth(+w) - sh.defW) > 1)) sh.colW.set(c, pxFromWidth(+w)); if (hid) sh.hiddenC.add(c); if (ol) sh.outlineC.set(c, Math.min(7, ol)); }
      void st;
    }
    const shared = {}; const dts = [];
    for (const row of desc(kid(root, 'sheetData'), 'row')) {
      const r = +attr(row, 'r') - 1;
      if (attr(row, 'ht') && /^(1|true)$/.test(attr(row, 'customHeight') || '1')) sh.rowH.set(r, Math.round(+attr(row, 'ht') * 96 / 72));
      if (/^(1|true)$/.test(attr(row, 'hidden') || '')) sh.hiddenR.add(r);
      if (attr(row, 'outlineLevel') && +attr(row, 'outlineLevel') > 0) sh.outlineR.set(r, Math.min(7, +attr(row, 'outlineLevel')));
      const rowStyle = attr(row, 's') && /^(1|true)$/.test(attr(row, 'customFormat') || '') ? ctx.xfs[+attr(row, 's')] : null;
      let cIdx = -1;
      for (const c of kids(row, 'c')) {
        const ref = attr(c, 'r'); let rr = r, cc;
        if (ref) { const g = E.parseRef(ref); rr = g.r1; cc = g.c1; } else cc = cIdx + 1;
        cIdx = cc;
        const t = attr(c, 't') || 'n'; const s = attr(c, 's') != null ? ctx.xfs[+attr(c, 's')] : rowStyle;
        const vEl = kid(c, 'v'), fEl = kid(c, 'f');
        const cell = {};
        if (s) cell.s = s;
        let v = null;
        if (t === 's' && vEl) v = ctx.sst[+vEl.textContent] ?? '';
        else if (t === 'inlineStr') { const is = kid(c, 'is'); v = is ? desc(is, 't').map(x => x.textContent).join('') : ''; }
        else if (t === 'str') v = vEl ? vEl.textContent : '';
        else if (t === 'b') v = vEl ? vEl.textContent === '1' : false;
        else if (t === 'e') v = vEl ? E.ERR[vEl.textContent] || new E.Err(vEl.textContent) : null;
        else if (t === 'd') { const d = vEl && new Date(vEl.textContent); v = d && !isNaN(d) ? E.jsToSerial(d) : null; }
        else if (vEl && vEl.textContent !== '') { v = +vEl.textContent; if (ctx.date1904 && s && s.nf && E.isDateFormat(s.nf)) v += 1462; }
        if (fEl) {
          let f = fEl.textContent;
          const ft = attr(fEl, 't');
          if (ft === 'shared') { const si = attr(fEl, 'si'); if (f) shared[si] = { f, r: rr, c: cc }; else if (shared[si]) f = E.shiftFormula(shared[si].f, rr - shared[si].r, cc - shared[si].c); }
          if (ft === 'dataTable' && attr(fEl, 'ref')) dts.push({ ref: attr(fEl, 'ref'), two: /^(1|true)$/.test(attr(fEl, 'dt2D') || ''), row: /^(1|true)$/.test(attr(fEl, 'dtr') || ''), r1: attr(fEl, 'r1'), r2: attr(fEl, 'r2') });
          if (f && ft !== 'dataTable') { cell.f = ctx.fixExt(f.replace(/_xlfn\.|_xlws\./g, '').replace(/_xludf\./g, '')); }
          else if (ft === 'array' && f) cell.f = f;
        }
        if (v != null && !cell.f) cell.v = v;
        if (cell.f && v != null) cell.cached = v;
        if (cell.v != null || cell.f || cell.s) sh.cells.set(M.key(rr, cc), cell);
      }
    }
    // What-If data tables: every cell of the table works out {=TABLE(row input, column input)}
    for (const d of dts) {
      const g = E.parseRef(d.ref); if (!g) continue;
      const rowIn = d.two ? d.r1 : d.row ? d.r1 : null, colIn = d.two ? d.r2 : d.row ? null : d.r1;
      sh.dataTables.push({ g, rowIn: rowIn || null, colIn: colIn || null });
      for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { const old = sh.get(r, c) || {}; sh.cells.set(M.key(r, c), { s: old.s, f: `TABLE(${rowIn || ''},${colIn || ''})`, cached: old.v }); }
    }
    for (const mc of desc(kid(root, 'mergeCells'), 'mergeCell')) { const g = E.parseRef(attr(mc, 'ref')); if (g) sh.merges.push(g); }
    for (const sc of desc(kid(root, 'scenarios'), 'scenario')) sh.scenarios.push({ name: attr(sc, 'name') || '', comment: attr(sc, 'comment') || '', user: attr(sc, 'user') || '', cells: kids(sc, 'inputCells').map(ic => ({ ref: attr(ic, 'r'), val: attr(ic, 'val') })) });
    const af = kid(root, 'autoFilter'); if (af && attr(af, 'ref')) { const g = E.parseRef(attr(af, 'ref')); if (g) { sh.filter = { g, crit: {} }; for (const fc of kids(af, 'filterColumn')) { const vals = desc(fc, 'filter').map(x => attr(x, 'val')); if (vals.length) sh.filter.crit[g.c1 + +attr(fc, 'colId')] = { values: vals, blanks: !!desc1(fc, 'filters') && /^(1|true)$/.test(attr(desc1(fc, 'filters'), 'blank') || '') }; } } }
    // conditional formatting
    for (const cf of kids(root, 'conditionalFormatting')) {
      const refs = (attr(cf, 'sqref') || '').split(/\s+/).map(E.parseRef).filter(Boolean);
      for (const rule of kids(cf, 'cfRule')) {
        const type = attr(rule, 'type'); const dx = attr(rule, 'dxfId') != null ? ctx.dxfs[+attr(rule, 'dxfId')] : null;
        const fs = kids(rule, 'formula').map(x => x.textContent);
        for (const g of refs) {
          if (type === 'cellIs') sh.cond.push({ g, type: 'cell', op: attr(rule, 'operator'), v1: fs[0], v2: fs[1], style: dx || {} });
          else if (type === 'containsText') sh.cond.push({ g, type: 'text', text: attr(rule, 'text') || '', style: dx || {} });
          else if (type === 'duplicateValues' || type === 'uniqueValues') sh.cond.push({ g, type: type === 'duplicateValues' ? 'dup' : 'unique', style: dx || {} });
          else if (type === 'top10') sh.cond.push({ g, type: 'top', bottom: attr(rule, 'bottom') === '1', rank: +(attr(rule, 'rank') || 10), percent: attr(rule, 'percent') === '1', style: dx || {} });
          else if (type === 'aboveAverage') sh.cond.push({ g, type: 'avg', below: attr(rule, 'aboveAverage') === '0', style: dx || {} });
          else if (type === 'expression') sh.cond.push({ g, type: 'expr', f: fs[0], style: dx || {} });
          else if (type === 'dataBar') { const c = desc1(rule, 'color'); sh.cond.push({ g, type: 'bar', color: colorOf(c, ctx.theme) || '#638EC6' }); }
          else if (type === 'colorScale') { const cs = desc(rule, 'color').map(c => colorOf(c, ctx.theme)); sh.cond.push({ g, type: 'scale', colors: cs }); }
        }
      }
    }
    for (const dv of desc(kid(root, 'dataValidations'), 'dataValidation')) {
      const type = attr(dv, 'type') || 'any';
      const f1 = desc1(dv, 'formula1'), f2 = desc1(dv, 'formula2');
      const on = (k, d) => { const v = attr(dv, k); return v == null ? d : /^(1|true)$/.test(v); };
      const rule = { type: type === 'none' ? 'any' : type, op: attr(dv, 'operator') || 'between', source: f1 ? f1.textContent : '', f2: f2 ? f2.textContent : '',
        blank: on('allowBlank', false), drop: !on('showDropDown', false),
        inMsg: { show: on('showInputMessage', false), title: attr(dv, 'promptTitle') || '', text: attr(dv, 'prompt') || '' },
        err: { show: on('showErrorMessage', false), style: attr(dv, 'errorStyle') || 'stop', title: attr(dv, 'errorTitle') || '', text: attr(dv, 'error') || '' } };
      if (rule.type === 'any' && !rule.inMsg.text) continue;
      for (const g of (attr(dv, 'sqref') || '').split(/\s+/).map(E.parseRef).filter(Boolean)) sh.validations.push({ g, ...rule });
    }
    const ps = kid(root, 'pageSetup');
    if (ps) { if (attr(ps, 'orientation') === 'landscape') sh.print.orient = 'landscape'; const pz = +(attr(ps, 'paperSize') || 9); sh.print.size = pz === 1 ? 'Letter' : pz === 8 ? 'A3' : pz === 5 ? 'Legal' : pz === 11 ? 'A5' : 'A4'; if (attr(ps, 'fitToWidth') === '1' && desc1(sp, 'pageSetUpPr') && attr(desc1(sp, 'pageSetUpPr'), 'fitToPage') === '1') sh.print.fit = 'width'; }
    const po = kid(root, 'printOptions'); if (po) { if (attr(po, 'gridLines') === '1') sh.print.gridlines = true; if (attr(po, 'headings') === '1') sh.print.headings = true; }
    // comments
    for (const rel of Object.values(ctx.sRels)) {
      if (/comments$/.test(rel.type)) {
        const x = await ctx.read(rel.target); if (!x) continue;
        for (const cm of desc(FW.parseXML(x), 'comment')) { const g = E.parseRef(attr(cm, 'ref')); if (!g) continue; let txt = desc(cm, 't').map(t => t.textContent).join(''); sh.comments.set(M.key(g.r1, g.c1), txt.replace(/^[^:\n]{1,60}:\n/, (m) => m)); }
      }
    }
    // drawings: charts and pictures
    const dr = kid(root, 'drawing');
    if (dr) {
      const rel = ctx.sRels[attr(dr, 'id')];
      if (rel) {
        const dx = await ctx.read(rel.target);
        if (dx) {
          const dRels = await ctx.rels(rel.target);
          const pos = (a) => { const from = kid(a, 'from'), to = kid(a, 'to'); const cv = (e, n) => +(desc1(e, n) || { textContent: 0 }).textContent; const emu = 9525; const x1 = colPx(sh, cv(from, 'col')) + cv(from, 'colOff') / emu, y1 = rowPx(sh, cv(from, 'row')) + cv(from, 'rowOff') / emu; let x2, y2; if (to) { x2 = colPx(sh, cv(to, 'col')) + cv(to, 'colOff') / emu; y2 = rowPx(sh, cv(to, 'row')) + cv(to, 'rowOff') / emu; } else { const ext = desc1(a, 'ext'); x2 = x1 + +(attr(ext, 'cx') || 0) / emu; y2 = y1 + +(attr(ext, 'cy') || 0) / emu; } return { x: Math.round(x1), y: Math.round(y1), w: Math.max(20, Math.round(x2 - x1)), h: Math.max(20, Math.round(y2 - y1)) }; };
          for (const a of kids(FW.parseXML(dx).documentElement)) {
            const chartRef = desc1(a, 'chart');
            if (chartRef) {
              const cr = dRels[attr(chartRef, 'id')]; if (!cr) continue;
              const cx = await ctx.read(cr.target); if (!cx) continue;
              const chart = readChart(FW.parseXML(cx), ctx.book, sh);
              if (chart) sh.charts.push({ id: FW.uid(), ...pos(a), ...chart });
              continue;
            }
            const blip = desc1(a, 'blip');
            if (blip) {
              const br = dRels[attr(blip, 'embed')]; if (!br) continue;
              const b64 = await ctx.readBin(br.target); if (!b64) continue;
              const ext = br.target.split('.').pop().toLowerCase().replace('jpg', 'jpeg');
              sh.images.push({ id: FW.uid(), ...pos(a), src: `data:image/${ext === 'svg' ? 'svg+xml' : ext};base64,${b64}` });
            }
          }
        }
      }
    }
  }
  const colPx = (sh, c) => { let x = 0; for (let i = 0; i < c; i++) x += sh.colWidth(i); return x; };
  const rowPx = (sh, r) => { let y = 0; for (let i = 0; i < r; i++) y += sh.rowHeight(i); return y; };
  IO.colPx = colPx; IO.rowPx = rowPx;

  function readChart(cx, book, sh) {
    const plot = desc1(cx, 'plotArea'); if (!plot) return null;
    const TYPES = { barChart: 'column', bar3DChart: 'column', lineChart: 'line', line3DChart: 'line', pieChart: 'pie', pie3DChart: 'pie', doughnutChart: 'doughnut', areaChart: 'area', area3DChart: 'area', scatterChart: 'scatter', radarChart: 'line' };
    const ch = Array.from(plot.children).find(e => TYPES[e.localName]); if (!ch) return null;
    let type = TYPES[ch.localName];
    const bd = kid(ch, 'barDir'); if (bd && attr(bd, 'val') === 'bar') type = 'bar';
    const grp = kid(ch, 'grouping'); const stacked = grp && /stacked/i.test(attr(grp, 'val') || '');
    const series = [];
    let cats = null;
    for (const s of kids(ch, 'ser')) {
      const tx = kid(s, 'tx'); const nameRef = tx && desc1(tx, 'f'); const nameV = tx && desc1(tx, 'v');
      const val = kid(s, 'val') || kid(s, 'yVal'); const cat = kid(s, 'cat') || kid(s, 'xVal');
      const vf = val && desc1(val, 'f'); const cf = cat && desc1(cat, 'f');
      const sp = kid(s, 'spPr'); const clr = sp && desc1(sp, 'srgbClr');
      series.push({ name: nameV ? nameV.textContent : '', nameRef: nameRef ? nameRef.textContent : null, ref: vf ? vf.textContent : null, cache: val ? desc(val, 'v').map(v => +v.textContent) : [], color: clr ? '#' + attr(clr, 'val') : null });
      if (!cats && cf) cats = cf.textContent;
      if (!cats && cat) series[series.length - 1].catCache = desc(cat, 'v').map(v => v.textContent);
    }
    const title = desc1(cx, 'title'); let ttl = '';
    if (title) ttl = desc(title, 't').map(t => t.textContent).join('');
    const ad = desc1(cx, 'autoTitleDeleted');
    const leg = desc1(cx, 'legend'); const lp = leg ? attr(kid(leg, 'legendPos'), 'val') || 'r' : 'none';
    return { type, stacked, title: ttl, autoTitle: !ttl && !(ad && attr(ad, 'val') === '1'), legend: { r: 'right', l: 'left', t: 'top', b: 'bottom', tr: 'right' }[lp] || 'none', series, cats };
  }

  // ================================================================ write .xlsx
  IO.writeXLSX = async function (book) {
    const zip = new JSZip();
    if (book.dirtyCalc) book.recalc();
    // styles
    const fonts = ['<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>'], fontIdx = new Map([['', 0]]);
    const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], fillIdx = new Map([['', 0]]);
    const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], borderIdx = new Map([['', 0]]);
    const numFmts = [], nfIdx = new Map();
    const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], xfIdx = new Map([['', 0]]);
    const builtinIds = {}; for (const [id, code] of Object.entries(BUILTIN_FMT)) if (!builtinIds[code]) builtinIds[code] = +id;
    const hex = (c) => 'FF' + String(c || '#000000').replace('#', '').toUpperCase().padStart(6, '0');
    const fontXML = (s) => `<font>${s.b ? '<b/>' : ''}${s.i ? '<i/>' : ''}${s.st ? '<strike/>' : ''}${s.u ? `<u${s.u === 'double' ? ' val="double"' : ''}/>` : ''}<sz val="${s.sz || 11}"/>${s.color ? `<color rgb="${hex(s.color)}"/>` : '<color theme="1"/>'}<name val="${X(s.font || 'Calibri')}"/><family val="2"/>${!s.font || s.font === 'Calibri' ? '<scheme val="minor"/>' : ''}</font>`;
    const xfFor = (s) => {
      if (!s) return 0;
      const id = M.styleId(s); if (xfIdx.has(id)) return xfIdx.get(id);
      let fontId = 0;
      if (s.font || s.sz || s.b || s.i || s.u || s.st || s.color) { const fx = fontXML(s); if (!fontIdx.has(fx)) { fontIdx.set(fx, fonts.length); fonts.push(fx); } fontId = fontIdx.get(fx); }
      let fillId = 0;
      if (s.fill) { const fx = `<fill><patternFill patternType="solid"><fgColor rgb="${hex(s.fill)}"/><bgColor indexed="64"/></patternFill></fill>`; if (!fillIdx.has(fx)) { fillIdx.set(fx, fills.length); fills.push(fx); } fillId = fillIdx.get(fx); }
      let borderId = 0;
      if (s.bd) { const side = (n, k) => (s.bd[k] ? `<${n} style="${s.bd[k].s}"><color rgb="${hex(s.bd[k].c)}"/></${n}>` : `<${n}/>`); const bx = `<border>${side('left', 'l')}${side('right', 'r')}${side('top', 't')}${side('bottom', 'b')}<diagonal/></border>`; if (!borderIdx.has(bx)) { borderIdx.set(bx, borders.length); borders.push(bx); } borderId = borderIdx.get(bx); }
      let numFmtId = 0;
      if (s.nf) { if (builtinIds[s.nf] != null && builtinIds[s.nf] !== 14 && builtinIds[s.nf] !== 22) numFmtId = builtinIds[s.nf]; else { if (!nfIdx.has(s.nf)) { nfIdx.set(s.nf, 164 + numFmts.length); numFmts.push(`<numFmt numFmtId="${164 + numFmts.length}" formatCode="${X(s.nf)}"/>`); } numFmtId = nfIdx.get(s.nf); } }
      const al = (s.ha || s.va || s.wrap || s.ind || s.rot || s.dir || s.shrink) ? `<alignment${s.ha ? ` horizontal="${s.ha === 'justify' ? 'justify' : s.ha}"` : ''}${s.va ? ` vertical="${s.va === 'middle' ? 'center' : s.va}"` : ''}${s.wrap ? ' wrapText="1"' : ''}${s.shrink ? ' shrinkToFit="1"' : ''}${s.ind ? ` indent="${s.ind}"` : ''}${s.rot ? ` textRotation="${s.rot}"` : ''}${s.dir ? ` readingOrder="${s.dir === 'rtl' ? 2 : 1}"` : ''}/>` : '';
      const xml = `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0"${numFmtId ? ' applyNumberFormat="1"' : ''}${fontId ? ' applyFont="1"' : ''}${fillId ? ' applyFill="1"' : ''}${borderId ? ' applyBorder="1"' : ''}${al ? ' applyAlignment="1">' + al + '</xf>' : '/>'}`;
      xfIdx.set(id, xfs.length); xfs.push(xml); return xfs.length - 1;
    };
    const dxfs = []; const dxfFor = (st) => { const x = `<dxf>${st.color || st.b || st.i ? `<font>${st.b ? '<b/>' : ''}${st.i ? '<i/>' : ''}${st.color ? `<color rgb="${hex(st.color)}"/>` : ''}</font>` : ''}${st.fill ? `<fill><patternFill><bgColor rgb="${hex(st.fill)}"/></patternFill></fill>` : ''}</dxf>`; const i = dxfs.indexOf(x); if (i >= 0) return i; dxfs.push(x); return dxfs.length - 1; };
    // shared strings
    const sst = [], sstIdx = new Map(); let sstCount = 0;
    const ss = (s) => { sstCount++; if (!sstIdx.has(s)) { sstIdx.set(s, sst.length); sst.push(s); } return sstIdx.get(s); };

    const ctOverrides = [], wbRels = [];
    let chartNo = 0, drawNo = 0, imgNo = 0, comNo = 0;
    // other workbooks that formulas refer to: numbered [1], [2] … in the file
    const extList = [];
    const extNo = (file) => { const k = file.toLowerCase(); let i = extList.findIndex(x => x.key === k); if (i < 0) { const x = book.externalFor(file); extList.push({ key: k, name: file, path: (x && x.path) || file, ext: x, sheets: new Map() }); i = extList.length - 1; } return i + 1; };
    const extF = (f) => {
      if (!f.includes('[')) return f;
      try {
        return E.tokenize(f).map(t => {
          if ((t.type === 'ref' || t.type === 'range' || t.type === 'name') && t.sheet) {
            const m = /^(?:.*[\\/])?\[([^\]]+)\](.+)$/.exec(t.sheet);
            if (m) {
              const n = extNo(m[1]); const L = extList[n - 1];
              if (!L.sheets.has(m[2])) L.sheets.set(m[2], []);
              const g = t.type !== 'name' && E.parseRef(t.b ? t.a.replace(/\$/g, '') + ':' + t.b.replace(/\$/g, '') : t.a.replace(/\$/g, '')); if (g) L.sheets.get(m[2]).push(g);
              return E.quoteSheet('[' + n + ']' + m[2]).replace(/^'\[(\d+)\]([A-Za-z_][A-Za-z0-9_.]*)'$/, '[$1]$2') + '!' + t.text.slice(t.text.lastIndexOf('!') + 1);
            }
          }
          return t.text;
        }).join('');
      } catch { return f; }
    };
    const fileF = (f) => extF(toFileFormula(f));
    const mediaTypes = new Set();
    book.sheets.forEach((sh, si) => {
      const n = si + 1;
      const ext = sh.extent();
      const rows = new Map();
      for (const [k, cell] of sh.cells) { const [r, c] = M.rc(k); if (!rows.has(r)) rows.set(r, []); rows.get(r).push([c, cell]); }
      for (const r of sh.rowH.keys()) if (!rows.has(r)) rows.set(r, []);
      for (const r of sh.hiddenR) if (!rows.has(r)) rows.set(r, []);
      for (const r of sh.outlineR.keys()) if (!rows.has(r)) rows.set(r, []);
      // a summary row is "collapsed" when the group next to it is hidden
      const collapsedR = new Set(), collapsedC = new Set();
      const ol = M.outlineInfo(sh);
      if (ol) {
        for (const run of ol.rows.runs) { let all = true; for (let r = run.a; r <= run.b; r++) if (!sh.hiddenR.has(r)) { all = false; break; } if (all) { const sr = sh.summaryBelow ? run.b + 1 : run.a - 1; if (sr >= 0) { collapsedR.add(sr); if (!rows.has(sr)) rows.set(sr, []); } } }
        for (const run of ol.cols.runs) { let all = true; for (let c = run.a; c <= run.b; c++) if (!sh.hiddenC.has(c)) { all = false; break; } if (all) { const sc = sh.summaryRight ? run.b + 1 : run.a - 1; if (sc >= 0) collapsedC.add(sc); } }
      }
      const dtTop = new Map(); for (const d of sh.dataTables) dtTop.set(M.key(d.g.r1, d.g.c1), d);
      const rowKeys = Array.from(rows.keys()).sort((a, b) => a - b);
      let sd = '';
      for (const r of rowKeys) {
        const cs = rows.get(r).sort((a, b) => a[0] - b[0]);
        const ht = sh.rowH.has(r) ? ` ht="${(sh.rowH.get(r) * 72 / 96).toFixed(2)}" customHeight="1"` : '';
        const lvl = sh.outlineR.get(r);
        sd += `<row r="${r + 1}"${ht}${sh.hiddenR.has(r) ? ' hidden="1"' : ''}${lvl ? ` outlineLevel="${lvl}"` : ''}${collapsedR.has(r) ? ' collapsed="1"' : ''}>`;
        for (const [c, cell] of cs) {
          const ref = E.colName(c) + (r + 1); const s = xfFor(cell.s); const sa = s ? ` s="${s}"` : '';
          if (cell.f) {
            const v = book.valueAt(si, r, c);
            const isTable = /^TABLE\(/i.test(cell.f); const dt = isTable && dtTop.get(M.key(r, c));
            const abs = (x) => (x ? String(x).replace(/\$/g, '') : '');
            if (dt) { const fm = /^TABLE\(\s*([^,]*?)\s*,\s*([^)]*?)\s*\)$/i.exec(cell.f); if (fm) { dt.rowIn = fm[1] || null; dt.colIn = fm[2] || null; } }
            const fx = isTable ? (dt ? `<f t="dataTable" ref="${E.rangeName(dt.g)}"${dt.rowIn && dt.colIn ? ' dt2D="1" dtr="1"' : dt.rowIn ? ' dtr="1"' : ' dtr="0"'} r1="${abs(dt.rowIn || dt.colIn)}"${dt.rowIn && dt.colIn ? ` r2="${abs(dt.colIn)}"` : ''}/>` : '') : `<f>${X(fileF(cell.f))}</f>`;
            if (typeof v === 'string') sd += `<c r="${ref}"${sa} t="str">${fx}<v>${X(v)}</v></c>`;
            else if (typeof v === 'boolean') sd += `<c r="${ref}"${sa} t="b">${fx}<v>${v ? 1 : 0}</v></c>`;
            else if (E.isErr(v)) sd += `<c r="${ref}"${sa} t="e">${fx}<v>${X(v.err)}</v></c>`;
            else sd += `<c r="${ref}"${sa}>${fx}${v == null ? '' : `<v>${v}</v>`}</c>`;
          } else if (typeof cell.v === 'number') sd += `<c r="${ref}"${sa}><v>${cell.v}</v></c>`;
          else if (typeof cell.v === 'string') sd += `<c r="${ref}"${sa} t="s"><v>${ss(cell.v)}</v></c>`;
          else if (typeof cell.v === 'boolean') sd += `<c r="${ref}"${sa} t="b"><v>${cell.v ? 1 : 0}</v></c>`;
          else if (E.isErr(cell.v)) sd += `<c r="${ref}"${sa} t="e"><v>${X(cell.v.err)}</v></c>`;
          else sd += `<c r="${ref}"${sa}/>`;
        }
        sd += '</row>';
      }
      // columns
      const colKeys = Array.from(new Set([...sh.colW.keys(), ...sh.hiddenC, ...sh.outlineC.keys(), ...collapsedC])).sort((a, b) => a - b);
      const cols = colKeys.length ? '<cols>' + colKeys.map(c => `<col min="${c + 1}" max="${c + 1}" width="${widthFromPx(sh.colW.has(c) ? sh.colW.get(c) : sh.defW) + 0.71}"${sh.colW.has(c) ? ' customWidth="1"' : ''}${sh.hiddenC.has(c) ? ' hidden="1"' : ''}${sh.outlineC.get(c) ? ` outlineLevel="${sh.outlineC.get(c)}"` : ''}${collapsedC.has(c) ? ' collapsed="1"' : ''}/>`).join('') + '</cols>' : '';
      const fr = sh.freeze;
      const pane = fr.r || fr.c ? `<pane${fr.c ? ` xSplit="${fr.c}"` : ''}${fr.r ? ` ySplit="${fr.r}"` : ''} topLeftCell="${E.colName(fr.c)}${fr.r + 1}" activePane="${fr.r && fr.c ? 'bottomRight' : fr.r ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : '';
      const selRef = E.colName(sh.sel.c) + (sh.sel.r + 1);
      const views = `<sheetViews><sheetView${si === book.active ? ' tabSelected="1"' : ''}${sh.rtl ? ' rightToLeft="1"' : ''}${sh.grid ? '' : ' showGridLines="0"'}${sh.headings ? '' : ' showRowColHeaders="0"'}${sh.zoom && sh.zoom !== 1 ? ` zoomScale="${Math.round(sh.zoom * 100)}" zoomScaleNormal="${Math.round(sh.zoom * 100)}"` : ''} workbookViewId="0">${pane}<selection${pane ? ` pane="${fr.r && fr.c ? 'bottomRight' : fr.r ? 'bottomLeft' : 'topRight'}"` : ''} activeCell="${selRef}" sqref="${selRef}"/></sheetView></sheetViews>`;
      const merges = sh.merges.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map(m => `<mergeCell ref="${E.rangeName(m)}"/>`).join('')}</mergeCells>` : '';
      const af = sh.filter ? `<autoFilter ref="${E.rangeName(sh.filter.g)}">${Object.entries(sh.filter.crit || {}).map(([c, cr]) => `<filterColumn colId="${+c - sh.filter.g.c1}"><filters${cr.blanks ? ' blank="1"' : ''}>${cr.values.map(v => `<filter val="${X(v)}"/>`).join('')}</filters></filterColumn>`).join('')}</autoFilter>` : '';
      let prio = 1;
      const cfXML = sh.cond.map(cf => {
        const sq = E.rangeName(cf.g); let rule = '';
        if (cf.type === 'cell') rule = `<cfRule type="cellIs" dxfId="${dxfFor(cf.style)}" priority="${prio++}" operator="${cf.op}"><formula>${X(cf.v1)}</formula>${cf.v2 != null && /between/i.test(cf.op) ? `<formula>${X(cf.v2)}</formula>` : ''}</cfRule>`;
        else if (cf.type === 'text') rule = `<cfRule type="containsText" dxfId="${dxfFor(cf.style)}" priority="${prio++}" operator="containsText" text="${X(cf.text)}"><formula>NOT(ISERROR(SEARCH("${X(cf.text.replace(/"/g, '""'))}",${E.cellName(cf.g.r1, cf.g.c1)})))</formula></cfRule>`;
        else if (cf.type === 'dup' || cf.type === 'unique') rule = `<cfRule type="${cf.type === 'dup' ? 'duplicateValues' : 'uniqueValues'}" dxfId="${dxfFor(cf.style)}" priority="${prio++}"/>`;
        else if (cf.type === 'top') rule = `<cfRule type="top10" dxfId="${dxfFor(cf.style)}" priority="${prio++}" rank="${cf.rank}"${cf.bottom ? ' bottom="1"' : ''}${cf.percent ? ' percent="1"' : ''}/>`;
        else if (cf.type === 'avg') rule = `<cfRule type="aboveAverage" dxfId="${dxfFor(cf.style)}" priority="${prio++}"${cf.below ? ' aboveAverage="0"' : ''}/>`;
        else if (cf.type === 'expr') rule = `<cfRule type="expression" dxfId="${dxfFor(cf.style)}" priority="${prio++}"><formula>${X(fileF(cf.f))}</formula></cfRule>`;
        else if (cf.type === 'bar') rule = `<cfRule type="dataBar" priority="${prio++}"><dataBar><cfvo type="min"/><cfvo type="max"/><color rgb="${hex(cf.color)}"/></dataBar></cfRule>`;
        else if (cf.type === 'scale') rule = `<cfRule type="colorScale" priority="${prio++}"><colorScale>${cf.colors.length === 3 ? '<cfvo type="min"/><cfvo type="percentile" val="50"/><cfvo type="max"/>' : '<cfvo type="min"/><cfvo type="max"/>'}${cf.colors.map(c => `<color rgb="${hex(c)}"/>`).join('')}</colorScale></cfRule>`;
        return rule ? `<conditionalFormatting sqref="${sq}">${rule}</conditionalFormatting>` : '';
      }).join('');
      const dvAttr = (v) => {
        const type = v.type || 'list', inM = v.inMsg || {}, er = v.err || { show: true };
        const ops = type !== 'list' && type !== 'custom' && type !== 'any' && v.op && v.op !== 'between' ? ` operator="${v.op}"` : '';
        return `<dataValidation${type === 'any' ? '' : ` type="${type}"`}${ops}${v.blank !== false ? ' allowBlank="1"' : ''}${type === 'list' && v.drop === false ? ' showDropDown="1"' : ''}${inM.show !== false ? ' showInputMessage="1"' : ''}${er.show !== false ? ' showErrorMessage="1"' : ''}${er.style && er.style !== 'stop' ? ` errorStyle="${er.style}"` : ''}${er.title ? ` errorTitle="${X(er.title)}"` : ''}${er.text ? ` error="${X(er.text)}"` : ''}${inM.title ? ` promptTitle="${X(inM.title)}"` : ''}${inM.text ? ` prompt="${X(inM.text)}"` : ''} sqref="${E.rangeName(v.g)}">${type !== 'any' && v.source ? `<formula1>${X(fileF(String(v.source).replace(/^=/, '')))}</formula1>` : ''}${/between/i.test(v.op || 'between') && v.f2 && !['list', 'custom', 'any'].includes(type) ? `<formula2>${X(fileF(String(v.f2).replace(/^=/, '')))}</formula2>` : ''}</dataValidation>`;
      };
      const dv = sh.validations.length ? `<dataValidations count="${sh.validations.length}">${sh.validations.map(dvAttr).join('')}</dataValidations>` : '';
      const scen = sh.scenarios.length ? `<scenarios>${sh.scenarios.map(sc => `<scenario name="${X(sc.name)}" count="${sc.cells.length}"${sc.user ? ` user="${X(sc.user)}"` : ''}${sc.comment ? ` comment="${X(sc.comment)}"` : ''}>${sc.cells.map(ic => `<inputCells r="${X(String(ic.ref).replace(/\$/g, ''))}" val="${X(String(ic.val ?? ''))}"/>`).join('')}</scenario>`).join('')}</scenarios>` : '';
      const P = sh.print;
      const marg = { normal: [0.7, 0.75, 0.3], wide: [1, 1, 0.5], narrow: [0.25, 0.75, 0.3] }[P.margins] || [0.7, 0.75, 0.3];
      const printOpts = P.gridlines || P.headings || P.center ? `<printOptions${P.center ? ' horizontalCentered="1"' : ''}${P.headings ? ' headings="1"' : ''}${P.gridlines ? ' gridLines="1"' : ''}/>` : '';
      const pageSetup = `<pageSetup paperSize="${{ Letter: 1, A3: 8, Legal: 5, A5: 11 }[P.size] || 9}"${P.fit === 'width' ? ' fitToHeight="0"' : P.fit === 'page' ? '' : ''} orientation="${P.orient}"/>`;
      const sheetRels = [];
      // drawing
      let drawing = '';
      if (sh.charts.length || sh.images.length) {
        drawNo++;
        const dRels = []; let anchors = '';
        const anchor = (o, inner) => { const a = toAnchor(sh, o); return `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${a.c1}</xdr:col><xdr:colOff>${a.co1}</xdr:colOff><xdr:row>${a.r1}</xdr:row><xdr:rowOff>${a.ro1}</xdr:rowOff></xdr:from><xdr:to><xdr:col>${a.c2}</xdr:col><xdr:colOff>${a.co2}</xdr:colOff><xdr:row>${a.r2}</xdr:row><xdr:rowOff>${a.ro2}</xdr:rowOff></xdr:to>${inner}<xdr:clientData/></xdr:twoCellAnchor>`; };
        let id = 2;
        for (const chObj of sh.charts) {
          chartNo++; const rid = 'rId' + (dRels.length + 1);
          dRels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartNo}.xml"/>`);
          zip.file(`xl/charts/chart${chartNo}.xml`, chartXML(chObj, book, sh));
          ctOverrides.push(`<Override PartName="/xl/charts/chart${chartNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
          anchors += anchor(chObj, `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${id++}" name="Chart ${chartNo}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="${rid}"/></a:graphicData></a:graphic></xdr:graphicFrame>`);
        }
        for (const im of sh.images) {
          const m = /^data:image\/([a-z+]+);base64,(.*)$/.exec(im.src || ''); if (!m) continue;
          imgNo++; const ext = m[1] === 'jpeg' ? 'jpeg' : m[1] === 'svg+xml' ? 'svg' : m[1];
          mediaTypes.add(ext);
          zip.file(`xl/media/image${imgNo}.${ext}`, m[2], { base64: true });
          const rid = 'rId' + (dRels.length + 1);
          dRels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${imgNo}.${ext}"/>`);
          anchors += anchor(im, `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id++}" name="Picture ${imgNo}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.round(im.w * 9525)}" cy="${Math.round(im.h * 9525)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>`);
        }
        zip.file(`xl/drawings/drawing${drawNo}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchors}</xdr:wsDr>`);
        zip.file(`xl/drawings/_rels/drawing${drawNo}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${dRels.join('')}</Relationships>`);
        ctOverrides.push(`<Override PartName="/xl/drawings/drawing${drawNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
        sheetRels.push(`<Relationship Id="rId${sheetRels.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawNo}.xml"/>`);
        drawing = `<drawing r:id="rId${sheetRels.length}"/>`;
      }
      // comments (notes) need a legacy VML drawing for Excel to show them
      let legacy = '';
      if (sh.comments.size) {
        comNo++;
        const author = FW.settings.userName || 'Noon Sheets';
        const list = Array.from(sh.comments).map(([k, t]) => { const [r, c] = M.rc(k); return { r, c, t }; }).sort((a, b) => a.r - b.r || a.c - b.c);
        zip.file(`xl/comments${comNo}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<comments xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><authors><author>${X(author)}</author></authors><commentList>${list.map(x => `<comment ref="${E.colName(x.c)}${x.r + 1}" authorId="0"><text><r><rPr><sz val="9"/><color indexed="81"/><rFont val="Tahoma"/><family val="2"/></rPr><t xml:space="preserve">${X(x.t)}</t></r></text></comment>`).join('')}</commentList></comments>`);
        zip.file(`xl/drawings/vmlDrawing${comNo}.vml`, `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="${comNo}"/></o:shapelayout><v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>${list.map((x, i) => `<v:shape id="_x0000_s${comNo * 1024 + i + 1}" type="#_x0000_t202" style="position:absolute;margin-left:59.25pt;margin-top:1.5pt;width:108pt;height:59.25pt;z-index:${i + 1};visibility:hidden" fillcolor="#ffffe1" o:insetmode="auto"><v:fill color2="#ffffe1"/><v:shadow on="t" color="black" obscured="t"/><v:path o:connecttype="none"/><v:textbox style="mso-direction-alt:auto"><div style="text-align:left"></div></v:textbox><x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:Anchor>${x.c + 1}, 15, ${x.r}, 2, ${x.c + 3}, 15, ${x.r + 4}, 16</x:Anchor><x:AutoFill>False</x:AutoFill><x:Row>${x.r}</x:Row><x:Column>${x.c}</x:Column></x:ClientData></v:shape>`).join('')}</xml>`);
        ctOverrides.push(`<Override PartName="/xl/comments${comNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.comments+xml"/>`);
        sheetRels.push(`<Relationship Id="rId${sheetRels.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="../comments${comNo}.xml"/>`);
        sheetRels.push(`<Relationship Id="rId${sheetRels.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/vmlDrawing" Target="../drawings/vmlDrawing${comNo}.vml"/>`);
        legacy = `<legacyDrawing r:id="rId${sheetRels.length}"/>`;
      }
      const dim = ext.r2 >= 0 ? `<dimension ref="A1:${E.colName(Math.max(0, ext.c2))}${ext.r2 + 1}"/>` : '<dimension ref="A1"/>';
      const outPr = !sh.summaryBelow || !sh.summaryRight ? `<outlinePr${sh.summaryBelow ? '' : ' summaryBelow="0"'}${sh.summaryRight ? '' : ' summaryRight="0"'}/>` : '';
      const sheetPr = sh.tabColor || P.fit !== 'none' || outPr ? `<sheetPr>${sh.tabColor ? `<tabColor rgb="${hex(sh.tabColor)}"/>` : ''}${outPr}${P.fit !== 'none' ? '<pageSetUpPr fitToPage="1"/>' : ''}</sheetPr>` : '';
      const lvR = ol ? ol.rows.max : 0, lvC = ol ? ol.cols.max : 0;
      const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${sheetPr}${dim}${views}<sheetFormatPr defaultRowHeight="${(sh.defH * 72 / 96).toFixed(2)}"${sh.defW !== 64 ? ` defaultColWidth="${widthFromPx(sh.defW) + 0.71}"` : ''}${lvR ? ` outlineLevelRow="${lvR}"` : ''}${lvC ? ` outlineLevelCol="${lvC}"` : ''}/>${cols}<sheetData>${sd}</sheetData>${scen}${af}${merges}${cfXML}${dv}${printOpts}<pageMargins left="${marg[0]}" right="${marg[0]}" top="${marg[1]}" bottom="${marg[1]}" header="${marg[2]}" footer="${marg[2]}"/>${pageSetup}${drawing}${legacy}</worksheet>`;
      zip.file(`xl/worksheets/sheet${n}.xml`, xml);
      if (sheetRels.length) zip.file(`xl/worksheets/_rels/sheet${n}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetRels.join('')}</Relationships>`);
      ctOverrides.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      wbRels.push(`<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`);
    });
    const N = book.sheets.length;
    wbRels.push(`<Relationship Id="rId${N + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`);
    wbRels.push(`<Relationship Id="rId${N + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>`);
    wbRels.push(`<Relationship Id="rId${N + 3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>`);
    const names = [];
    book.sheets.forEach((sh, i) => { if (sh.filter) names.push(`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${X(E.quoteSheet(sh.name))}!${X(absRange(sh.filter.g))}</definedName>`); if (sh.print.area) names.push(`<definedName name="_xlnm.Print_Area" localSheetId="${i}">${X(E.quoteSheet(sh.name))}!${X(absRange(sh.print.area))}</definedName>`); });
    for (const nm of book.names) names.push(`<definedName name="${X(nm.name)}"${nm.local != null ? ` localSheetId="${nm.local}"` : ''}>${X(fileF(nm.ref.replace(/^=/, '')))}</definedName>`);
    // external link parts, each with the values last read from that workbook
    const extRefs = [];
    extList.forEach((L, i) => {
      const n = i + 1; const rid = `rId${N + 4 + i}`;
      const names2 = Array.from(L.sheets.keys());
      const eb = L.ext && L.ext.book;
      const data = names2.map((nm, k) => {
        const esi = eb ? eb.sheets.findIndex(x => x.name.toLowerCase() === nm.toLowerCase()) : -1;
        if (esi < 0) return `<sheetData sheetId="${k}"/>`;
        const cells = new Map(); let budget = 20000;
        for (const g of L.sheets.get(nm)) { const u = eb.sheets[esi].used(); for (let r = g.r1; r <= Math.min(g.r2, u.r2) && budget > 0; r++) for (let c = g.c1; c <= Math.min(g.c2, u.c2) && budget > 0; c++) { budget--; const v = eb.value(esi, r, c); if (v != null && v !== '') cells.set(M.key(r, c), v); } }
        const byRow = new Map(); for (const [k2, v] of cells) { const [r, c] = M.rc(k2); if (!byRow.has(r)) byRow.set(r, []); byRow.get(r).push([c, v]); }
        return `<sheetData sheetId="${k}">${Array.from(byRow.keys()).sort((a, b) => a - b).map(r => `<row r="${r + 1}">${byRow.get(r).sort((a, b) => a[0] - b[0]).map(([c, v]) => `<cell r="${E.colName(c)}${r + 1}"${typeof v === 'string' ? ' t="str"' : typeof v === 'boolean' ? ' t="b"' : E.isErr(v) ? ' t="e"' : ''}><v>${X(typeof v === 'boolean' ? (v ? 1 : 0) : E.isErr(v) ? v.err : v)}</v></cell>`).join('')}</row>`).join('')}</sheetData>`;
      }).join('');
      zip.file(`xl/externalLinks/externalLink${n}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<externalLink xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><externalBook r:id="rId1"><sheetNames>${names2.map(x => `<sheetName val="${X(x)}"/>`).join('')}</sheetNames><sheetDataSet>${data}</sheetDataSet></externalBook></externalLink>`);
      const target = /^[A-Za-z]:[\\/]/.test(L.path) ? 'file:///' + L.path : L.path;
      zip.file(`xl/externalLinks/_rels/externalLink${n}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLinkPath" Target="${X(target)}" TargetMode="External"/></Relationships>`);
      ctOverrides.push(`<Override PartName="/xl/externalLinks/externalLink${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.externalLink+xml"/>`);
      wbRels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLink" Target="externalLinks/externalLink${n}.xml"/>`);
      extRefs.push(`<externalReference r:id="${rid}"/>`);
    });
    zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><fileVersion appName="xl" lastEdited="5" lowestEdited="5" rupBuild="9303"/><workbookPr defaultThemeVersion="124226"/><bookViews><workbookView xWindow="240" yWindow="15" windowWidth="16095" windowHeight="9660" activeTab="${book.active}"/></bookViews><sheets>${book.sheets.map((sh, i) => `<sheet name="${X(sh.name)}" sheetId="${i + 1}"${sh.hidden ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets>${extRefs.length ? `<externalReferences>${extRefs.join('')}</externalReferences>` : ''}${names.length ? `<definedNames>${names.join('')}</definedNames>` : ''}<calcPr calcId="145621" fullCalcOnLoad="1"/></workbook>`);
    zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels.join('')}</Relationships>`);
    zip.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${numFmts.length ? `<numFmts count="${numFmts.length}">${numFmts.join('')}</numFmts>` : ''}<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="${dxfs.length}">${dxfs.join('')}</dxfs><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>`);
    zip.file('xl/sharedStrings.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sstCount}" uniqueCount="${sst.length}">${sst.map(s => `<si><t${/^\s|\s$|\n/.test(s) ? ' xml:space="preserve"' : ''}>${X(s)}</t></si>`).join('')}</sst>`);
    zip.file('xl/theme/theme1.xml', THEME_XML);
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(book.props.title || '')}</dc:title><dc:creator>${X(book.props.author || FW.settings.userName || '')}</dc:creator><cp:lastModifiedBy>${X(FW.settings.userName || '')}</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
    zip.file('docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Noon Sheets</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><HeadingPairs><vt:vector size="2" baseType="variant"><vt:variant><vt:lpstr>Worksheets</vt:lpstr></vt:variant><vt:variant><vt:i4>${N}</vt:i4></vt:variant></vt:vector></HeadingPairs><TitlesOfParts><vt:vector size="${N}" baseType="lpstr">${book.sheets.map(s => `<vt:lpstr>${X(s.name)}</vt:lpstr>`).join('')}</vt:vector></TitlesOfParts><AppVersion>14.0300</AppVersion></Properties>`);
    const conns = (book.connections || []).length ? JSON.stringify(book.connections) : '';
    if (conns) zip.file('docProps/custom.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="NoonConnections"><vt:lpwstr>${X(conns)}</vt:lpwstr></property></Properties>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${conns ? '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties" Target="docProps/custom.xml"/>' : ''}<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    const defaults = Array.from(mediaTypes).map(e => `<Default Extension="${e}" ContentType="image/${e === 'svg' ? 'svg+xml' : e}"/>`).join('');
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>${defaults}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${ctOverrides.join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${conns ? '<Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/>' : ''}</Types>`);
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  };
  const absRange = (g) => `$${E.colName(g.c1)}$${g.r1 + 1}:$${E.colName(g.c2)}$${g.r2 + 1}`;
  function toAnchor(sh, o) {
    const find = (pos, size, n) => { let acc = 0, i = 0; while (i < n) { const s = size(i); if (acc + s > pos) break; acc += s; i++; } return [i, Math.round((pos - acc) * 9525)]; };
    const [c1, co1] = find(o.x, (i) => sh.colWidth(i), 16384), [r1, ro1] = find(o.y, (i) => sh.rowHeight(i), 1048576);
    const [c2, co2] = find(o.x + o.w, (i) => sh.colWidth(i), 16384), [r2, ro2] = find(o.y + o.h, (i) => sh.rowHeight(i), 1048576);
    return { c1, co1, r1, ro1, c2, co2, r2, ro2 };
  }

  // a chart's series as cell references (sheet-qualified, absolute)
  IO.chartSeries = function (book, sh, ch) {
    if (ch.series && ch.series.length && ch.series[0].ref && !ch.g) return { series: ch.series, cats: ch.cats };
    const g = ch.g; if (!g) return { series: ch.series || [], cats: ch.cats };
    const si = book.sheets.indexOf(sh); const q = E.quoteSheet(sh.name) + '!';
    const isText = (r, c) => { const v = book.value(si, r, c); return typeof v === 'string' || v == null; };
    let hasHeadRow = g.r2 > g.r1 && Array.from({ length: g.c2 - g.c1 + 1 }, (_, j) => g.c1 + j).slice(isText(g.r1 + 1, g.c1) ? 1 : 0).every(c => isText(g.r1, c));
    let hasHeadCol = g.c2 > g.c1 && Array.from({ length: g.r2 - g.r1 + 1 }, (_, i) => g.r1 + i).slice(hasHeadRow ? 1 : 0).every(r => isText(r, g.c1));
    const byCol = ch.byRow ? false : true;
    const series = [];
    const r0 = g.r1 + (hasHeadRow ? 1 : 0), c0 = g.c1 + (hasHeadCol ? 1 : 0);
    if (byCol) {
      for (let c = c0; c <= g.c2; c++) series.push({ nameRef: hasHeadRow ? q + E.cellName(g.r1, c, true, true) : null, name: hasHeadRow ? String(book.value(si, g.r1, c) ?? '') : (FW.t ? FW.t('Series') : 'Series') + (c - c0 + 1), ref: q + absRange({ r1: r0, c1: c, r2: g.r2, c2: c }), color: (ch.colors || {})[c - c0] || null });
      return { series, cats: hasHeadCol ? q + absRange({ r1: r0, c1: g.c1, r2: g.r2, c2: g.c1 }) : null };
    }
    for (let r = r0; r <= g.r2; r++) series.push({ nameRef: hasHeadCol ? q + E.cellName(r, g.c1, true, true) : null, name: hasHeadCol ? String(book.value(si, r, g.c1) ?? '') : 'Series' + (r - r0 + 1), ref: q + absRange({ r1: r, c1: c0, r2: r, c2: g.c2 }), color: null });
    return { series, cats: hasHeadRow ? q + absRange({ r1: g.r1, c1: c0, r2: g.r1, c2: g.c2 }) : null };
  };
  /** evaluate a reference like Sheet1!$B$2:$B$9 into a list of values */
  IO.refValues = function (book, ref) {
    if (!ref) return [];
    try { const v = E.evaluate(E.parse(ref), { book, si: book.active, r: 0, c: 0 }); if (v instanceof E.Range) return v.toArray().flat(); if (v && v.arr) return v.arr.flat(); return [v]; } catch { return []; }
  };
  const PALETTE = ['#2E86AB', '#F18F01', '#3BB273', '#C73E1D', '#7768AE', '#E1BC29', '#4D9DE0', '#E15554', '#5C946E', '#A23B72'];
  IO.PALETTE = PALETTE;
  function chartXML(ch, book, sh) {
    const { series, cats } = IO.chartSeries(book, sh, ch);
    const kind = { column: 'barChart', bar: 'barChart', line: 'lineChart', pie: 'pieChart', doughnut: 'doughnutChart', area: 'areaChart', scatter: 'scatterChart' }[ch.type] || 'barChart';
    const strCache = (vals) => `<c:strCache><c:ptCount val="${vals.length}"/>${vals.map((v, i) => `<c:pt idx="${i}"><c:v>${X(v == null ? '' : v)}</c:v></c:pt>`).join('')}</c:strCache>`;
    const numCache = (vals) => `<c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${vals.length}"/>${vals.map((v, i) => (typeof v === 'number' ? `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>` : '')).join('')}</c:numCache>`;
    const catVals = cats ? IO.refValues(book, cats) : null;
    const ser = series.map((s, i) => {
      const vals = s.ref ? IO.refValues(book, s.ref) : s.cache || [];
      const color = (s.color || PALETTE[i % PALETTE.length]).replace('#', '');
      const fill = ch.type === 'line' || ch.type === 'scatter' ? `<c:spPr><a:ln w="28575"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:ln></c:spPr>${ch.type === 'line' ? '<c:marker><c:symbol val="none"/></c:marker>' : ''}` : ch.type === 'pie' || ch.type === 'doughnut' ? '' : `<c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></c:spPr>`;
      const dpts = ch.type === 'pie' || ch.type === 'doughnut' ? vals.map((_, k) => `<c:dPt><c:idx val="${k}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${PALETTE[k % PALETTE.length].replace('#', '')}"/></a:solidFill></c:spPr></c:dPt>`).join('') : '';
      const tx = s.nameRef ? `<c:tx><c:strRef><c:f>${X(s.nameRef)}</c:f>${strCache([s.name])}</c:strRef></c:tx>` : s.name ? `<c:tx><c:v>${X(s.name)}</c:v></c:tx>` : '';
      const catXML = cats ? `<c:${ch.type === 'scatter' ? 'xVal' : 'cat'}>${catVals.every(v => typeof v === 'number') ? `<c:numRef><c:f>${X(cats)}</c:f>${numCache(catVals)}</c:numRef>` : `<c:strRef><c:f>${X(cats)}</c:f>${strCache(catVals.map(v => (v == null ? '' : String(v))))}</c:strRef>`}</c:${ch.type === 'scatter' ? 'xVal' : 'cat'}>` : '';
      const valXML = `<c:${ch.type === 'scatter' ? 'yVal' : 'val'}>${s.ref ? `<c:numRef><c:f>${X(s.ref)}</c:f>${numCache(vals)}</c:numRef>` : `<c:numLit>${numCache(vals).replace(/^<c:numCache>|<\/c:numCache>$/g, '')}</c:numLit>`}</c:${ch.type === 'scatter' ? 'yVal' : 'val'}>`;
      return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/>${tx}${fill}${dpts}${catXML}${valXML}${ch.type === 'line' ? '<c:smooth val="0"/>' : ''}${ch.type === 'scatter' ? '<c:smooth val="0"/>' : ''}</c:ser>`;
    }).join('');
    const axes = ch.type === 'pie' || ch.type === 'doughnut' ? '' : ch.type === 'scatter'
      ? `<c:valAx><c:axId val="500000001"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="General" sourceLinked="1"/><c:tickLblPos val="nextTo"/><c:crossAx val="500000002"/><c:crosses val="autoZero"/><c:crossBetween val="midCat"/></c:valAx><c:valAx><c:axId val="500000002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines/><c:numFmt formatCode="General" sourceLinked="1"/><c:tickLblPos val="nextTo"/><c:crossAx val="500000001"/><c:crosses val="autoZero"/><c:crossBetween val="midCat"/></c:valAx>`
      : `<c:catAx><c:axId val="500000001"/><c:scaling><c:orientation val="${sh.rtl && ch.type !== 'bar' ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${ch.type === 'bar' ? 'l' : 'b'}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:tickLblPos val="nextTo"/><c:crossAx val="500000002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx><c:valAx><c:axId val="500000002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${ch.type === 'bar' ? 'b' : (sh.rtl ? 'r' : 'l')}"/><c:majorGridlines/><c:numFmt formatCode="General" sourceLinked="1"/><c:tickLblPos val="nextTo"/><c:crossAx val="500000001"/><c:crosses val="${sh.rtl && ch.type !== 'bar' ? 'max' : 'autoZero'}"/><c:crossBetween val="between"/></c:valAx>`;
    const grouping = ch.type === 'column' || ch.type === 'bar' ? `<c:barDir val="${ch.type === 'bar' ? 'bar' : 'col'}"/><c:grouping val="${ch.stacked ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>` : ch.type === 'line' || ch.type === 'area' ? `<c:grouping val="${ch.stacked ? 'stacked' : 'standard'}"/><c:varyColors val="0"/>` : ch.type === 'scatter' ? '<c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>' : '<c:varyColors val="1"/>';
    const tail = ch.type === 'column' || ch.type === 'bar' ? `<c:gapWidth val="150"/>${ch.stacked ? '<c:overlap val="100"/>' : ''}<c:axId val="500000001"/><c:axId val="500000002"/>` : ch.type === 'line' ? '<c:marker val="1"/><c:axId val="500000001"/><c:axId val="500000002"/>' : ch.type === 'area' || ch.type === 'scatter' ? '<c:axId val="500000001"/><c:axId val="500000002"/>' : ch.type === 'doughnut' ? '<c:firstSliceAng val="0"/><c:holeSize val="50"/>' : '<c:firstSliceAng val="0"/>';
    const titleXML = ch.title ? `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:r><a:rPr lang="${FW.hasArabic(ch.title) ? 'ar-IQ' : 'en-US'}" sz="1400" b="1"/><a:t>${X(ch.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>` : `<c:autoTitleDeleted val="${ch.autoTitle && series.length === 1 ? 0 : 1}"/>`;
    const legend = ch.legend && ch.legend !== 'none' ? `<c:legend><c:legendPos val="${{ right: 'r', left: 'l', top: 't', bottom: 'b' }[ch.legend] || 'r'}"/><c:overlay val="0"/></c:legend>` : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:date1904 val="0"/><c:lang val="en-US"/><c:roundedCorners val="0"/><c:chart>${titleXML}<c:plotArea><c:layout/><c:${kind}>${grouping}${ser}${tail}</c:${kind}>${axes}</c:plotArea>${legend}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1000"/></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr></c:chartSpace>`;
  }

  const THEME_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Noon"><a:themeElements><a:clrScheme name="Noon"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2><a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4><a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme><a:fontScheme name="Noon"><a:majorFont><a:latin typeface="Cambria"/><a:ea typeface=""/><a:cs typeface=""/><a:font script="Arab" typeface="Times New Roman"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/><a:font script="Arab" typeface="Arial"/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="38100"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
  IO.THEME_XML = THEME_XML;

  // ================================================================ CSV
  IO.readCSV = function (data) {
    let text;
    if (data[0] === 0xEF && data[1] === 0xBB && data[2] === 0xBF) text = new TextDecoder('utf-8').decode(data.subarray(3));
    else if (data[0] === 0xFF && data[1] === 0xFE) text = new TextDecoder('utf-16le').decode(data.subarray(2));
    else { try { text = new TextDecoder('utf-8', { fatal: true }).decode(data); } catch { text = new TextDecoder('windows-1256').decode(data); } }
    const first = text.split(/\r?\n/, 1)[0] || '';
    const delim = ['\t', ';', ','].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
      if (ch === '"' && cur === '') { q = true; continue; }
      if (ch === delim) { row.push(cur); cur = ''; continue; }
      if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; continue; }
      cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    const book = M.Book.blank(1); const sh = book.sheets[0];
    rows.forEach((r, i) => r.forEach((v, j) => { if (v !== '') book.input(sh, i, j, v); }));
    if (rows.some(r => r.some(v => FW.hasArabic(v)))) sh.rtl = true;
    return book;
  };
  IO.writeCSV = function (book, si) {
    if (book.dirtyCalc) book.recalc();
    const sh = book.sheets[si == null ? book.active : si]; const u = sh.used();
    const lines = [];
    for (let r = 0; r <= u.r2; r++) {
      const out = [];
      for (let c = 0; c <= u.c2; c++) {
        const v = book.valueAt(book.sheets.indexOf(sh), r, c); const cell = sh.get(r, c);
        let s = v == null ? '' : typeof v === 'number' && cell && cell.s && cell.s.nf && (E.isDateFormat(cell.s.nf) || /%/.test(cell.s.nf)) ? E.formatValue(v, cell.s.nf).text : E.isErr(v) ? v.err : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v);
        if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
        out.push(s);
      }
      lines.push(out.join(','));
    }
    return '﻿' + lines.join('\r\n');
  };

  // ================================================================ Excel 97-2003 (.xls, BIFF8) — values, formats, merges, widths
  IO.readXLS = function (data) {
    const cfb = CFB.read(data, { type: 'array' });
    const ent = CFB.find(cfb, 'Workbook') || CFB.find(cfb, 'Book');
    if (!ent) throw new Error('This is not an Excel workbook.');
    const b = ent.content instanceof Uint8Array ? ent.content : new Uint8Array(ent.content);
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const recs = []; for (let p = 0; p + 4 <= b.length;) { const id = dv.getUint16(p, true), len = dv.getUint16(p + 2, true); recs.push({ id, off: p + 4, len }); p += 4 + len; }
    const sst = []; const formats = { ...BUILTIN_FMT }; const xfFmt = []; const fonts = []; const xfFont = []; const sheetsInfo = [];
    const readStr = (p, cch, flag) => { const wide = flag & 1; if (wide) { let s = ''; for (let i = 0; i < cch; i++) s += String.fromCharCode(dv.getUint16(p + i * 2, true)); return [s, p + cch * 2]; } let s = ''; for (let i = 0; i < cch; i++) s += String.fromCharCode(b[p + i]); return [s, p + cch]; };
    const uniStr16 = (p) => { const cch = dv.getUint16(p, true), fl = b[p + 2]; let q = p + 3; const rich = fl & 8, ext = fl & 4; let rt = 0, sz = 0; if (rich) { rt = dv.getUint16(q, true); q += 2; } if (ext) { sz = dv.getUint32(q, true); q += 4; } const [s, e] = readStr(q, cch, fl); return [s, e + rt * 4 + sz]; };
    const rk = (v) => { let n; if (v & 2) n = v >> 2; else { const buf = new DataView(new ArrayBuffer(8)); buf.setUint32(4, v & 0xFFFFFFFC, true); buf.setUint32(0, 0, true); n = buf.getFloat64(0, true); } return v & 1 ? n / 100 : n; };
    // workbook globals
    let i = 0;
    for (; i < recs.length; i++) {
      const R = recs[i];
      if (R.id === 0x0085) { const pos = dv.getUint32(R.off, true); const hidden = b[R.off + 4] & 3; const type = b[R.off + 5]; const cch = b[R.off + 6], fl = b[R.off + 7]; sheetsInfo.push({ pos, hidden, type, name: readStr(R.off + 8, cch, fl)[0] }); }
      else if (R.id === 0x041E) { const id = dv.getUint16(R.off, true); formats[id] = uniStr16(R.off + 2)[0]; }
      else if (R.id === 0x0031) { const grbit = dv.getUint16(R.off + 2, true), bold = dv.getUint16(R.off + 6, true) >= 700; const cch = b[R.off + 14], fl = b[R.off + 15]; fonts.push({ b: bold, i: !!(grbit & 2), sz: dv.getUint16(R.off, true) / 20, font: readStr(R.off + 16, cch, fl)[0] }); if (fonts.length === 4) fonts.push(null); }
      else if (R.id === 0x00E0) { xfFont.push(dv.getUint16(R.off, true)); xfFmt.push(dv.getUint16(R.off + 2, true)); }
      else if (R.id === 0x00FC) {
        // shared strings, possibly continued over CONTINUE records
        const parts = [{ off: R.off, len: R.len }]; let k = i + 1; while (recs[k] && recs[k].id === 0x003C) { parts.push(recs[k]); k++; }
        const total = dv.getUint32(R.off + 4, true);
        let pi = 0, p = R.off + 8, end = R.off + R.len;
        const need = (n) => { if (p + n > end && pi + 1 < parts.length) { pi++; p = parts[pi].off; end = p + parts[pi].len; } };
        for (let s = 0; s < total; s++) {
          need(3); if (p >= end) break;
          const cch = dv.getUint16(p, true); let fl = b[p + 2]; p += 3;
          let rt = 0, sz = 0; if (fl & 8) { rt = dv.getUint16(p, true); p += 2; } if (fl & 4) { sz = dv.getUint32(p, true); p += 4; }
          let str = '', left = cch;
          while (left > 0) {
            if (p >= end) { pi++; if (pi >= parts.length) break; p = parts[pi].off; end = p + parts[pi].len; fl = b[p]; p++; }
            const wide = fl & 1; const can = Math.min(left, Math.floor((end - p) / (wide ? 2 : 1)));
            const [chunk, np] = readStr(p, can, fl); str += chunk; p = np; left -= can;
          }
          let skip = rt * 4 + sz;
          while (skip > 0) { const can = Math.min(skip, end - p); p += can; skip -= can; if (skip > 0) { pi++; if (pi >= parts.length) break; p = parts[pi].off; end = p + parts[pi].len; } }
          sst.push(str);
        }
        i = k - 1;
      }
      else if (R.id === 0x000A) break; // EOF of globals
    }
    const book = new M.Book();
    const styleCache = new Map();
    const styleFor = (ixfe) => {
      if (styleCache.has(ixfe)) return styleCache.get(ixfe);
      const o = {}; const nf = formats[xfFmt[ixfe]]; if (nf && nf !== 'General') o.nf = nf;
      const f = fonts[xfFont[ixfe]]; if (f) { if (f.b) o.b = true; if (f.i) o.i = true; if (f.font && f.font !== 'Arial' && f.font !== 'Calibri') o.font = f.font; if (f.sz && f.sz !== 10 && f.sz !== 11) o.sz = f.sz; }
      const s = M.style(o); styleCache.set(ixfe, s); return s;
    };
    for (const info of sheetsInfo) {
      if (info.type !== 0) continue;
      const sh = new M.Sheet(info.name); if (info.hidden) sh.hidden = true;
      book.sheets.push(sh);
      let k = recs.findIndex(R => R.off - 4 === info.pos); if (k < 0) continue;
      let lastFormula = null;
      for (k = k + 1; k < recs.length && recs[k].id !== 0x000A; k++) {
        const R = recs[k], o = R.off;
        const put = (r, c, v, ixfe) => { const cell = {}; if (v != null) cell.v = v; const s = styleFor(ixfe); if (s) cell.s = s; if (v != null || s) sh.cells.set(M.key(r, c), cell); };
        switch (R.id) {
          case 0x00FD: put(dv.getUint16(o, true), dv.getUint16(o + 2, true), sst[dv.getUint32(o + 6, true)] ?? '', dv.getUint16(o + 4, true)); break;
          case 0x0203: put(dv.getUint16(o, true), dv.getUint16(o + 2, true), dv.getFloat64(o + 6, true), dv.getUint16(o + 4, true)); break;
          case 0x027E: put(dv.getUint16(o, true), dv.getUint16(o + 2, true), rk(dv.getInt32(o + 6, true)), dv.getUint16(o + 4, true)); break;
          case 0x00BD: { const r = dv.getUint16(o, true), c1 = dv.getUint16(o + 2, true); const n = (R.len - 6) / 6; for (let j = 0; j < n; j++) put(r, c1 + j, rk(dv.getInt32(o + 4 + j * 6 + 2, true)), dv.getUint16(o + 4 + j * 6, true)); break; }
          case 0x0204: { const [s] = uniStr16(o + 6); put(dv.getUint16(o, true), dv.getUint16(o + 2, true), s, dv.getUint16(o + 4, true)); break; }
          case 0x0205: { const v = b[o + 6], isErr = b[o + 7]; const ERRS = { 0: '#NULL!', 7: '#DIV/0!', 15: '#VALUE!', 23: '#REF!', 29: '#NAME?', 36: '#NUM!', 42: '#N/A' }; put(dv.getUint16(o, true), dv.getUint16(o + 2, true), isErr ? E.ERR[ERRS[v]] : !!v, dv.getUint16(o + 4, true)); break; }
          case 0x0006: {
            const r = dv.getUint16(o, true), c = dv.getUint16(o + 2, true), ixfe = dv.getUint16(o + 4, true);
            if (dv.getUint16(o + 12, true) === 0xFFFF) { const t = b[o + 6]; if (t === 0) { lastFormula = { r, c, ixfe }; put(r, c, '', ixfe); } else if (t === 1) put(r, c, !!b[o + 8], ixfe); else if (t === 2) put(r, c, E.ERR['#VALUE!'], ixfe); else put(r, c, '', ixfe); }
            else put(r, c, dv.getFloat64(o + 6, true), ixfe);
            break;
          }
          case 0x0207: if (lastFormula) { const [s] = uniStr16(o); put(lastFormula.r, lastFormula.c, s, lastFormula.ixfe); lastFormula = null; } break;
          case 0x00E5: { const n = dv.getUint16(o, true); for (let j = 0; j < n; j++) { const q = o + 2 + j * 8; sh.merges.push({ r1: dv.getUint16(q, true), r2: dv.getUint16(q + 2, true), c1: dv.getUint16(q + 4, true), c2: dv.getUint16(q + 6, true) }); } break; }
          case 0x007D: { const a = dv.getUint16(o, true), z = Math.min(dv.getUint16(o + 2, true), a + 255), w = dv.getUint16(o + 4, true) / 256; const hid = dv.getUint16(o + 8, true) & 1; for (let c = a; c <= z; c++) { sh.colW.set(c, pxFromWidth(w)); if (hid) sh.hiddenC.add(c); } break; }
          case 0x0208: { const r = dv.getUint16(o, true), h = dv.getUint16(o + 6, true); if (!(h & 0x8000) && h !== 255) sh.rowH.set(r, Math.round((h & 0x7FFF) / 20 * 96 / 72)); break; }
          case 0x023E: { const g = dv.getUint16(o, true); if (g & 0x0040) sh.rtl = true; if (!(g & 0x0002)) sh.grid = false; break; }
          case 0x0041: { const fr = { c: dv.getUint16(o, true), r: dv.getUint16(o + 2, true) }; if (fr.r || fr.c) sh.freeze = fr; break; }
        }
      }
    }
    if (!book.sheets.length) book.sheets.push(new M.Sheet('Sheet1'));
    // sheets written mostly in Arabic read right to left
    for (const sh of book.sheets) { if (sh.rtl) continue; let ar = 0, lat = 0; for (const c of sh.cells.values()) if (typeof c.v === 'string') { ar += (c.v.match(/[\u0600-\u06FF]/g) || []).length; lat += (c.v.match(/[A-Za-z]/g) || []).length; } if (ar > lat) sh.rtl = true; }
    return book;
  };
})();
