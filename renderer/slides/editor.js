/* Noon Slides — editor: slide thumbnails, the slide stage, selecting, moving, resizing and rotating objects,
   text editing (Arabic and English), notes, undo/redo */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const P = Pres;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const Ed = window.Editor = {};
  let pres = null, cur = 0;
  Ed.sel = []; // selected object ids
  Ed.editing = null; // id of the text object being edited
  const thumbsEl = $('#thumbs'), stageWrap = $('#stage-wrap'), stageEl = $('#stage'), notesEl = $('#notes');

  Ed.setPres = (p) => { pres = p; Ed.pres = p; cur = 0; Ed.sel = []; Ed.editing = null; undo = []; redo = []; Ed.renderAll(); };
  Ed.cur = () => cur;
  Ed.slide = () => pres.slides[cur];
  Ed.obj = (id) => Ed.slide().objs.find(o => o.id === id);
  Ed.selObjs = () => Ed.sel.map(Ed.obj).filter(Boolean);

  // ================================================================ undo
  let undo = [], redo = [];
  const snap = () => ({ slides: pres.slides.map(s => ({ ...s, transition: { ...s.transition }, objs: s.objs.map(o => ({ ...o, anim: o.anim ? { ...o.anim } : undefined })) })), theme: pres.theme, themeKey: pres.themeKey, size: { ...pres.size }, hf: { ...pres.hf }, rtl: pres.rtl, cur });
  const restore = (s) => { pres.slides = s.slides; pres.theme = s.theme; pres.themeKey = s.themeKey; pres.size = s.size; pres.hf = s.hf; pres.rtl = s.rtl; cur = Math.min(s.cur, pres.slides.length - 1); };
  Ed.change = (label, fn) => {
    if (Ed.editing && label !== 'Typing') Ed.saveText();
    const before = snap();
    const r = fn();
    undo.push(before); if (undo.length > 100) undo.shift(); redo = [];
    Ed.renderAll(); Suite.markDirty();
    return r;
  };
  Ed.undo = () => { if (Ed.editing) { Ed.endEdit(); } const u = undo.pop(); if (!u) return; redo.push(snap()); restore(u); Ed.sel = []; Ed.renderAll(); Suite.markDirty(); };
  Ed.redo = () => { const u = redo.pop(); if (!u) return; undo.push(snap()); restore(u); Ed.sel = []; Ed.renderAll(); Suite.markDirty(); };
  Ed.undoCount = () => undo.length;

  // ================================================================ thumbnails
  const THUMB_W = 168;
  function renderThumbs() {
    const scale = THUMB_W / pres.size.w;
    thumbsEl.innerHTML = '';
    pres.slides.forEach((s, i) => {
      const item = document.createElement('div');
      item.className = 'thumb' + (i === cur ? ' active' : '') + (s.hidden ? ' hidden-slide' : '');
      item.dataset.i = i; item.draggable = true;
      const num = document.createElement('div'); num.className = 'tnum'; num.textContent = Suite.digits(i + 1, pres.rtl); if (s.transition && s.transition.type !== 'none') num.innerHTML += '<span class="tstar" title="Transition">✦</span>';
      const box = document.createElement('div'); box.className = 'tbox'; box.style.width = THUMB_W + 'px'; box.style.height = Math.round(pres.size.h * scale) + 'px';
      const sl = P.renderSlide(pres, s, i, {}); sl.style.transform = `scale(${scale})`; sl.style.transformOrigin = '0 0'; sl.classList.add('mini');
      box.appendChild(sl); item.append(num, box); thumbsEl.appendChild(item);
    });
  }
  Ed.renderThumb = (i) => {
    const item = thumbsEl.querySelector(`.thumb[data-i="${i}"] .tbox`); if (!item) return;
    const scale = THUMB_W / pres.size.w;
    const sl = P.renderSlide(pres, pres.slides[i], i, {}); sl.style.transform = `scale(${scale})`; sl.style.transformOrigin = '0 0'; sl.classList.add('mini');
    item.innerHTML = ''; item.appendChild(sl);
  };
  thumbsEl.addEventListener('mousedown', (e) => { const th = e.target.closest('.thumb'); if (!th) return; if (Ed.editing) Ed.endEdit(); Ed.go(+th.dataset.i); thumbsEl.focus(); });
  thumbsEl.addEventListener('contextmenu', (e) => { const th = e.target.closest('.thumb'); e.preventDefault(); if (th) Ed.go(+th.dataset.i); Ed.onThumbMenu && Ed.onThumbMenu(e); });
  let dragFrom = null;
  thumbsEl.addEventListener('dragstart', (e) => { const th = e.target.closest('.thumb'); dragFrom = th ? +th.dataset.i : null; e.dataTransfer.effectAllowed = 'move'; });
  thumbsEl.addEventListener('dragover', (e) => { if (dragFrom == null) return; e.preventDefault(); const th = e.target.closest('.thumb'); $$('.thumb', thumbsEl).forEach(x => x.classList.toggle('drop', x === th)); });
  thumbsEl.addEventListener('drop', (e) => { e.preventDefault(); const th = e.target.closest('.thumb'); if (dragFrom == null || !th) return; const to = +th.dataset.i, from = dragFrom; dragFrom = null; if (to === from) { renderThumbs(); return; } Ed.change('Move Slide', () => { const [s] = pres.slides.splice(from, 1); pres.slides.splice(to, 0, s); cur = to; }); });
  thumbsEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight' && !pres.rtl || e.key === 'ArrowLeft' && pres.rtl) { e.preventDefault(); Ed.go(Math.min(cur + 1, pres.slides.length - 1)); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' && !pres.rtl || e.key === 'ArrowRight' && pres.rtl) { e.preventDefault(); Ed.go(Math.max(cur - 1, 0)); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); Ed.deleteSlide(); }
    else if (e.key === 'Enter') { e.preventDefault(); Ed.onNewSlide && Ed.onNewSlide(); }
    else if (e.key === 'Home') { e.preventDefault(); Ed.go(0); } else if (e.key === 'End') { e.preventDefault(); Ed.go(pres.slides.length - 1); }
  });

  // ================================================================ stage
  let zoom = null; // null = fit
  Ed.zoom = () => zoom;
  Ed.scale = 1;
  Ed.setZoom = (z) => { zoom = z; layoutStage(); Ed.onZoom && Ed.onZoom(); };
  function layoutStage() {
    const pad = 36;
    const fit = Math.min((stageWrap.clientWidth - pad * 2) / pres.size.w, (stageWrap.clientHeight - pad * 2) / pres.size.h);
    const s = zoom || Math.max(0.05, fit);
    Ed.scale = s;
    stageEl.style.width = pres.size.w * s + 'px'; stageEl.style.height = pres.size.h * s + 'px';
    const sl = stageEl.firstElementChild; if (sl) { sl.style.transform = `scale(${s})`; sl.style.transformOrigin = '0 0'; }
    positionHandles();
  }
  Ed.layoutStage = layoutStage;
  function renderStage() {
    const s = Ed.slide();
    const sl = P.renderSlide(pres, s, cur, { editor: true });
    stageEl.innerHTML = ''; stageEl.appendChild(sl);
    stageEl.classList.toggle('show-grid', !!Ed.showGrid);
    layoutStage();
    // keep the edited text box editable after a re-render
    if (Ed.editing) { const el = stageEl.querySelector(`.obj[data-id="${Ed.editing}"] .tx`); if (el) { el.contentEditable = 'true'; } }
    markSelection();
  }
  Ed.renderStage = renderStage;
  Ed.renderAll = () => {
    if (!pres) return;
    cur = FW.clamp(cur, 0, pres.slides.length - 1);
    renderThumbs(); renderStage();
    if (document.activeElement !== notesEl) notesEl.value = Ed.slide().notes || '';
    notesEl.dir = pres.rtl || FW.isRTLText(notesEl.value) ? 'rtl' : 'auto';
    Ed.onChange && Ed.onChange();
  };
  Ed.go = (i) => {
    if (i === cur && stageEl.firstElementChild) return;
    if (Ed.editing) Ed.endEdit();
    cur = FW.clamp(i, 0, pres.slides.length - 1); Ed.sel = [];
    $$('.thumb', thumbsEl).forEach(x => x.classList.toggle('active', +x.dataset.i === cur));
    const th = thumbsEl.querySelector(`.thumb[data-i="${cur}"]`); if (th) th.scrollIntoView({ block: 'nearest' });
    renderStage();
    notesEl.value = Ed.slide().notes || '';
    notesEl.dir = pres.rtl || FW.isRTLText(notesEl.value) ? 'rtl' : 'auto';
    Ed.onChange && Ed.onChange();
  };
  new ResizeObserver(() => pres && layoutStage()).observe(stageWrap);

  // ================================================================ selection handles
  const handles = $('#handles');
  function markSelection() {
    $$('.obj', stageEl).forEach(el => el.classList.toggle('selected', Ed.sel.includes(el.dataset.id)));
    positionHandles();
    Ed.onSelect && Ed.onSelect();
  }
  Ed.select = (ids, add) => { if (Ed.editing && !(ids || []).includes(Ed.editing)) Ed.endEdit(); Ed.sel = add ? Array.from(new Set(Ed.sel.concat(ids))) : (ids || []); markSelection(); };
  function positionHandles() {
    handles.innerHTML = '';
    if (!pres) return;
    const objs = Ed.selObjs(); if (!objs.length) return;
    const R = stageEl.getBoundingClientRect(), W = stageWrap.getBoundingClientRect();
    const s = Ed.scale; const ox = R.left - W.left + stageWrap.scrollLeft, oy = R.top - W.top + stageWrap.scrollTop;
    for (const o of objs) {
      const box = document.createElement('div'); box.className = 'hbox' + (Ed.editing === o.id ? ' editing' : '');
      box.style.left = ox + o.x * s + 'px'; box.style.top = oy + o.y * s + 'px'; box.style.width = o.w * s + 'px'; box.style.height = o.h * s + 'px';
      if (o.rot) box.style.transform = `rotate(${o.rot}deg)`;
      if (objs.length === 1) {
        for (const h of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) { const k = document.createElement('div'); k.className = 'hd hd-' + h; k.dataset.h = h; box.appendChild(k); }
        const rt = document.createElement('div'); rt.className = 'hd-rot'; rt.dataset.h = 'rot'; rt.title = t('Rotate'); box.appendChild(rt);
      }
      handles.appendChild(box);
    }
  }
  Ed.positionHandles = positionHandles;
  stageWrap.addEventListener('scroll', positionHandles);

  // ================================================================ mouse on the stage
  const toSlide = (e) => { const R = stageEl.getBoundingClientRect(); return { x: (e.clientX - R.left) / Ed.scale, y: (e.clientY - R.top) / Ed.scale }; };
  Ed.drawMode = null; // shape key or 'textbox' while drawing a new object
  stageWrap.addEventListener('mousedown', (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    if (!pres) return;
    const handle = e.target.closest('.hd, .hd-rot');
    const objEl = e.target.closest('#stage .obj');
    // drawing a new shape or text box
    if (Ed.drawMode && e.button === 0) { e.preventDefault(); startDraw(e); return; }
    if (Ed.editing && objEl && objEl.dataset.id === Ed.editing) return; // caret placement inside the text
    if (e.button === 2) { if (objEl && !Ed.sel.includes(objEl.dataset.id)) Ed.select([objEl.dataset.id]); return; }
    if (handle) { e.preventDefault(); startResize(e, handle.dataset.h); return; }
    if (objEl && !objEl.closest('.locked-obj')) {
      const id = objEl.dataset.id; const o = Ed.obj(id);
      if (o && o.locked) { Ed.select([]); return; }
      e.preventDefault();
      if (Ed.editing) Ed.endEdit();
      // a second click on a selected text box starts typing
      const wasSel = Ed.sel.length === 1 && Ed.sel[0] === id;
      if (e.shiftKey || e.ctrlKey) Ed.select(Ed.sel.includes(id) ? Ed.sel.filter(x => x !== id) : Ed.sel.concat(id));
      else if (!Ed.sel.includes(id)) Ed.select([id]);
      startMove(e, wasSel && o.type !== 'image' ? id : null);
      return;
    }
    // inside the selection box of a selected object (text area padding)
    if (Ed.editing) Ed.endEdit();
    if (e.target.closest('.hbox')) return;
    e.preventDefault();
    Ed.select([]);
    startMarquee(e);
    stageWrap.focus({ preventScroll: true });
  });
  stageWrap.addEventListener('dblclick', (e) => {
    const objEl = e.target.closest('#stage .obj'); if (!objEl) return;
    const o = Ed.obj(objEl.dataset.id); if (!o) return;
    if (o.type === 'image') { Ed.onImageDbl && Ed.onImageDbl(o); return; }
    Ed.startEdit(o.id, e);
  });
  function startMove(e, clickToEdit) {
    const start = toSlide(e); const objs = Ed.selObjs(); const orig = objs.map(o => ({ o, x: o.x, y: o.y }));
    let moved = false;
    const els = objs.map(o => stageEl.querySelector(`.obj[data-id="${o.id}"]`));
    const mv = (ev) => {
      const p = toSlide(ev); let dx = p.x - start.x, dy = p.y - start.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 3 / Ed.scale) return;
      moved = true;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      // snap to the slide centre and edges
      const o0 = orig[0];
      const snap = (v, size, total) => { for (const target of [0, total / 2 - size / 2, total - size]) if (Math.abs(v - target) < 6 / Ed.scale) return target; return v; };
      if (Ed.snap !== false && orig.length === 1) { dx = snap(o0.x + dx, o0.o.w, pres.size.w) - o0.x; dy = snap(o0.y + dy, o0.o.h, pres.size.h) - o0.y; }
      orig.forEach((r, i) => { r.o.x = Math.round(r.x + dx); r.o.y = Math.round(r.y + dy); if (els[i]) { els[i].style.left = r.o.x + 'px'; els[i].style.top = r.o.y + 'px'; } });
      positionHandles();
    };
    const up = () => {
      window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up);
      if (moved) { const nv = orig.map(r => [r.o.x, r.o.y]); orig.forEach(r => { r.o.x = r.x; r.o.y = r.y; }); Ed.change('Move', () => orig.forEach((r, i) => { r.o.x = nv[i][0]; r.o.y = nv[i][1]; })); }
      else if (clickToEdit) Ed.startEdit(clickToEdit, e);
    };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  }
  function startResize(e, h) {
    const o = Ed.selObjs()[0]; if (!o) return;
    const start = toSlide(e); const g0 = { x: o.x, y: o.y, w: o.w, h: o.h, rot: o.rot || 0 };
    const el = stageEl.querySelector(`.obj[data-id="${o.id}"]`);
    const keepRatio = o.type === 'image';
    const cx = g0.x + g0.w / 2, cy = g0.y + g0.h / 2;
    const mv = (ev) => {
      const p = toSlide(ev);
      if (h === 'rot') { let a = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90; if (ev.shiftKey) a = Math.round(a / 15) * 15; a = ((Math.round(a) % 360) + 360) % 360; o.rot = a; if (el) el.style.transform = a ? `rotate(${a}deg)` : ''; positionHandles(); return; }
      // work in the object's own (unrotated) axes
      const rad = -(g0.rot || 0) * Math.PI / 180; let dx = p.x - start.x, dy = p.y - start.y; [dx, dy] = [dx * Math.cos(rad) - dy * Math.sin(rad), dx * Math.sin(rad) + dy * Math.cos(rad)];
      let { x, y, w, h: hh } = g0;
      if (h.includes('e')) w = g0.w + dx; if (h.includes('s')) hh = g0.h + dy;
      if (h.includes('w')) { w = g0.w - dx; x = g0.x + dx; } if (h.includes('n')) { hh = g0.h - dy; y = g0.y + dy; }
      if ((keepRatio || ev.shiftKey) && h.length === 2) { const r = g0.w / g0.h; if (w / hh > r) w = hh * r; else hh = w / r; if (h.includes('w')) x = g0.x + g0.w - w; if (h.includes('n')) y = g0.y + g0.h - hh; }
      w = Math.max(8, w); hh = Math.max(8, hh);
      Object.assign(o, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hh) });
      if (el) { el.style.left = o.x + 'px'; el.style.top = o.y + 'px'; el.style.width = o.w + 'px'; el.style.height = o.h + 'px'; if (o.type === 'shape') { const svg = el.querySelector('svg.shp'); if (svg) svg.outerHTML = P.shapeSVG(o, pres.theme); } }
      positionHandles();
    };
    const up = () => {
      window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up);
      const nv = { x: o.x, y: o.y, w: o.w, h: o.h, rot: o.rot || 0 }; Object.assign(o, g0);
      if (nv.x !== g0.x || nv.y !== g0.y || nv.w !== g0.w || nv.h !== g0.h || nv.rot !== g0.rot) Ed.change(h === 'rot' ? 'Rotate' : 'Resize', () => Object.assign(o, nv));
    };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  }
  function startMarquee(e) {
    const start = toSlide(e); const box = document.createElement('div'); box.className = 'marquee'; stageEl.appendChild(box);
    const mv = (ev) => { const p = toSlide(ev); const x = Math.min(p.x, start.x), y = Math.min(p.y, start.y), w = Math.abs(p.x - start.x), h = Math.abs(p.y - start.y); Object.assign(box.style, { left: x * Ed.scale + 'px', top: y * Ed.scale + 'px', width: w * Ed.scale + 'px', height: h * Ed.scale + 'px' }); box.dataset.g = JSON.stringify({ x, y, w, h }); };
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); const g = box.dataset.g ? JSON.parse(box.dataset.g) : null; box.remove(); if (g && g.w > 3 && g.h > 3) Ed.select(Ed.slide().objs.filter(o => !o.locked && o.x >= g.x && o.y >= g.y && o.x + o.w <= g.x + g.w && o.y + o.h <= g.y + g.h).map(o => o.id)); };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  }
  function startDraw(e) {
    const kind = Ed.drawMode; const start = toSlide(e);
    const ghost = document.createElement('div'); ghost.className = 'marquee'; stageEl.appendChild(ghost);
    let g = { x: start.x, y: start.y, w: 0, h: 0 };
    const mv = (ev) => { const p = toSlide(ev); g = { x: Math.min(p.x, start.x), y: Math.min(p.y, start.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) }; if (ev.shiftKey) { const m = Math.max(g.w, g.h); g.w = g.h = m; } Object.assign(ghost.style, { left: g.x * Ed.scale + 'px', top: g.y * Ed.scale + 'px', width: g.w * Ed.scale + 'px', height: g.h * Ed.scale + 'px' }); };
    const up = () => {
      window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); ghost.remove();
      Ed.drawMode = null; stageWrap.classList.remove('drawing');
      if (g.w < 5 && g.h < 5) { g = kind === 'textbox' ? { x: start.x, y: start.y, w: 300, h: 50 } : { x: start.x, y: start.y, w: 160, h: P.SHAPES[kind] && P.SHAPES[kind].line ? 0 : 120 }; }
      const o = kind === 'textbox' ? { id: P.uid(), type: 'text', x: Math.round(g.x), y: Math.round(g.y), w: Math.max(40, Math.round(g.w)), h: Math.max(30, Math.round(g.h)), rot: 0, html: '', va: 'top', defSize: 18 }
        : { id: P.uid(), type: 'shape', shape: kind, x: Math.round(g.x), y: Math.round(g.y), w: Math.max(4, Math.round(g.w)), h: Math.max(P.SHAPES[kind] && P.SHAPES[kind].line ? 1 : 4, Math.round(g.h)), rot: 0, html: '', fill: 'accent1', line: P.SHAPES[kind] && P.SHAPES[kind].line ? 'accent1' : 'none', va: 'middle', defSize: 18 };
      if (P.SHAPES[kind] && P.SHAPES[kind].line && o.h < 4) { o.y -= 2; o.h = 4; }
      Ed.change('Insert', () => Ed.slide().objs.push(o));
      Ed.select([o.id]);
      if (kind === 'textbox') Ed.startEdit(o.id);
    };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  }

  // ================================================================ text editing
  Ed.startEdit = (id, ev) => {
    const o = Ed.obj(id); if (!o || o.type === 'image') return;
    if (Ed.editing && Ed.editing !== id) Ed.endEdit();
    Ed.sel = [id]; Ed.editing = id;
    const el = stageEl.querySelector(`.obj[data-id="${id}"]`); if (!el) return;
    const prompt = el.querySelector('.ph-prompt'); if (prompt) prompt.remove();
    const tx = el.querySelector('.tx');
    if (!tx.innerHTML.trim()) tx.innerHTML = `<p${pres.rtl ? ' dir="rtl"' : ''}><br></p>`;
    tx.contentEditable = 'true'; tx.spellcheck = true;
    el.classList.add('editing');
    tx.focus({ preventScroll: true });
    // caret where the user clicked, or at the end
    let placed = false;
    if (ev && document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(ev.clientX, ev.clientY); if (r && tx.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); placed = true; } }
    if (!placed) { const r = document.createRange(); r.selectNodeContents(tx); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    markSelection();
    Ed.onEditState && Ed.onEditState(true);
  };
  Ed.editEl = () => (Ed.editing ? stageEl.querySelector(`.obj[data-id="${Ed.editing}"] .tx`) : null);
  /** clean the edited HTML: only paragraphs, spans and line breaks are kept */
  Ed.cleanHTML = (tx) => {
    const d = tx.cloneNode(true);
    d.querySelectorAll('font').forEach(f => { const sp = document.createElement('span'); if (f.getAttribute('face')) sp.style.fontFamily = f.getAttribute('face'); if (f.getAttribute('color')) sp.style.color = f.getAttribute('color'); while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp); });
    // stray text or inline nodes outside paragraphs
    const kids = Array.from(d.childNodes); let curP = null;
    for (const n of kids) { if (n.nodeType === 1 && /^(P|TABLE)$/.test(n.tagName)) { curP = null; continue; } if (n.nodeType === 1 && /^(DIV|H\d|LI|UL|OL)$/.test(n.tagName)) { if (/^(UL|OL)$/.test(n.tagName)) { for (const li of Array.from(n.children)) { const p = document.createElement('p'); p.className = n.tagName === 'OL' ? 'nl' : 'bl'; p.innerHTML = li.innerHTML; d.insertBefore(p, n); } n.remove(); continue; } const p = document.createElement('p'); for (const a of n.attributes) p.setAttribute(a.name, a.value); p.innerHTML = n.innerHTML; n.replaceWith(p); curP = null; continue; } if (!curP) { curP = document.createElement('p'); d.insertBefore(curP, n); } curP.appendChild(n); }
    d.querySelectorAll('[contenteditable]').forEach(x => x.removeAttribute('contenteditable'));
    return d.innerHTML;
  };
  Ed.saveText = () => {
    const tx = Ed.editEl(); if (!tx) return;
    const o = Ed.obj(Ed.editing); if (!o) return;
    const html = Ed.cleanHTML(tx);
    const clean = P.isEmptyHTML(html) && !/<table/i.test(html) ? '' : html;
    if (clean !== (o.html || '')) {
      const before = snap(); o.html = clean; undo.push(before); redo = []; Suite.markDirty();
      Ed.renderThumb(cur);
    }
  };
  Ed.endEdit = () => {
    if (!Ed.editing) return;
    Ed.saveText();
    const id = Ed.editing; Ed.editing = null;
    const o = Ed.obj(id);
    // an empty text box that is not a placeholder disappears
    if (o && o.type === 'text' && !o.ph && !o.html) { const s = Ed.slide(); s.objs = s.objs.filter(x => x !== o); Ed.sel = []; }
    renderStage(); Ed.renderThumb(cur);
    Ed.onEditState && Ed.onEditState(false);
  };
  stageEl.addEventListener('input', (e) => {
    const tx = e.target.closest('.tx'); if (!tx || !Ed.editing) return;
    // a paragraph typed in Arabic reads right to left
    const sel = getSelection(); let n = sel.anchorNode; while (n && n.nodeName !== 'P' && n !== tx) n = n.parentNode;
    if (n && n.nodeName === 'P' && !n.hasAttribute('data-dirset')) { const rtl = FW.isRTLText(n.textContent); if (n.textContent.trim().length && (rtl ? n.getAttribute('dir') !== 'rtl' : n.getAttribute('dir') === 'rtl' && !pres.rtl)) { if (rtl) n.setAttribute('dir', 'rtl'); else n.removeAttribute('dir'); } }
    clearTimeout(Ed._thumbT); Ed._thumbT = setTimeout(() => { Ed.saveText(); }, 600);
    autoShrink(tx);
  });
  function autoShrink(tx) {
    const o = Ed.obj(Ed.editing); if (!o || !o.ph) return;
    const box = tx.parentElement;
    if (tx.scrollHeight > box.clientHeight + 2 && (o.autoShrink || 1) > 0.5) { o.autoShrink = Math.round(((o.autoShrink || 1) - 0.05) * 100) / 100; tx.style.fontSize = (o.defSize || 18) * o.autoShrink + 'pt'; }
  }
  stageEl.addEventListener('keydown', (e) => {
    if (!Ed.editing) return;
    if (e.key === 'Escape') { e.preventDefault(); const id = Ed.editing; Ed.endEdit(); Ed.select([id]); stageWrap.focus({ preventScroll: true }); return; }
    if (e.key === 'Tab') { e.preventDefault(); Ed.indent(e.shiftKey ? -1 : 1); return; }
  });
  stageEl.addEventListener('paste', (e) => {
    if (!Ed.editing) return;
    // keep pasted text clean (no foreign styles)
    const text = e.clipboardData.getData('text/plain'); const html = e.clipboardData.getData('text/html');
    if (html && /noon-slides/.test(html)) return;
    e.preventDefault();
    const lines = text.replace(/\r/g, '').split('\n');
    if (lines.length === 1) document.execCommand('insertText', false, text);
    else document.execCommand('insertHTML', false, lines.map(l => `<p${FW.isRTLText(l) ? ' dir="rtl"' : ''}>${esc(l) || '<br>'}</p>`).join(''));
  });
  /** paragraphs affected by a paragraph command: those in the selection while typing, otherwise every paragraph of the selected objects */
  Ed.paragraphs = () => {
    const tx = Ed.editEl();
    if (tx) {
      const s = getSelection(); if (!s.rangeCount) return [];
      const r = s.getRangeAt(0); const ps = Array.from(tx.querySelectorAll('p'));
      const hit = ps.filter(p => r.intersectsNode(p));
      if (hit.length) return hit;
      let n = r.startContainer; while (n && n.nodeName !== 'P' && n !== tx) n = n.parentNode; return n && n.nodeName === 'P' ? [n] : ps;
    }
    return null;
  };
  /** run fn(paragraphElement) on the affected paragraphs and store the result */
  Ed.paraCmd = (label, fn) => {
    const ps = Ed.paragraphs();
    if (ps) { ps.forEach(fn); Ed.saveText(); Ed.renderThumb(cur); Ed.onSelect && Ed.onSelect(); return; }
    const objs = Ed.selObjs().filter(o => o.type !== 'image'); if (!objs.length) return;
    Ed.change(label, () => objs.forEach(o => { const d = document.createElement('div'); d.innerHTML = o.html || `<p${pres.rtl ? ' dir="rtl"' : ''}><br></p>`; if (o.type === 'table') d.querySelectorAll('td').forEach(td => fn(td)); else d.querySelectorAll('p').forEach(fn); o.html = d.innerHTML; }));
  };
  /** character formatting: while typing it applies to the selected characters, otherwise to every character of the selected objects */
  Ed.runCmd = (label, css, execCmd) => {
    const tx = Ed.editEl();
    if (tx) {
      const s = getSelection();
      if (execCmd) { document.execCommand('styleWithCSS', false, true); document.execCommand(execCmd[0], false, execCmd[1]); }
      else if (s.rangeCount && !s.isCollapsed) {
        // wrap the selection in spans with the style
        document.execCommand('styleWithCSS', false, false);
        document.execCommand('fontSize', false, '7');
        tx.querySelectorAll('font[size="7"]').forEach(f => { const sp = document.createElement('span'); Object.assign(sp.style, css); while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp); sp.querySelectorAll('span').forEach(inner => { for (const k of Object.keys(css)) inner.style[k] = ''; }); });
      }
      Ed.saveText(); Ed.renderThumb(cur); return;
    }
    const objs = Ed.selObjs().filter(o => o.type !== 'image'); if (!objs.length) return;
    Ed.change(label, () => objs.forEach(o => {
      const d = document.createElement('div'); d.innerHTML = o.html || `<p><br></p>`;
      const ps = o.type === 'table' ? d.querySelectorAll('td') : d.querySelectorAll('p');
      ps.forEach(p => { p.querySelectorAll('span, b, i, u, strong, em').forEach(sp => { for (const k of Object.keys(css)) sp.style[k] = ''; }); Object.assign(p.style, css); });
      o.html = d.innerHTML;
      if (css.fontSize && !o.html) o.defSize = parseFloat(css.fontSize);
    }));
  };
  Ed.indent = (d) => Ed.paraCmd(d > 0 ? 'Increase List Level' : 'Decrease List Level', (p) => { const l = FW.clamp(+(p.dataset.lvl || 0) + d, 0, 4); if (l) p.dataset.lvl = l; else delete p.dataset.lvl; });

  // ================================================================ notes
  notesEl.addEventListener('input', () => { Ed.slide().notes = notesEl.value; notesEl.dir = pres.rtl || FW.isRTLText(notesEl.value) ? 'rtl' : 'auto'; Suite.markDirty(); });
  notesEl.addEventListener('focus', () => { if (Ed.editing) Ed.endEdit(); });

  // ================================================================ slides
  Ed.addSlide = (layout, at) => {
    const s = P.newSlide(pres, layout || (cur === 0 && Ed.slide() && Ed.slide().layout === 'title' ? 'titleContent' : (Ed.slide() ? Ed.slide().layout === 'title' ? 'titleContent' : Ed.slide().layout : 'titleContent')));
    if (pres.rtl) s.objs.forEach(o => { o.rtl = true; });
    Ed.change('New Slide', () => { pres.slides.splice(at == null ? cur + 1 : at, 0, s); cur = at == null ? cur + 1 : at; });
    return s;
  };
  Ed.duplicateSlide = () => { const s = Ed.slide(); const copy = { ...JSON.parse(JSON.stringify(s)), id: P.uid() }; copy.objs.forEach(o => { o.id = P.uid(); }); Ed.change('Duplicate Slide', () => { pres.slides.splice(cur + 1, 0, copy); cur++; }); };
  Ed.deleteSlide = () => { if (pres.slides.length <= 1) { Ed.change('Delete Slide', () => { pres.slides[0] = P.newSlide(pres, 'title'); }); return; } Ed.change('Delete Slide', () => { pres.slides.splice(cur, 1); cur = Math.min(cur, pres.slides.length - 1); }); };
  Ed.setLayout = (layout) => Ed.change('Layout', () => {
    const s = Ed.slide(); const old = s.objs.filter(o => o.ph); const others = s.objs.filter(o => !o.ph);
    const fresh = (P.LAYOUTS[layout] || P.LAYOUTS.blank).ph.map(d => P.placeholderObj(pres, d));
    // carry text over: title to title, the rest in order
    const oldTitle = old.find(o => o.ph === 'title'); const oldBodies = old.filter(o => o.ph !== 'title' && !P.isEmptyHTML(o.html));
    for (const f of fresh) { if (f.ph === 'title' && oldTitle) f.html = oldTitle.html; else if (f.ph !== 'title' && oldBodies.length) f.html = oldBodies.shift().html; }
    const leftovers = oldBodies.map(o => ({ ...o, ph: null, type: 'text' }));
    s.layout = layout; s.objs = fresh.concat(others, leftovers);
  });
  Ed.resetSlide = () => Ed.change('Reset', () => { const s = Ed.slide(); const defs = (P.LAYOUTS[s.layout] || P.LAYOUTS.blank).ph; for (const o of s.objs) { const d = defs.find(x => x.ph === o.ph); if (d) { const f = P.placeholderObj(pres, d); Object.assign(o, { x: f.x, y: f.y, w: f.w, h: f.h, rot: 0, autoShrink: null }); } } });
  Ed.deleteSelection = () => { const ids = new Set(Ed.sel); if (!ids.size) return; Ed.change('Delete', () => { const s = Ed.slide(); s.objs = s.objs.filter(o => !ids.has(o.id)); }); Ed.sel = []; markSelection(); };
  Ed.order = (how) => Ed.change('Arrange', () => {
    const s = Ed.slide(); const ids = new Set(Ed.sel); const picked = s.objs.filter(o => ids.has(o.id)); const rest = s.objs.filter(o => !ids.has(o.id));
    if (how === 'front') s.objs = rest.concat(picked); else if (how === 'back') s.objs = picked.concat(rest);
    else { for (const o of (how === 'forward' ? picked.slice().reverse() : picked)) { const i = s.objs.indexOf(o); const j = how === 'forward' ? Math.min(s.objs.length - 1, i + 1) : Math.max(0, i - 1); s.objs.splice(i, 1); s.objs.splice(j, 0, o); } }
  });
  Ed.align = (how) => Ed.change('Align', () => {
    const objs = Ed.selObjs(); if (!objs.length) return;
    const W = pres.size.w, H = pres.size.h;
    const box = objs.length > 1 ? { x1: Math.min(...objs.map(o => o.x)), y1: Math.min(...objs.map(o => o.y)), x2: Math.max(...objs.map(o => o.x + o.w)), y2: Math.max(...objs.map(o => o.y + o.h)) } : { x1: 0, y1: 0, x2: W, y2: H };
    for (const o of objs) {
      if (how === 'left') o.x = box.x1; if (how === 'right') o.x = box.x2 - o.w; if (how === 'center') o.x = Math.round((box.x1 + box.x2 - o.w) / 2);
      if (how === 'top') o.y = box.y1; if (how === 'bottom') o.y = box.y2 - o.h; if (how === 'middle') o.y = Math.round((box.y1 + box.y2 - o.h) / 2);
    }
  });
  Ed.nudge = (dx, dy) => { const objs = Ed.selObjs(); if (!objs.length) return; Ed.change('Move', () => objs.forEach(o => { o.x += dx; o.y += dy; })); };
})();
