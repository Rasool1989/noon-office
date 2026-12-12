/* Noon PDF — the page viewer shared by Noon PDF Reader and Noon PDF Editor (PDF.js underneath).
   Pages are drawn on demand; each page has a selectable text layer, clickable links, form fields and the
   editor's own layer of added items ("doc space": points from the page's top-left at its saved rotation). */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const PX = 96 / 72;                                // CSS pixels per point at 100 %
  const pdfjs = window.pdfjsLib;

  const V = window.PdfView = {
    sources: [],          // { pdf, bytes, name }
    pages: [],            // { id, src, index, rot, blank: {w,h}|null, proxy, origRot, view: [x0,y0,x1,y1] }
    zoom: 1, zoomMode: 'width', viewRot: 0, layout: 'single', night: false,
    cur: 0, sel: new Set(), onPagesChanged: null, onRendered: null,
  };
  let seq = 0;
  const viewer = () => $('#viewer'), pagesEl = () => $('#pages');

  // ---------------------------------------------------------------- PDF.js set-up
  const assetUrl = (rel) => new URL(rel, location.href).href;
  let workerReady = null;
  const setupWorker = () => workerReady || (workerReady = (async () => {
    const A = window.NOON_PDF_ASSETS;
    try {
      let src = A && A['pdf.worker.min.js'];
      if (src) src = new TextDecoder().decode(Uint8Array.from(atob(src), c => c.charCodeAt(0)));
      else { const r = await fetch('vendor/pdf.worker.min.js'); if (r.ok) src = await r.text(); }
      if (src) {
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        try { pdfjs.GlobalWorkerOptions.workerPort = new Worker(url); return; } catch {}
        pdfjs.GlobalWorkerOptions.workerSrc = url; return;
      }
    } catch {}
    pdfjs.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
  })());
  V.openBytes = async (bytes, name, password) => {
    await setupWorker();
    const params = { data: bytes.slice(), isEvalSupported: false, password, useSystemFonts: true };
    if (!window.NOON_PDF_ASSETS) { params.standardFontDataUrl = assetUrl('standard_fonts/'); }
    const pdf = await pdfjs.getDocument(params).promise;
    const src = V.sources.push({ pdf, bytes, name }) - 1;
    // only the first page is read now; the others are read when they come near the screen (V.ensure) and until
    // then take the first page's size — reading all 2000 pages of a book up front cost seconds and memory
    const first = await pdf.getPage(1);
    const list = [];
    for (let i = 0; i < pdf.numPages; i++) {
      list.push({ id: 'p' + (++seq), src, index: i, rot: 0, blank: null, proxy: i ? null : first, origRot: first.rotate || 0, view: first.view.slice() });
    }
    return { src, pages: list, pdf };
  };
  /** read a page's own details from the PDF (size, rotation) the first time it is needed */
  V.ensure = (p) => {
    if (!p || p.blank || p.proxy) return Promise.resolve(p);
    if (p._loading) return p._loading;
    const src = V.sources[p.src];
    if (!src) return Promise.resolve(p);
    return (p._loading = src.pdf.getPage(p.index + 1).then((proxy) => {
      const oldW = V.sizeAt(p, V.effRot(p));
      p.proxy = proxy; p.origRot = proxy.rotate || 0; p.view = proxy.view.slice();
      delete p._loading;
      const now = V.sizeAt(p, V.effRot(p));
      if (Math.abs(now.w - oldW.w) > 0.5 || Math.abs(now.h - oldW.h) > 0.5) {
        // this page differs from the first one: resize its box, keeping the reading position still
        const el = V.pageEl(p);
        if (el) {
          const vw = viewer(), above = el.offsetTop < vw.scrollTop, h0 = el.offsetHeight;
          sizePage(p, el);
          if (above) vw.scrollTop += el.offsetHeight - h0;
        }
        const th = $(`#thumbs .th[data-id="${p.id}"] .th-img`);
        if (th) { const e = V.sizeAt(p, V.docRot(p)); th.style.height = Math.round(112 * e.h / e.w) + 'px'; }
      }
      return p;
    }));
  };
  V.ensureAll = async (list) => { for (const p of list || V.pages) if (!p.proxy && !p.blank) await V.ensure(p); };
  V.reset = () => {
    for (const s of V.sources) try { s.pdf.destroy(); } catch {}
    V.sources = []; V.pages = []; V.sel.clear(); V.cur = 0; textCache.clear(); V.findState = null;
    pagesEl().innerHTML = ''; $('#thumbs').innerHTML = ''; $('#outline').innerHTML = '';
  };
  V.newBlank = (w = 595.28, h = 841.89) => ({ id: 'p' + (++seq), src: -1, index: -1, rot: 0, blank: { w, h }, proxy: null, origRot: 0, view: [0, 0, w, h] });

  // ---------------------------------------------------------------- geometry
  V.docRot = (p) => ((p.origRot + p.rot) % 360 + 360) % 360;
  V.effRot = (p) => ((V.docRot(p) + V.viewRot) % 360 + 360) % 360;
  /** size of the page in points at a rotation */
  V.sizeAt = (p, rot) => { const w = p.view[2] - p.view[0], h = p.view[3] - p.view[1]; return rot % 180 ? { w: h, h: w } : { w, h }; };
  V.docSize = (p) => V.sizeAt(p, V.docRot(p));
  /** user-space → doc-space (points, y down) matrix for a page, like PDF.js's viewport at scale 1 */
  V.docMatrix = (p) => {
    const [x0, y0, x1, y1] = p.view, r = V.docRot(p);
    if (r === 90) return [0, 1, 1, 0, -y0, -x0];
    if (r === 180) return [-1, 0, 0, 1, x1, -y0];
    if (r === 270) return [0, -1, -1, 0, y1, x1];
    return [1, 0, 0, -1, -x0, y1];
  };
  V.invert = (m) => { const [a, b, c, d, e, f] = m, det = a * d - b * c; return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]; };
  V.apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const scale = () => V.zoom * PX;
  /** client point → doc-space point of a page */
  V.toDoc = (p, cx, cy) => {
    const el = V.pageEl(p); if (!el) return [0, 0];
    const r = el.getBoundingClientRect(), s = scale();
    let x = (cx - r.left) / s, y = (cy - r.top) / s;
    const { w, h } = V.docSize(p), vr = V.viewRot;
    if (vr === 90) [x, y] = [y, h - x]; else if (vr === 180) [x, y] = [w - x, h - y]; else if (vr === 270) [x, y] = [w - y, x];
    return [x, y];
  };
  V.pageEl = (p) => pagesEl().querySelector(`.pg[data-id="${p.id}"]`);
  V.pageById = (id) => V.pages.find(p => p.id === id);
  V.indexOf = (p) => V.pages.indexOf(p);

  // ---------------------------------------------------------------- building the page list
  let io = null, fio = null;
  V.build = () => {
    const host = pagesEl();
    host.innerHTML = '';
    host.classList.toggle('two', V.layout === 'two');
    if (io) io.disconnect();
    if (fio) fio.disconnect();
    io = new IntersectionObserver((ents) => { for (const e of ents) if (e.isIntersecting) renderPage(e.target); }, { root: viewer(), rootMargin: '700px 0px' });
    // pages far from the screen give their pixels back (a 2000-page book kept every page it had shown: gigabytes)
    fio = new IntersectionObserver((ents) => { for (const e of ents) if (!e.isIntersecting) releasePage(e.target); }, { root: viewer(), rootMargin: '2500px 0px' });
    V.pages.forEach((p, i) => {
      const el = document.createElement('div');
      el.className = 'pg'; el.dataset.id = p.id; el.dataset.n = i + 1;
      el.innerHTML = `<canvas class="pg-canvas"></canvas><div class="textLayer"></div><div class="pg-links"></div><div class="pg-doc"><div class="pg-forms"></div><div class="pg-objs"></div></div>`;
      host.appendChild(el);
      sizePage(p, el);
      io.observe(el); fio.observe(el);
    });
    V.updateStatus();
    V.buildThumbs();
    if (V.onPagesChanged) V.onPagesChanged();
  };
  function sizePage(p, el) {
    const s = scale(), e = V.sizeAt(p, V.effRot(p)), d = V.docSize(p);
    el.style.width = Math.round(e.w * s) + 'px'; el.style.height = Math.round(e.h * s) + 'px';
    el.style.setProperty('--scale-factor', s);
    const doc = el.querySelector('.pg-doc'), W = d.w * s, H = d.h * s;
    doc.style.width = W + 'px'; doc.style.height = H + 'px';
    doc.style.transform = V.viewRot === 90 ? `translate(${H}px,0) rotate(90deg)` : V.viewRot === 180 ? `translate(${W}px,${H}px) rotate(180deg)` : V.viewRot === 270 ? `translate(0,${W}px) rotate(270deg)` : '';
    el.dataset.scale = '';
  }
  V.relayout = () => {
    const vr = viewer().getBoundingClientRect();
    $$('.pg', pagesEl()).forEach(el => { const p = V.pageById(el.dataset.id); if (!p) return; if (el.dataset.rendered) { const r = el.getBoundingClientRect(); if (r.bottom < vr.top - 2500 || r.top > vr.bottom + 2500) releasePage(el); } sizePage(p, el); if (el.dataset.rendered) el.dataset.rendered = 'stale'; });
    // re-render what is visible
    $$('.pg', pagesEl()).forEach(el => { const r = el.getBoundingClientRect(), vr = viewer().getBoundingClientRect(); if (r.bottom > vr.top - 700 && r.top < vr.bottom + 700) renderPage(el); });
    if (V.onRelayout) V.onRelayout();
  };

  // ---------------------------------------------------------------- drawing one page
  const renderTasks = new WeakMap();
  function releasePage(el) {
    if (!el.dataset.rendered) return;
    const old = renderTasks.get(el); if (old) try { old.cancel(); } catch {}
    renderTasks.delete(el);
    el.dataset.rendered = '';
    const c = el.querySelector('.pg-canvas'); c.width = 0; c.height = 0;
    el.querySelector('.textLayer').innerHTML = ''; el.querySelector('.pg-links').innerHTML = '';
    el.__textDivs = null;
    const p = V.pageById(el.dataset.id);
    if (p && p.proxy) try { p.proxy.cleanup(); } catch {}
  }
  V.releasePage = releasePage;
  async function renderPage(el) {
    const p = V.pageById(el.dataset.id); if (!p) return;
    if (!p.proxy && !p.blank) { await V.ensure(p); if (!p.proxy) return; }
    const key = `${V.zoom}|${V.effRot(p)}|${V.night}`;
    if (el.dataset.rendered === key) return;
    el.dataset.rendered = key;
    const old = renderTasks.get(el); if (old) try { old.cancel(); } catch {}
    const canvas = el.querySelector('.pg-canvas'), s = scale(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    const e = V.sizeAt(p, V.effRot(p));
    if (p.blank) {
      canvas.width = Math.round(e.w * s * dpr); canvas.height = Math.round(e.h * s * dpr);
      const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
      el.querySelector('.textLayer').innerHTML = ''; el.querySelector('.pg-links').innerHTML = '';
      if (V.onRendered) V.onRendered(p, el);
      return;
    }
    const vp = p.proxy.getViewport({ scale: s, rotation: V.effRot(p) });
    const off = document.createElement('canvas');
    off.width = Math.floor(vp.width * dpr); off.height = Math.floor(vp.height * dpr);
    const task = p.proxy.render({ canvasContext: off.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null, annotationMode: pdfjs.AnnotationMode.ENABLE_FORMS });
    renderTasks.set(el, task);
    try { await task.promise; } catch (err) { if (err && err.name === 'RenderingCancelledException') return; console.warn(err); }
    if (el.dataset.rendered !== key) return;
    canvas.width = off.width; canvas.height = off.height;
    canvas.getContext('2d').drawImage(off, 0, 0);
    off.width = off.height = 0;   // free the work canvas now, not at the next garbage collection
    canvas.style.width = vp.width + 'px'; canvas.style.height = vp.height + 'px';
    // selectable text
    const tl = el.querySelector('.textLayer');
    tl.innerHTML = '';
    try {
      const tc = await textOf(p);
      const divs = [];
      await pdfjs.renderTextLayer({ textContentSource: tc.content, container: tl, viewport: vp, textDivs: divs }).promise;
      el.__textDivs = divs;
      if (V.findState) markFindOnPage(p, el);
    } catch (err) { console.warn(err); }
    // links
    const ll = el.querySelector('.pg-links'); ll.innerHTML = '';
    try {
      const anns = await p.proxy.getAnnotations({ intent: 'display' });
      p.annots = anns;
      for (const a of anns) {
        if (a.subtype !== 'Link' || (!a.url && !a.dest && a.unsafeUrl == null)) continue;
        const r = vp.convertToViewportRectangle(a.rect);
        const L = document.createElement('a');
        L.className = 'pg-link'; L.href = a.url || '#';
        L.style.cssText = `left:${Math.min(r[0], r[2])}px;top:${Math.min(r[1], r[3])}px;width:${Math.abs(r[2] - r[0])}px;height:${Math.abs(r[3] - r[1])}px`;
        L.title = a.url || t('Go to');
        L.onclick = (ev) => { ev.preventDefault(); if (V.tool && V.tool !== 'select' && V.tool !== 'hand') return; if (a.url) { if (host.openExternal) host.openExternal(a.url); else window.open(a.url, '_blank', 'noopener'); } else V.goToDest(a.dest, p.src); };
        ll.appendChild(L);
      }
    } catch {}
    if (V.onRendered) V.onRendered(p, el);
  }
  V.renderPage = renderPage;

  // ---------------------------------------------------------------- text content (cached) with a search index
  const textCache = new Map();
  const normCh = (c) => c.replace(/[ً-ٰٟـ]/g, '');
  function textOf(p) {
    if (textCache.has(p.id)) return textCache.get(p.id);
    const pr = (async () => {
      if (p.blank) return { content: { items: [], styles: {} }, items: [], text: '', starts: [] };
      await V.ensure(p);
      const content = await p.proxy.getTextContent({ includeMarkedContent: false });
      const items = content.items.filter(it => 'str' in it);
      let text = ''; const starts = [];
      for (const it of items) { starts.push(text.length); text += it.str + (it.hasEOL ? '\n' : ''); }
      return { content, items, text, starts };
    })();
    textCache.set(p.id, pr);
    return pr;
  }
  V.textOf = textOf;

  // ---------------------------------------------------------------- navigation and zoom
  V.goTo = (i, opts = {}) => {
    i = Math.max(0, Math.min(V.pages.length - 1, i));
    const p = V.pages[i]; if (!p) return;
    const el = V.pageEl(p); if (!el) return;
    const vw = viewer();
    vw.scrollTop = el.offsetTop - 8 + (opts.y || 0);
    if (opts.x != null) vw.scrollLeft = el.offsetLeft + opts.x - 40;
    V.cur = i; V.updateStatus();
  };
  V.goToDest = async (dest, src) => {
    try {
      const pdf = V.sources[src || 0].pdf;
      const d = typeof dest === 'string' ? await pdf.getDestination(dest) : dest;
      if (!d) return;
      const idx = typeof d[0] === 'object' ? await pdf.getPageIndex(d[0]) : d[0];
      const pi = V.pages.findIndex(p => p.src === (src || 0) && p.index === idx);
      if (pi < 0) return;
      let y = 0;
      if (d[1] && d[1].name === 'XYZ' && d[3] != null) { const pt = V.apply(V.docMatrix(V.pages[pi]), d[2] || 0, d[3]); y = Math.max(0, pt[1] * scale() - 10); }
      V.goTo(pi, { y });
    } catch (e) { console.warn(e); }
  };
  V.currentFromScroll = () => {
    const vw = viewer(), mid = vw.scrollTop + vw.clientHeight * 0.35;
    const els = $$('.pg', pagesEl());
    // pages go down the screen in order: halve the search instead of measuring all of them on every scroll
    let lo = 0, hi = els.length - 1, best = 0;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (els[m].offsetTop <= mid) { best = m; lo = m + 1; } else hi = m - 1; }
    if (best !== V.cur) { V.cur = best; V.updateStatus(); V.markThumb(); }
  };
  V.setZoom = (z, mode) => {
    const vw = viewer(), p = V.pages[V.cur];
    const el = p && V.pageEl(p);
    const rel = el ? (vw.scrollTop - el.offsetTop) / Math.max(1, el.offsetHeight) : 0;
    V.zoom = Math.max(0.1, Math.min(6, z)); V.zoomMode = mode || 'custom';
    V.relayout();
    if (el) vw.scrollTop = el.offsetTop + rel * el.offsetHeight;
    V.updateStatus();
  };
  V.fit = (mode) => {
    const vw = viewer(), p = V.pages[V.cur] || V.pages[0]; if (!p) return;
    const e = V.sizeAt(p, V.effRot(p)), cols = V.layout === 'two' ? 2 : 1;
    const zw = (vw.clientWidth - 40 - (cols - 1) * 14) / cols / (e.w * PX), zh = (vw.clientHeight - 24) / (e.h * PX);
    V.setZoom(mode === 'page' ? Math.min(zw, zh) : zw, mode);
  };
  V.updateStatus = () => {
    const n = V.pages.length;
    const pi = $('#pg-input'); if (pi && document.activeElement !== pi) pi.value = n ? Suite.digits(String(V.cur + 1), FW.lang && FW.lang() === 'ar') : '';
    const of = $('#pg-of'); if (of) of.textContent = '/ ' + Suite.digits(String(n), FW.lang && FW.lang() === 'ar');
    const z = Math.round(V.zoom * 100) + '%';
    const zi = $('#zoom-input'); if (zi && document.activeElement !== zi) zi.value = z;
    const zb = $('#sb-zoom'); if (zb) zb.textContent = z;
    const zs = $('#zoom-slider'); if (zs) zs.value = Math.round(V.zoom * 100);
    const sp = $('#sb-page'); if (sp) sp.textContent = n ? `${t('Page')} ${V.cur + 1} ${t('of')} ${n}` : '';
  };

  // ---------------------------------------------------------------- thumbnails & bookmarks
  let tio = null, tfo = null;
  V.buildThumbs = () => {
    const box = $('#thumbs'); box.innerHTML = '';
    if (tio) tio.disconnect();
    if (tfo) tfo.disconnect();
    tio = new IntersectionObserver((ents) => { for (const e of ents) if (e.isIntersecting) drawThumb(e.target); }, { root: box, rootMargin: '300px 0px' });
    // thumbnails far out of the pane give their pixels back too
    tfo = new IntersectionObserver((ents) => { for (const e of ents) if (!e.isIntersecting && e.target.dataset.done) { const c = e.target.querySelector('canvas'); c.width = 0; c.height = 0; e.target.dataset.done = ''; } }, { root: box, rootMargin: '3000px 0px' });
    V.pages.forEach((p, i) => {
      const d = document.createElement('div');
      d.className = 'th'; d.dataset.id = p.id; d.draggable = !!V.canEdit;
      const e = V.sizeAt(p, V.docRot(p)), w = 112, h = Math.round(w * e.h / e.w);
      d.innerHTML = `<div class="th-img" style="width:${w}px;height:${h}px"><canvas></canvas></div><div class="th-no">${i + 1}</div>`;
      box.appendChild(d); tio.observe(d); tfo.observe(d);
    });
    V.markThumb();
  };
  async function drawThumb(d) {
    const p = V.pageById(d.dataset.id); if (!p || d.dataset.done) return;
    d.dataset.done = 1;
    const c = d.querySelector('canvas'), box = d.querySelector('.th-img');
    const w = parseFloat(box.style.width) * 2, e = V.sizeAt(p, V.docRot(p)), s = w / e.w;
    c.width = Math.round(w); c.height = Math.round(e.h * s);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (p.blank) return;
    await V.ensure(p);
    try { await p.proxy.render({ canvasContext: g, viewport: p.proxy.getViewport({ scale: s, rotation: V.docRot(p) }) }).promise; } catch {}
  }
  V.refreshThumb = (p) => { const d = $(`#thumbs .th[data-id="${p.id}"]`); if (d) { d.dataset.done = ''; drawThumb(d); } };
  V.markThumb = () => {
    const cur = V.pages[V.cur];
    $$('#thumbs .th').forEach(d => { d.classList.toggle('cur', cur && d.dataset.id === cur.id); d.classList.toggle('sel', V.sel.has(d.dataset.id)); });
    const c = cur && $(`#thumbs .th[data-id="${cur.id}"]`);
    if (c) { const box = $('#thumbs'), r = c.getBoundingClientRect(), br = box.getBoundingClientRect(); if (r.top < br.top || r.bottom > br.bottom) box.scrollTop += r.top - br.top - 40; }
  };
  V.buildOutline = async () => {
    const box = $('#outline'); box.innerHTML = '';
    const src = V.sources[0]; if (!src) return;
    let ol = null; try { ol = await src.pdf.getOutline(); } catch {}
    if (!ol || !ol.length) { box.innerHTML = `<div class="ol-empty">${esc(t('This document has no bookmarks.'))}</div>`; return false; }
    const mk = (items, depth) => {
      const ul = document.createElement('ul');
      for (const it of items) {
        const li = document.createElement('li');
        const row = document.createElement('div'); row.className = 'ol-row'; row.style.paddingInlineStart = (depth * 14 + 4) + 'px';
        row.innerHTML = `${it.items && it.items.length ? '<span class="ol-tw">▾</span>' : '<span class="ol-tw"></span>'}<span class="ol-t" dir="auto">${esc(it.title)}</span>`;
        row.onclick = (ev) => { if (ev.target.classList.contains('ol-tw') && it.items.length) { li.classList.toggle('closed'); ev.target.textContent = li.classList.contains('closed') ? (FW.lang && FW.lang() === 'ar' ? '◂' : '▸') : '▾'; return; } if (it.dest) V.goToDest(it.dest, 0); else if (it.url) window.open(it.url, '_blank'); };
        li.appendChild(row);
        if (it.items && it.items.length) li.appendChild(mk(it.items, depth + 1));
        ul.appendChild(li);
      }
      return ul;
    };
    box.appendChild(mk(ol, 0));
    return true;
  };

  // ---------------------------------------------------------------- find
  const norm = (s, mc) => { let out = '', map = []; for (let i = 0; i < s.length; i++) { const c = s[i]; if (/[ً-ٰٟـ]/.test(c)) continue; let k = c; if (!mc) k = k.toLowerCase(); k = k.replace(/[أإآ]/, 'ا').replace('ى', 'ي').replace('ة', 'ه'); out += k; map.push(i); } return { out, map }; };
  V.find = async (query, dir = 1, matchCase = false) => {
    const q = norm(String(query).trim(), matchCase).out;
    if (!q) { V.findState = null; clearFindMarks(); return { total: 0 }; }
    if (!V.findState || V.findState.q !== q || V.findState.mc !== matchCase) {
      // gather all matches
      const all = [];
      for (const p of V.pages) {
        const tc = await textOf(p), n = norm(tc.text, matchCase);
        let i = -1;
        while ((i = n.out.indexOf(q, i + 1)) >= 0) all.push({ p, a: n.map[i], b: n.map[i + q.length - 1] + 1 });
      }
      V.findState = { q, mc: matchCase, all, i: -1 };
    }
    const S = V.findState;
    if (!S.all.length) { clearFindMarks(); return { total: 0 }; }
    if (S.i < 0) { const from = V.cur; S.i = S.all.findIndex(m => V.indexOf(m.p) >= from); if (S.i < 0) S.i = 0; if (dir < 0) S.i = (S.i - 1 + S.all.length) % S.all.length; }
    else S.i = (S.i + dir + S.all.length) % S.all.length;
    const m = S.all[S.i];
    const pi = V.indexOf(m.p);
    V.goTo(pi);
    const el = V.pageEl(m.p);
    await renderPage(el);
    $$('.pg', pagesEl()).forEach(e => { const pp = V.pageById(e.dataset.id); if (pp && e.__textDivs) markFindOnPage(pp, e); });
    const cur = CSS.highlights && CSS.highlights.get('pdf-find-cur');
    const r = cur && [...cur][0];
    if (r) { const rr = document.createRange(); rr.setStart(r.startContainer, r.startOffset); rr.setEnd(r.endContainer, r.endOffset); const b = rr.getBoundingClientRect(), vb = viewer().getBoundingClientRect(); viewer().scrollTop += b.top - vb.top - vb.height / 3; }
    return { total: S.all.length, index: S.i };
  };
  const HL = (typeof Highlight === 'function' && window.CSS && CSS.highlights) ? { all: new Highlight(), cur: new Highlight() } : null;
  if (HL) { CSS.highlights.set('pdf-find', HL.all); CSS.highlights.set('pdf-find-cur', HL.cur); }
  function clearFindMarks() { if (HL) { HL.all.clear(); HL.cur.clear(); } }
  V.clearFind = () => { V.findState = null; clearFindMarks(); };
  async function markFindOnPage(p, el) {
    const S = V.findState; if (!S || !HL || !el.__textDivs) return;
    const tc = await textOf(p);
    // remove old ranges of this page
    for (const set of [HL.all, HL.cur]) for (const r of [...set]) if (!r.startContainer.isConnected || el.contains(r.startContainer)) set.delete(r);
    S.all.forEach((m, k) => {
      if (m.p !== p) return;
      for (let i = 0; i < tc.items.length; i++) {
        const st = tc.starts[i], en = st + tc.items[i].str.length;
        if (en <= m.a || st >= m.b) continue;
        const node = el.__textDivs[i] && el.__textDivs[i].firstChild; if (!node) continue;
        const a = Math.max(0, m.a - st), b = Math.min(node.length, m.b - st);
        if (b <= a) continue;
        const r = new StaticRange({ startContainer: node, startOffset: a, endContainer: node, endOffset: b });
        (k === S.i ? HL.cur : HL.all).add(r);
      }
    });
  }

  // ---------------------------------------------------------------- scrolling, hand tool
  V.init = () => {
    const vw = viewer();
    vw.addEventListener('scroll', () => { V.currentFromScroll(); });
    let pan = null;
    vw.addEventListener('mousedown', (e) => {
      if (!(V.tool === 'hand' || V.spaceDown) || e.button !== 0) return;
      e.preventDefault(); pan = { x: e.clientX, y: e.clientY, l: vw.scrollLeft, t: vw.scrollTop }; vw.classList.add('panning');
    });
    window.addEventListener('mousemove', (e) => { if (!pan) return; vw.scrollLeft = pan.l - (e.clientX - pan.x); vw.scrollTop = pan.t - (e.clientY - pan.y); });
    window.addEventListener('mouseup', () => { if (pan) { pan = null; vw.classList.remove('panning'); } });
    vw.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); V.setZoom(V.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
    let rz = 0;
    window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (V.zoomMode === 'width' || V.zoomMode === 'page') V.fit(V.zoomMode); }, 150); });
    $('#thumbs').addEventListener('click', (e) => {
      const d = e.target.closest('.th'); if (!d) return;
      const p = V.pageById(d.dataset.id), i = V.indexOf(p);
      if (e.ctrlKey || e.metaKey) { V.sel.has(p.id) ? V.sel.delete(p.id) : V.sel.add(p.id); }
      else if (e.shiftKey && V.sel.size) { const ids = V.pages.map(x => x.id); const a = Math.min(i, V.cur), b = Math.max(i, V.cur); V.sel.clear(); for (let k = a; k <= b; k++) V.sel.add(ids[k]); }
      else { V.sel.clear(); V.sel.add(p.id); }
      V.goTo(i); V.markThumb();
    });
  };
  V.selectedPages = () => { const s = V.pages.filter(p => V.sel.has(p.id)); return s.length ? s : (V.pages[V.cur] ? [V.pages[V.cur]] : []); };
})();
