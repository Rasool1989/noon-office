/* Noon PDF Editor — items added to pages (text, edited text, pictures, signatures, highlights, notes,
   drawings, whiteout), form filling, page operations and undo. Items live in "doc space" (points from the
   page's top-left at its saved rotation, y down) and are written into the PDF by save.js. */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const V = window.PdfView;
  const PX = 96 / 72;
  const AR = /[֐-ࣿיִ-﷿ﹰ-﻿]/;

  const E = window.PdfEdit = {
    objs: {},                  // page id → [items]
    forms: {},                 // field name → value (string | boolean)
    formsTouched: false,
    sel: null,                 // selected item id
    style: { family: 'Arial', size: 14, bold: false, italic: false, underline: false, color: '#000000', align: null, rtl: null,
      stroke: '#d9262e', fill: '', width: 2, hl: '#ffe54c', opacity: 1 },
    history: [], future: [],
  };
  let oseq = 0;
  const nid = () => 'o' + (++oseq) + Math.random().toString(36).slice(2, 5);
  const S = () => V.zoom * PX;
  const objsOf = (p) => (E.objs[p.id] || (E.objs[p.id] = []));
  const findObj = (id) => { for (const p of V.pages) { const o = (E.objs[p.id] || []).find(x => x.id === id); if (o) return { o, p }; } return null; };
  E.findObj = findObj;
  E.hasChanges = () => V.pages.some(p => (E.objs[p.id] || []).length) || E.formsTouched;

  // ---------------------------------------------------------------- undo
  const snap = () => JSON.stringify({ pages: V.pages.map(p => p.blank ? { id: p.id, src: p.src, index: p.index, rot: p.rot, blank: p.blank, origRot: p.origRot, view: p.view } : { id: p.id, src: p.src, index: p.index, rot: p.rot, blank: null }), objs: E.objs, forms: E.forms });
  const reg = new Map();                     // every page ever shown, so undo can bring deleted pages back
  E.register = () => { for (const p of V.pages) reg.set(p.id, p); };
  E.capture = () => { E.register(); E.history.push(snap()); if (E.history.length > 120) E.history.shift(); E.future = []; Suite.markDirty(); };
  const restore = (s) => {
    const d = JSON.parse(s);
    E.register();
    const old = reg;
    const sameOrder = d.pages.length === V.pages.length && d.pages.every((x, i) => V.pages[i].id === x.id && V.pages[i].rot === x.rot);
    V.pages = d.pages.map(x => Object.assign(old.get(x.id) || V.newBlank(), x));
    E.objs = d.objs; E.forms = d.forms; E.sel = null;
    if (sameOrder) E.renderAll(); else { V.build(); }
    Suite.markDirty();
  };
  E.undo = () => { if (!E.history.length) return; E.future.push(snap()); restore(E.history.pop()); };
  E.redo = () => { if (!E.future.length) return; E.history.push(snap()); restore(E.future.pop()); };

  // ---------------------------------------------------------------- drawing items on the page
  const css = (c) => c || 'transparent';
  E.fontCss = (fam) => `'${String(fam || 'Arial').replace(/'/g, '')}', 'Noto Naskh Arabic', Arial, sans-serif`;
  function itemHTML(o, s) {
    const rot = o.angle ? `;transform:rotate(${o.angle}deg)` : '';
    const box = (x, y, w, h) => `left:${x * s}px;top:${y * s}px;width:${w * s}px;height:${h * s}px${x === o.x && y === o.y ? rot : ''}`;
    const textStyle = (o) => `font-family:${E.fontCss(o.family)};font-size:${o.size * s}px;color:${o.color};font-weight:${o.bold ? 700 : 400};font-style:${o.italic ? 'italic' : 'normal'};text-decoration:${o.underline ? 'underline' : 'none'};text-align:${o.align || (o.rtl ? 'right' : 'left')};direction:${o.rtl ? 'rtl' : 'ltr'};line-height:${o.lineHeight || 1.2}`;
    switch (o.type) {
      case 'text': return `<div class="ob ob-text" data-oid="${o.id}" style="${box(o.x, o.y, o.w, o.h)}${o.bg ? ';background:' + o.bg : ''}"><div class="ob-tx" style="${textStyle(o)}">${esc(o.text)}</div></div>`;
      case 'edit': return `<div class="ob-cover" data-cover="${o.id}" style="${box(o.cover.x, o.cover.y, o.cover.w, o.cover.h)};background:${o.cover.color}"></div><div class="ob ob-text ob-edit" data-oid="${o.id}" style="${box(o.x, o.y, o.w, o.h)}"><div class="ob-tx" style="${textStyle(o)};white-space:pre">${esc(o.text)}</div></div>`;
      case 'image': return `<div class="ob ob-img" data-oid="${o.id}" style="${box(o.x, o.y, o.w, o.h)}"><img src="${o.src}" draggable="false" alt=""></div>`;
      case 'whiteout': return `<div class="ob ob-white" data-oid="${o.id}" style="${box(o.x, o.y, o.w, o.h)};background:${o.color || '#fff'}"></div>`;
      case 'rect': case 'ellipse': {
        const sw = o.width * s, r = o.type === 'ellipse' ? `<ellipse cx="${o.w * s / 2}" cy="${o.h * s / 2}" rx="${Math.max(0, o.w * s / 2 - sw / 2)}" ry="${Math.max(0, o.h * s / 2 - sw / 2)}"` : `<rect x="${sw / 2}" y="${sw / 2}" width="${Math.max(0, o.w * s - sw)}" height="${Math.max(0, o.h * s - sw)}"`;
        return `<div class="ob ob-shape" data-oid="${o.id}" style="${box(o.x, o.y, o.w, o.h)};opacity:${o.opacity || 1}"><svg width="100%" height="100%" style="overflow:visible">${r} fill="${o.fill || 'none'}" stroke="${o.stroke || 'none'}" stroke-width="${sw}"/></svg></div>`;
      }
      case 'line': case 'arrow': case 'ink': {
        const pts = o.type === 'ink' ? o.points : [[o.x1, o.y1], [o.x2, o.y2]];
        const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), pad = (o.width || 2) * 3 + 4;
        const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) - x0 + pad, h = Math.max(...ys) - y0 + pad;
        const d = pts.map((q, i) => `${i ? 'L' : 'M'}${((q[0] - x0) * s).toFixed(1)} ${((q[1] - y0) * s).toFixed(1)}`).join('');
        let head = '';
        if (o.type === 'arrow') { const [hx, hy, ax, ay, bx, by] = arrowHead(o); head = `<path d="M${(hx - x0) * s} ${(hy - y0) * s}L${(ax - x0) * s} ${(ay - y0) * s}L${(bx - x0) * s} ${(by - y0) * s}z" fill="${o.stroke}"/>`; }
        return `<div class="ob ob-path" data-oid="${o.id}" style="${box(x0, y0, w, h)};opacity:${o.opacity || 1}"><svg width="100%" height="100%"><path d="${d}" fill="none" stroke="${o.stroke}" stroke-width="${o.width * s}" stroke-linecap="round" stroke-linejoin="round"/>${head}<path class="hit" d="${d}" fill="none" stroke="transparent" stroke-width="${Math.max(10, o.width * s + 8)}"/></svg></div>`;
      }
      case 'highlight': case 'underline': case 'strike':
        return `<div class="ob ob-mark" data-oid="${o.id}">${o.rects.map(r => {
          if (o.type === 'highlight') return `<div class="mk-hl" style="${box(r.x, r.y, r.w, r.h)};background:${o.color}"></div>`;
          const th = Math.max(1, r.h * 0.07), y = o.type === 'underline' ? r.y + r.h - th * 1.2 : r.y + r.h * 0.52 - th / 2;
          return `<div class="mk-ln" style="${box(r.x, y, r.w, th)};background:${o.color}"></div><div class="mk-hit" style="${box(r.x, r.y, r.w, r.h)}"></div>`;
        }).join('')}</div>`;
      case 'note': return `<div class="ob ob-note" data-oid="${o.id}" style="${box(o.x, o.y, 20, 20)};background:${o.color || '#ffd84a'}" title="${esc(o.text || '')}"><svg viewBox="0 0 20 20" width="100%" height="100%"><path d="M4 5h12M4 9h12M4 13h8" stroke="#6b5600" stroke-width="1.4"/></svg></div>`;
    }
    return '';
  }
  function arrowHead(o) {
    const L = Math.max(8, o.width * 4), ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1), a = 0.45;
    return [o.x2, o.y2, o.x2 - L * Math.cos(ang - a), o.y2 - L * Math.sin(ang - a), o.x2 - L * Math.cos(ang + a), o.y2 - L * Math.sin(ang + a)];
  }
  E.arrowHead = arrowHead;
  E.renderPageObjs = (p) => {
    const el = V.pageEl(p); if (!el) return;
    const layer = el.querySelector('.pg-objs');
    layer.innerHTML = (E.objs[p.id] || []).map(o => itemHTML(o, S())).join('');
    if (E.sel) { const n = layer.querySelector(`[data-oid="${E.sel}"]`); if (n) showHandles(n); }
  };
  E.renderAll = () => { V.pages.forEach(p => E.renderPageObjs(p)); };

  // ---------------------------------------------------------------- forms (fields drawn as HTML inputs)
  E.renderForms = (p, el) => {
    const box = el.querySelector('.pg-forms'); box.innerHTML = '';
    const anns = p.annots || []; if (!anns.length) return;
    const M = V.docMatrix(p), s = S();
    for (const a of anns) {
      if (a.subtype !== 'Widget' || !a.fieldName || a.hidden) continue;
      const [x1, y1] = V.apply(M, a.rect[0], a.rect[1]), [x2, y2] = V.apply(M, a.rect[2], a.rect[3]);
      const x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      const name = a.fieldName, ro = a.readOnly;
      const cur = name in E.forms ? E.forms[name] : null;
      let node;
      const fs = (a.defaultAppearanceData && a.defaultAppearanceData.fontSize) || Math.min(12, h * 0.7);
      if (a.fieldType === 'Tx') {
        node = document.createElement(a.multiLine ? 'textarea' : 'input');
        node.value = cur != null ? cur : (a.fieldValue || '');
        node.dir = 'auto';
        node.oninput = () => { E.forms[name] = node.value; E.formsTouched = true; Suite.markDirty(); $$(`.pg-forms [data-field="${CSS.escape(name)}"]`).forEach(o => { if (o !== node) o.value = node.value; }); };
        if (a.maxLen) node.maxLength = a.maxLen;
        node.style.fontSize = (fs || 11) * s + 'px';
        node.style.textAlign = ['left', 'center', 'right'][a.textAlignment || 0] || 'left';
      } else if (a.fieldType === 'Btn' && (a.checkBox || a.radioButton)) {
        node = document.createElement('input');
        node.type = a.radioButton ? 'radio' : 'checkbox';
        node.name = 'f:' + name;
        const on = a.radioButton ? a.buttonValue : (a.exportValue || 'On');
        node.value = on;
        node.checked = cur != null ? (a.radioButton ? cur === on : !!cur) : (a.radioButton ? a.fieldValue === on : (a.fieldValue && a.fieldValue !== 'Off'));
        node.onchange = () => { E.forms[name] = a.radioButton ? (node.checked ? on : E.forms[name]) : node.checked; E.formsTouched = true; Suite.markDirty(); };
      } else if (a.fieldType === 'Ch') {
        node = document.createElement('select');
        for (const op of a.options || []) { const o = document.createElement('option'); o.value = op.exportValue; o.textContent = op.displayValue; node.appendChild(o); }
        const v = cur != null ? cur : (Array.isArray(a.fieldValue) ? a.fieldValue[0] : a.fieldValue);
        if (v != null) node.value = v;
        node.onchange = () => { E.forms[name] = node.value; E.formsTouched = true; Suite.markDirty(); };
        node.style.fontSize = (fs || 11) * s + 'px';
      } else continue;
      node.className = 'fld'; node.dataset.field = name; node.disabled = !!ro;
      node.style.left = x * s + 'px'; node.style.top = y * s + 'px'; node.style.width = w * s + 'px'; node.style.height = h * s + 'px';
      box.appendChild(node);
    }
  };
  E.hasForms = () => V.pages.some(p => (p.annots || []).some(a => a.subtype === 'Widget' && a.fieldName));

  // ---------------------------------------------------------------- selection and handles
  function showHandles(n) {
    n.classList.add('sel');
    const f = findObj(n.dataset.oid);
    if (f && ['text', 'edit', 'image', 'whiteout', 'rect', 'ellipse'].includes(f.o.type) && !n.querySelector('.hd')) n.insertAdjacentHTML('beforeend', ['nw', 'ne', 'sw', 'se'].map(k => `<span class="hd hd-${k}" data-h="${k}"></span>`).join(''));
  }
  E.select = (id) => {
    $$('.pg-objs .ob.sel').forEach(n => { n.classList.remove('sel'); n.querySelectorAll('.hd').forEach(h => h.remove()); });
    E.sel = id;
    if (id) { const n = $(`.pg-objs [data-oid="${id}"]`); if (n) showHandles(n); const f = findObj(id); if (f && (f.o.type === 'text' || f.o.type === 'edit')) E.loadStyleFrom(f.o); }
    if (E.onSelect) E.onSelect(id);
  };
  E.deleteSel = () => {
    if (!E.sel) return false;
    const f = findObj(E.sel); if (!f) return false;
    E.capture();
    E.objs[f.p.id] = E.objs[f.p.id].filter(o => o !== f.o);
    E.sel = null; E.renderPageObjs(f.p);
    return true;
  };

  // ---------------------------------------------------------------- text editing in place
  let editing = null;
  E.isEditing = () => !!editing;
  E.beginEdit = (id) => {
    const f = findObj(id); if (!f || !['text', 'edit'].includes(f.o.type)) return;
    E.endEdit();
    E.select(id);
    const n = $(`.pg-objs [data-oid="${id}"]`); if (!n) return;
    const tx = n.querySelector('.ob-tx');
    tx.contentEditable = 'plaintext-only';
    if (tx.contentEditable !== 'plaintext-only') tx.contentEditable = 'true';
    n.classList.add('editing');
    editing = { id, p: f.p, before: f.o.text, tx, n };
    tx.focus();
    const r = document.createRange(); r.selectNodeContents(tx); if (f.o.type !== 'edit' || f.o.text) r.collapse(false);
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    tx.oninput = () => {
      const o = findObj(id).o;
      o.text = tx.innerText.replace(/\n$/, '');
      if (o.type === 'edit') { o.rtl = o.rtlFixed != null ? o.rtlFixed : (window.NoonPdfText ? NoonPdfText.isRtl(o.text) || o.rtl : o.rtl); const need = tx.scrollWidth / S(); if (need > o.w) { const grow = need - o.w; if (o.rtl) o.x -= grow; o.w = need; n.style.left = o.x * S() + 'px'; n.style.width = o.w * S() + 'px'; } }
      else { const need = tx.scrollHeight / S(); if (need > o.h - 0.5) { o.h = need + 2; n.style.height = o.h * S() + 'px'; } }
    };
  };
  E.endEdit = () => {
    if (!editing) return;
    const { id, before, tx, n } = editing; editing = null;
    tx.contentEditable = 'false'; n.classList.remove('editing');
    const f = findObj(id); if (!f) return;
    const o = f.o;
    if (o.text !== before) { const now = o.text; o.text = before; E.capture(); o.text = now; }
    if (o.type === 'text' && !o.text.trim()) { E.objs[f.p.id] = E.objs[f.p.id].filter(x => x !== o); E.sel = null; }
    E.renderPageObjs(f.p);
  };

  // ---------------------------------------------------------------- style of new / selected text
  E.loadStyleFrom = (o) => { Object.assign(E.style, { family: o.family, size: o.size, bold: !!o.bold, italic: !!o.italic, underline: !!o.underline, color: o.color }); if (E.onStyle) E.onStyle(); };
  E.applyStyle = (patch) => {
    Object.assign(E.style, patch);
    const f = E.sel && findObj(E.sel);
    if (f && ['text', 'edit'].includes(f.o.type)) { E.capture(); Object.assign(f.o, patch); E.renderPageObjs(f.p); }
    else if (f && ['rect', 'ellipse', 'line', 'arrow', 'ink', 'highlight', 'underline', 'strike', 'note'].includes(f.o.type)) {
      const q = {}; if ('stroke' in patch) { q.stroke = patch.stroke; if (['highlight', 'underline', 'strike', 'note'].includes(f.o.type)) q.color = patch.stroke; } if ('fill' in patch) q.fill = patch.fill; if ('width' in patch) q.width = patch.width;
      if (Object.keys(q).length) { E.capture(); Object.assign(f.o, q); E.renderPageObjs(f.p); }
    }
    if (E.onStyle) E.onStyle();
  };

  // ---------------------------------------------------------------- adding items
  E.add = (p, o, opts = {}) => {
    o.id = o.id || nid();
    E.capture();
    objsOf(p).push(o);
    E.renderPageObjs(p);
    if (!opts.noSelect) E.select(o.id);
    return o;
  };
  E.newText = (p, x, y, text = '') => {
    const st = E.style, rtl = st.rtl != null ? st.rtl : (FW.lang && FW.lang() === 'ar');
    const o = { type: 'text', x, y: y - st.size * 0.6, w: Math.min(260, V.docSize(p).w - x - 10), h: st.size * 1.45, text, family: st.family, size: st.size, bold: st.bold, italic: st.italic, underline: st.underline, color: st.color, rtl, align: st.align };
    if (rtl) o.x = Math.max(4, x - o.w);
    E.add(p, o);
    E.beginEdit(o.id);
    return o;
  };
  E.addImageObj = (p, src, natW, natH, kind) => {
    const { w: PW, h: PH } = V.docSize(p);
    const k = Math.min(1, (kind === 'signature' ? 180 : 260) / natW, (PH * 0.5) / natH);
    const w = natW * k, h = natH * k;
    const vw = $('#viewer'), el = V.pageEl(p), r = el.getBoundingClientRect(), vr = vw.getBoundingClientRect();
    const cy = Math.max(r.top, Math.min(r.bottom, vr.top + vr.height / 2));
    const [, y] = V.toDoc(p, r.left + 1, cy);
    return E.add(p, { type: 'image', kind: kind || 'image', src, x: (PW - w) / 2, y: Math.max(10, Math.min(PH - h - 10, y - h / 2)), w, h });
  };

  // ---------------------------------------------------------------- editing the PDF's own text
  const fontNameOf = (p, fontName) => { try { const f = p.proxy.commonObjs.get(fontName); return (f && (f.name || f.loadedName)) || ''; } catch { return ''; } };
  E.familyFromPdfFont = (raw, fallbackFamily, text) => {
    const n = String(raw || '').replace(/^[A-Z]{6}\+/, '');
    const bold = /bold|black|heavy|semibold|-bd|,bold/i.test(n), italic = /italic|oblique/i.test(n);
    const known = [[/simplified ?arabic|simpo|simpbd/i, 'Simplified Arabic'], [/traditional ?arabic|trado|tradbd/i, 'Traditional Arabic'], [/arabic ?typesetting|arabtype/i, 'Arabic Typesetting'], [/sakkal|majalla/i, 'Sakkal Majalla'],
      [/andalus/i, 'Andalus'], [/naskh/i, 'Noto Naskh Arabic'], [/tahoma/i, 'Tahoma'], [/calibri/i, 'Calibri'], [/cambria/i, 'Cambria'], [/segoe/i, 'Segoe UI'], [/times|tnr/i, 'Times New Roman'], [/courier/i, 'Courier New'],
      [/arial|helvetica|liberationsans/i, 'Arial'], [/georgia/i, 'Georgia'], [/verdana/i, 'Verdana']];
    for (const [re, fam] of known) if (re.test(n)) return { family: fam, bold, italic };
    if (/serif/i.test(fallbackFamily || '') && !/sans/i.test(fallbackFamily)) return { family: 'Times New Roman', bold, italic };
    return { family: AR.test(text || '') ? (host.isWeb ? 'Noto Naskh Arabic' : 'Simplified Arabic') : 'Arial', bold, italic };
  };
  /** the whole line of text around a text-layer span, with its box, font and colours */
  E.lineAt = async (p, el, span) => {
    const tc = await V.textOf(p);
    const idx = (el.__textDivs || []).indexOf(span);
    if (idx < 0) return null;
    const items = tc.items, M = V.docMatrix(p);
    const geo = (it) => {
      const [a, b, c, d, e, f] = it.transform, size = Math.hypot(c, d) || Math.hypot(a, b);
      const ang = Math.atan2(b, a);
      const p0 = V.apply(M, e, f), p1 = V.apply(M, e + it.width * Math.cos(ang), f + it.width * Math.sin(ang));
      const x = Math.min(p0[0], p1[0]), w = Math.abs(p1[0] - p0[0]), base = p0[1];
      return { x, w, base, size, top: base - size * 0.88, bottom: base + size * 0.28, it, vertical: Math.abs(p1[1] - p0[1]) > 1 };
    };
    const g0 = geo(items[idx]);
    if (g0.vertical) return null;
    // neighbours on the same baseline, close enough to belong to the same line
    const same = items.map((it, i) => ({ i, g: geo(it) })).filter(({ g, i }) => i === idx || (Math.abs(g.base - g0.base) < g0.size * 0.35 && Math.abs(g.size - g0.size) < g0.size * 0.3 && g.it.str.trim() !== '' || (i === idx)));
    same.sort((a, b) => a.g.x - b.g.x);
    // keep the contiguous group containing idx
    let k = same.findIndex(s => s.i === idx), lo = k, hi = k;
    while (lo > 0 && same[lo].g.x - (same[lo - 1].g.x + same[lo - 1].g.w) < g0.size * 1.2) lo--;
    while (hi < same.length - 1 && same[hi + 1].g.x - (same[hi].g.x + same[hi].g.w) < g0.size * 1.2) hi++;
    const grp = same.slice(lo, hi + 1);
    const rtl = grp.some(s => s.g.it.dir === 'rtl') || AR.test(grp.map(s => s.g.it.str).join(''));
    const parts = rtl ? grp.slice().reverse() : grp;
    let text = '';
    parts.forEach((s, j) => {
      if (j) { const prev = parts[j - 1].g; const gap = rtl ? prev.x - (s.g.x + s.g.w) : s.g.x - (prev.x + prev.w); if (gap > s.g.size * 0.18 && !/\s$/.test(text) && !/^\s/.test(s.g.it.str)) text += ' '; }
      text += s.g.it.str;
    });
    const x = Math.min(...grp.map(s => s.g.x)), r = Math.max(...grp.map(s => s.g.x + s.g.w));
    const top = Math.min(...grp.map(s => s.g.top)), bottom = Math.max(...grp.map(s => s.g.bottom));
    const raw = fontNameOf(p, items[idx].fontName), fam = (tc.content.styles[items[idx].fontName] || {}).fontFamily;
    const F = E.familyFromPdfFont(raw, fam, text);
    const colors = sampleColors(el, p, { x, y: top, w: r - x, h: bottom - top });
    return { text: text.trim(), x, y: top, w: r - x, h: bottom - top, base: g0.base, size: Math.round(g0.size * 10) / 10, rtl, ...F, ...colors, items: grp.map(s => s.i) };
  };
  /** text and background colours under a box, read from the page's own pixels */
  function sampleColors(el, p, b) {
    try {
      const c = el.querySelector('.pg-canvas'), g = c.getContext('2d', { willReadFrequently: true });
      const kx = c.width / el.clientWidth, s = S();
      // doc space → canvas pixels (only when the view is not rotated)
      if (V.viewRot) return { color: '#000000', bg: '#ffffff' };
      const X = Math.max(0, Math.floor(b.x * s * kx) - 2), Y = Math.max(0, Math.floor(b.y * s * kx) - 2), W = Math.min(c.width - X, Math.ceil(b.w * s * kx) + 4), H = Math.min(c.height - Y, Math.ceil(b.h * s * kx) + 4);
      const d = g.getImageData(X, Y, W, H).data;
      const count = new Map(); let border = [];
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        const i = (yy * W + xx) * 4, key = (d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3);
        count.set(key, (count.get(key) || 0) + 1);
        if (yy === 0 || xx === 0 || yy === H - 1 || xx === W - 1) border.push(key);
      }
      const bc = new Map(); border.forEach(k => bc.set(k, (bc.get(k) || 0) + 1));
      const bgKey = [...bc.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const toRgb = (k) => k.split(',').map(v => (+v << 3) + 4);
      const bg = toRgb(bgKey);
      const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
      let best = null, bestScore = -1;
      for (const [k, n] of count) { const rgb = toRgb(k), dd = dist(rgb, bg); if (dd < 120) continue; const score = n * dd; if (score > bestScore) { bestScore = score; best = rgb; } }
      const hex = (a) => '#' + a.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
      const fg = best ? best.map(v => (v < 40 ? 0 : v)) : [0, 0, 0];
      return { color: hex(fg), bg: hex(bg.map(v => (v > 245 ? 255 : v))) };
    } catch { return { color: '#000000', bg: '#ffffff' }; }
  }
  E.editLine = async (p, el, span) => {
    const L = await E.lineAt(p, el, span);
    if (!L || !L.text) return;
    // already being edited?
    const ex = (E.objs[p.id] || []).find(o => o.type === 'edit' && Math.abs(o.orig.base - L.base) < 1 && Math.abs(o.orig.x - L.x) < 2);
    if (ex) { E.beginEdit(ex.id); return; }
    const pad = Math.max(0.6, L.size * 0.06);
    const o = { type: 'edit', text: L.text, orig: { text: L.text, x: L.x, base: L.base }, x: L.x - 1, y: L.y - 1, w: L.w + 2, h: L.h + 2,
      cover: { x: L.x - pad, y: L.y - pad, w: L.w + pad * 2, h: L.h + pad * 2, color: L.bg },
      family: L.family, size: L.size, bold: L.bold, italic: L.italic, underline: false, color: L.color, rtl: L.rtl, align: L.rtl ? 'right' : 'left', lineHeight: L.h / L.size };
    E.add(p, o);
    E.beginEdit(o.id);
  };

  // ---------------------------------------------------------------- rotating items with their page
  E.rotateObjs = (p, dir, oldSize) => {
    const { w: W, h: H } = oldSize;
    const pt = (x, y) => dir > 0 ? [H - y, x] : [y, W - x];
    const boxRot = (b, keep) => {
      const c = pt(b.x + b.w / 2, b.y + b.h / 2), w = keep ? b.w : b.h, h = keep ? b.h : b.w;
      return { x: c[0] - w / 2, y: c[1] - h / 2, w, h };
    };
    for (const o of E.objs[p.id] || []) {
      // text, pictures and notes turn with the page (drawn rotated around their centre)
      if (['text', 'image', 'note', 'edit'].includes(o.type)) { Object.assign(o, boxRot(o, true)); o.angle = (((o.angle || 0) + dir * 90) % 360 + 360) % 360; if (o.cover) o.cover = { ...boxRot(o.cover, false), color: o.cover.color }; }
      else if (['rect', 'ellipse', 'whiteout'].includes(o.type)) Object.assign(o, boxRot(o, false));
      else if (o.type === 'ink') o.points = o.points.map(q => pt(q[0], q[1]));
      else if (o.type === 'line' || o.type === 'arrow') { [o.x1, o.y1] = pt(o.x1, o.y1); [o.x2, o.y2] = pt(o.x2, o.y2); }
      else if (o.rects) o.rects = o.rects.map(r => boxRot(r, false));
    }
  };

  // ---------------------------------------------------------------- pointer handling on pages
  E.init = () => {
    const pages = $('#pages');
    let drag = null;
    const pageOf = (n) => { const pg = n.closest('.pg'); return pg && V.pageById(pg.dataset.id); };
    pages.addEventListener('pointerdown', async (e) => {
      if (e.button !== 0 || V.tool === 'hand' || V.spaceDown) return;
      const p = pageOf(e.target); if (!p) return;
      const tool = V.tool || 'select';
      const [x, y] = V.toDoc(p, e.clientX, e.clientY);
      const obN = e.target.closest('.ob');
      if (editing && e.target.closest('.editing')) return;
      if (editing) E.endEdit();
      if (e.target.closest('.fld')) return;
      // handles and items
      const hd = e.target.closest('.hd');
      if ((tool === 'select' || hd) && obN) {
        const f = findObj(obN.dataset.oid); if (!f) return;
        e.preventDefault();
        E.select(f.o.id);
        drag = { kind: hd ? 'resize' : 'move', h: hd && hd.dataset.h, f, p, x0: x, y0: y, orig: JSON.parse(JSON.stringify(f.o)), moved: false };
        pages.setPointerCapture(e.pointerId);
        return;
      }
      if (tool === 'select') { if (E.sel) E.select(null); return; }
      if (tool === 'editText') {
        const span = e.target.closest('.textLayer span');
        if (span) { e.preventDefault(); const el = V.pageEl(p); await E.editLine(p, el, span); }
        return;
      }
      if (['highlight', 'underline', 'strike'].includes(tool) && e.target.closest('.textLayer span')) return;   // text selection decides
      e.preventDefault();
      if (tool === 'text') { E.newText(p, x, y); V.setTool && V.setTool('select'); return; }
      if (tool === 'note') { const o = E.add(p, { type: 'note', x: x - 10, y: y - 10, text: '', color: '#ffd84a' }); E.editNote(o.id); V.setTool && V.setTool('select'); return; }
      drag = { kind: 'create', tool, p, x0: x, y0: y, pts: [[x, y]] };
      pages.setPointerCapture(e.pointerId);
      drawGhost(drag, x, y);
    });
    pages.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const [x, y] = V.toDoc(drag.p, e.clientX, e.clientY);
      if (drag.kind === 'create') {
        if (drag.tool === 'ink') drag.pts.push([x, y]);
        drawGhost(drag, x, y, e.shiftKey);
        return;
      }
      const o = drag.f.o, O = drag.orig, dx = x - drag.x0, dy = y - drag.y0;
      if (!drag.moved && Math.hypot(dx, dy) * S() < 2) return;
      drag.moved = true;
      if (drag.kind === 'move') {
        if ('x' in O && O.type !== 'line' && O.type !== 'arrow') { o.x = O.x + dx; o.y = O.y + dy; }
        if (O.cover) o.cover = { ...O.cover, x: O.cover.x, y: O.cover.y };   // the covered original stays where it is
        if (O.type === 'line' || O.type === 'arrow') { o.x1 = O.x1 + dx; o.y1 = O.y1 + dy; o.x2 = O.x2 + dx; o.y2 = O.y2 + dy; }
        if (O.type === 'ink') o.points = O.points.map(q => [q[0] + dx, q[1] + dy]);
        if (O.rects) o.rects = O.rects.map(r => ({ ...r, x: r.x + dx, y: r.y + dy }));
      } else {
        const h = drag.h, keep = O.type === 'image' && !e.shiftKey;
        let nx = O.x, ny = O.y, nw = O.w, nh = O.h;
        if (h.includes('e')) nw = Math.max(6, O.w + dx); if (h.includes('s')) nh = Math.max(6, O.h + dy);
        if (h.includes('w')) { nw = Math.max(6, O.w - dx); nx = O.x + O.w - nw; } if (h.includes('n')) { nh = Math.max(6, O.h - dy); ny = O.y + O.h - nh; }
        if (keep) { const k = O.w / O.h; if (nw / nh > k) nw = nh * k; else nh = nw / k; if (h.includes('w')) nx = O.x + O.w - nw; if (h.includes('n')) ny = O.y + O.h - nh; }
        Object.assign(o, { x: nx, y: ny, w: nw, h: nh });
      }
      E.renderPageObjs(drag.p);
    });
    const up = (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      try { pages.releasePointerCapture(e.pointerId); } catch {}
      if (d.kind === 'create') { $$('.ghost').forEach(g => g.remove()); finishCreate(d, ...V.toDoc(d.p, e.clientX, e.clientY), e.shiftKey); return; }
      if (d.moved) { const now = JSON.stringify(d.f.o); Object.assign(d.f.o, d.orig); E.capture(); Object.assign(d.f.o, JSON.parse(now)); E.renderPageObjs(d.p); }
    };
    pages.addEventListener('pointerup', up);
    pages.addEventListener('pointercancel', up);
    pages.addEventListener('dblclick', (e) => {
      const n = e.target.closest('.ob'); if (!n) return;
      const f = findObj(n.dataset.oid); if (!f) return;
      if (f.o.type === 'note') E.editNote(f.o.id);
      else if (f.o.type === 'text' || f.o.type === 'edit') E.beginEdit(f.o.id);
    });
    // text markup from a text selection
    document.addEventListener('mouseup', () => {
      if (!['highlight', 'underline', 'strike'].includes(V.tool)) return;
      setTimeout(() => {
        const sel = window.getSelection(); if (!sel.rangeCount || sel.isCollapsed) return;
        const range = sel.getRangeAt(0);
        const startPg = (range.startContainer.parentElement || range.startContainer).closest && (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement).closest('.pg');
        if (!startPg) return;
        const byPage = new Map();
        // only the glyphs' own boxes: the range's element boxes (whole spans, the text layer's end
        // marker) are taller or wider than the words and made the marks spill over the page
        const boxes = [];
        const root = range.commonAncestorContainer.nodeType === 3 ? range.commonAncestorContainer.parentNode : range.commonAncestorContainer;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!range.intersectsNode(n) || !n.data.trim() || !n.parentElement.closest('.textLayer')) continue;
          const r = document.createRange();
          r.setStart(n, n === range.startContainer ? range.startOffset : 0);
          r.setEnd(n, n === range.endContainer ? range.endOffset : n.data.length);
          if (r.collapsed || !r.toString().trim()) continue;
          for (const b of r.getClientRects()) if (b.width >= 1 && b.height >= 1) boxes.push(b);
        }
        // drop boxes far taller than the usual line (big symbols, odd spans)
        const hs = boxes.map((b) => b.height).sort((a, b) => a - b), med = hs[Math.floor(hs.length / 2)] || 0;
        for (const r of boxes) {
          if (med && r.height > med * 1.8) continue;
          const pgEl = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).map(n => n.closest && n.closest('.pg')).find(Boolean);
          if (!pgEl) continue;
          const p = V.pageById(pgEl.dataset.id);
          const [x1, y1] = V.toDoc(p, r.left, r.top), [x2, y2] = V.toDoc(p, r.right, r.bottom);
          const rr = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
          if (!byPage.has(p)) byPage.set(p, []);
          byPage.get(p).push(rr);
        }
        sel.removeAllRanges();
        for (const [p, rects] of byPage) {
          // merge pieces on the same line
          rects.sort((a, b) => a.y - b.y || a.x - b.x);
          const out = [];
          for (const r of rects) { const l = out[out.length - 1]; if (l && Math.abs(l.y - r.y) < r.h * 0.5 && r.x <= l.x + l.w + r.h * 0.6) { const x = Math.min(l.x, r.x), R = Math.max(l.x + l.w, r.x + r.w); l.x = x; l.w = R - x; l.h = Math.max(l.h, r.h); } else out.push({ ...r }); }
          const color = V.tool === 'highlight' ? E.style.hl : E.style.stroke;
          E.add(p, { type: V.tool, rects: out, color }, { noSelect: true });
        }
      }, 0);
    });
    document.addEventListener('keydown', (e) => {
      if (FW.dialogOpen && FW.dialogOpen()) return;
      if (editing) { if (e.key === 'Escape') { E.endEdit(); e.preventDefault(); } return; }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName)) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && E.sel) { E.deleteSel(); e.preventDefault(); return; }
      if (E.sel && e.key.startsWith('Arrow')) {
        const f = findObj(E.sel); if (!f) return;
        const st = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
        E.capture(); const o = f.o;
        if ('x' in o && o.type !== 'line' && o.type !== 'arrow') { o.x += dx; o.y += dy; }
        if (o.type === 'line' || o.type === 'arrow') { o.x1 += dx; o.y1 += dy; o.x2 += dx; o.y2 += dy; }
        if (o.type === 'ink') o.points = o.points.map(q => [q[0] + dx, q[1] + dy]);
        if (o.rects) o.rects = o.rects.map(r => ({ ...r, x: r.x + dx, y: r.y + dy }));
        E.renderPageObjs(f.p); e.preventDefault(); return;
      }
      if (e.key === 'Escape' && E.sel) { E.select(null); }
    });
  };
  function drawGhost(d, x, y, shift) {
    const el = V.pageEl(d.p); if (!el) return;
    const layer = el.querySelector('.pg-objs'), s = S();
    let g = layer.querySelector('.ghost');
    if (!g) { g = document.createElement('div'); g.className = 'ghost'; layer.appendChild(g); }
    const st = E.style;
    if (d.tool === 'ink') {
      const pts = d.pts.map(q => `${q[0] * s},${q[1] * s}`).join(' ');
      g.innerHTML = `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1"><polyline points="${pts}" fill="none" stroke="${st.stroke}" stroke-width="${st.width * s}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      return;
    }
    if (d.tool === 'line' || d.tool === 'arrow') {
      if (shift) { const ang = Math.round(Math.atan2(y - d.y0, x - d.x0) / (Math.PI / 4)) * Math.PI / 4, L = Math.hypot(x - d.x0, y - d.y0); x = d.x0 + L * Math.cos(ang); y = d.y0 + L * Math.sin(ang); }
      g.innerHTML = `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1"><line x1="${d.x0 * s}" y1="${d.y0 * s}" x2="${x * s}" y2="${y * s}" stroke="${st.stroke}" stroke-width="${st.width * s}" stroke-linecap="round"/></svg>`;
      return;
    }
    let x0 = Math.min(d.x0, x), y0 = Math.min(d.y0, y), w = Math.abs(x - d.x0), h = Math.abs(y - d.y0);
    if (shift && (d.tool === 'rect' || d.tool === 'ellipse')) { const m = Math.max(w, h); w = h = m; x0 = x < d.x0 ? d.x0 - m : d.x0; y0 = y < d.y0 ? d.y0 - m : d.y0; }
    g.style.cssText = `position:absolute;left:${x0 * s}px;top:${y0 * s}px;width:${w * s}px;height:${h * s}px;border:${d.tool === 'whiteout' ? '1px dashed #888' : `${Math.max(1, st.width * s)}px solid ${st.stroke}`};${d.tool === 'ellipse' ? 'border-radius:50%;' : ''}background:${d.tool === 'whiteout' ? '#fff' : d.tool === 'highlight' ? st.hl + '99' : (st.fill || 'transparent')}`;
  }
  function finishCreate(d, x, y, shift) {
    const st = E.style, p = d.p;
    if (d.tool === 'ink') {
      const pts = simplify(d.pts, 0.6);
      if (pts.length < 2) return;
      E.add(p, { type: 'ink', points: pts, stroke: st.stroke, width: st.width, opacity: 1 }, { noSelect: true });
      return;
    }
    if (d.tool === 'line' || d.tool === 'arrow') {
      if (shift) { const ang = Math.round(Math.atan2(y - d.y0, x - d.x0) / (Math.PI / 4)) * Math.PI / 4, L = Math.hypot(x - d.x0, y - d.y0); x = d.x0 + L * Math.cos(ang); y = d.y0 + L * Math.sin(ang); }
      if (Math.hypot(x - d.x0, y - d.y0) < 3) return;
      E.add(p, { type: d.tool, x1: d.x0, y1: d.y0, x2: x, y2: y, stroke: st.stroke, width: st.width });
      return;
    }
    let x0 = Math.min(d.x0, x), y0 = Math.min(d.y0, y), w = Math.abs(x - d.x0), h = Math.abs(y - d.y0);
    if (shift && (d.tool === 'rect' || d.tool === 'ellipse')) { const m = Math.max(w, h); w = h = m; x0 = x < d.x0 ? d.x0 - m : d.x0; y0 = y < d.y0 ? d.y0 - m : d.y0; }
    if (w < 3 || h < 3) return;
    if (d.tool === 'whiteout') E.add(p, { type: 'whiteout', x: x0, y: y0, w, h, color: '#ffffff' });
    else if (d.tool === 'highlight') E.add(p, { type: 'highlight', rects: [{ x: x0, y: y0, w, h }], color: st.hl }, { noSelect: true });
    else if (d.tool === 'rect' || d.tool === 'ellipse') E.add(p, { type: d.tool, x: x0, y: y0, w, h, stroke: st.stroke, fill: st.fill, width: st.width });
  }
  function simplify(pts, tol) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) { const l = out[out.length - 1]; if (Math.hypot(pts[i][0] - l[0], pts[i][1] - l[1]) > tol) out.push(pts[i]); }
    out.push(pts[pts.length - 1]);
    return out.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
  }

  // ---------------------------------------------------------------- sticky notes
  E.editNote = async (id) => {
    const f = findObj(id); if (!f) return;
    const r = await FW.dialog({ title: t('Note'), width: 380, body: `<textarea id="nt" dir="auto" style="width:100%;height:130px;font:13px 'Segoe UI',Tahoma,sans-serif">${esc(f.o.text || '')}</textarea>`, buttons: [{ label: t('Delete'), value: 'del', left: true }, { label: t('OK'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }], onInit: (el) => setTimeout(() => el.querySelector('#nt').focus(), 0) });
    if (r.value === 'del') { E.select(id); E.deleteSel(); return; }
    if (r.value !== 'ok') { if (!f.o.text) { E.objs[f.p.id] = E.objs[f.p.id].filter(o => o !== f.o); E.renderPageObjs(f.p); } return; }
    E.capture(); f.o.text = r.el.querySelector('#nt').value; f.o.author = FW.settings.userName || ''; f.o.date = new Date().toISOString(); E.renderPageObjs(f.p);
  };
})();
