/* Noon Writer — Wrap Text for pictures and text boxes, as in Word:
   In Line with Text, Square, Tight, Through, Top and Bottom, Behind Text, In Front of Text,
   plus the Layout dialog (wrapping style, wrap side, distance from text, position, size).
   Square / Tight / Through let the text flow beside the object: the paragraph where the object
   starts gets an invisible float (CSS ::before + shape-outside) the size of the object. */
(function () {
  'use strict';
  const { $, editor } = FW;
  const IN = FW.IN;
  const SIDE_WRAPS = ['square', 'tight', 'through'];
  const MODES = [
    ['inline', 'In Line with Text'], ['square', 'Square'], ['tight', 'Tight'], ['through', 'Through'],
    ['topbottom', 'Top and Bottom'], ['behind', 'Behind Text'], ['front', 'In Front of Text'],
  ];
  FW.WRAP_MODES = MODES;

  FW.addTranslations && FW.addTranslations({
    'In Line with Text': 'سطري مع النص', 'Tight': 'محكم', 'Through': 'خلال',
    'More Layout Options...': 'خيارات تخطيط إضافية...', 'Size and Position...': 'الحجم والموضع...',
    'Layout': 'تخطيط', 'Wrapping style': 'نمط الالتفاف', 'Wrap text': 'التفاف النص',
    'Both sides': 'الجانبان', 'Left only': 'اليسار فقط', 'Right only': 'اليمين فقط', 'Largest only': 'الأكبر فقط',
    'Distance from text': 'المسافة من النص', 'Position on the page': 'الموضع على الصفحة',
    'Horizontal:': 'أفقي:', 'Vertical:': 'عمودي:', 'from the left edge of the page': 'من الحافة اليسرى للصفحة',
    'below the top edge of the page': 'أسفل الحافة العليا للصفحة', 'Size': 'الحجم',
    'Top:': 'أعلى:', 'Bottom:': 'أسفل:', 'Left:': 'يسار:', 'Right:': 'يمين:', 'Width:': 'العرض:', 'Height:': 'الارتفاع:',
    'Wrap Text Picture': 'التفاف نص الصورة',
  });

  // ------------------------------------------------------------ icons (32×32, original artwork)
  if (window.Icons && Icons.add) {
    const { lines } = Icons, G = '#525e6e';
    const pic = (x, y, w, h) => `<rect x="${x + .5}" y="${y + .5}" width="${w - 1}" height="${h - 1}" fill="#dcebf8" stroke="#2b6cc4"/><path d="M${x + 1} ${y + h - 1}l${w * .3} ${-h * .45} ${w * .22} ${h * .25} ${w * .14} ${-h * .14} ${w * .32} ${h * .34}z" fill="#3e9b3e"/><circle cx="${x + w * .74}" cy="${y + h * .3}" r="${Math.max(1.2, w * .1)}" fill="#f2b52b"/>`;
    const blob = (cx, cy, r) => `<path d="M${cx - r} ${cy}c0-${r * .7} ${r * .5}-${r} ${r}-${r * .9} ${r * .6} .1 ${r} .5 ${r} ${r * .9}s-${r * .3} ${r} -${r} ${r}-${r}-.4-${r}-${r}z" fill="#dcebf8" stroke="#2b6cc4"/><path d="M${cx - r * .7} ${cy + r * .5}l${r * .5}-${r * .7} ${r * .4} ${r * .4} ${r * .3}-${r * .2} ${r * .3} ${r * .5}z" fill="#3e9b3e"/>`;
    Icons.add({
      wrapInline: `${lines(3, 5, 26, 2, 4, G)}${lines(3, 17, 8, 1, 4, G)}${pic(12, 11, 10, 9)}${lines(23, 17, 6, 1, 4, G)}${lines(3, 24, 26, 2, 4, G)}`,
      wrapSquare: `${lines(3, 4, 26, 1, 4, G)}${pic(9, 9, 14, 12)}${lines(3, 10, 4, 3, 4, G)}${lines(25, 10, 4, 3, 4, G)}${lines(3, 24, 26, 2, 4, G)}`,
      wrapTight: `${lines(3, 4, 26, 1, 4, G)}${blob(16, 15, 7)}${lines(3, 10, 6, 1, 4, G)}${lines(3, 14, 4, 1, 4, G)}${lines(3, 18, 6, 1, 4, G)}${lines(23, 10, 6, 1, 4, G)}${lines(25, 14, 4, 1, 4, G)}${lines(23, 18, 6, 1, 4, G)}${lines(3, 25, 26, 1, 4, G)}`,
      wrapThrough: `${lines(3, 4, 26, 1, 4, G)}${blob(16, 15, 7)}${lines(3, 10, 8, 1, 4, G)}${lines(3, 14, 6, 1, 4, G)}${lines(13, 14, 6, 1, 4, '#2b6cc4')}${lines(3, 18, 8, 1, 4, G)}${lines(21, 10, 8, 1, 4, G)}${lines(23, 14, 6, 1, 4, G)}${lines(21, 18, 8, 1, 4, G)}${lines(3, 25, 26, 1, 4, G)}`,
      wrapTopBottom: `${lines(3, 4, 26, 2, 4, G)}${pic(9, 12, 14, 9)}${lines(3, 24, 26, 2, 4, G)}`,
      wrapBehind: `${pic(7, 7, 18, 17).replace('#dcebf8', '#eef5fc')}${lines(3, 6, 26, 6, 4, G)}`,
      wrapFront: `${lines(3, 6, 26, 6, 4, G)}${pic(8, 8, 16, 15)}`,
      layoutOptions: `<rect x="4.5" y="4.5" width="23" height="23" rx="2" fill="#fff" stroke="#525e6e"/>${pic(8, 8, 10, 9)}${lines(20, 9, 5, 2, 4, G)}${lines(8, 21, 17, 1, 4, G)}<circle cx="24" cy="24" r="5.5" fill="#2b6cc4"/><path d="M21.5 24h5M24 21.5v5" stroke="#fff" stroke-width="1.6"/>`,
    });
  }
  const ICON = { inline: 'wrapInline', square: 'wrapSquare', tight: 'wrapTight', through: 'wrapThrough', topbottom: 'wrapTopBottom', behind: 'wrapBehind', front: 'wrapFront' };

  // ------------------------------------------------------------ what is selected
  const zoom = () => (FW.view.printing ? 1 : FW.view.zoom);
  const stride = () => FW.page.height + (FW.view.printing ? 0 : FW.view.gap);
  /** The picture or text box the wrap commands act on: { kind: 'inline', img } or { kind: 'box', tb }. */
  FW.wrapTarget = () => {
    if (FW.selTB && document.contains(FW.selTB)) return { kind: 'box', tb: FW.selTB, pic: !!FW.selTB.dataset.pic };
    const img = FW.selectedImage;
    if (img && document.contains(img) && FW.inEditor(img) && !img.closest('.fw-textbox')) return { kind: 'inline', img, pic: true };
    return null;
  };
  FW.wrapMode = (t = FW.wrapTarget()) => (!t ? null : t.kind === 'inline' ? 'inline' : (t.tb.dataset.wrap || 'front'));

  // ------------------------------------------------------------ changing the wrapping
  const docRect = (el) => {
    const z = editor.offsetWidth ? editor.getBoundingClientRect().width / editor.offsetWidth : zoom();
    const r = el.getBoundingClientRect(), e = editor.getBoundingClientRect();
    return { x: (r.left - e.left) / z, y: (r.top - e.top) / z, w: r.width / z, h: r.height / z };
  };
  const toFloating = (img, mode) => {
    if (FW.view.mode !== 'print') FW.setView('print');
    const r = docRect(img), s = stride();
    const page = Math.max(0, Math.min(FW.pageCount - 1, Math.floor((r.y + r.h / 2) / s)));
    const w = img.width || r.w, h = img.height || r.h;
    FW.capture('cmd');
    const tb = FW.createTextbox({ page, x: r.x, y: r.y - page * s, w, h, wrap: mode,
      style: { backgroundColor: 'transparent', borderStyle: 'none', padding: '0' },
      html: `<img class="fw-pic" alt="" draggable="false">` });
    tb.classList.add('fw-picbox');
    tb.dataset.pic = '1';
    const pimg = tb.querySelector('img');
    pimg.src = img.getAttribute('src');
    if (img.alt) pimg.alt = img.alt;
    const inner = tb.querySelector('.fw-tb-inner'); inner.setAttribute('contenteditable', 'false');
    const blk = FW.blockOf ? FW.blockOf(img) : img.parentElement;
    const link = img.parentElement && img.parentElement.tagName === 'A' && img.parentElement.childNodes.length === 1 ? img.parentElement : null;
    FW.selectImage(null);
    (link || img).remove();
    if (blk && document.contains(blk) && !blk.textContent && !blk.querySelector('img,br,table')) blk.appendChild(document.createElement('br'));
    FW.afterChange();
    requestAnimationFrame(() => { FW.positionTextboxes(); FW.selectTextbox(tb, 'frame'); });
    return tb;
  };
  const toInline = (tb) => {
    const src = tb.querySelector('img');
    if (!src) return;
    const rect = tb.getBoundingClientRect();
    const g = { w: tb.offsetWidth, h: tb.offsetHeight };
    // insert where the picture's top-left corner is in the text
    tb.style.pointerEvents = 'none'; tb.style.visibility = 'hidden';
    let range = null;
    try { range = document.caretRangeFromPoint(rect.left + 2, rect.top + 2); } catch {}
    tb.style.pointerEvents = ''; tb.style.visibility = '';
    if (!range || !FW.inEditor(range.startContainer) || (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement).closest('.fw-textbox')) {
      range = document.createRange();
      const first = Array.from(editor.children).find(e => !e.classList.contains('fw-textbox')) || editor;
      range.setStart(first, 0); range.collapse(true);
    }
    FW.capture('cmd');
    const img = document.createElement('img');
    img.src = src.getAttribute('src');
    if (src.alt) img.alt = src.alt;
    const maxW = FW.page.width - FW.page.margins.left - FW.page.margins.right;
    let w = g.w, h = g.h;
    if (w > maxW) { h = h * maxW / w; w = maxW; }
    img.width = Math.round(w); img.height = Math.round(h);
    FW.selectTextbox(null);
    tb.remove();
    range.insertNode(img);
    const blk = FW.blockOf ? FW.blockOf(img) : null;
    if (blk) blk.querySelectorAll(':scope > br').forEach(br => { if (blk.textContent === '' && br !== blk.lastChild) br.remove(); });
    FW.afterChange();
    requestAnimationFrame(() => FW.selectImage(img));
  };
  FW.setWrap = (mode) => {
    const t = FW.wrapTarget();
    if (!t) return;
    const cur = FW.wrapMode(t);
    if (mode === cur) return;
    if (t.kind === 'inline') { toFloating(t.img, mode); return; }
    if (mode === 'inline') { if (t.pic) toInline(t.tb); return; }
    FW.capture('cmd');
    t.tb.dataset.wrap = mode;
    FW.afterChange();
    FW.updateTextboxTab && FW.updateTextboxTab();
  };

  // ------------------------------------------------------------ menu (right-click and Format › Wrap Text)
  FW.wrapMenuItems = () => {
    const t = FW.wrapTarget();
    const cur = FW.wrapMode(t);
    const items = MODES.filter(([v]) => v !== 'inline' || !t || t.pic)
      .map(([v, l]) => ({ label: l, icon: ICON[v], checked: cur === v, disabled: !t, action: () => FW.setWrap(v) }));
    if (t && t.kind === 'box') items.push({ sep: true }, { label: 'Bring to Front', icon: 'bringFwd', action: () => FW.tbOrder('front') }, { label: 'Send to Back', icon: 'sendBack', action: () => FW.tbOrder('back') });
    items.push({ sep: true }, { label: 'More Layout Options...', icon: 'layoutOptions', disabled: !t, action: () => FW.layoutDialog() });
    return items;
  };

  // ------------------------------------------------------------ Layout dialog
  const DIST_DEFAULT = { square: [0, 12, 0, 12], tight: [0, 12, 0, 12], through: [0, 12, 0, 12], topbottom: [0, 0, 0, 0] };
  const distOf = (tb, mode) => {
    const d = (tb && tb.dataset.dist || '').split(',').map(Number);
    return d.length === 4 && d.every(n => isFinite(n)) ? d : (DIST_DEFAULT[mode] || [0, 12, 0, 12]).slice();
  };
  FW.layoutDialog = async () => {
    const t = FW.wrapTarget();
    if (!t) return;
    let mode = FW.wrapMode(t);
    const tb = t.kind === 'box' ? t.tb : null;
    const T = (s) => (FW.t ? FW.t(s) : s);
    const L = (v) => FW.fmtLen(v);
    const d = distOf(tb, mode);
    const g = tb ? { x: +tb.dataset.x || 0, y: +tb.dataset.y || 0, w: tb.offsetWidth, h: tb.offsetHeight } : { w: t.img.width, h: t.img.height };
    const side = tb ? (tb.dataset.side || 'both') : 'both';
    const styleBtns = MODES.filter(([v]) => v !== 'inline' || t.pic).map(([v, l]) => `<button type="button" class="ly-mode${v === mode ? ' on' : ''}" data-mode="${v}" title="${T(l)}">${FW.icon(ICON[v], 32)}<span>${T(l)}</span></button>`).join('');
    const body = `<div class="ly">
      <fieldset><legend>${T('Wrapping style')}</legend><div class="ly-modes">${styleBtns}</div></fieldset>
      <fieldset class="ly-side"><legend>${T('Wrap text')}</legend><div class="ly-radios">${[['both', 'Both sides'], ['left', 'Left only'], ['right', 'Right only'], ['largest', 'Largest only']].map(([v, l]) => `<label><input type="radio" name="ly-side" value="${v}"${v === side ? ' checked' : ''}> ${T(l)}</label>`).join('')}</div></fieldset>
      <fieldset class="ly-dist"><legend>${T('Distance from text')}</legend><div class="ly-grid4">
        <span>${T('Top:')}</span><input id="ly-dt" value="${L(d[0])}"><span>${T('Left:')}</span><input id="ly-dl" value="${L(d[3])}">
        <span>${T('Bottom:')}</span><input id="ly-db" value="${L(d[2])}"><span>${T('Right:')}</span><input id="ly-dr" value="${L(d[1])}"></div></fieldset>
      <fieldset class="ly-pos"><legend>${T('Position on the page')}</legend><div class="ly-grid2">
        <span>${T('Horizontal:')}</span><span><input id="ly-x" value="${L(g.x || 0)}"> ${T('from the left edge of the page')}</span>
        <span>${T('Vertical:')}</span><span><input id="ly-y" value="${L(g.y || 0)}"> ${T('below the top edge of the page')}</span></div></fieldset>
      <fieldset><legend>${T('Size')}</legend><div class="ly-grid4">
        <span>${T('Height:')}</span><input id="ly-h" value="${L(g.h)}"><span>${T('Width:')}</span><input id="ly-w" value="${L(g.w)}"></div>
        <div class="chkrow" style="margin-top:6px"><input type="checkbox" id="ly-lock"${t.pic ? ' checked' : ''}><label for="ly-lock">${T('Lock aspect ratio')}</label></div></fieldset>
    </div>`;
    const sync = (el) => {
      el.querySelectorAll('.ly-mode').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
      const sideOn = SIDE_WRAPS.includes(mode), floating = mode !== 'inline';
      el.querySelectorAll('.ly-side input').forEach(i => { i.disabled = !sideOn; });
      el.querySelectorAll('.ly-dist input').forEach(i => { i.disabled = !(sideOn || mode === 'topbottom'); });
      el.querySelectorAll('.ly-pos input').forEach(i => { i.disabled = !floating || !tb; });
      el.querySelector('.ly-side').classList.toggle('off', !sideOn);
    };
    const r = await FW.dialog({
      title: T('Layout'), width: 520, body,
      onInit: (el) => {
        sync(el);
        el.querySelectorAll('.ly-mode').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; sync(el); }));
        const w = el.querySelector('#ly-w'), h = el.querySelector('#ly-h'), lock = el.querySelector('#ly-lock');
        const ratio = g.w / g.h || 1;
        w.addEventListener('input', () => { const v = FW.parseLen(w.value); if (lock.checked && v > 0) h.value = L(v / ratio); });
        h.addEventListener('input', () => { const v = FW.parseLen(h.value); if (lock.checked && v > 0) w.value = L(v * ratio); });
      },
    });
    if (r.value !== 'ok') return;
    const el = r.el, num = (id, def) => { const v = FW.parseLen(el.querySelector(id).value); return isFinite(v) && v >= 0 ? v : def; };
    const W = num('#ly-w', g.w), H = num('#ly-h', g.h);
    const dist = [num('#ly-dt', d[0]), num('#ly-dr', d[1]), num('#ly-db', d[2]), num('#ly-dl', d[3])].map(v => Math.round(v * 10) / 10);
    const sideV = (el.querySelector('input[name=ly-side]:checked') || {}).value || 'both';
    if (t.kind === 'inline') {
      FW.mutate(() => { if (W > 0 && H > 0) { t.img.width = Math.round(W); t.img.height = Math.round(H); } });
      if (mode !== 'inline') {
        const nb = toFloating(t.img, mode);
        nb.dataset.side = sideV; nb.dataset.dist = dist.join(',');
        FW.afterChange();
      }
      return;
    }
    if (mode === 'inline') { tb.style.width = Math.round(W) + 'px'; tb.style.height = Math.round(H) + 'px'; toInline(tb); return; }
    FW.capture('cmd');
    tb.dataset.wrap = mode; tb.dataset.side = sideV; tb.dataset.dist = dist.join(',');
    delete tb.dataset.orig;
    tb.dataset.x = Math.round(num('#ly-x', g.x)); tb.dataset.y = Math.round(num('#ly-y', g.y));
    if (W > 0) tb.style.width = Math.round(W) + 'px';
    if (H > 0) tb.style.height = Math.round(H) + 'px';
    FW.afterChange();
    FW.updateTextboxTab && FW.updateTextboxTab();
  };

  // ------------------------------------------------------------ text flowing beside Square / Tight / Through objects
  let wrapStyle = null;
  const fallback = new Map();          // boxes that cannot be wrapped beside text (e.g. over a table): pushed below instead
  const handled = new Set();
  const keyOf = (tb) => [tb.dataset.page, tb.dataset.x, tb.dataset.y, tb.style.width, tb.style.height, tb.dataset.wrap, tb.dataset.side, tb.dataset.dist].join('|');
  /** Boxes with side wrapping that are drawn as text floats (the pagination engine does not push text below them). */
  FW.isSideWrapped = (tb) => SIDE_WRAPS.includes(tb.dataset.wrap) && !(fallback.has(tb) && fallback.get(tb) === keyOf(tb));
  const selectorFor = (el) => {
    const parts = [];
    for (let e = el; e && e !== editor; e = e.parentElement) parts.unshift(`:nth-child(${Array.prototype.indexOf.call(e.parentElement.children, e) + 1})`);
    return '#editor > ' + parts.join(' > ');
  };
  const blocks = () => {
    const out = [];
    const walk = (p) => { for (const el of p.children) { if (el.classList.contains('fw-textbox') || el.classList.contains('fw-tb-anchor')) continue; if (el.tagName === 'UL' || el.tagName === 'OL') walk(el); else out.push(el); } };
    walk(editor);
    return out;
  };
  /** Recompute the floats; returns true when they changed (the caller then lays the pages out again). */
  FW.updateWrapFloats = () => {
    if (!wrapStyle) { wrapStyle = document.createElement('style'); wrapStyle.id = 'wrap-style'; document.head.appendChild(wrapStyle); }
    const old = wrapStyle.textContent + '#' + fallback.size;
    const boxes = FW.view.mode === 'print' ? FW.textboxes().filter(tb => !tb.dataset.pending && SIDE_WRAPS.includes(tb.dataset.wrap)) : [];
    for (const tb of Array.from(fallback.keys())) if (!document.contains(tb) || fallback.get(tb) !== keyOf(tb)) fallback.delete(tb);
    handled.clear();
    if (!boxes.length) { wrapStyle.textContent = ''; fallback.clear(); return old !== '#0'; }
    const s = stride();
    const eRect = editor.getBoundingClientRect();
    const z = editor.offsetWidth ? eRect.width / editor.offsetWidth : zoom();
    // paragraph boxes as laid out now (an object's own float never moves the paragraph it starts in)
    const list = blocks().map(el => {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      const bt = parseFloat(cs.borderTopWidth) || 0, pt = parseFloat(cs.paddingTop) || 0;
      const bl = parseFloat(cs.borderLeftWidth) || 0, pl = parseFloat(cs.paddingLeft) || 0, br = parseFloat(cs.borderRightWidth) || 0, pr = parseFloat(cs.paddingRight) || 0;
      const top = (r.top - eRect.top) / z;
      return { el, top, bot: top + r.height / z, cTop: top + bt + pt, cLeft: (r.left - eRect.left) / z + bl + pl, cRight: (r.right - eRect.left) / z - br - pr };
    });
    const used = new Set(), rules = [];
    const sorted = boxes.map(tb => ({ tb, page: +tb.dataset.page || 0, x: +tb.dataset.x || 0, y: +tb.dataset.y || 0, w: tb.offsetWidth || parseFloat(tb.style.width) || 0, h: tb.offsetHeight || parseFloat(tb.style.height) || 0 }))
      .map(b => ({ ...b, T: b.page * s + b.y })).sort((a, b) => a.T - b.T);
    for (const b of sorted) {
      if (fallback.has(b.tb)) continue;
      const [dt, dr, db, dl] = distOf(b.tb, b.tb.dataset.wrap);
      const top = b.T - dt, bottom = b.T + b.h + db;
      // the paragraph the object starts in, or the first one that starts beside it
      let blk = list.find(m => m.top <= top && m.bot > top) || list.find(m => m.top > top && m.top < bottom);
      while (blk && used.has(blk.el)) { const i = list.indexOf(blk) + 1; blk = list[i] && list[i].top < bottom ? list[i] : null; }
      if (!blk || /^(TABLE|HR)$/.test(blk.el.tagName) || blk.el.classList.contains('fw-pagebreak')) { fallback.set(b.tb, keyOf(b.tb)); continue; }
      const cw = blk.cRight - blk.cLeft;
      if (cw < 40) { fallback.set(b.tb, keyOf(b.tb)); continue; }
      const sideSet = b.tb.dataset.side || 'both';
      // room left for text on each side, after other wrapped objects beside this one
      const others = sorted.filter(o => o !== b && o.T < bottom && o.T + o.h > top && (SIDE_WRAPS.includes(o.tb.dataset.wrap) || o.tb.dataset.wrap === 'topbottom'));
      const free = (a0, a1) => {
        let segs = [[a0, a1]];
        for (const o of others) segs = segs.flatMap(([s0, s1]) => { const c0 = o.x - 12, c1 = o.x + o.w + 12; return c1 <= s0 || c0 >= s1 ? [[s0, s1]] : [[s0, Math.max(s0, c0)], [Math.min(s1, c1), s1]].filter(([x0, x1]) => x1 - x0 > 0); });
        return segs.reduce((m, [x0, x1]) => Math.max(m, x1 - x0), 0);
      };
      const spaceL = free(blk.cLeft, b.x - dl), spaceR = free(b.x + b.w + dr, blk.cRight);
      // text goes where there is more room ("both sides" is shown as the larger side)
      let textRight = sideSet === 'right' ? true : sideSet === 'left' ? false : spaceR >= spaceL;
      // like Word, a gap too narrow for text stays empty: the text continues below the object
      const MIN_GAP = 0.75 * IN;
      // (the pagination engine then moves the following paragraphs below it, as for Top and Bottom)
      if ((textRight ? spaceR : spaceL) < MIN_GAP) { fallback.set(b.tb, keyOf(b.tb)); continue; }
      const offT = Math.max(0, top - blk.cTop);
      const height = Math.max(offT + 1, bottom - blk.cTop);
      let rule;
      if (textRight) {
        const width = Math.min(cw, Math.max(1, b.x + b.w + dr - blk.cLeft)), insL = Math.max(0, Math.min(width - 1, b.x - dl - blk.cLeft));
        rule = `float:left;width:${width.toFixed(1)}px;height:${height.toFixed(1)}px;shape-outside:inset(${offT.toFixed(1)}px 0 0 ${insL.toFixed(1)}px)`;
      } else {
        const width = Math.min(cw, Math.max(1, blk.cRight - (b.x - dl))), insR = Math.max(0, Math.min(width - 1, blk.cRight - (b.x + b.w + dr)));
        rule = `float:right;width:${width.toFixed(1)}px;height:${height.toFixed(1)}px;shape-outside:inset(${offT.toFixed(1)}px ${insR.toFixed(1)}px 0 0)`;
      }
      used.add(blk.el); handled.add(b.tb);
      rules.push(`${selectorFor(blk.el)}::before{content:"";${rule};margin:0;padding:0;display:block;pointer-events:none}`);
    }
    const css = rules.join('\n');
    if (css !== wrapStyle.textContent) wrapStyle.textContent = css;
    return css + '#' + fallback.size !== old;
  };
})();
