/* Noon Writer — floating text boxes: insert/draw, move, resize, format, wrap, page anchoring */
(function () {
  'use strict';
  const { $, $$, esc, editor } = FW;
  const IN = FW.IN, PT = FW.PT;
  const stride = () => FW.page.height + (FW.view.printing ? 0 : FW.view.gap);
  const zoom = () => (FW.view.printing ? 1 : FW.view.zoom);
  const inner = () => $('#zoom-inner');

  FW.textboxes = () => Array.from(editor.children).filter(e => e.classList.contains('fw-textbox'));
  FW.isTextbox = (n) => !!n && n.nodeType === 1 && n.classList.contains('fw-textbox');
  const geo = (tb) => ({ page: +tb.dataset.page || 0, x: +tb.dataset.x || 0, y: +tb.dataset.y || 0, w: parseFloat(tb.style.width) || tb.offsetWidth || 200, h: parseFloat(tb.style.height) || tb.offsetHeight || 80 });
  const setGeo = (tb, g, keepOrig) => {
    if (!keepOrig) delete tb.dataset.orig;   // moved or resized: saved with its new page position
    if (g.page != null) tb.dataset.page = Math.max(0, Math.round(g.page));
    if (g.x != null) tb.dataset.x = Math.round(g.x);
    if (g.y != null) tb.dataset.y = Math.round(g.y);
    if (g.w != null) tb.style.width = Math.max(18, Math.round(g.w)) + 'px';
    if (g.h != null) tb.style.height = Math.max(18, Math.round(g.h)) + 'px';
  };

  // place boxes in document coordinates (called by the pagination engine)
  FW.positionTextboxes = () => {
    const s = stride(), max = Math.max(0, FW.pageCount - 1);
    for (const tb of FW.textboxes()) {
      if (tb.dataset.pending) continue;
      const g = geo(tb);
      tb.style.left = g.x + 'px';
      tb.style.top = (Math.min(g.page, max) * s + g.y) + 'px';
    }
    FW.positionTbHandles();
  };
  // boxes that push text out of their way (Top and Bottom / Square wrapping)
  // (Square / Tight / Through objects let text flow beside them through floats — see wrap.js — unless that is impossible there)
  const SIDE = ['square', 'tight', 'through'];
  FW.textboxObstacles = () => FW.textboxes().filter(tb => !tb.dataset.pending && (tb.dataset.wrap === 'topbottom' || (SIDE.includes(tb.dataset.wrap) && !(FW.isSideWrapped && FW.isSideWrapped(tb)))))
    .map(tb => { const g = geo(tb); return { page: g.page, y: g.y, h: tb.offsetHeight || g.h, x: g.x, w: tb.offsetWidth || g.w, square: SIDE.includes(tb.dataset.wrap) }; });

  FW.createTextbox = (o) => {
    const tb = document.createElement('div');
    tb.className = 'fw-textbox';
    tb.setAttribute('contenteditable', 'false');
    tb.dataset.wrap = o.wrap || 'front';
    setGeo(tb, o);
    if (o.style) for (const [k, v] of Object.entries(o.style)) tb.style[k] = v;
    const inn = document.createElement('div');
    inn.className = 'fw-tb-inner';
    inn.setAttribute('contenteditable', 'true');
    inn.innerHTML = o.html || '<p><br></p>';
    tb.appendChild(inn);
    editor.appendChild(tb);
    return tb;
  };

  // caret position → page index + y within page
  FW.caretPagePos = () => {
    const r = FW.range() || FW.lastRange;
    const z = zoom(), s = stride();
    const iTop = inner().getBoundingClientRect().top;
    let top = FW.page.margins.top;
    if (r) {
      const rects = r.getClientRects();
      const rect = rects.length ? rects[0] : (FW.blockOf(FW.pointNode(r.startContainer, r.startOffset)) || editor).getBoundingClientRect();
      top = (rect.top - iTop) / z;
    }
    const page = Math.max(0, Math.min(FW.pageCount - 1, Math.floor(top / s)));
    return { page, y: top - page * s };
  };

  const PLACEHOLDER = '[Type a quote from the document or the summary of an interesting point. You can position the text box anywhere in the document. Use the Format tab to change the formatting of the text box.]';
  const PLACEHOLDER_AR = '[اكتب اقتباساً من المستند أو ملخصاً لنقطة مهمة. يمكنك وضع مربع النص في أي مكان في المستند. استخدم علامة التبويب "تنسيق" لتغيير تنسيق مربع النص.]';
  FW.TEXTBOX_PRESETS = {
    simple: { name: 'Simple Text Box', w: 3 * IN, h: 1.25 * IN, html: () => `<p>${esc(PLACEHOLDER)}</p>` },
    rtl: { name: 'Right-to-Left Text Box (Arabic)', w: 3 * IN, h: 1.25 * IN, html: () => `<p dir="rtl">${esc(PLACEHOLDER_AR)}</p>` },
    quote: { name: 'Pull Quote', w: 4.5 * IN, h: 1 * IN, style: { border: '3px solid #4F81BD', backgroundColor: '#F2F2F2' }, html: () => `<p style="text-align:center;margin-bottom:0pt"><i><span style="font-size: 14pt; color: rgb(79, 129, 189);">“Type a quote from the document.”</span></i></p>` },
    shaded: { name: 'Shaded Box', w: 2.6 * IN, h: 1.8 * IN, style: { border: 'none', backgroundColor: '#DBE5F1' }, html: () => `<p style="margin-bottom:4pt"><b><span style="color: rgb(54, 95, 145);">Box Title</span></b></p><p style="margin-bottom:0pt">Type the sidebar content. A shaded box is a good way to call out key information.</p>` },
    shadow: { name: 'Box with Shadow', w: 3 * IN, h: 1.25 * IN, style: { boxShadow: '4px 4px 4px rgba(0, 0, 0, 0.45)' }, html: () => `<p>${esc(PLACEHOLDER)}</p>` },
  };

  FW.insertTextbox = (key = 'simple', at) => {
    const p = FW.TEXTBOX_PRESETS[key] || FW.TEXTBOX_PRESETS.simple;
    const pg = FW.page, tw = pg.width - pg.margins.left - pg.margins.right;
    if (FW.view.mode !== 'print') FW.setView('print');
    const pos = at || FW.caretPagePos();
    const w = Math.min(p.w, tw), h = p.h;
    const x = at && at.x != null ? at.x : pg.margins.left + (tw - w) / 2;
    const y = Math.max(pg.margins.top, Math.min(pos.y, pg.height - pg.margins.bottom - h));
    FW.capture('cmd');
    const tb = FW.createTextbox({ page: pos.page, x, y, w: at && at.w || w, h: at && at.h || h, html: p.html(), style: p.style });
    FW.afterChange();
    requestAnimationFrame(() => {
      FW.positionTextboxes();
      const inn = tb.querySelector('.fw-tb-inner');
      inn.focus({ preventScroll: true });
      const r = document.createRange(); r.selectNodeContents(inn.firstElementChild || inn);
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      FW.selectTextbox(tb, 'edit');
      tb.scrollIntoView({ block: 'nearest' });
    });
    return tb;
  };

  // ------------------------------------------------------------ selection state
  FW.selTB = null; FW.tbMode = null;
  const handles = $('#tb-handles');
  FW.selectTextbox = (tb, mode = 'frame') => {
    if (tb && mode === 'edit' && tb.dataset.pic) mode = 'frame';   // floating pictures have no text to edit
    for (const t of FW.textboxes()) if (t !== tb) t.classList.remove('tb-sel', 'tb-edit');
    FW.selTB = tb; FW.tbMode = tb ? mode : null;
    if (tb) {
      tb.classList.add('tb-sel');
      tb.classList.toggle('tb-edit', mode === 'edit');
      if (mode === 'frame') { window.getSelection().removeAllRanges(); editor.focus({ preventScroll: true }); window.getSelection().removeAllRanges(); }
    }
    FW.positionTbHandles();
    FW.updateTextboxTab && FW.updateTextboxTab();
  };
  FW.deselectTextbox = () => { if (FW.selTB) FW.selectTextbox(null); };
  FW.positionTbHandles = () => {
    const tb = FW.selTB;
    if (!tb || !document.contains(tb) || FW.view.mode !== 'print' || FW.view.printing) { handles.hidden = true; if (tb && !document.contains(tb)) { FW.selTB = null; FW.tbMode = null; FW.updateTextboxTab && FW.updateTextboxTab(); } return; }
    handles.hidden = false;
    handles.style.left = (tb.offsetLeft + editor.offsetLeft) + 'px';
    handles.style.top = (tb.offsetTop + editor.offsetTop) + 'px';
    handles.style.width = tb.offsetWidth + 'px';
    handles.style.height = tb.offsetHeight + 'px';
    handles.classList.toggle('editing', FW.tbMode === 'edit');
  };
  document.addEventListener('selectionchange', () => {
    if (drag) return;
    const r = FW.range();
    if (!r) return;
    const n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    const tb = n && n.closest('.fw-textbox');
    if (tb && FW.inEditor(tb)) { if (FW.selTB !== tb || FW.tbMode !== 'edit') FW.selectTextbox(tb, 'edit'); }
    else if (FW.selTB && FW.tbMode === 'edit') FW.selectTextbox(null);
  });

  // ------------------------------------------------------------ move / resize
  let drag = null;
  const docPoint = (e) => { const r = inner().getBoundingClientRect(), z = zoom(); return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };
  editor.addEventListener('mousedown', (e) => {
    const tb = e.target.closest && e.target.closest('.fw-textbox');
    if (!tb) { if (FW.selTB && !drawMode) FW.selectTextbox(null); return; }
    if (e.target !== tb && !tb.dataset.pic) return;   // click inside text → normal caret placement (pictures have no text)
    e.preventDefault();
    FW.selectTextbox(tb, 'frame');
    if (e.button !== 0) return;
    const g = geo(tb);
    drag = { kind: 'move', tb, start: docPoint(e), g, top0: tb.offsetTop, moved: false };
  }, true);
  handles.addEventListener('mousedown', (e) => {
    const h = e.target.dataset.h;
    if (!h || !FW.selTB) return;
    e.preventDefault(); e.stopPropagation();
    drag = { kind: 'resize', h, tb: FW.selTB, start: docPoint(e), g: geo(FW.selTB), moved: false };
  });
  window.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const p = docPoint(e);
    const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    if (!drag.moved) { FW.capture('cmd'); drag.moved = true; document.body.classList.add('tb-dragging'); }
    const tb = drag.tb, g = drag.g, s = stride(), pg = FW.page;
    if (drag.kind === 'move') {
      const top = drag.top0 + dy;
      const page = Math.max(0, Math.min(FW.pageCount - 1, Math.floor((top + g.h / 2) / s)));
      const x = Math.max(-g.w + 24, Math.min(pg.width - 24, g.x + dx));
      setGeo(tb, { page, x, y: top - page * s });
    } else {
      let { x, y, w, h } = g;
      if (drag.h.includes('e')) w = Math.max(18, g.w + dx);
      if (drag.h.includes('s')) h = Math.max(18, g.h + dy);
      if (drag.h.includes('w')) { const nw = Math.max(18, g.w - dx); x = g.x + (g.w - nw); w = nw; }
      if (drag.h.includes('n')) { const nh = Math.max(18, g.h - dy); y = g.y + (g.h - nh); h = nh; }
      setGeo(tb, { x, y, w, h });
    }
    FW.positionTextboxes();
    FW.status(`${FW.fmtLen(geo(tb).x)} × ${FW.fmtLen(geo(tb).y)} — ${FW.fmtLen(geo(tb).w)} × ${FW.fmtLen(geo(tb).h)}`, 1500);
  });
  window.addEventListener('mouseup', () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    document.body.classList.remove('tb-dragging');
    if (moved) { FW.afterChange(); FW.updateTextboxTab && FW.updateTextboxTab(); }
  });

  // keyboard when the box itself (not its text) is selected
  document.addEventListener('keydown', (e) => {
    if (!FW.selTB || FW.dialogOpen() || FW.backstageOpen && FW.backstageOpen()) return;
    const tb = FW.selTB;
    if (FW.tbMode === 'edit') {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); FW.selectTextbox(tb, 'frame'); }
      return;
    }
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    const g = geo(tb);
    const step = e.ctrlKey ? 1 : IN / 16;
    const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) { e.preventDefault(); e.stopPropagation(); FW.capture('move'); setGeo(tb, { x: g.x + mv[0], y: g.y + mv[1] }); FW.afterChange(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); FW.deleteTextbox(); return; }
    if (e.key === 'Escape') { e.preventDefault(); FW.selectTextbox(null); FW.restoreSelection(); return; }
    if ((e.key === 'Enter' || e.key === 'F2') && !tb.dataset.pic) { e.preventDefault(); const inn = tb.querySelector('.fw-tb-inner'); inn.focus(); FW.placeCaret(inn.lastElementChild || inn, 0, true); return; }
  }, true);

  // ------------------------------------------------------------ draw a text box
  let drawMode = false, drawStart = null, ghost = null;
  FW.drawTextbox = () => {
    if (FW.view.mode !== 'print') FW.setView('print');
    drawMode = true;
    document.body.classList.add('tb-drawmode');
    FW.status(FW.t ? FW.t('Click and drag in the document to draw the text box. Press Esc to cancel.') : 'Click and drag in the document to draw the text box.', 0);
  };
  const endDraw = () => { drawMode = false; drawStart = null; if (ghost) ghost.remove(); ghost = null; document.body.classList.remove('tb-drawmode'); FW.status(''); };
  FW.workspace.addEventListener('mousedown', (e) => {
    if (!drawMode || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    drawStart = docPoint(e);
    ghost = document.createElement('div'); ghost.className = 'tb-ghost';
    inner().appendChild(ghost);
  }, true);
  window.addEventListener('mousemove', (e) => {
    if (!drawMode || !drawStart || !ghost) return;
    const p = docPoint(e);
    const x = Math.min(p.x, drawStart.x), y = Math.min(p.y, drawStart.y);
    Object.assign(ghost.style, { left: x + 'px', top: y + 'px', width: Math.abs(p.x - drawStart.x) + 'px', height: Math.abs(p.y - drawStart.y) + 'px' });
  });
  window.addEventListener('mouseup', (e) => {
    if (!drawMode || !drawStart) return;
    const p = docPoint(e);
    let x = Math.min(p.x, drawStart.x), top = Math.min(p.y, drawStart.y);
    let w = Math.abs(p.x - drawStart.x), h = Math.abs(p.y - drawStart.y);
    if (w < 12 || h < 12) { w = 2 * IN; h = 1 * IN; }
    endDraw();
    const s = stride();
    const page = Math.max(0, Math.min(FW.pageCount - 1, Math.floor((top + h / 2) / s)));
    FW.capture('cmd');
    const tb = FW.createTextbox({ page, x, y: top - page * s, w, h, html: '<p><br></p>' });
    FW.afterChange();
    requestAnimationFrame(() => { FW.positionTextboxes(); const inn = tb.querySelector('.fw-tb-inner'); inn.focus(); FW.placeCaret(inn.firstElementChild, 0); FW.selectTextbox(tb, 'edit'); });
  });
  document.addEventListener('keydown', (e) => { if (drawMode && e.key === 'Escape') { e.preventDefault(); endDraw(); } }, true);

  // ------------------------------------------------------------ format commands
  const withTB = (fn) => { const tb = FW.selTB; if (!tb) return; FW.capture('cmd'); fn(tb); FW.afterChange(); FW.updateTextboxTab(); };
  FW.deleteTextbox = () => withTB(tb => { FW.selectTextbox(null); tb.remove(); FW.restoreSelection(); });
  FW.tbFill = (hex) => withTB(tb => { tb.style.backgroundColor = hex ? '#' + hex : 'transparent'; });
  FW.tbOutline = (hex) => withTB(tb => {
    if (!hex) { tb.style.borderStyle = 'none'; return; }
    if (!tb.style.borderStyle || tb.style.borderStyle === 'none') tb.style.borderStyle = 'solid';
    if (!parseFloat(getComputedStyle(tb).borderTopWidth)) tb.style.borderWidth = '1px';
    tb.style.borderColor = '#' + hex;
  });
  FW.tbWeight = (pt) => withTB(tb => { if (getComputedStyle(tb).borderTopStyle === 'none') tb.style.borderStyle = 'solid'; tb.style.borderWidth = (pt * PT).toFixed(2) + 'px'; });
  FW.tbDash = (css) => withTB(tb => { tb.style.borderStyle = css; if (css === 'double' && parseFloat(getComputedStyle(tb).borderTopWidth) < 3) tb.style.borderWidth = '3px'; });
  FW.tbShadow = () => withTB(tb => { tb.style.boxShadow = tb.style.boxShadow && tb.style.boxShadow !== 'none' ? '' : '4px 4px 4px rgba(0, 0, 0, 0.45)'; });
  FW.tbWrap = (mode) => FW.setWrap ? FW.setWrap(mode) : withTB(tb => { tb.dataset.wrap = mode; });
  FW.tbOrder = (dir) => withTB(tb => {
    const all = FW.textboxes();
    if (dir === 'front') editor.appendChild(tb);
    else if (dir === 'back') editor.insertBefore(tb, all[0]);
    else if (dir === 'forward') { const nx = tb.nextElementSibling; if (nx && FW.isTextbox(nx)) editor.insertBefore(nx, tb); }
    else if (dir === 'backward') { const pv = tb.previousElementSibling; if (pv && FW.isTextbox(pv)) editor.insertBefore(tb, pv); }
  });
  FW.tbPosition = (pos) => withTB(tb => {
    const pg = FW.page, g = geo(tb);
    const L = pg.margins.left, R = pg.width - pg.margins.right, T = pg.margins.top, B = pg.height - pg.margins.bottom;
    const x = pos[1] === 'l' ? L : pos[1] === 'c' ? L + (R - L - g.w) / 2 : R - g.w;
    const y = pos[0] === 't' ? T : pos[0] === 'm' ? T + (B - T - g.h) / 2 : B - g.h;
    setGeo(tb, { x, y });
  });
  FW.tbSize = (wIn, hIn) => withTB(tb => setGeo(tb, { w: wIn != null ? wIn * IN : null, h: hIn != null ? hIn * IN : null }));
  FW.tbVAlign = (v) => withTB(tb => { tb.dataset.valign = v; });

  FW.updateTextboxTab = () => {
    const tab = $('.tab[data-tab=tbformat]');
    if (!tab) return;
    const on = !!FW.selTB;
    tab.hidden = !on;
    if (!on && tab.classList.contains('active')) FW.activateTab && FW.activateTab('home');
    if (on) {
      const g = geo(FW.selTB);
      const wi = $('#tb-w'), hi = $('#tb-h');
      if (wi && document.activeElement !== wi) wi.value = FW.fmtLen(g.w);
      if (hi && document.activeElement !== hi) hi.value = FW.fmtLen(g.h);
      const cs = getComputedStyle(FW.selTB);
      document.documentElement.style.setProperty('--tbfill', cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? 'transparent' : cs.backgroundColor);
      document.documentElement.style.setProperty('--tbline', cs.borderTopStyle === 'none' ? 'transparent' : cs.borderTopColor);
    }
  };

  // ------------------------------------------------------------ DOCX helpers
  /** For each text box pick the paragraph that will hold its anchor in the .docx file. */
  FW.textboxAnchorMap = () => {
    const map = new Map(), tail = [];
    const boxes = FW.textboxes();
    if (!boxes.length) return { map, tail };
    const s = stride(), z = zoom();
    const eTop = editor.getBoundingClientRect().top;
    const cands = Array.from(editor.children).filter(e => /^(P|H[1-6])$/.test(e.tagName)).map(e => {
      const top = (e.getBoundingClientRect().top - eTop) / z + (parseFloat(getComputedStyle(e).paddingTop) || 0);
      return { e, top, page: Math.floor(top / s) };
    });
    for (const tb of boxes) {
      const g = geo(tb);
      if (tb.dataset.orig && tb.dataset.tbid) {
        const blk = editor.querySelector(`:scope > [data-tbanchor~="${tb.dataset.tbid}"]`);
        if (blk && /^(P|H[1-6])$/.test(blk.tagName)) {
          let orig = null; try { orig = JSON.parse(tb.dataset.orig); } catch {}
          if (orig) { if (!map.has(blk)) map.set(blk, []); map.get(blk).push({ tb, orig }); continue; }
        }
      }
      const c = cands.find(c => c.page === g.page) || [...cands].reverse().find(c => c.page < g.page) || cands[0];
      if (!c) { tail.push({ tb, rel: 'page' }); continue; }
      const info = c.page === g.page ? { tb, rel: 'page', y: g.y } : { tb, rel: 'paragraph', y: g.page * s + g.y - c.top };
      if (!map.has(c.e)) map.set(c.e, []);
      map.get(c.e).push(info);
    }
    return { map, tail };
  };

  /** Position boxes imported from .docx (relative to paragraphs, margins, alignment…) once layout is known. */
  FW.resolvePendingTextboxes = () => {
    const all = FW.textboxes().filter(tb => tb.dataset.pending);
    if (!all.length) { $$('.fw-tb-anchor', editor).forEach(a => a.remove()); return false; }
    // Word positions each box from where its paragraph ends up after the boxes above it have pushed text,
    // so resolve the boxes paragraph by paragraph, in document order, re-paginating in between
    const anchorOf = (tb) => editor.querySelector(`.fw-tb-anchor[data-tb="${tb.dataset.tbid}"]`);
    const groups = new Map();
    for (const tb of all) { const a = anchorOf(tb); const blk = a ? (FW.blockOf(a) || a.parentElement) : null; if (!groups.has(blk)) groups.set(blk, []); groups.get(blk).push(tb); }
    const order = Array.from(groups.keys()).sort((a, b) => (!a ? 1 : !b ? -1 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    order.forEach((blk, i) => { resolveBoxes(groups.get(blk)); if (i < order.length - 1) FW.paginate(); });
    $$('.fw-tb-anchor', editor).forEach(a => a.remove());
    return true;
  };
  const resolveBoxes = (boxes) => {
    const s = stride(), z = editor.offsetWidth ? editor.getBoundingClientRect().width / editor.offsetWidth : zoom(), pg = FW.page;
    const eRect = editor.getBoundingClientRect();
    for (const tb of boxes) {
      let info = {};
      try { info = JSON.parse(tb.dataset.pending); } catch {}
      const a = editor.querySelector(`.fw-tb-anchor[data-tb="${tb.dataset.tbid}"]`);
      const blk = a ? (FW.blockOf(a) || a.parentElement) : null;
      let aTop = pg.margins.top, aLeft = pg.margins.left, lineTop = aTop;
      if (blk) {
        const br = blk.getBoundingClientRect();
        aTop = (br.top - eRect.top) / z + (parseFloat(getComputedStyle(blk).paddingTop) || 0);
        const ar = a.getBoundingClientRect();
        lineTop = (ar.top - eRect.top) / z; aLeft = (ar.left - eRect.left) / z;
      }
      const page = Math.max(0, Math.floor(aTop / s));
      const w = info.w || 200, h = info.h || 80;
      const H = info.h_ || {}, V = info.v_ || {};
      const span = (from) => from === 'page' ? [0, pg.width] : from === 'leftMargin' ? [0, pg.margins.left] : from === 'rightMargin' ? [pg.width - pg.margins.right, pg.width] : [pg.margins.left, pg.width - pg.margins.right];
      let x;
      if (H.align) { const [a0, a1] = span(H.from); x = H.align === 'center' ? a0 + (a1 - a0 - w) / 2 : (H.align === 'right' || H.align === 'outside') ? a1 - w : a0; }
      else if (H.from === 'character') x = aLeft + (H.off || 0);
      else x = span(H.from)[0] + (H.off || 0);
      let yAbs;
      const vspan = (from) => from === 'page' ? [0, pg.height] : from === 'topMargin' ? [0, pg.margins.top] : from === 'bottomMargin' ? [pg.height - pg.margins.bottom, pg.height] : [pg.margins.top, pg.height - pg.margins.bottom];
      if (V.align && (V.from === 'page' || V.from === 'margin' || V.from === 'topMargin' || V.from === 'bottomMargin')) { const [b0, b1] = vspan(V.from); yAbs = page * s + (V.align === 'center' ? b0 + (b1 - b0 - h) / 2 : V.align === 'bottom' ? b1 - h : b0); }
      else if (V.from === 'paragraph') yAbs = aTop + (V.off || 0);
      else if (V.from === 'line') yAbs = lineTop + (V.off || 0);
      else yAbs = page * s + vspan(V.from || 'page')[0] + (V.off || 0);
      const p2 = Math.max(0, Math.floor(yAbs / s));
      setGeo(tb, { page: p2, x, y: yAbs - p2 * s, w, h });
      // remember the original anchoring so an untouched box is saved exactly as it came
      if (blk && blk.parentElement === editor && H.from && V.from) {
        tb.dataset.orig = JSON.stringify({ h_: H, v_: V });
        blk.dataset.tbanchor = ((blk.dataset.tbanchor || '') + ' ' + tb.dataset.tbid).trim();
      }
      delete tb.dataset.pending;
      if (a) { a.remove(); if (blk && !blk.textContent && !blk.querySelector('img,br,table')) blk.appendChild(document.createElement('br')); }
    }
  };
})();
