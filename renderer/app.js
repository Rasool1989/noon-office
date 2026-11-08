/* Noon Writer — application wiring: ribbon, menus, dialogs, keyboard, context menu, status bar */
(function () {
  'use strict';
  const { $, $$, esc, editor, workspace } = FW;
  const IN = FW.IN;

  // ======================================================== ICONS
  $$('[data-icon]').forEach(el => {
    if (el.closest('.bs-nav')) return;
    const size = +el.dataset.size || 16;
    el.insertAdjacentHTML('afterbegin', FW.icon(el.dataset.icon, size));
  });

  // ======================================================== DIALOGS (formatting)
  FW.fontDialog = async () => {
    FW.restoreSelection();
    const r0 = FW.range(); const saved = r0 && r0.cloneRange();
    let n = r0 ? r0.startContainer : editor; if (n.nodeType === 3) n = n.parentElement;
    const cs = getComputedStyle(n);
    const font = FW.cleanFamily(cs.fontFamily).split(',')[0].replace(/["']/g, '').trim();
    const size = Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2;
    const bold = parseInt(cs.fontWeight, 10) >= 600, italic = cs.fontStyle === 'italic';
    const color = DocxIO.cssColorToHex(cs.color) || '000000';
    const st = (c) => document.queryCommandState(c);
    const styleName = bold && italic ? 'Bold Italic' : bold ? 'Bold' : italic ? 'Italic' : 'Regular';
    const body = `<div class="grid3" style="grid-template-columns:200px 120px 80px">
      <div><label>Font:</label><input type="text" id="fd-font" value="${esc(font)}" style="width:100%"><div class="listbox" id="fd-fonts" style="height:110px">${FW.fonts.map(f => `<div data-v="${esc(f)}"${f === font ? ' class="sel"' : ''} style="font-family:'${esc(f)}'">${esc(f)}</div>`).join('')}</div></div>
      <div><label>Font style:</label><input type="text" id="fd-style" value="${styleName}" readonly style="width:100%"><div class="listbox" id="fd-styles" style="height:110px">${['Regular', 'Italic', 'Bold', 'Bold Italic'].map(s => `<div data-v="${s}"${s === styleName ? ' class="sel"' : ''}>${s}</div>`).join('')}</div></div>
      <div><label>Size:</label><input type="text" id="fd-size" value="${size}" style="width:100%"><div class="listbox" id="fd-sizes" style="height:110px">${FW.SIZES.map(s => `<div data-v="${s}"${s === size ? ' class="sel"' : ''}>${s}</div>`).join('')}</div></div>
    </div>
    <div class="grid4" style="margin-top:10px;grid-template-columns:auto 120px auto 120px"><span>Font color:</span><input type="color" id="fd-color" value="#${color}" style="height:22px;width:100%"><span>Underline:</span><select id="fd-u"><option value="none">(none)</option><option value="single"${st('underline') ? ' selected' : ''}>Words</option></select></div>
    <fieldset style="margin-top:10px"><legend>Effects</legend><div class="grid3">
      <label class="chkrow"><input type="checkbox" id="fd-strike"${st('strikeThrough') ? ' checked' : ''}>Strikethrough</label>
      <label class="chkrow"><input type="checkbox" id="fd-sup"${st('superscript') ? ' checked' : ''}>Superscript</label>
      <label class="chkrow"><input type="checkbox" id="fd-sub"${st('subscript') ? ' checked' : ''}>Subscript</label>
      <label class="chkrow"><input type="checkbox" id="fd-caps"${cs.textTransform === 'uppercase' ? ' checked' : ''}>All caps</label>
      <label class="chkrow"><input type="checkbox" id="fd-small"${cs.fontVariantCaps === 'small-caps' ? ' checked' : ''}>Small caps</label>
    </div></fieldset>
    <label>Preview</label><div class="preview" id="fd-prev">${esc((r0 && r0.toString().trim().slice(0, 40)) || font)}</div>`;
    const r = await FW.dialog({
      title: 'Font', width: 470, body, restoreFocus: false,
      onInit: (el) => {
        const q = (s) => el.querySelector(s);
        const upd = () => {
          const p = q('#fd-prev'); const sv = q('#fd-style').value;
          p.style.fontFamily = `'${q('#fd-font').value}'`; p.style.fontSize = (parseFloat(q('#fd-size').value) || 11) + 'pt';
          p.style.fontWeight = /Bold/.test(sv) ? 'bold' : 'normal'; p.style.fontStyle = /Italic/.test(sv) ? 'italic' : 'normal';
          p.style.color = q('#fd-color').value; p.style.textDecoration = [q('#fd-u').value !== 'none' ? 'underline' : '', q('#fd-strike').checked ? 'line-through' : ''].join(' ') || 'none';
          p.style.textTransform = q('#fd-caps').checked ? 'uppercase' : 'none'; p.style.fontVariant = q('#fd-small').checked ? 'small-caps' : 'normal';
        };
        const bindList = (lb, inp) => q(lb).addEventListener('click', (e) => { const d = e.target.closest('[data-v]'); if (!d) return; q(lb).querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); d.classList.add('sel'); q(inp).value = d.dataset.v; upd(); });
        bindList('#fd-fonts', '#fd-font'); bindList('#fd-styles', '#fd-style'); bindList('#fd-sizes', '#fd-size');
        q('#fd-font').addEventListener('input', () => { const v = q('#fd-font').value.toLowerCase(); const m = Array.from(q('#fd-fonts').children).find(d => d.dataset.v.toLowerCase().startsWith(v)); if (m) m.scrollIntoView({ block: 'nearest' }); upd(); });
        el.querySelectorAll('input,select').forEach(i => i.addEventListener('input', upd));
        el.querySelectorAll('input[type=checkbox]').forEach(i => i.addEventListener('change', upd));
        const s = q('#fd-fonts .sel'); if (s) s.scrollIntoView({ block: 'center' });
        upd();
      },
    });
    editor.focus();
    if (saved) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(saved); }
    if (r.value !== 'ok') return;
    const q = (s) => r.el.querySelector(s);
    FW.mutate(() => {
      const f = q('#fd-font').value.trim(); if (f && f !== font) FW.exec('fontName', f, true);
      const sz = parseFloat(q('#fd-size').value); if (sz && sz !== size) { FW.setPendingFontSize(sz); FW.exec('fontSize', 7, false); FW.normalize(); }
      const sv = q('#fd-style').value;
      if (/Bold/.test(sv) !== document.queryCommandState('bold')) FW.exec('bold');
      if (/Italic/.test(sv) !== document.queryCommandState('italic')) FW.exec('italic');
      if ((q('#fd-u').value !== 'none') !== document.queryCommandState('underline')) FW.exec('underline');
      if (q('#fd-strike').checked !== document.queryCommandState('strikeThrough')) FW.exec('strikeThrough');
      if (q('#fd-sup').checked !== document.queryCommandState('superscript')) FW.exec('superscript');
      if (q('#fd-sub').checked !== document.queryCommandState('subscript')) FW.exec('subscript');
      const c = q('#fd-color').value.slice(1).toUpperCase(); if (c !== color) FW.exec('foreColor', '#' + c, true);
      const caps = q('#fd-caps').checked, small = q('#fd-small').checked;
      if (caps !== (cs.textTransform === 'uppercase') || small !== (cs.fontVariantCaps === 'small-caps')) {
        const rr = FW.range();
        if (rr && !rr.collapsed) {
          const span = document.createElement('span');
          span.style.textTransform = caps ? 'uppercase' : 'none';
          span.style.fontVariant = small ? 'small-caps' : 'normal';
          span.appendChild(rr.extractContents()); rr.insertNode(span);
          const nr = document.createRange(); nr.selectNodeContents(span); const s = window.getSelection(); s.removeAllRanges(); s.addRange(nr);
        }
      }
    });
  };

  FW.paragraphDialog = async () => {
    FW.restoreSelection();
    const b = FW.currentBlock();
    if (!b) return;
    const cs = getComputedStyle(b);
    const L = (v) => FW.fmtLen(parseFloat(v) || 0);
    const fi = parseFloat(cs.textIndent) || 0;
    let lh = b.style.lineHeight || '';
    const defLh = { Normal: '1.15', NoSpacing: '1', Title: '1' }[FW.styleOfBlock(b)] || '1.15';
    if (!lh) lh = defLh;
    if (lh === 'normal') lh = '1';                                   // Word "Single"
    const lhm = b.dataset.lh ? b.dataset.lh.split('|') : null;      // Word multiple kept from the file
    if (lhm && b.style.lineHeight === lhm[1]) lh = String(+lhm[0]);
    const isExact = /pt|px/.test(lh);
    const lineSel = isExact ? 'exact' : ({ '1': 'single', '1.5': '1.5', '2': 'double' }[lh] || 'multiple');
    const isR = cs.direction === 'rtl';
    const align = (b.style.textAlign || cs.textAlign).replace('start', isR ? 'right' : 'left').replace('end', isR ? 'left' : 'right');
    const r = await FW.dialog({
      title: 'Paragraph', width: 440,
      body: `<fieldset><legend>General</legend><div class="grid2"><span>Alignment:</span><select id="pd-align"><option value="left">Left</option><option value="center">Centered</option><option value="right">Right</option><option value="justify">Justified</option></select><span>Direction:</span><select id="pd-dir"><option value="ltr">Left-to-right</option><option value="rtl"${isR ? ' selected' : ''}>Right-to-left</option></select></div></fieldset>
        <fieldset><legend>Indentation</legend><div class="grid4"><span>Left:</span><input type="text" id="pd-left" value="${L(b.style.marginLeft ? cs.marginLeft : 0)}"><span>Special:</span><select id="pd-special"><option value="none">(none)</option><option value="first"${fi > 0 ? ' selected' : ''}>First line</option><option value="hanging"${fi < 0 ? ' selected' : ''}>Hanging</option></select><span>Right:</span><input type="text" id="pd-right" value="${L(b.style.marginRight ? cs.marginRight : 0)}"><span>By:</span><input type="text" id="pd-by" value="${L(Math.abs(fi))}"></div></fieldset>
        <fieldset><legend>Spacing</legend><div class="grid4"><span>Before:</span><input type="number" step="6" min="0" id="pd-before" value="${Math.round((parseFloat(cs.marginTop) || 0) * 0.75)}"><span>Line spacing:</span><select id="pd-line"><option value="single">Single</option><option value="1.15">1.15</option><option value="1.5">1.5 lines</option><option value="double">Double</option><option value="multiple">Multiple</option><option value="exact">Exactly</option></select><span>After:</span><input type="number" step="6" min="0" id="pd-after" value="${Math.round((parseFloat(cs.marginBottom) || 0) * 0.75)}"><span>At:</span><input type="number" step="0.05" min="0" id="pd-at" value="${isExact ? Math.round(parseFloat(cs.lineHeight) * 0.75) : parseFloat(lh)}"></div><div class="hint" style="margin-top:4px">Before/After in points; "At" is a multiple (or points when Exactly).</div></fieldset>`,
      onInit: (el) => { el.querySelector('#pd-align').value = ['left', 'center', 'right', 'justify'].includes(align) ? align : 'left'; el.querySelector('#pd-line').value = lineSel === 'multiple' && lh === '1.15' ? '1.15' : lineSel; },
    });
    if (r.value !== 'ok') return;
    const q = (s) => r.el.querySelector(s);
    const wantRtl = q('#pd-dir').value === 'rtl';
    if (wantRtl !== isR) FW.setDirection(wantRtl ? 'rtl' : 'ltr');
    FW.mutate(() => FW.selectedBlocks().forEach(bl => {
      const a = q('#pd-align').value; bl.style.textAlign = a === (FW.isRTL(bl) ? 'right' : 'left') ? '' : a;
      const len = (id) => Math.max(0, FW.parseLen(q(id).value) || 0) * 0.75;   // points
      const L = len('#pd-left'), R = len('#pd-right'), by = len('#pd-by'), sp = q('#pd-special').value;
      if (bl.tagName !== 'LI') bl.style.marginLeft = L ? L.toFixed(1) + 'pt' : '';
      bl.style.marginRight = R ? R.toFixed(1) + 'pt' : '';
      bl.style.textIndent = sp === 'none' || !by ? '' : (sp === 'hanging' ? -by : by).toFixed(1) + 'pt';
      bl.style.marginTop = (parseFloat(q('#pd-before').value) || 0) + 'pt';
      bl.style.marginBottom = (parseFloat(q('#pd-after').value) || 0) + 'pt';
      const ls = q('#pd-line').value, at = parseFloat(q('#pd-at').value) || 1;
      bl.style.lineHeight = ls === 'single' ? '1' : ls === '1.15' ? '1.15' : ls === '1.5' ? '1.5' : ls === 'double' ? '2' : ls === 'exact' ? at + 'pt' : String(at);
      delete bl.dataset.lh;
    }));
  };

  FW.pageSetupDialog = async (tab = 'margins') => {
    const pg = FW.page;
    const toIn = (v) => FW.fmtLen(v);
    const landscape = pg.width > pg.height;
    const r = await FW.dialog({
      title: 'Page Setup', width: 420,
      body: `<div class="tabs"><button data-t="margins">Margins</button><button data-t="paper">Paper</button><button data-t="layout">Layout</button></div>
      <div data-p="margins"><fieldset><legend>Margins</legend><div class="grid4"><span>Top:</span><input type="text" id="ps-t" value="${toIn(pg.margins.top)}"><span>Bottom:</span><input type="text" id="ps-b" value="${toIn(pg.margins.bottom)}"><span>Left:</span><input type="text" id="ps-l" value="${toIn(pg.margins.left)}"><span>Right:</span><input type="text" id="ps-r" value="${toIn(pg.margins.right)}"></div></fieldset>
      <fieldset><legend>Orientation</legend><label class="chkrow"><input type="radio" name="ps-o" id="ps-port"${landscape ? '' : ' checked'}>Portrait</label><label class="chkrow"><input type="radio" name="ps-o" id="ps-land"${landscape ? ' checked' : ''}>Landscape</label></fieldset></div>
      <div data-p="paper" hidden><fieldset><legend>Paper size</legend><select id="ps-size" style="width:100%">${FW.PAGE_SIZES.map((s, i) => `<option value="${i}">${esc(s.name)} (${s.label})</option>`).join('')}<option value="custom">Custom size</option></select><div class="grid4" style="margin-top:8px"><span>Width:</span><input type="text" id="ps-w" value="${toIn(Math.min(pg.width, pg.height))}"><span>Height:</span><input type="text" id="ps-h" value="${toIn(Math.max(pg.width, pg.height))}"></div></fieldset></div>
      <div data-p="layout" hidden><fieldset><legend>Page</legend><button class="btn" id="ps-borders">Borders...</button></fieldset></div>`,
      onInit: (el) => {
        const setTab = (t) => { el.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.t === t)); el.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t); };
        el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => setTab(b.dataset.t));
        setTab(tab);
        const w = Math.min(pg.width, pg.height) / IN, h = Math.max(pg.width, pg.height) / IN;
        const idx = FW.PAGE_SIZES.findIndex(s => Math.abs(s.w - w) < 0.02 && Math.abs(s.h - h) < 0.02);
        el.querySelector('#ps-size').value = idx >= 0 ? idx : 'custom';
        el.querySelector('#ps-size').onchange = (e) => { const s = FW.PAGE_SIZES[+e.target.value]; if (s) { el.querySelector('#ps-w').value = FW.fmtLen(s.w * IN); el.querySelector('#ps-h').value = FW.fmtLen(s.h * IN); } };
        el.querySelector('#ps-borders').onclick = () => FW.bordersDialog('page');
      },
    });
    if (r.value !== 'ok') return;
    const q = (s) => FW.parseLen(r.el.querySelector(s).value) / IN;   // inches
    FW.capture('cmd');
    const land = r.el.querySelector('#ps-land').checked;
    const W = Math.max(1, q('#ps-w') || 8.5), H = Math.max(1, q('#ps-h') || 11);
    FW.page.width = (land ? Math.max(W, H) : Math.min(W, H)) * IN;
    FW.page.height = (land ? Math.min(W, H) : Math.max(W, H)) * IN;
    const clampM = (v) => Math.max(0, Math.min(4, isNaN(v) ? 1 : v)) * IN;
    FW.page.margins = { top: clampM(q('#ps-t')), bottom: clampM(q('#ps-b')), left: clampM(q('#ps-l')), right: clampM(q('#ps-r')) };
    FW.applyPageSetup(); FW.markDirty();
  };

  FW.zoomDialog = async () => {
    const z = Math.round(FW.view.zoom * 100);
    const r = await FW.dialog({
      title: 'Zoom', width: 360,
      body: `<fieldset><legend>Zoom to</legend><div class="grid2" style="grid-template-columns:1fr 1fr">
        <label class="chkrow"><input type="radio" name="zm" value="200">200%</label><label class="chkrow"><input type="radio" name="zm" value="pagewidth">Page width</label>
        <label class="chkrow"><input type="radio" name="zm" value="100">100%</label><label class="chkrow"><input type="radio" name="zm" value="textwidth">Text width</label>
        <label class="chkrow"><input type="radio" name="zm" value="75">75%</label><label class="chkrow"><input type="radio" name="zm" value="wholepage">Whole page</label>
        </div><div class="grid2" style="margin-top:8px"><span>Percent:</span><input type="number" id="zm-p" min="10" max="500" value="${z}" style="width:80px"></div></fieldset>`,
      onInit: (el) => {
        el.querySelectorAll('input[name=zm]').forEach(i => { if (+i.value === z) i.checked = true; i.onchange = () => { if (/^\d+$/.test(i.value)) el.querySelector('#zm-p').value = i.value; }; });
      },
    });
    if (r.value !== 'ok') return;
    const sel = r.el.querySelector('input[name=zm]:checked');
    if (sel && sel.value === 'pagewidth') FW.zoomPageWidth();
    else if (sel && sel.value === 'textwidth') FW.zoomTextWidth();
    else if (sel && sel.value === 'wholepage') FW.zoomOnePage();
    else FW.setZoom((parseInt(r.el.querySelector('#zm-p').value, 10) || 100) / 100);
  };
  FW.zoomPageWidth = () => FW.setZoom((workspace.clientWidth - 40) / FW.page.width);
  FW.zoomTextWidth = () => FW.setZoom((workspace.clientWidth - 40) / (FW.page.width - FW.page.margins.left - FW.page.margins.right));
  FW.zoomOnePage = () => FW.setZoom(Math.min((workspace.clientHeight - 40) / FW.page.height, (workspace.clientWidth - 40) / FW.page.width));
  FW.zoomTwoPages = () => FW.setZoom(Math.min((workspace.clientHeight - 40) / (FW.page.height * 2 + FW.view.gap), (workspace.clientWidth - 40) / FW.page.width));

  // Header / footer editor: keeps tables, pictures, borders and page-number fields
  FW.headerFooterDialog = async (kind) => {
    const pg = FW.page;
    const part = pg[kind] || { text: '', align: 'center' };
    const startHTML = part.html || (part.text ? `<p style="text-align:${part.align || 'center'}">${esc(part.text)}</p>` : '<p><br></p>');
    const tw = pg.width - pg.margins.left - pg.margins.right;
    const body = document.createElement('div');
    body.innerHTML = `<div class="hf-toolbar">
        <button data-x="bold" title="Bold"><b>B</b></button><button data-x="italic" title="Italic"><i>I</i></button><button data-x="underline" title="Underline"><u>U</u></button>
        <button data-x="justifyLeft" title="Align Text Left">⯇</button><button data-x="justifyCenter" title="Center">≡</button><button data-x="justifyRight" title="Align Text Right">⯈</button>
        <button data-dir="rtl" title="Right-to-Left Text Direction">¶←</button><button data-dir="ltr" title="Left-to-Right Text Direction">→¶</button>
        <button data-field="PAGE">Page Number</button><button data-field="NUMPAGES">Number of Pages</button><button data-pic="1">Picture...</button>
      </div>
      <div id="hf-editor" class="hf-rich" contenteditable="true" data-notr style="width:${tw}px">${startHTML}</div>
      <div class="grid2" style="margin-top:8px;align-items:center"><span>${kind === 'header' ? 'Header from Top' : 'Footer from Bottom'}:</span><span><input type="text" id="hf-dist" value="${FW.fmtLen(FW.hfDist(kind))}" style="width:80px"></span>
        <span>Move right:</span><span><input type="text" id="hf-dx" value="${FW.fmtLen(0)}" style="width:80px"> <span class="hint">(negative = left)</span></span>
        <span>Position:</span><span class="hf-nudge"><button class="btn" data-n="0,-1" title="Up">▲</button><button class="btn" data-n="0,1" title="Down">▼</button><button class="btn" data-n="-1,0" title="Left">◀</button><button class="btn" data-n="1,0" title="Right">▶</button></span></div>`;
    const r = await FW.dialog({
      title: kind === 'header' ? 'Header' : 'Footer', width: Math.min(window.innerWidth - 40, tw + 70), body, restoreFocus: false,
      buttons: [{ label: kind === 'header' ? 'Remove Header' : 'Remove Footer', value: 'remove', left: true }, { label: 'OK', value: 'ok', default: true }, { label: 'Cancel', value: 'cancel', cancel: true }],
      onInit: (el) => {
        const ed = el.querySelector('#hf-editor');
        el.querySelectorAll('.hf-toolbar button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
        el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { ed.focus(); document.execCommand(b.dataset.x); });
        el.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => {
          const sel = window.getSelection(); if (!sel.rangeCount) return;
          let n = sel.anchorNode; n = n.nodeType === 1 ? n : n.parentElement;
          const blk = n.closest('p,h1,h2,h3,h4,li,td'); if (blk && ed.contains(blk)) { if (b.dataset.dir === 'rtl') blk.setAttribute('dir', 'rtl'); else blk.setAttribute('dir', 'ltr'); }
        });
        el.querySelectorAll('[data-field]').forEach(b => b.onclick = () => { ed.focus(); document.execCommand('insertHTML', false, `<span class="fw-field" data-field="${b.dataset.field}" contenteditable="false">1</span>&#8203;`); });
        el.querySelector('[data-pic]').onclick = async () => { const url = await host.imageDialog(); if (!url) return; ed.focus(); document.execCommand('insertHTML', false, `<img src="${url}" style="max-width:100%;max-height:150px">`); };
        el.querySelectorAll('.hf-nudge [data-n]').forEach(b => b.onclick = (ev) => {
          const [nx, ny] = b.dataset.n.split(',').map(Number), step = (ev.shiftKey ? 6 : 1) * 4 / 3;
          if (ny) { const f = el.querySelector('#hf-dist'), v = FW.parseLen(f.value); f.value = FW.fmtLen(Math.max(0, (isNaN(v) ? FW.hfDist(kind) : v) + (kind === 'header' ? ny : -ny) * step)); }
          if (nx) { const f = el.querySelector('#hf-dx'), v = FW.parseLen(f.value); f.value = FW.fmtLen((isNaN(v) ? 0 : v) + nx * step); }
        });
        setTimeout(() => { ed.focus(); const rr = document.createRange(); rr.selectNodeContents(ed); rr.collapse(false); const sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rr); }, 0);
      },
    });
    editor.focus();
    if (r.value === 'cancel') return;
    FW.capture('cmd');
    if (r.value === 'remove') pg[kind] = { text: '', align: 'center' };
    else {
      const ed = r.el.querySelector('#hf-editor');
      ed.querySelectorAll('img').forEach(i => { if (!i.getAttribute('width') && i.naturalWidth) { const w = Math.min(i.width || i.naturalWidth, tw); i.setAttribute('width', Math.round(w)); i.setAttribute('height', Math.round(w * i.naturalHeight / i.naturalWidth)); i.style.maxWidth = ''; i.style.maxHeight = ''; } });
      const html = ed.innerHTML.replace(/​/g, '');
      const text = ed.innerText.replace(/\s+/g, ' ').trim();
      const plain = !ed.querySelector('table,img,hr,[style*=border],b,i,u,span[style],.fw-field') && ed.querySelectorAll('p,div').length <= 1;
      const al = (ed.querySelector('p,div') || {}).style?.textAlign || part.align || 'center';
      pg[kind] = plain ? { text, align: /center|right|left/.test(al) ? al : 'center' } : { text, align: part.align || 'center', html };
      const d = FW.parseLen(r.el.querySelector('#hf-dist').value);
      if (!isNaN(d)) pg[kind === 'header' ? 'headerDist' : 'footerDist'] = Math.round(Math.max(0, Math.min(5 * FW.IN, d)));
      const mx = FW.parseLen(r.el.querySelector('#hf-dx').value);
      if (!isNaN(mx) && Math.abs(mx) > 0.2) FW.moveHF(kind, mx, 0, { noCapture: true });
    }
    FW.applyPageSetup(); FW.markDirty();
  };
  // ======================================================== MOVING THE HEADER / FOOTER
  // Up/down changes "Header from Top" / "Footer from Bottom" (w:header / w:footer); left/right shifts the
  // paragraphs' indents and the pictures anchored in it — all saved in the .docx exactly as Word stores them.
  const lenPx = (v) => { const m = String(v || '').match(/^(-?[\d.]+)(px|pt|in|cm|mm)?$/); if (!m) return 0; return parseFloat(m[1]) * ({ px: 1, pt: 4 / 3, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 }[m[2] || 'px']); };
  const ptStr = (px) => Math.abs(px) < 0.05 ? '' : +(px * 0.75).toFixed(2) + 'pt';
  FW.hfHasContent = (kind) => { const p = FW.page[kind]; return !!(p && (p.html || p.text)) || (FW.page.floatPics || []).some(x => (x.part || 'header') === kind); };
  FW.moveHF = (kind, dx, dy, opts = {}) => {
    const pg = FW.page, part = pg[kind] || (pg[kind] = { text: '', align: 'center' });
    if (!dx && !dy) return;
    if (!opts.noCapture) FW.capture('cmd');
    // a plain one-line header is drawn at a fixed place: turn it into a rich header so it can move freely
    if (part.text && !part.html) part.html = `<p style="text-align:${part.align || 'center'}">${esc(part.text)}</p>`;
    // pictures anchored in the header/footer move with it
    for (const p of pg.floatPics || []) {
      if ((p.part || 'header') !== kind) continue;
      const { x, y } = FW.floatPicPos(p);
      p.h_ = { from: 'page', off: Math.round(x + dx) };
      p.v_ = { from: 'page', off: Math.round(y + dy) };
    }
    if (dy) {
      if (kind === 'header') pg.headerDist = Math.max(0, Math.round(FW.hfDist('header') + dy));
      else pg.footerDist = Math.max(0, Math.round(FW.hfDist('footer') - dy));
    }
    if (dx && (part.html || part.text)) {
      if (!part.html) part.html = `<p style="text-align:${part.align || 'center'}">${esc(part.text)}</p>`;
      const d = document.createElement('div'); d.innerHTML = part.html;
      for (const el of d.children) {
        const st = el.style;
        if (st.position === 'absolute') { st.left = Math.round(lenPx(st.left) + dx) + 'px'; continue; }
        if (st.marginLeft === 'auto' || st.marginRight === 'auto') { st.marginLeft = ptStr(lenPx(st.marginLeft === 'auto' ? 0 : st.marginLeft) + dx); st.marginRight = st.marginRight === 'auto' ? '' : st.marginRight; continue; }
        st.marginLeft = ptStr(lenPx(st.marginLeft) + dx);
        st.marginRight = ptStr(lenPx(st.marginRight) - dx);
        if (!el.getAttribute('style')) el.removeAttribute('style');
      }
      part.html = d.innerHTML;
    }
    FW.applyPageSetup(); FW.markDirty();
  };
  // ---- on the page: hover shows the header's frame, drag moves it, a click selects it for the arrow keys
  const hfTag = document.createElement('div'); hfTag.className = 'hf-tag'; hfTag.hidden = true; hfTag.setAttribute('data-notr', '');
  document.getElementById('zoom-inner').appendChild(hfTag);
  let hfSel = null;                       // 'header' | 'footer' while selected
  const hfBoxes = (kind) => $$(`#sheets .hf[data-hf=${kind}], #sheets .hf-pic`).filter(e => e.matches(`[data-hf=${kind}]`) || false);
  const hfRectAt = (e) => {
    if (FW.view.mode !== 'print') return null;
    const z = FW.view.zoom, s = FW.page.height + FW.view.gap, zr = document.getElementById('zoom-inner').getBoundingClientRect();
    const x = (e.clientX - zr.left) / z, y = (e.clientY - zr.top) / z;
    const pageI = Math.floor(y / s), inPage = y - pageI * s;
    if (pageI < 0 || inPage > FW.page.height) return null;
    const em = FW.effMargins();
    const kind = inPage < em.top - 2 ? 'header' : inPage > FW.page.height - em.bottom + 2 ? 'footer' : null;
    if (!kind || !FW.hfHasContent(kind)) return null;
    const sheet = $$('#sheets .sheet')[pageI];
    if (!sheet) return null;
    // the box around everything the header/footer shows on this page
    const items = $$(`.hf[data-hf=${kind}]`, sheet).concat($$('.hf', sheet).filter(h => !h.dataset.hf && (kind === 'header' ? lenPx(h.style.top) < FW.page.height / 2 : true) && h.textContent.trim() && (kind === 'footer' ? h.style.bottom : !h.style.bottom)));
    const sr = sheet.getBoundingClientRect();
    let r = null;
    for (const b of items.flatMap(it => [it.getBoundingClientRect(), ...Array.from(it.children, c => c.getBoundingClientRect())])) { if (!b.width && !b.height) continue; r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom }; }
    const pics = (FW.page.floatPics || []).filter(p => (p.part || 'header') === kind);
    for (const p of pics) { const q = FW.floatPicPos(p); const b = { left: sr.left + q.x * z, top: sr.top + q.y * z, right: sr.left + (q.x + p.w) * z, bottom: sr.top + (q.y + p.h) * z }; r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom }; }
    if (!r) return null;
    const pad = 3;
    const hit = e.clientX >= r.l - pad && e.clientX <= r.r + pad && e.clientY >= r.t - pad && e.clientY <= r.b + pad;
    return { kind, pageI, sheet, r, hit, zr, z };
  };
  const showTag = (info, sel) => {
    if (!info) { hfTag.hidden = true; return; }
    const { r, zr, z } = info;
    hfTag.hidden = false;
    hfTag.classList.toggle('sel', !!sel);
    hfTag.style.left = (r.l - zr.left) / z - 3 + 'px'; hfTag.style.top = (r.t - zr.top) / z - 3 + 'px';
    hfTag.style.width = (r.r - r.l) / z + 6 + 'px'; hfTag.style.height = (r.b - r.t) / z + 6 + 'px';
    hfTag.innerHTML = `<span class="hf-tag-lbl">${esc(FW.t(info.kind === 'header' ? 'Header' : 'Footer'))} — ${esc(FW.t(sel ? 'arrow keys move it' : 'drag to move'))}</span>`;
    hfTag._info = info;
  };
  const refreshSel = () => {
    if (!hfSel) return;
    const s = $$('#sheets .sheet')[hfTag._info ? hfTag._info.pageI : 0];
    if (!s) return;
    const r = s.getBoundingClientRect();
    const fake = { clientX: r.left + 1, clientY: hfSel === 'header' ? r.top + 2 : r.bottom - 2 };
    const info = hfRectAt(fake); if (info) showTag(info, true); else { hfSel = null; showTag(null); }
  };
  editor.addEventListener('mousemove', (e) => {
    if (e.buttons || hfSel) return;
    const info = hfRectAt(e);
    if (info && info.hit) { editor.style.cursor = 'move'; showTag(info, false); }
    else { if (editor.style.cursor === 'move') editor.style.cursor = ''; if (!hfSel) showTag(null); }
  });
  editor.addEventListener('mouseleave', () => { if (!hfSel) showTag(null); if (editor.style.cursor === 'move') editor.style.cursor = ''; });
  editor.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.detail > 1) return;
    const info = hfRectAt(e);
    if (!info || !info.hit) { if (hfSel) { hfSel = null; showTag(null); } return; }
    e.preventDefault();
    const kind = info.kind, z = info.z, x0 = e.clientX, y0 = e.clientY;
    let moved = false, dx = 0, dy = 0;
    const els = $$(`#sheets .hf[data-hf=${kind}], #sheets .hf:not([data-hf])`).filter(h => kind === 'footer' ? !!h.style.bottom : !h.style.bottom).concat($$('#sheets .hf-pic'));
    const mm = (ev) => {
      dx = (ev.clientX - x0) / z; dy = (ev.clientY - y0) / z;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      if (!moved && Math.hypot(dx, dy) * z < 3) return;
      moved = true;
      els.forEach(h => { h.style.transform = `translate(${dx}px,${dy}px)`; });
      hfTag.style.transform = `translate(${dx}px,${dy}px)`;
      FW.status && FW.status(`${FW.t(kind === 'header' ? 'Header' : 'Footer')}: ${FW.fmtLen(Math.abs(dx))} ${FW.t(dx < 0 ? 'left' : 'right')}, ${FW.fmtLen(Math.abs(dy))} ${FW.t(dy < 0 ? 'up' : 'down')}`);
    };
    const mu = () => {
      document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu);
      els.forEach(h => { h.style.transform = ''; }); hfTag.style.transform = '';
      if (moved) { FW.moveHF(kind, Math.round(dx), Math.round(dy)); hfSel = kind; setTimeout(refreshSel, 30); }
      else { hfSel = kind; showTag(info, true); }
    };
    document.addEventListener('mousemove', mm); document.addEventListener('mouseup', mu);
  });
  document.addEventListener('keydown', (e) => {
    if (!hfSel || FW.dialogOpen()) return;
    if (e.key === 'Escape') { hfSel = null; showTag(null); e.preventDefault(); return; }
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!k) { if (!['Shift', 'Control', 'Alt'].includes(e.key)) { hfSel = null; showTag(null); } return; }
    e.preventDefault(); e.stopPropagation();
    const step = (e.ctrlKey ? 0.25 : e.shiftKey ? 6 : 1) * 4 / 3;     // 1 pt, Shift = 6 pt, Ctrl = ¼ pt
    FW.moveHF(hfSel, k[0] * step, k[1] * step);
    setTimeout(refreshSel, 20);
  }, true);
  document.addEventListener('mousedown', (e) => { if (hfSel && !editor.contains(e.target) && !hfTag.contains(e.target)) { hfSel = null; showTag(null); } });

  // double-click the header or footer area of a page to edit it (as in Word)
  editor.addEventListener('dblclick', (e) => {
    if (FW.view.mode !== 'print' || e.target.closest('.fw-textbox')) return;
    const z = FW.view.zoom, s = FW.page.height + FW.view.gap;
    const y = (e.clientY - editor.getBoundingClientRect().top) / z;
    const inPage = y - Math.floor(y / s) * s;
    const em = FW.effMargins();
    if (inPage < em.top - 2) { e.preventDefault(); FW.headerFooterDialog('header'); }
    else if (inPage > FW.page.height - em.bottom + 2 && inPage < FW.page.height) { e.preventDefault(); FW.headerFooterDialog('footer'); }
  });
  FW.setPageNumbers = (where, align, format) => {
    FW.capture('cmd');
    if (!where) FW.page.pageNumbers.enabled = false;
    else FW.page.pageNumbers = { enabled: true, where, align, format: format || FW.page.pageNumbers.format || 'n' };
    FW.applyPageSetup(); FW.markDirty();
  };
  FW.setWatermark = (t) => { FW.capture('cmd'); FW.page.watermark = t || ''; FW.applyPageSetup(); FW.markDirty(); };

  FW.insertTableDialog = async () => {
    const r = await FW.dialog({ title: 'Insert Table', width: 300, body: `<fieldset><legend>Table size</legend><div class="grid2"><span>Number of columns:</span><input type="number" id="it-c" min="1" max="63" value="5" style="width:70px"><span>Number of rows:</span><input type="number" id="it-r" min="1" max="200" value="2" style="width:70px"></div></fieldset><label class="chkrow"><input type="checkbox" id="it-b" checked>Show borders</label>` });
    if (r.value !== 'ok') return;
    FW.insertTable(parseInt(r.el.querySelector('#it-r').value, 10), parseInt(r.el.querySelector('#it-c').value, 10));
    if (!r.el.querySelector('#it-b').checked) { const t = FW.closest('table'); if (t) t.classList.add('fw-noborder'); }
  };

  const SYMBOL_SETS = {
    'Common': '€£¥¢©®™±≠≤≥÷×∞µ°§¶†‡•…–—‘’“”«»¿¡¼½¾¹²³',
    'Greek': 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψω',
    'Math': '∀∂∃∅∇∈∉∋∏∑−∓∗√∛∝∞∠∧∨∩∪∫∬∮∴∵∼≅≈≡≢≪≫⊂⊃⊆⊇⊕⊗⊥⋅⌈⌉⌊⌋',
    'Arrows': '←↑→↓↔↕↖↗↘↙⇐⇑⇒⇓⇔⇕➔➜➝➞➡⬅⬆⬇',
    'Currency': '$€£¥¢₹₽₩₪₫₱₦₴₸₺₿¤',
    'Shapes': '■□▢▣▪▫▬▲△▶▷▼▽◀◁◆◇○◎●◐◑★☆♠♣♥♦✓✔✗✘☐☑☒',
    'Latin': 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿŒœŠšŸŽž',
    'Arabic': 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي٠١٢٣٤٥٦٧٨٩،؛؟',
    'Misc': '☺☻☼☀☁☂☃☎☏☛☞♀♂♪♫♯♭✉✍✎✂✈⌘⌚⌛',
  };
  FW.symbolDialog = async () => {
    let chosen = null;
    const r = await FW.dialog({
      title: 'Symbol', width: 420,
      body: `<div class="grid2"><span>Subset:</span><select id="sy-set">${Object.keys(SYMBOL_SETS).map(k => `<option>${k}</option>`).join('')}</select></div><div class="sym-grid" id="sy-grid" style="border:1px solid #abadb3;background:#fff;margin-top:8px;max-height:230px;overflow:auto"></div><div class="grid2" style="margin-top:6px"><span>Character code:</span><span id="sy-code">—</span></div>`,
      buttons: [{ label: 'Insert', value: 'ok', default: true }, { label: 'Close', value: 'cancel', cancel: true }],
      onInit: (el) => {
        const grid = el.querySelector('#sy-grid');
        const fill = () => { grid.innerHTML = Array.from(SYMBOL_SETS[el.querySelector('#sy-set').value]).map(c => `<button data-c="${esc(c)}">${esc(c)}</button>`).join(''); };
        el.querySelector('#sy-set').onchange = fill; fill();
        grid.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; grid.querySelectorAll('button').forEach(x => x.style.background = ''); b.style.background = '#cce4ff'; chosen = b.dataset.c; el.querySelector('#sy-code').textContent = 'U+' + chosen.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'); });
        grid.addEventListener('dblclick', (e) => { const b = e.target.closest('[data-c]'); if (b) { FW.insertSymbol(b.dataset.c); } });
      },
    });
    if (r.value === 'ok' && chosen) FW.insertSymbol(chosen);
  };

  FW.switchLanguage = (l) => {
    const wasPristine = FW.isPristine();
    FW.settings.lang = l;
    FW.setLanguage(l);
    if (!FW.doc.path && /^(Document|مستند)\d+$/.test(FW.doc.name)) { FW.doc.name = FW.newDocName(); FW.updateTitle(); }
    if (wasPristine) FW.setContent(FW.defaultParagraphHTML());
    host.setSettings(FW.settings);
    FW.updateRibbonState();
  };
  FW.applySpell = () => {
    const on = !!FW.settings.spellcheck && !FW.doc.hideSpelling;
    editor.spellcheck = on;
    host.spellEnabled(on);
    $('#sb-spell').style.opacity = FW.settings.spellcheck ? '1' : '.4';
    $('#sb-spell').title = FW.settings.spellcheck ? 'Spelling: checking as you type' : 'Spelling: off';
    if (FW.ArSpell) FW.ArSpell.refresh();
  };

  // ======================================================== VIEW toggles
  FW.toggleMarks = () => { FW.view.marks = !FW.view.marks; editor.classList.toggle('marks', FW.view.marks); $('#marks-btn').classList.toggle('checked', FW.view.marks); FW.paginate(); };
  FW.toggleRuler = (on) => { FW.view.ruler = on; document.body.classList.toggle('hide-ruler', !on); $('#chk-ruler').checked = on; FW.layoutZoom(); FW.drawRuler(); };
  FW.toggleNav = (on) => { FW.view.nav = on === undefined ? !FW.view.nav : on; $('#navpane').hidden = !FW.view.nav; $('#chk-nav').checked = FW.view.nav; if (FW.view.nav) FW.refreshNav(); else FW.clearHighlights(); requestAnimationFrame(() => { FW.layoutZoom(); FW.drawRuler(); }); };
  FW.toggleGridlines = (on) => { FW.view.gridlines = on; document.body.classList.toggle('show-gridlines', on); };
  FW.toggleRibbon = () => { document.body.classList.toggle('ribbon-collapsed'); document.body.classList.remove('ribbon-peek'); requestAnimationFrame(() => FW.layoutZoom()); };

  FW.fullScreenReading = (on) => {
    if (on) {
      document.body.classList.add('fullscreen-reading');
      editor.contentEditable = 'false';
      const bar = document.createElement('div'); bar.id = 'fsr-bar';
      bar.innerHTML = `<span>Reading Mode — ${esc(FW.doc.name)}</span><span><button id="fsr-zoomin">A+</button> <button id="fsr-zoomout">A−</button> <button id="fsr-close">Close</button></span>`;
      document.body.appendChild(bar);
      bar.querySelector('#fsr-close').onclick = () => FW.fullScreenReading(false);
      bar.querySelector('#fsr-zoomin').onclick = () => FW.setZoom(FW.view.zoom + 0.1);
      bar.querySelector('#fsr-zoomout').onclick = () => FW.setZoom(FW.view.zoom - 0.1);
      host.setFullScreen(true);
      FW._fsrPrevZoom = FW.view.zoom;
      setTimeout(() => FW.zoomPageWidth(), 300);
      workspace.style.paddingTop = '30px';
    } else {
      document.body.classList.remove('fullscreen-reading');
      editor.contentEditable = 'true';
      const bar = $('#fsr-bar'); if (bar) bar.remove();
      workspace.style.paddingTop = '';
      host.setFullScreen(false);
      if (FW._fsrPrevZoom) setTimeout(() => FW.setZoom(FW._fsrPrevZoom), 300);
    }
  };

  // ======================================================== COMMANDS
  const C = FW.commands = {
    backstage: () => FW.backstageOpen() ? FW.closeBackstage() : FW.openBackstage('info'),
    save: () => FW.save(), saveAs: () => FW.saveAs(), open: () => FW.open(), new: () => FW.newDocument('blank'),
    closeDoc: () => FW.closeDocument(), options: () => FW.optionsDialog(), exit: () => host.exitApp(),
    help: () => FW.openBackstage('help'),
    quickPrint: () => FW.print(), print: () => FW.openBackstage('print'),
    undo: () => FW.undo(), redo: () => FW.redo(),
    toggleRibbon: () => FW.toggleRibbon(),
    paste: () => FW.paste(FW.settings.pasteOther || 'keep'), cut: () => { FW.restoreSelection(); FW.capture('cmd'); document.execCommand('cut'); FW.afterChange(); }, copy: () => { FW.restoreSelection(); document.execCommand('copy'); },
    formatPainter: () => FW.startPainter(false),
    growFont: () => FW.growFont(1), shrinkFont: () => FW.growFont(-1), clearFormat: () => FW.clearFormatting(),
    bold: () => FW.toggleInline('bold'), italic: () => FW.toggleInline('italic'), underline: () => FW.toggleInline('underline'),
    strikeThrough: () => FW.toggleInline('strikeThrough'),
    subscript: () => FW.toggleInline('subscript'), superscript: () => FW.toggleInline('superscript'),
    highlight: () => FW.setHighlight(FW.lastHighlight || 'FFFF00'), fontColor: () => FW.setColor(FW.lastFontColor || 'C00000'),
    bullets: () => FW.list('ul'), numbering: () => FW.list('ol'),
    outdent: () => FW.indent(-1), indent: () => FW.indent(1), sort: () => FW.sortParagraphs(), showMarks: () => FW.toggleMarks(),
    alignLeft: () => FW.setAlign('left'), alignCenter: () => FW.setAlign('center'), alignRight: () => FW.setAlign('right'), justify: () => FW.setAlign('justify'),
    shading: () => FW.setShading(FW.lastShading || 'FDE9D9'), borderBottom: () => FW.setBorder('bottom'),
    fontDialog: () => FW.fontDialog(), paragraphDialog: () => FW.paragraphDialog(),
    galleryUp: () => scrollGallery(-1), galleryDown: () => scrollGallery(1),
    find: () => FW.openFind(), replace: () => FW.findDialog('replace'), goto: () => FW.findDialog('goto'),
    coverPage: () => FW.coverPage(), blankPage: () => FW.blankPage(), pageBreak: () => FW.pageBreak(),
    picture: () => FW.insertPicture(), hyperlink: () => FW.hyperlinkDialog(),
    dateTime: () => FW.insertDateTime(), horizontalLine: () => FW.horizontalLine(), textBox: () => FW.textBox(),
    pageSetupDialog: () => FW.pageSetupDialog(), pageBorders: () => FW.bordersDialog('page'),
    dirLTR: () => FW.setDirection('ltr'), dirRTL: () => FW.setDirection('rtl'),
    drawTextBox: () => FW.drawTextbox(), tbDelete: () => FW.deleteTextbox(), tbShadow: () => FW.tbShadow(),
    tbFillLast: () => FW.tbFill(FW.lastTbFill || 'DBE5F1'), tbOutlineLast: () => FW.tbOutline(FW.lastTbLine || '4F81BD'),
    tbForward: () => FW.tbOrder('forward'), tbBackward: () => FW.tbOrder('backward'),
    spelling: () => FW.spellingDialog(), wordCount: () => FW.wordCountDialog(),
    thesaurus: () => { const r = FW.range(); const w = (r && r.toString().trim()) || ''; if (!w) { FW.status('Select a word to look up.'); return; } window.open('https://www.merriam-webster.com/dictionary/' + encodeURIComponent(w.split(/\s+/)[0])); },
    newComment: () => FW.newComment(), deleteComment: () => FW.deleteComment(), nextComment: () => FW.nextComment(), readAloud: () => FW.readAloud(),
    viewPrint: () => FW.setView('print'), viewWeb: () => FW.setView('web'), viewDraft: () => FW.setView('draft'), viewFull: () => FW.fullScreenReading(true),
    zoomDialog: () => FW.zoomDialog(), zoom100: () => FW.setZoom(1), onePage: () => FW.zoomOnePage(), twoPages: () => FW.zoomTwoPages(), pageWidth: () => FW.zoomPageWidth(),
    zoomIn: () => FW.setZoom(Math.round(FW.view.zoom * 10 + 1) / 10), zoomOut: () => FW.setZoom(Math.round(FW.view.zoom * 10 - 1) / 10),
    toggleNav: () => FW.toggleNav(false),
    selectTable: () => { const t = FW.closest('table'); if (t) { const r = document.createRange(); r.selectNode(t); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } },
    rowAbove: () => FW.tableOp('rowAbove'), rowBelow: () => FW.tableOp('rowBelow'), colLeft: () => FW.tableOp('colLeft'), colRight: () => FW.tableOp('colRight'),
    mergeCells: () => FW.mergeCells(), splitCell: () => FW.splitCell(), cellShading: () => FW.cellShading(FW.lastCellShading || 'DBE5F1'),
    distributeCols: () => FW.distributeCols(), autofitWindow: () => FW.autofitWindow(),
  };
  FW.run = (cmd, ev) => { const fn = C[cmd]; if (fn) { FW.closeMenus(); fn(ev); } else console.warn('Unknown command', cmd); };

  // ======================================================== MENUS
  const styleItem = (s) => ({ label: s.name, key: s.key, action: () => FW.applyStyle(s.id), html: `<span class="gsample" data-style="${s.id}">${esc(s.name)}</span>` });
  const M = FW.menus = {
    qatMenu: () => {
      const list = FW.settings.qatList || [];
      const toggle = (k) => { const l = (FW.settings.qatList || []).slice(); const i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else l.push(k); FW.settings.qatList = l; FW.applyQat(); host.setSettings(FW.settings); };
      return [{ header: 'Customize Quick Buttons' },
        ...[['new', 'New'], ['open', 'Open'], ['save', 'Save'], ['quickPrint', 'Quick Print'], ['print', 'Print Preview and Print'], ['spelling', 'Spelling & Grammar'], ['undo', 'Undo'], ['redo', 'Redo'], ['table', 'Draw Table']]
          .filter(([k]) => FW.commands[k]).map(([k, l]) => ({ label: l, checked: list.includes(k), action: () => toggle(k) })),
        { label: 'More Commands...', action: () => FW.optionsDialog('qat') },
        { label: FW.settings.qatBelow ? 'Show Above the Ribbon' : 'Show Below the Ribbon', action: () => { FW.settings.qatBelow = !FW.settings.qatBelow; FW.applyQat(); host.setSettings(FW.settings); } },
        { sep: true }, { label: document.body.classList.contains('ribbon-collapsed') ? 'Expand the Ribbon' : 'Minimize the Ribbon', action: () => FW.toggleRibbon() }];
    },
    pasteMenu: () => [{ header: 'Paste Options:' },
      { label: 'Keep Source Formatting (K)', icon: 'paste', action: () => FW.paste('keep') },
      { label: 'Merge Formatting (M)', icon: 'formatPainter', action: () => FW.paste('merge') },
      { label: 'Keep Text Only (T)', icon: 'draft', action: () => FW.paste('text') }],
    fontMenu: () => {
      FW.loadSystemFonts();
      const it = (f) => ({ label: f, style: `font-family:'${f.replace(/'/g, '')}';font-size:14px`, className: 'font-item', action: () => FW.setFontName(f) });
      return [{ header: 'Theme Fonts' }, { label: 'Cambria (Headings)', style: "font-family:Cambria;font-size:14px", className: 'font-item', action: () => FW.setFontName('Cambria') }, { label: 'Calibri (Body)', style: "font-family:Calibri;font-size:14px", className: 'font-item', action: () => FW.setFontName('Calibri') },
        ...(FW.recentFonts.length ? [{ header: 'Recently Used Fonts' }, ...FW.recentFonts.map(it)] : []),
        { header: 'Arabic Fonts' }, ...FW.ARABIC_FONTS.slice(0, 8).map(f => ({ ...it(f), html: `<span style="font-family:'${f}'">${esc(f)}</span> <span style="font-family:'${f}';color:#555;margin-inline-start:8px">أبجد هوز</span>` })),
        { header: 'All Fonts' }, ...FW.fonts.map(it)];
    },
    sizeMenu: () => FW.SIZES.map(s => ({ label: String(s), className: 'size-item', checked: FW.currentFontSize() === s, action: () => FW.setFontSize(s) })),
    caseMenu: () => [['sentence', 'Sentence case.'], ['lower', 'lowercase'], ['upper', 'UPPERCASE'], ['title', 'Capitalize Each Word'], ['swap', 'tOGGLE cASE']].map(([m, l]) => ({ label: l, action: () => FW.changeCase(m) })),
    underlineMenu: () => [{ label: 'Underline', icon: 'underline', action: () => FW.toggleInline('underline') }, { label: 'Double underline (as underline)', action: () => FW.toggleInline('underline') }, { sep: true }, { label: 'Underline Color...', element: () => FW.palette({ onPick: (h) => FW.mutate(() => { const r = FW.range(); if (r && !r.collapsed) { const sp = document.createElement('span'); sp.style.textDecoration = 'underline'; sp.style.textDecorationColor = '#' + (h || '000000'); sp.appendChild(r.extractContents()); r.insertNode(sp); } }), more: false }) }],
    highlightMenu: () => [{ element: () => FW.palette({ highlight: true, none: 'No Color', onPick: (h) => FW.setHighlight(h) }) }],
    fontColorMenu: () => [{ element: () => FW.palette({ autoLabel: 'Automatic', autoValue: '000000', onPick: (h) => FW.setColor(h) }) }],
    shadingMenu: () => [{ element: () => FW.palette({ none: 'No Color', onPick: (h) => FW.setShading(h) }) }],
    cellShadingMenu: () => [{ element: () => FW.palette({ none: 'No Color', onPick: (h) => FW.cellShading(h) }) }],
    pageColorMenu: () => [{ element: () => FW.palette({ none: 'No Color', onPick: (h) => { FW.capture('cmd'); FW.page.pageColor = h || 'FFFFFF'; FW.applyPageSetup(); FW.markDirty(); } }) }],
    langMenu: () => [{ header: 'Display Language' }, { label: 'English', checked: FW.lang() === 'en', action: () => FW.switchLanguage('en') }, { label: 'العربية', className: 'notr-item', checked: FW.lang() === 'ar', action: () => FW.switchLanguage('ar') }, { sep: true },
      { label: 'Right-to-Left Text Direction', icon: 'rtlPara', action: () => FW.setDirection('rtl') }, { label: 'Left-to-Right Text Direction', icon: 'ltrPara', action: () => FW.setDirection('ltr') }],
    textboxMenu: () => [{ header: 'Built-In' }, ...Object.entries(FW.TEXTBOX_PRESETS).map(([k, p]) => ({ label: p.name, icon: k === 'rtl' ? 'rtlPara' : k === 'shadow' ? 'tbShadow' : 'textBox', action: () => FW.insertTextbox(k) })), { sep: true }, { label: 'Draw Text Box', icon: 'drawBox', action: () => FW.drawTextbox() }],
    tbFillMenu: () => [{ element: () => FW.palette({ none: 'No Fill', onPick: (h) => { if (h) FW.lastTbFill = h; FW.tbFill(h); } }) }],
    tbOutlineMenu: () => [{ element: () => FW.palette({ none: 'No Outline', onPick: (h) => { if (h) FW.lastTbLine = h; FW.tbOutline(h); } }) }, { sep: true },
      { label: 'Weight', sub: () => [0.25, 0.5, 0.75, 1, 1.5, 2.25, 3, 4.5, 6].map(w => ({ label: w + ' pt', action: () => FW.tbWeight(w) })) },
      { label: 'Dashes', sub: () => [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted'], ['double', 'Double']].map(([c, l]) => ({ label: l, action: () => FW.tbDash(c) })) }],
    tbAlignMenu: () => [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']].map(([v, l]) => ({ label: l, checked: (FW.selTB && (FW.selTB.dataset.valign || 'top')) === v, action: () => FW.tbVAlign(v) })),
    tbWrapMenu: () => FW.wrapMenuItems(),
    tbFwdMenu: () => [{ label: 'Bring Forward', icon: 'bringFwd', action: () => FW.tbOrder('forward') }, { label: 'Bring to Front', icon: 'bringFwd', action: () => FW.tbOrder('front') }],
    tbBackMenu: () => [{ label: 'Send Backward', icon: 'sendBack', action: () => FW.tbOrder('backward') }, { label: 'Send to Back', icon: 'sendBack', action: () => FW.tbOrder('back') }],
    tbPositionMenu: () => [{ header: 'With Text Wrapping' }, { element: () => {
      const d = document.createElement('div'); d.className = 'pos-grid';
      const names = { tl: 'Top Left', tc: 'Top Center', tr: 'Top Right', ml: 'Middle Left', mc: 'Middle Center', mr: 'Middle Right', bl: 'Bottom Left', bc: 'Bottom Center', br: 'Bottom Right' };
      d.innerHTML = Object.keys(names).map(k => `<button data-pos="${k}" title="${names[k]}"><i style="${k[1] === 'l' ? 'left:4px' : k[1] === 'c' ? 'left:14px' : 'right:4px'};${k[0] === 't' ? 'top:5px' : k[0] === 'm' ? 'top:19px' : 'bottom:5px'}"></i></button>`).join('');
      d.addEventListener('mousedown', e => e.preventDefault());
      d.addEventListener('click', (e) => { const b = e.target.closest('[data-pos]'); if (b) { FW.closeMenus(); FW.tbPosition(b.dataset.pos); } });
      return d;
    } }],
    bordersMenu: () => [['bottom', 'Bottom Border'], ['top', 'Top Border'], ['left', 'Left Border'], ['right', 'Right Border'], ['none', 'No Border'], ['all', 'Outside Borders']].map(([k, l]) => ({ label: l, icon: 'borders', action: () => FW.setBorder(k) })).concat([{ sep: true }, { label: 'Horizontal Line', icon: 'hrLine', action: () => FW.horizontalLine() }, { sep: true }, { label: 'Borders and Shading...', icon: 'pageBorders', action: () => FW.bordersDialog('borders') }]),
    bulletMenu: () => [{ header: 'Bullet Library' }, ...[['disc', '●  Filled circle'], ['circle', '○  Hollow circle'], ['square', '■  Square'], ['none', 'None']].map(([t, l]) => ({ label: l, action: () => t === 'none' ? (FW.closest('ul') && FW.list('ul')) : FW.list('ul', t) }))],
    numberMenu: () => [{ header: 'Numbering Library' }, ...[['decimal', '1. 2. 3.'], ['lower-alpha', 'a. b. c.'], ['upper-alpha', 'A. B. C.'], ['lower-roman', 'i. ii. iii.'], ['upper-roman', 'I. II. III.'], ['none', 'None']].map(([t, l]) => ({ label: l, action: () => t === 'none' ? (FW.closest('ol') && FW.list('ol')) : FW.list('ol', t) })), { header: 'Arabic numbering' }, ...[['arabic-indic', '١. ٢. ٣.'], ['fw-abjad', 'أ. ب. ج. د. (أبجد هوز)'], ['fw-arabic-alpha', 'أ. ب. ت. ث. (ألفبائي)']].map(([t, l]) => ({ label: l, action: () => FW.list('ol', t) })), { sep: true }, { label: 'Set Numbering Value...', action: async () => { const ol = FW.closest('ol'); if (!ol) return; const v = await FW.prompt('Start new list at:', ol.getAttribute('start') || '1', 'Set Numbering Value'); if (v) FW.mutate(() => ol.setAttribute('start', parseInt(v, 10) || 1)); } }],
    multilevelMenu: () => [{ header: 'List Library' }, { label: '1. › a. › i.  (Numbered outline)', action: () => FW.list('ol', 'decimal') }, { label: '● › ○ › ■  (Bulleted outline)', action: () => FW.list('ul', 'disc') }, { sep: true }, { label: 'Increase List Level (Tab)', icon: 'indent', action: () => FW.indent(1) }, { label: 'Decrease List Level (Shift+Tab)', icon: 'outdent', action: () => FW.indent(-1) }],
    spacingMenu: () => {
      const b = FW.currentBlock(); const cur = b ? (b.style.lineHeight || '1.15') : '1.15';
      return ['1.0', '1.15', '1.5', '2.0', '2.5', '3.0'].map(v => ({ label: v, checked: parseFloat(cur) === parseFloat(v), action: () => FW.setLineSpacing(String(parseFloat(v))) })).concat([{ sep: true }, { label: 'Line Spacing Options...', action: () => FW.paragraphDialog() }, { sep: true }, { label: 'Add Space Before Paragraph', action: () => FW.setSpacing('before', 12) }, { label: 'Remove Space Before Paragraph', action: () => FW.setSpacing('before', 0) }, { label: 'Add Space After Paragraph', action: () => FW.setSpacing('after', 10) }, { label: 'Remove Space After Paragraph', action: () => FW.setSpacing('after', 0) }]);
    },
    stylesMenu: () => [{ header: 'Styles' }, ...FW.STYLES.map(styleItem), { sep: true }, { label: 'Clear Formatting', icon: 'clearFormat', action: () => FW.clearFormatting() }],
    findMenu: () => [{ label: 'Find', icon: 'find', key: 'Ctrl+F', action: () => FW.openFind() }, { label: 'Advanced Find...', action: () => FW.findDialog('find') }, { label: 'Go To...', key: 'Ctrl+G', action: () => FW.findDialog('goto') }],
    selectMenu: () => [{ label: 'Select All', icon: 'select', key: 'Ctrl+A', action: () => { editor.focus(); document.execCommand('selectAll'); } }, { label: 'Select Objects (pictures)', action: () => { const img = editor.querySelector('img'); if (img) FW.selectImage(img); } }],
    tableMenu: () => [{ element: tableGrid }, { sep: true }, { label: 'Insert Table...', icon: 'table', action: () => FW.insertTableDialog() }],
    headerMenu: () => [{ header: 'Header' }, { label: 'Edit Header...', icon: 'header', action: () => FW.headerFooterDialog('header') }, { label: 'Title as Header', action: () => { FW.capture('cmd'); FW.page.header = { text: FW.doc.title || FW.doc.name.replace(/\.[^.]+$/, ''), align: 'center' }; FW.applyPageSetup(); FW.markDirty(); } }, { sep: true }, { label: 'Remove Header', icon: 'close', disabled: !FW.page.header.text && !FW.page.header.html, action: () => { FW.capture('cmd'); FW.page.header = { text: '', align: 'center' }; FW.applyPageSetup(); FW.markDirty(); } }],
    footerMenu: () => [{ header: 'Footer' }, { label: 'Edit Footer...', icon: 'footer', action: () => FW.headerFooterDialog('footer') }, { sep: true }, { label: 'Remove Footer', icon: 'close', disabled: !FW.page.footer.text && !FW.page.footer.html, action: () => { FW.capture('cmd'); FW.page.footer = { text: '', align: 'center' }; FW.applyPageSetup(); FW.markDirty(); } }],
    pageNumberMenu: () => {
      const pn = FW.page.pageNumbers;
      const pos = (where, label) => ({ label, sub: () => ['left', 'center', 'right'].map(a => ({ label: `Plain Number ${a === 'left' ? '1' : a === 'center' ? '2' : '3'} (${a})`, checked: pn.enabled && pn.where === where && pn.align === a, action: () => FW.setPageNumbers(where, a) })) });
      return [pos('header', 'Top of Page'), pos('footer', 'Bottom of Page'), { sep: true },
        { label: 'Western digits (1, 2, 3)', checked: pn.digits !== 'hindi', action: () => { FW.capture('cmd'); FW.page.pageNumbers.digits = 'western'; FW.applyPageSetup(); FW.markDirty(); } },
        { label: 'Arabic-Indic digits (١، ٢، ٣)', checked: pn.digits === 'hindi', action: () => { FW.capture('cmd'); FW.page.pageNumbers.digits = 'hindi'; if (!pn.enabled) FW.page.pageNumbers = { ...FW.page.pageNumbers, enabled: true, where: 'footer', align: 'center' }; FW.applyPageSetup(); FW.markDirty(); } }, { sep: true }, { label: 'Format: 1, 2, 3', checked: pn.format !== 'xofy', action: () => FW.setPageNumbers(pn.where || 'footer', pn.align || 'center', 'n') }, { label: 'Format: Page X of Y', checked: pn.format === 'xofy', action: () => FW.setPageNumbers(pn.where || 'footer', pn.align || 'center', 'xofy') }, { sep: true }, { label: 'Remove Page Numbers', icon: 'close', disabled: !pn.enabled, action: () => FW.setPageNumbers(null) }];
    },
    symbolMenu: () => [{ element: () => { const d = document.createElement('div'); d.className = 'sym-grid'; d.innerHTML = FW.recentSymbols.map(c => `<button data-c="${esc(c)}">${esc(c)}</button>`).join(''); d.addEventListener('mousedown', e => e.preventDefault()); d.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { FW.closeMenus(); FW.insertSymbol(b.dataset.c); } }); return d; } }, { sep: true }, { label: 'More Symbols...', icon: 'symbol', action: () => FW.symbolDialog() }],
    marginsMenu: () => FW.MARGIN_PRESETS.map(p => ({ big: true, icon: 'margins', html: `<b>${esc(p.name)}</b><small>${esc(p.desc)}</small>`, action: () => FW.setMargins(p.m) })).concat([{ sep: true }, { label: 'Custom Margins...', action: () => FW.pageSetupDialog('margins') }]),
    orientationMenu: () => [{ label: 'Portrait', icon: 'onePage', checked: FW.page.width <= FW.page.height, action: () => FW.setOrientation(false) }, { label: 'Landscape', icon: 'orientation', checked: FW.page.width > FW.page.height, action: () => FW.setOrientation(true) }],
    sizeMenuPage: () => FW.PAGE_SIZES.map(s => ({ big: true, icon: 'size', html: `<b>${esc(s.name)}</b><small>${esc(s.label)}</small>`, checked: Math.abs(Math.min(FW.page.width, FW.page.height) - s.w * IN) < 2 && Math.abs(Math.max(FW.page.width, FW.page.height) - s.h * IN) < 2, action: () => FW.setPaperSize(s.w, s.h) })).concat([{ sep: true }, { label: 'More Paper Sizes...', action: () => FW.pageSetupDialog('paper') }]),
    watermarkMenu: () => ['CONFIDENTIAL', 'DO NOT COPY', 'DRAFT', 'SAMPLE', 'URGENT', 'ASAP', 'سري', 'مسودة', 'عاجل', 'نموذج'].map(t => ({ label: t, checked: FW.page.watermark === t, action: () => FW.setWatermark(t) })).concat([{ sep: true }, { label: 'Custom Watermark...', action: async () => { const t = await FW.prompt('Watermark text:', FW.page.watermark || '', 'Printed Watermark'); if (t !== null) FW.setWatermark(t.trim()); } }, { label: 'Remove Watermark', icon: 'close', disabled: !FW.page.watermark && !(FW.page.floatPics || []).some(p => p.washout || p.wrap === 'behind'), action: () => { FW.capture('cmd'); FW.page.floatPics = (FW.page.floatPics || []).filter(p => !(p.washout || p.wrap === 'behind')); FW.page.watermark = ''; FW.applyPageSetup(); FW.markDirty(); } }]),
    deleteTblMenu: () => [{ label: 'Delete Cells', action: () => FW.tableOp('deleteCell') }, { label: 'Delete Columns', icon: 'insertCol', action: () => FW.tableOp('deleteCol') }, { label: 'Delete Rows', icon: 'insertRow', action: () => FW.tableOp('deleteRow') }, { label: 'Delete Table', icon: 'deleteTable', action: () => FW.tableOp('deleteTable') }],
  };
  function tableGrid() {
    const box = document.createElement('div');
    box.className = 'table-grid';
    box.innerHTML = '<div class="tg-title">Insert Table</div><div class="cells">' + Array.from({ length: 80 }, (_, i) => `<div class="c" data-r="${Math.floor(i / 10)}" data-c="${i % 10}"></div>`).join('') + '</div>';
    const title = box.querySelector('.tg-title');
    box.addEventListener('mousedown', e => e.preventDefault());
    box.addEventListener('mouseover', (e) => {
      const c = e.target.closest('.c'); if (!c) return;
      const R = +c.dataset.r, Cc = +c.dataset.c;
      box.querySelectorAll('.c').forEach(x => x.classList.toggle('on', +x.dataset.r <= R && +x.dataset.c <= Cc));
      title.textContent = `${Cc + 1}x${R + 1} Table`;
    });
    box.addEventListener('click', (e) => { const c = e.target.closest('.c'); if (!c) return; FW.closeMenus(); FW.insertTable(+c.dataset.r + 1, +c.dataset.c + 1); });
    return box;
  }

  // ======================================================== RIBBON WIRING
  // keep editor selection when clicking ribbon controls
  $$('#ribbon, #qat, #tabstrip, #statusbar').forEach(area => area.addEventListener('mousedown', (e) => {
    if (e.target.closest('input,select,textarea,label')) return;
    e.preventDefault();
  }));
  document.addEventListener('click', (e) => {
    const m = e.target.closest('[data-menu]');
    if (m && !m.closest('.menu')) {
      const name = m.dataset.menu;
      if (FW.menuOpen() && $('.menu-open') === m) { FW.closeMenus(); return; }
      const builder = M[name];
      if (builder) { FW.restoreSelectionSoft(); FW.openMenu(m.closest('.combo') || m.closest('.split-sm') || m, builder()); }
      return;
    }
    const c = e.target.closest('[data-cmd]');
    if (c && !c.closest('.menu') && !c.disabled) {
      if (c.dataset.cmd === 'formatPainter' && e.detail === 2) { FW.stopPainter(); FW.startPainter(true); return; }
      FW.run(c.dataset.cmd, e);
    }
  });
  FW.restoreSelectionSoft = () => { if (!FW.range() && FW.lastRange && !FW.backstageOpen()) FW.restoreSelection(); };

  // tabs
  const activateTab = FW.activateTab = (name) => {
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    $$('.panel').forEach(p => p.classList.toggle('active', p.dataset.panel === name));
    if (name === 'layout' && FW.updateRibbonState) FW.updateRibbonState();
  };
  $$('.tab').forEach(t => {
    t.addEventListener('click', () => {
      FW.closeBackstage();
      const collapsed = document.body.classList.contains('ribbon-collapsed');
      if (collapsed) {
        const same = t.classList.contains('active') && document.body.classList.contains('ribbon-peek');
        document.body.classList.toggle('ribbon-peek', !same);
      }
      activateTab(t.dataset.tab);
    });
    t.addEventListener('dblclick', () => FW.toggleRibbon());
  });
  workspace.addEventListener('mousedown', () => document.body.classList.remove('ribbon-peek'));
  // mouse wheel over tabs switches tabs (Office behaviour)
  $('#tabstrip').addEventListener('wheel', (e) => {
    const tabs = $$('.tab').filter(t => !t.hidden);
    const i = tabs.findIndex(t => t.classList.contains('active'));
    const n = tabs[Math.max(0, Math.min(tabs.length - 1, i + (e.deltaY > 0 ? 1 : -1)))];
    if (n) activateTab(n.dataset.tab);
  }, { passive: true });

  // combos
  const fontInput = $('#font-name'), sizeInput = $('#font-size');
  fontInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); FW.restoreSelection(); FW.setFontName(fontInput.value.trim()); editor.focus(); } if (e.key === 'Escape') { FW.restoreSelection(); } });
  sizeInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const v = parseFloat(sizeInput.value); FW.restoreSelection(); if (v > 0) FW.setFontSize(v); editor.focus(); } if (e.key === 'Escape') FW.restoreSelection(); });
  [fontInput, sizeInput].forEach(i => i.addEventListener('focus', () => i.select()));

  // spinners on Page Layout
  const SPIN = {
    indLeft: { len: true, get: (cs) => parseFloat(cs.marginLeft) || 0, set: (px) => FW.setIndentPt('left', Math.max(0, px) * 0.75) },
    indRight: { len: true, get: (cs) => parseFloat(cs.marginRight) || 0, set: (px) => FW.setIndentPt('right', Math.max(0, px) * 0.75) },
    spBefore: { unit: ' pt', step: 6, get: (cs) => (parseFloat(cs.marginTop) || 0) * 0.75, set: (v) => FW.setSpacing('before', Math.max(0, v)) },
    spAfter: { unit: ' pt', step: 6, get: (cs) => (parseFloat(cs.marginBottom) || 0) * 0.75, set: (v) => FW.setSpacing('after', Math.max(0, v)) },
  };
  FW.spinText = (spec, cs) => spec.len ? FW.fmtLen(spec.get(cs)) : (Math.round(spec.get(cs) * 100) / 100) + spec.unit;
  $$('[data-spin]').forEach(inp => {
    const spec = SPIN[inp.dataset.spin];
    const read = () => spec.len ? (FW.parseLen(inp.value) || 0) : (parseFloat(inp.value) || 0);
    const commit = (v) => { FW.restoreSelection(); spec.set(spec.len ? v : Math.round(v * 100) / 100); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(read()); editor.focus(); } });
    inp.parentElement.querySelectorAll('[data-spinstep]').forEach(b => b.addEventListener('click', () => {
      if (spec.len) { const u = FW.unit(); const v = Math.max(0, FW.toUnit(read()) + u.step * +b.dataset.spinstep); inp.value = +v.toFixed(u.dec) + FW.unitSuffix(); commit(v * u.px); return; }
      const v = (parseFloat(inp.value) || 0) + spec.step * +b.dataset.spinstep; inp.value = (Math.round(Math.max(0, v) * 100) / 100) + spec.unit; commit(Math.max(0, v));
    }));
  });

  // text box size spinners (Format tab)
  $$('[data-tbspin]').forEach(inp => {
    const commit = () => { const v = FW.parseLen(inp.value) / IN; if (v > 0) FW.tbSize(inp.dataset.tbspin === 'w' ? v : null, inp.dataset.tbspin === 'h' ? v : null); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
    inp.addEventListener('change', commit);
    inp.parentElement.querySelectorAll('[data-tbstep]').forEach(b => b.addEventListener('click', () => { const u = FW.unit(); const v = Math.max(u.step, FW.toUnit(FW.parseLen(inp.value) || 0) + u.step * +b.dataset.tbstep); inp.value = +v.toFixed(u.dec) + FW.unitSuffix(); commit(); }));
  });
  // checkboxes
  $('#chk-ruler').addEventListener('change', (e) => FW.toggleRuler(e.target.checked));
  $('#chk-grid').addEventListener('change', (e) => FW.toggleGridlines(e.target.checked));
  $('#chk-nav').addEventListener('change', (e) => FW.toggleNav(e.target.checked));
  $('#chk-tblborders').addEventListener('change', (e) => FW.toggleTableBorders(e.target.checked));

  // quick buttons
  FW.updateUndoButtons = () => {
    $('#qat [data-cmd=undo]').disabled = !FW.history.undo.length;
    $('#qat [data-cmd=redo]').disabled = !FW.history.redo.length;
  };

  // style gallery
  const gallery = $('#style-gallery');
  gallery.innerHTML = FW.STYLES.map(s => `<button class="gtile" data-style="${s.id}" title="${esc(s.name)}"><span class="sample gsample" data-style="${s.id}">${esc(s.name)}</span></button>`).join('');
  const SAMPLE_CSS = {
    Normal: 'font:11pt Calibri,Carlito,sans-serif', NoSpacing: 'font:11pt Calibri,Carlito,sans-serif', Heading1: 'font:bold 14pt Cambria,Caladea,serif;color:#365F91',
    Heading2: 'font:bold 13pt Cambria,Caladea,serif;color:#4F81BD', Heading3: 'font:bold 11pt Cambria,Caladea,serif;color:#4F81BD', Heading4: 'font:italic bold 11pt Cambria,Caladea,serif;color:#4F81BD',
    Title: 'font:20pt Cambria,Caladea,serif;color:#17365D', Subtitle: 'font:italic 12pt Cambria,Caladea,serif;color:#4F81BD', Quote: 'font:italic 11pt Calibri,Carlito,sans-serif', IntenseQuote: 'font:italic bold 11pt Calibri,Carlito,sans-serif;color:#4F81BD',
  };
  const styleSamples = () => $$('.gsample').forEach(e => { e.setAttribute('style', (e.getAttribute('style') || '') + ';' + SAMPLE_CSS[e.dataset.style]); });
  styleSamples();
  new MutationObserver(() => $$('.menu .gsample:not([data-done])').forEach(e => { e.dataset.done = 1; e.setAttribute('style', SAMPLE_CSS[e.dataset.style] + ';font-size:' + Math.min(16, parseFloat((SAMPLE_CSS[e.dataset.style].match(/(\d+)pt/) || [0, 11])[1]) * 1.2) + 'px'); })).observe($('#menu-layer'), { childList: true, subtree: true });
  gallery.addEventListener('click', (e) => { const t = e.target.closest('[data-style]'); if (t) FW.applyStyle(t.dataset.style); });
  let galleryRow = 0;
  function scrollGallery(d) {
    const per = 5, rows = Math.ceil(FW.STYLES.length / per);
    galleryRow = Math.max(0, Math.min(rows - 1, galleryRow + d));
    $$('.gtile', gallery).forEach((t, i) => t.hidden = Math.floor(i / per) !== galleryRow);
  }
  scrollGallery(0);

  // ======================================================== RIBBON STATE
  let lastTableState = null;
  FW.updateRibbonState = () => {
    const r = FW.range() || FW.lastRange;
    if (!r) return;
    // toggles
    $$('[data-state]').forEach(b => { let on = false; try { on = document.queryCommandState(b.dataset.state); } catch {} b.classList.toggle('checked', on); });
    const blk = FW.currentBlock();
    if (blk) {
      const cs = getComputedStyle(blk);
      const rtlB = cs.direction === 'rtl';
      const a = cs.textAlign === 'start' ? (rtlB ? 'right' : 'left') : cs.textAlign === 'end' ? (rtlB ? 'left' : 'right') : cs.textAlign;
      $$('[data-cmd=dirRTL]').forEach(x => x.classList.toggle('checked', rtlB));
      $$('[data-cmd=dirLTR]').forEach(x => x.classList.toggle('checked', !rtlB));
      [['alignLeft', 'left'], ['alignCenter', 'center'], ['alignRight', 'right'], ['justify', 'justify']].forEach(([c, v]) => { const b = $(`[data-cmd=${c}]`); if (b) b.classList.toggle('checked', a === v); });
      const sid = FW.styleOfBlock(blk);
      $$('.gtile').forEach(t => t.classList.toggle('current', t.dataset.style === sid));
      const idx = FW.STYLES.findIndex(s => s.id === sid);
      if (idx >= 0 && Math.floor(idx / 5) !== galleryRow) { galleryRow = Math.floor(idx / 5); scrollGallery(0); }
      // spinners (Page Layout)
      if ($('[data-panel=layout]').classList.contains('active')) {
        $$('[data-spin]').forEach(inp => { if (document.activeElement === inp) return; inp.value = FW.spinText(SPIN[inp.dataset.spin], cs); });
      }
    }
    // font name & size
    let n = r.startContainer; if (n.nodeType === 3) n = n.parentElement;
    if (n && n !== editor) {
      const cs = getComputedStyle(n);
      if (document.activeElement !== fontInput) fontInput.value = FW.cleanFamily(cs.fontFamily).split(',')[0].replace(/["']/g, '').trim();
      if (document.activeElement !== sizeInput) sizeInput.value = Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2;
    }
    // contextual table tab
    const inTable = !!FW.closest('table');
    if (inTable !== lastTableState) {
      lastTableState = inTable;
      $('.tab.contextual').hidden = !inTable;
      if (!inTable && $('.tab.contextual').classList.contains('active')) activateTab('home');
    }
    if (inTable) { const t = FW.closest('table'); $('#chk-tblborders').checked = !t.classList.contains('fw-noborder'); }
    FW.drawRuler();
    FW.updateCaretPage();
  };
  FW.updateCaretPage = () => {
    const r = FW.range() || FW.lastRange;
    let page = 1;
    if (r && FW.view.mode === 'print') {
      const rects = r.getClientRects(); const rect = rects.length ? rects[0] : (FW.blockOf(r.startContainer) || editor).getBoundingClientRect();
      const top = (rect.top - editor.getBoundingClientRect().top) / FW.view.zoom;
      page = Math.min(FW.pageCount, Math.max(1, Math.floor(top / (FW.page.height + FW.view.gap)) + 1));
    }
    $('#sb-page').textContent = `Page: ${page} of ${FW.pageCount}`;
    if (+$('#sb-page').dataset.page !== page) { $('#sb-page').dataset.page = page; FW.drawVRuler && FW.drawVRuler(); }
    // language of the text at the caret (Word shows it in the status bar)
    if (r) {
      const n = r.startContainer;
      const txt = n.nodeType === 3 ? n.data.slice(Math.max(0, r.startOffset - 12), r.startOffset + 12) : (FW.currentBlock() || {}).textContent || '';
      const isAr = FW.RTL_RE.test(txt) || (!/[A-Za-z]/.test(txt) && FW.currentBlock() && FW.isRTL(FW.currentBlock()));
      const label = isAr ? 'Arabic (Iraq)' : 'English (U.S.)';
      if ($('#sb-lang').dataset.l !== label) { $('#sb-lang').dataset.l = label; $('#sb-lang').textContent = label; }
    }
  };
  document.addEventListener('selectionchange', FW.debounce(() => { if (FW.range()) FW.updateRibbonState(); }, 60));

  // ======================================================== STATUS BAR
  FW.updateStatusSoon = FW.debounce(() => {
    const words = ((editor.innerText || '').match(/[^\s]+/g) || []).length;
    const r = FW.range();
    if (r && !r.collapsed) { const sw = (r.toString().match(/[^\s]+/g) || []).length; $('#sb-words').textContent = `Words: ${sw}/${words.toLocaleString()}`; }
    else $('#sb-words').textContent = `Words: ${words.toLocaleString()}`;
    FW.updateCaretPage();
  }, 250);
  document.addEventListener('selectionchange', () => FW.updateStatusSoon());
  $('#zoom-slider').addEventListener('input', (e) => FW.setZoom(+e.target.value / 100));

  // ======================================================== NAVIGATION PANE
  let npTab = 'headings';
  FW.refreshNav = () => {
    if (!FW.view.nav) return;
    const body = $('#np-body');
    $$('.np-tab').forEach(t => t.classList.toggle('active', t.dataset.np === npTab));
    if (npTab === 'headings') {
      const hs = $$('h1,h2,h3,h4,.Title', editor);
      body.innerHTML = hs.length ? hs.map((h, i) => `<div class="np-item l${h.classList.contains('Title') ? 1 : h.tagName[1]}" data-i="${i}" title="${esc(h.textContent)}">${esc(h.textContent.trim() || '(empty heading)')}</div>`).join('') : '<div class="np-empty">This document does not contain headings.<br><br>To create navigation tabs, apply heading styles to the headings in your document.</div>';
      $$('.np-item', body).forEach(it => it.onclick = () => { const h = hs[+it.dataset.i]; if (!h) return; h.scrollIntoView({ block: 'start' }); workspace.scrollTop -= 20; FW.placeCaret(h, 0); editor.focus({ preventScroll: true }); });
    } else {
      const q = $('#np-search').value;
      if (!q) { body.innerHTML = '<div class="np-empty">Search for text in your document. Type in the box above.</div>'; return; }
      const { idx, matches } = FW.findAll(q, {});
      body.innerHTML = `<div class="np-empty" style="padding:6px 10px">${matches.length} match${matches.length === 1 ? '' : 'es'}</div>` + matches.slice(0, 300).map((m, i) => { const a = Math.max(0, m.start - 40), b = Math.min(idx.text.length, m.end + 40); return `<div class="np-result" data-i="${i}">${esc(idx.text.slice(a, m.start).replace(/\n/g, ' '))}<mark>${esc(m.text)}</mark>${esc(idx.text.slice(m.end, b).replace(/\n/g, ' '))}</div>`; }).join('');
      $$('.np-result', body).forEach(it => it.onclick = () => { const fresh = FW.findAll(q, {}); const m = fresh.matches[+it.dataset.i]; if (!m) return; const range = FW.matchRange(fresh.idx, m); const s = window.getSelection(); editor.focus({ preventScroll: true }); s.removeAllRanges(); s.addRange(range); if (window.CSS && CSS.highlights) CSS.highlights.set('fw-current', new Highlight(range)); FW.scrollToRange(range); });
    }
  };
  $$('.np-tab').forEach(t => t.addEventListener('click', () => { npTab = t.dataset.np; FW.refreshNav(); }));
  const npSearch = $('#np-search');
  npSearch.addEventListener('input', FW.debounce(() => { const q = npSearch.value; const n = FW.highlightMatches(q, {}); if (q) { npTab = 'results'; FW.status(n ? `${n} match(es)` : 'No matches'); } FW.refreshNav(); }, 200));
  npSearch.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const res = FW.findNext(npSearch.value, {}, e.shiftKey); if (!res) FW.status('No matches'); } if (e.key === 'Escape') { npSearch.value = ''; FW.clearHighlights(); FW.refreshNav(); FW.restoreSelection(); } });
  $('#np-search-btn').addEventListener('click', () => FW.findNext(npSearch.value, {}));
  FW.openFind = () => {
    FW.toggleNav(true);
    const r = FW.range();
    if (r && !r.collapsed && r.toString().length < 80) { npSearch.value = r.toString(); npSearch.dispatchEvent(new Event('input')); }
    npSearch.focus(); npSearch.select();
  };
  FW.onDocChanged = FW.debounce(() => { if (FW.view.nav) { if (npTab === 'results' && npSearch.value) FW.highlightMatches(npSearch.value, {}); FW.refreshNav(); } }, 400);

  // ======================================================== EDITOR EVENTS
  editor.addEventListener('beforeinput', (e) => {
    const t = e.inputType;
    if (t === 'historyUndo') { e.preventDefault(); FW.undo(); return; }
    if (t === 'historyRedo') { e.preventDefault(); FW.redo(); return; }
    { const b0 = FW.currentBlock(); FW._dirCandidate = b0 && !b0.textContent.replace(/[\s\u200b]/g, '') ? b0 : null; }
    if (t === 'insertFromPaste' || t === 'insertFromDrop') return; // handled separately
    FW.capture(t.startsWith('insertText') || t === 'insertCompositionText' ? 'type' : t.startsWith('delete') ? 'delete' : 'cmd');
  });
  editor.addEventListener('input', (e) => {
    if (e.inputType === 'insertText' && e.data === ' ') FW.autoLink();
    if (e.inputType === 'insertText' || e.inputType === 'insertCompositionText' || e.inputType === 'insertFromPaste') FW.autoDirection();
    if (e.inputType === 'insertParagraph') {
      FW.autoLink();
      // Word: the paragraph after a heading/title is Normal
      const b = FW.currentBlock();
      if (b && !b.textContent && (/^H[1-6]$/.test(b.tagName) || b.classList.contains('Title') || b.classList.contains('Subtitle'))) {
        const prev = b.previousElementSibling;
        if (prev && prev.textContent) { const p = FW.setBlockStyle(b, 'Normal'); p.removeAttribute('style'); FW.placeCaret(p, 0); }
      }
      // Chrome copies a comment/link span into the new paragraph; drop empty ones
    }
    FW.afterChange();
  });
  editor.addEventListener('paste', (e) => { e.preventDefault(); FW.paste(FW.defaultPasteMode ? FW.defaultPasteMode(e.clipboardData) : 'keep', e.clipboardData); });
  editor.addEventListener('copy', (e) => {
    // mark our clipboard HTML so class-based styles survive a paste back into Noon Writer
    const r = FW.range(); if (!r || r.collapsed) return;
    const div = document.createElement('div'); div.appendChild(r.cloneContents());
    e.clipboardData.setData('text/html', `<meta name="fw" data-fw-internal="1">${FW.stripDigitFonts(div.innerHTML)}`);
    e.clipboardData.setData('text/plain', r.toString());
    e.preventDefault();
  });
  editor.addEventListener('cut', (e) => {
    const r = FW.range(); if (!r || r.collapsed) return;
    const div = document.createElement('div'); div.appendChild(r.cloneContents());
    e.clipboardData.setData('text/html', `<meta name="fw" data-fw-internal="1">${FW.stripDigitFonts(div.innerHTML)}`);
    e.clipboardData.setData('text/plain', r.toString());
    e.preventDefault();
    FW.capture('cmd'); r.deleteContents(); FW.afterChange();
  });
  editor.addEventListener('drop', (e) => {
    const files = Array.from(e.dataTransfer.files || []);
    const img = files.find(f => f.type.startsWith('image/'));
    if (img) {
      e.preventDefault();
      const pos = document.caretRangeFromPoint(e.clientX, e.clientY);
      if (pos) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(pos); }
      const fr = new FileReader(); fr.onload = () => FW.insertImage(fr.result); fr.readAsDataURL(img);
      return;
    }
    const doc = files.find(f => /\.(docx|doc|txt|html?)$/i.test(f.name));
    if (doc && (doc.path || host.registerFile)) { e.preventDefault(); FW.open(doc.path || host.registerFile(doc)); return; }
    FW.capture('cmd');
    setTimeout(() => FW.afterChange(), 0);
  });
  // links: Ctrl+Click to follow
  editor.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || !FW.inEditor(a)) return;
    e.preventDefault();
    if (e.ctrlKey || FW.settings.ctrlClick === false) {
      const href = a.getAttribute('href');
      if (href.startsWith('#')) { const t = editor.querySelector(`[id="${CSS.escape(href.slice(1))}"]`); if (t) t.scrollIntoView({ block: 'center' }); }
      else window.open(href);
    }
  });
  editor.addEventListener('mouseover', (e) => {
    const a = e.target.closest('a[href]'); if (!a) return;
    if (FW.settings.docTooltips === false) { a.removeAttribute('title'); return; }
    a.title = `${a.getAttribute('href')}\n${FW.t(FW.settings.ctrlClick === false ? 'Click to follow link' : 'Ctrl+Click to follow link')}`;
  });

  editor.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      if (FW.closest('td,th')) { FW.tableTab(e.shiftKey); return; }
      if (FW.closest('li')) { FW.indent(e.shiftKey ? -1 : 1); return; }
      if (e.shiftKey) { FW.indent(-1); return; }
      FW.capture('type'); FW.exec('insertText', '\t'); return;
    }
    if ((e.key === 'Backspace' || e.key === 'Delete') && FW.selectedImage) {
      e.preventDefault(); const img = FW.selectedImage; FW.selectImage(null); FW.mutate(() => img.remove()); return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      const r = FW.range();
      if (r && r.collapsed) {
        const b = FW.currentBlock();
        if (b) {
          const atStart = (() => { const t = document.createRange(); t.setStart(b, 0); t.setEnd(r.startContainer, r.startOffset); return !t.toString() && !t.cloneContents().querySelector('img'); })();
          const atEnd = (() => { const t = document.createRange(); t.setStart(r.startContainer, r.startOffset); t.setEnd(b, b.childNodes.length); return !t.toString() && !t.cloneContents().querySelector('img'); })();
          let top = b; while (top.parentElement && top.parentElement !== editor) top = top.parentElement;
          if (e.key === 'Backspace' && atStart && top.previousElementSibling && top.previousElementSibling.tagName === 'HR' && top === b) { e.preventDefault(); FW.mutate(() => top.previousElementSibling.remove()); return; }
          if (e.key === 'Delete' && atEnd && top.nextElementSibling && top.nextElementSibling.tagName === 'HR' && top === b) { e.preventDefault(); FW.mutate(() => top.nextElementSibling.remove()); return; }
          // Backspace at the start of an indented/first-line-indented paragraph removes the indent first (Word)
          if (e.key === 'Backspace' && atStart && b.tagName !== 'LI' && (b.style.textIndent || b.style.marginLeft) ) { e.preventDefault(); FW.mutate(() => { if (b.style.textIndent) b.style.textIndent = ''; else b.style.marginLeft = ''; }); return; }
        }
      }
    }
    if (e.key === 'Escape' && FW.painter) { FW.stopPainter(); }
  });

  // ======================================================== KEYBOARD SHORTCUTS
  document.addEventListener('keydown', (e) => {
    if (FW.dialogOpen()) return;
    const k = e.key, ctrl = e.ctrlKey || e.metaKey, sh = e.shiftKey, alt = e.altKey;
    if (k === 'Escape') {
      if (FW.menuOpen()) { FW.closeMenus(); e.preventDefault(); return; }
      if (FW.backstageOpen()) { FW.closeBackstage(); e.preventDefault(); return; }
      if (document.body.classList.contains('fullscreen-reading')) { FW.fullScreenReading(false); e.preventDefault(); return; }
      if (document.activeElement && document.activeElement.closest('#ribbon,#navpane')) { FW.restoreSelection(); return; }
    }
    if (FW.backstageOpen() && !(ctrl && /^[nosp]$/i.test(k))) return;
    const inField = e.target.matches && e.target.matches('input,select,textarea') && !e.target.closest('#editor');
    const run = (fn) => { e.preventDefault(); e.stopPropagation(); fn(); };
    if (k === 'F1') return run(() => FW.openBackstage('help'));
    if (k === 'F7') return run(() => FW.spellingDialog());
    if (k === 'F12') return run(() => FW.saveAs());
    if (sh && k === 'F3' && !ctrl) return run(() => FW.changeCase('toggle'));
    if (ctrl && k === 'F1') return run(() => FW.toggleRibbon());
    if (!ctrl) return;
    const key = k.length === 1 ? k.toLowerCase() : k;
    if (alt && !sh) {
      if (key === '1') return run(() => FW.applyStyle('Heading1'));
      if (key === '2') return run(() => FW.applyStyle('Heading2'));
      if (key === '3') return run(() => FW.applyStyle('Heading3'));
      return;
    }
    switch (key) {
      case 'n': if (sh) return run(() => FW.applyStyle('Normal')); return run(() => FW.newDocument('blank'));
      case 'o': return run(() => FW.open());
      case 's': return run(() => sh ? FW.saveAs() : FW.save());
      case 'p': return run(() => FW.openBackstage('print'));
      case 'w': return run(() => window.close());
      case 'f1': break;
    }
    if (inField) return;
    switch (key) {
      case 'z': return run(() => FW.undo());
      case 'y': return run(() => FW.redo());
      case 'b': return run(() => FW.toggleInline('bold'));
      case 'i': return run(() => FW.toggleInline('italic'));
      case 'u': return run(() => FW.toggleInline('underline'));
      case 'e': return run(() => FW.setAlign('center'));
      case 'l': return run(() => FW.setAlign('left'));
      case 'r': return run(() => FW.setAlign('right'));
      case 'j': return run(() => FW.setAlign('justify'));
      case '1': return run(() => FW.setLineSpacing('1'));
      case '2': return run(() => FW.setLineSpacing('2'));
      case '5': return run(() => FW.setLineSpacing('1.5'));
      case 'k': return run(() => FW.hyperlinkDialog());
      case 'f': return run(() => FW.openFind());
      case 'h': return run(() => FW.findDialog('replace'));
      case 'g': return run(() => FW.findDialog('goto'));
      case 'd': return run(() => FW.fontDialog());
      case 'm': return run(() => FW.indent(sh ? -1 : 1));
      case 'Enter': return run(() => FW.pageBreak());
      case ' ': return run(() => FW.mutate(() => FW.exec('removeFormat', null, false)));
      case '=': case '+': return run(() => FW.toggleInline(sh || k === '+' ? 'superscript' : 'subscript'));
      case '>': case '.': if (sh || k === '>') return run(() => FW.growFont(1)); break;
      case '<': case ',': if (sh || k === '<') return run(() => FW.growFont(-1)); break;
      case ']': return run(() => FW.setFontSize(FW.currentFontSize() + 1));
      case '[': return run(() => FW.setFontSize(Math.max(1, FW.currentFontSize() - 1)));
      case '*': case '8': if (sh || k === '*') return run(() => FW.toggleMarks()); break;
      case 'c': if (sh) return run(() => FW.startPainter(false)); break;
      case 'v': if (sh && !alt) return run(() => FW.applyFormat(FW.painter ? FW.painter.fmt : FW._copiedFormat)); break;
      case 'a': if (!e.target.closest || !e.target.closest('#editor')) return run(() => { editor.focus(); document.execCommand('selectAll'); }); break;
    }
  }, true);

  let shiftDir = null;
  document.addEventListener('keydown', (e) => {
    if ((e.code === 'ShiftRight' || e.code === 'ShiftLeft') && e.ctrlKey && !e.altKey && !e.metaKey) shiftDir = e.code;
    else shiftDir = null;
  }, true);
  document.addEventListener('keyup', (e) => {
    if (shiftDir && e.code === shiftDir && FW.range() && !FW.dialogOpen()) FW.setDirection(shiftDir === 'ShiftRight' ? 'rtl' : 'ltr');
    shiftDir = null;
  }, true);

  // Ctrl + mouse wheel zoom
  workspace.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    FW.setZoom(Math.round((FW.view.zoom + (e.deltaY < 0 ? 0.1 : -0.1)) * 10) / 10);
  }, { passive: false });
  workspace.addEventListener('scroll', () => { FW.drawRuler(); });
  workspace.addEventListener('mousedown', (e) => {
    // clicking the grey area below/beside the pages puts the caret at the end
    if (e.target === workspace || e.target.id === 'zoom-outer') { e.preventDefault(); const last = FW.lastBlock(); if (last) { FW.placeCaret(last, 0, true); editor.focus({ preventScroll: true }); } }
  });

  // ======================================================== CONTEXT MENU
  let ctxTarget = null;
  document.addEventListener('contextmenu', (e) => { ctxTarget = e.target; if (!FW.inEditor(e.target)) e.preventDefault(); });
  host.on('editor:context-menu', async (p) => {
    if (!ctxTarget || !FW.inEditor(ctxTarget) || FW.dialogOpen()) return;
    // Arabic words are checked by Noon's own Arabic spelling checker
    if (!p.misspelledWord && FW.ArSpell) { try { const a = await FW.ArSpell.atPoint(p.x, p.y); if (a) { p.misspelledWord = a.word; p.suggestions = a.suggestions; p.ar = a; } } catch {} }
    const items = [];
    if (p.misspelledWord) {
      const ar = p.ar;
      if (p.suggestions.length) p.suggestions.slice(0, 6).forEach(s => items.push({ html: `<b${ar ? ' dir="rtl"' : ''}>${esc(s)}</b>`, action: () => { if (ar) { FW.ArSpell.replace(ar, s); return; } FW.capture('cmd'); host.spellReplace(s); setTimeout(() => FW.afterChange(), 50); } }));
      else items.push({ label: '(No Spelling Suggestions)', disabled: true });
      items.push({ label: 'Ignore All', action: () => ar ? FW.ArSpell.ignoreAll(ar.word) : host.spellAdd(p.misspelledWord) }, { label: 'Add to Dictionary', action: () => ar ? FW.ArSpell.addWord(ar.word) : host.spellAdd(p.misspelledWord) }, { sep: true });
    }
    // a picture (inline or floating): Word-style picture menu with Wrap Text
    const picT = FW.wrapTarget && FW.wrapTarget();
    if (picT && picT.pic && !p.misspelledWord) {
      const pimg = picT.kind === 'inline' ? picT.img : picT.tb.querySelector('img');
      const copyPic = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([`<img src="${pimg.getAttribute('src')}" width="${Math.round(pimg.getBoundingClientRect().width / FW.view.zoom)}">`], { type: 'text/html' }) })]); } catch { document.execCommand('copy'); } };
      const delPic = () => { if (picT.kind === 'inline') { const img = picT.img; FW.selectImage(null); FW.mutate(() => img.remove()); } else FW.deleteTextbox(); };
      items.push({ label: 'Cut', icon: 'cut', key: 'Ctrl+X', action: async () => { await copyPic(); delPic(); } });
      items.push({ label: 'Copy', icon: 'copy', key: 'Ctrl+C', action: () => copyPic() });
      items.push({ label: 'Paste Options:', icon: 'paste', sub: M.pasteMenu });
      items.push({ sep: true });
      items.push({ label: 'Wrap Text', icon: 'wrapText', sub: () => FW.wrapMenuItems() });
      if (picT.kind === 'box') items.push({ label: 'Bring to Front', icon: 'bringFwd', sub: M.tbFwdMenu }, { label: 'Send to Back', icon: 'sendBack', sub: M.tbBackMenu });
      items.push({ label: 'Size and Position...', icon: 'layoutOptions', action: () => FW.layoutDialog() });
      if (picT.kind === 'inline') items.push({ label: 'Reset Picture Size', action: () => { const img = picT.img; FW.mutate(() => { img.removeAttribute('width'); img.removeAttribute('height'); }); } });
      items.push({ sep: true });
      items.push({ label: 'Hyperlink...', icon: 'hyperlink', key: 'Ctrl+K', action: () => FW.hyperlinkDialog() });
      items.push({ label: 'New Comment', icon: 'comment', action: () => FW.newComment() });
      FW.openMenu(null, items, { at: { x: p.x, y: p.y } });
      return;
    }
    // mini toolbar
    items.push({ element: () => {
      const d = document.createElement('div'); d.className = 'ctx-mini';
      [['bold', 'bold'], ['italic', 'italic'], ['underline', 'underline'], ['growFont', 'growFont'], ['shrinkFont', 'shrinkFont'], ['highlight', 'highlight'], ['fontColor', 'fontColor'], ['formatPainter', 'formatPainter'], ['bullets', 'bullets'], ['alignCenter', 'alignCenter']].forEach(([cmd, ic]) => {
        const b = document.createElement('button'); b.className = 'rb icon'; b.innerHTML = FW.icon(ic, 16); b.title = cmd;
        b.addEventListener('mousedown', ev => ev.preventDefault());
        b.addEventListener('click', () => { FW.closeMenus(); FW.run(cmd); });
        d.appendChild(b);
      });
      return d;
    } });
    items.push({ label: 'Cut', icon: 'cut', key: 'Ctrl+X', disabled: !p.hasSelection, action: () => C.cut() });
    items.push({ label: 'Copy', icon: 'copy', key: 'Ctrl+C', disabled: !p.hasSelection, action: () => C.copy() });
    items.push({ label: 'Paste Options:', icon: 'paste', sub: M.pasteMenu });
    items.push({ sep: true });
    if (FW.selectedImage) items.push({ label: 'Size...', icon: 'picture', action: () => FW.imageSizeDialog() }, { label: 'Reset Picture Size', action: () => { const img = FW.selectedImage; FW.mutate(() => { img.removeAttribute('width'); img.removeAttribute('height'); }); } }, { sep: true });
    const td = FW.closest('td,th');
    if (td) {
      items.push({ label: 'Insert', icon: 'insertRow', sub: () => [{ label: 'Insert Columns to the Left', action: () => FW.tableOp('colLeft') }, { label: 'Insert Columns to the Right', action: () => FW.tableOp('colRight') }, { label: 'Insert Rows Above', action: () => FW.tableOp('rowAbove') }, { label: 'Insert Rows Below', action: () => FW.tableOp('rowBelow') }] });
      items.push({ label: 'Delete', icon: 'deleteTable', sub: M.deleteTblMenu });
      items.push({ label: 'Merge Cells', action: () => FW.mergeCells(), disabled: FW.selectedCells().length < 2 });
      items.push({ label: 'Split Cells...', action: () => FW.splitCell() });
      items.push({ label: 'Cell Shading', icon: 'shading', sub: M.cellShadingMenu });
      items.push({ sep: true });
    }
    if (FW.selTB) items.push({ label: 'Wrap Text', icon: 'wrapText', sub: M.tbWrapMenu }, { label: 'Shape Fill', icon: 'shapeFill', sub: M.tbFillMenu }, { label: 'Shape Outline', icon: 'shapeOutline', sub: M.tbOutlineMenu }, { label: 'Delete Text Box', icon: 'deleteTB', action: () => FW.deleteTextbox() }, { sep: true });
    items.push({ label: 'Font...', icon: 'fontColor', action: () => FW.fontDialog() });
    items.push({ label: FW.isRTL(FW.currentBlock()) ? 'Left-to-Right Text Direction' : 'Right-to-Left Text Direction', icon: FW.isRTL(FW.currentBlock()) ? 'ltrPara' : 'rtlPara', action: () => FW.setDirection(FW.isRTL(FW.currentBlock()) ? 'ltr' : 'rtl') });
    items.push({ label: 'Paragraph...', icon: 'pilcrow', action: () => FW.paragraphDialog() });
    items.push({ label: 'Bullets', icon: 'bullets', sub: M.bulletMenu });
    items.push({ label: 'Numbering', icon: 'numbering', sub: M.numberMenu });
    items.push({ label: 'Styles', icon: 'styleChange', sub: M.stylesMenu });
    items.push({ sep: true });
    const a = FW.closest('a[href]');
    if (a) {
      items.push({ label: 'Edit Hyperlink...', icon: 'hyperlink', action: () => FW.hyperlinkDialog() });
      items.push({ label: 'Open Hyperlink', action: () => window.open(a.getAttribute('href')) });
      items.push({ label: 'Copy Hyperlink', action: () => navigator.clipboard.writeText(a.getAttribute('href')) });
      items.push({ label: 'Remove Hyperlink', action: () => FW.mutate(() => { while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a); a.remove(); }) });
    } else items.push({ label: 'Hyperlink...', icon: 'hyperlink', key: 'Ctrl+K', action: () => FW.hyperlinkDialog() });
    if (FW.closest('.fw-comment')) items.push({ label: 'Delete Comment', icon: 'comment', action: () => FW.deleteComment() });
    else items.push({ label: 'New Comment', icon: 'comment', action: () => FW.newComment() });
    FW.openMenu(null, items, { at: { x: p.x, y: p.y } });
  });

  // ======================================================== WINDOW / LIFECYCLE
  window.addEventListener('resize', FW.debounce(() => { FW.layoutZoom(); FW.drawRuler(); if (FW.view.mode !== 'print') FW.paginate(); }, 60));
  host.on('app:request-close', async () => {
    if (FW.dialogOpen()) return;
    if (await FW.confirmDiscard()) {
      // Keep the last autosaved version if I close without saving
      if (FW.doc.dirty && FW.settings.keepLastAutosave !== false && !FW.isPristine()) await host.recoverSave(FW.doc.recoverId, FW.doc.name, JSON.stringify({ html: editor.innerHTML, page: FW.page }));
      else host.recoverClear(FW.doc.recoverId);
      host.closeConfirmed();
    }
  });
  host.on('win:fullscreen', (on) => { if (!on && document.body.classList.contains('fullscreen-reading')) FW.fullScreenReading(false); });

  // ======================================================== STARTUP
  (async () => {
    try { Object.assign(FW.settings, await host.getSettings()); } catch {}
    FW.ensureSettings();
    if (!FW.settings.lang) FW.settings.lang = /^ar/i.test(navigator.language) ? 'ar' : 'en';
    FW.setLanguage(FW.settings.lang);
    FW.doc.name = FW.newDocName();
    FW.applyOptions();
    document.documentElement.style.setProperty('--hl', '#FFFF00');
    document.documentElement.style.setProperty('--fc', '#C00000');
    document.documentElement.style.setProperty('--sh', '#FDE9D9');
    FW.toggleGridlines(true);
    document.execCommand('defaultParagraphSeparator', false, 'p');
    FW.setView('print');
    FW.setContent(FW.defaultParagraphHTML());
    FW.applyDefaultBorder('new');
    FW.updateTitle();
    FW.updateUndoButtons();
    const params = new URLSearchParams(location.search);
    const open = params.get('open');
    if (open && open.startsWith('tpl:')) { const t = open.slice(4); if (FW.TEMPLATES[t]) { FW.setContent(FW.TEMPLATES[t].html()); FW.doc.dirty = true; FW.updateTitle(); } }
    else if (open) await FW.openPath(open);
    editor.focus();
    const ff = document.fonts && document.fonts.ready; if (ff) ff.then(() => FW.paginate());
    // let the user know about recoverable documents (from a previous crash)
    if (FW.docNumber === '1') {
      const rec = (await host.recoverList()).filter(r => r.id !== FW.doc.recoverId && Date.now() - r.time > 5000);
      if (rec.length) FW.status(`${rec.length} unsaved document(s) can be recovered — see File › Info.`, 15000);
    }
    window.FW_READY = true;
  })();
})();
FW.addTranslations && FW.addTranslations({
  'drag to move': 'اسحب للتحريك', 'arrow keys move it': 'حرّكه بمفاتيح الأسهم', 'left': 'يسار', 'right': 'يمين', 'up': 'أعلى', 'down': 'أسفل',
  'Move right:': 'تحريك لليمين:', '(negative = left)': '(سالب = لليسار)', 'Position:': 'الموضع:', 'Up': 'أعلى', 'Down': 'أسفل', 'Left': 'يسار', 'Right': 'يمين',
});
// the support address on File › Help opens the email program
document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[data-mail]'); if (!a) return; e.preventDefault(); window.open('mailto:' + a.dataset.mail, '_blank'); });
