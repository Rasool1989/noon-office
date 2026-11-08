/* Noon Writer — core: state, selection helpers, undo, pagination, zoom, ruler */
(function () {
  'use strict';
  const FW = window.FW = {};
  const $ = FW.$ = (s, r = document) => r.querySelector(s);
  const $$ = FW.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  FW.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  FW.esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const IN = 96, PT = 96 / 72;
  FW.IN = IN; FW.PT = PT;

  const editor = FW.editor = $('#editor');
  FW.toArabicDigits = (s) => String(s).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  FW.RTL_RE = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  FW.isRTL = (el) => !!el && getComputedStyle(el).direction === 'rtl';
  const workspace = FW.workspace = $('#workspace');

  // ------------------------------------------------------------ state
  const params = new URLSearchParams(location.search);
  FW.docNumber = params.get('doc') || '1';
  FW.doc = {
    path: null, name: `Document${FW.docNumber}`, format: 'docx', dirty: false,
    created: new Date(), modified: null, title: '', author: '', size: 0,
    recoverId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  };
  FW.defaultPage = () => ({
    width: 8.5 * IN, height: 11 * IN,
    margins: { top: IN, right: IN, bottom: IN, left: IN },
    pageColor: 'FFFFFF', pageBorder: null, watermark: '',
    header: { text: '', align: 'center' }, footer: { text: '', align: 'center' },
    pageNumbers: { enabled: false, where: 'footer', align: 'center', format: 'n', digits: 'western' },
  });
  FW.page = FW.defaultPage();
  FW.view = { mode: 'print', zoom: 1, ruler: true, nav: false, gridlines: true, marks: false, printing: false, gap: 20 };
  FW.settings = { userName: '', initials: '', spellcheck: true, autosaveMinutes: 2, lang: '', printer: '', qat: { quickPrint: false, new: false, open: false } };
  FW.pageCount = 1;

  FW.BLOCK_SEL = 'p,h1,h2,h3,h4,h5,h6,li,div:not(#editor),blockquote,pre';
  const BLOCK_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'DIV', 'BLOCKQUOTE', 'PRE', 'TD', 'TH']);
  FW.isBlock = (el) => el && el.nodeType === 1 && BLOCK_TAGS.has(el.tagName) && el !== editor;

  // ------------------------------------------------------------ selection helpers
  FW.lastRange = null;
  FW.inEditor = (n) => !!n && (n === editor || editor.contains(n));
  FW.sel = () => window.getSelection();
  FW.range = () => {
    const s = window.getSelection();
    if (s.rangeCount && FW.inEditor(s.getRangeAt(0).commonAncestorContainer)) return s.getRangeAt(0);
    return null;
  };
  document.addEventListener('selectionchange', () => {
    const r = FW.range();
    if (r) FW.lastRange = r.cloneRange();
  });
  FW.hostOf = (node) => {
    const e = node && (node.nodeType === 1 ? node : node.parentElement);
    const h = e && e.closest('[contenteditable="true"]');
    return h && FW.inEditor(h) ? h : editor;
  };
  FW.restoreSelection = () => {
    const cur = FW.range();
    if (cur) { const h = FW.hostOf(cur.startContainer); if (document.activeElement !== h) { h.focus({ preventScroll: true }); const s = window.getSelection(); if (!FW.range()) { s.removeAllRanges(); s.addRange(cur); } } return FW.range(); }
    const s = window.getSelection();
    if (FW.lastRange && FW.inEditor(FW.lastRange.startContainer) && document.contains(FW.lastRange.startContainer)) {
      FW.hostOf(FW.lastRange.startContainer).focus({ preventScroll: true });
      s.removeAllRanges(); s.addRange(FW.lastRange);
    } else {
      editor.focus({ preventScroll: true });
      const first = FW.firstBlock() || editor;
      const r = document.createRange(); r.setStart(first, 0); r.collapse(true);
      s.removeAllRanges(); s.addRange(r);
    }
    return FW.range();
  };
  // first / last body paragraph (text boxes are skipped)
  FW.firstBlock = () => Array.from(editor.querySelectorAll(FW.BLOCK_SEL)).find(b => !b.closest('.fw-textbox') && FW.blockOf(b) === b) || null;
  FW.lastBlock = () => { const k = Array.from(editor.children).filter(e => !e.classList.contains('fw-textbox')); return k[k.length - 1] || null; };
  FW.inTextbox = (n) => { const e = n && (n.nodeType === 1 ? n : n.parentElement); return !!(e && e.closest('.fw-textbox')); };
  FW.placeCaret = (node, offset = 0, end = false) => {
    const r = document.createRange();
    if (end) { r.selectNodeContents(node); r.collapse(false); }
    else { r.setStart(node, offset); r.collapse(true); }
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    FW.lastRange = r.cloneRange();
  };
  FW.blockOf = (node) => {
    for (let e = node && (node.nodeType === 1 ? node : node.parentElement); e && e !== editor; e = e.parentElement) {
      if (FW.isBlock(e)) {
        if ((e.tagName === 'TD' || e.tagName === 'TH') && e.querySelector('p,h1,h2,h3,h4,li,div')) continue;
        if (e.tagName === 'DIV' && e.querySelector('p,h1,h2,h3,h4,ul,ol,table')) continue;
        return e;
      }
    }
    return null;
  };
  // all "leaf" blocks touched by the current selection
  FW.selectedBlocks = () => {
    const r = FW.range() || (FW.restoreSelection(), FW.range());
    if (!r) return [];
    if (r.collapsed) { const b = FW.blockOf(FW.pointNode(r.startContainer, r.startOffset)); return b ? [b] : []; }
    const out = [];
    const all = $$('p,h1,h2,h3,h4,h5,h6,li,td,th,div,blockquote,pre', editor);
    for (const el of all) {
      if (!r.intersectsNode(el)) continue;
      if (FW.blockOf(el) !== el && !(el.tagName === 'LI')) continue;
      if (el.tagName === 'LI' && el.querySelector('ul,ol')) {
        // only if the selection touches the item's own text
        const own = Array.from(el.childNodes).filter(n => !(n.nodeType === 1 && /^(UL|OL)$/.test(n.tagName)));
        if (!own.some(n => r.intersectsNode(n))) continue;
      }
      if ((el.tagName === 'TD' || el.tagName === 'TH' || el.tagName === 'DIV') && FW.blockOf(el) !== el) continue;
      out.push(el);
    }
    // a range that ends at the very start of a block should not include that block
    if (out.length > 1) {
      const last = out[out.length - 1];
      try {
        const t = document.createRange(); t.setStart(last, 0); t.setEnd(r.endContainer, r.endOffset);
        if (!t.toString() && !t.cloneContents().querySelector('img')) out.pop();
      } catch {}
    }
    return out;
  };
  // the node the caret is "in" — resolves element-level boundary points to the child they point at
  FW.pointNode = (node, offset) => {
    if (node && node.nodeType === 1 && node.childNodes.length) {
      const c = node.childNodes[Math.min(offset, node.childNodes.length - 1)];
      return c || node;
    }
    return node;
  };
  FW.currentBlock = () => { const r = FW.range() || FW.lastRange; return r ? FW.blockOf(FW.pointNode(r.startContainer, r.startOffset)) : null; };
  FW.closest = (sel) => { const r = FW.range() || FW.lastRange; if (!r) return null; const n = r.startContainer; const e = n.nodeType === 1 ? n : n.parentElement; const c = e && e.closest(sel); return c && FW.inEditor(c) && c !== editor ? c : null; };

  // ------------------------------------------------------------ undo / redo (snapshot based)
  const nodePath = (node) => {
    const path = [];
    while (node && node !== editor) {
      const p = node.parentNode;
      if (!p) return null;
      path.unshift(Array.prototype.indexOf.call(p.childNodes, node));
      node = p;
    }
    return node === editor ? path : null;
  };
  const fromPath = (path) => {
    let n = editor;
    for (const i of path) { if (!n.childNodes[i]) return null; n = n.childNodes[i]; }
    return n;
  };
  const snapshot = () => {
    const r = FW.range() || FW.lastRange;
    let sel = null;
    if (r && FW.inEditor(r.startContainer)) {
      const sp = nodePath(r.startContainer), ep = nodePath(r.endContainer);
      if (sp && ep) sel = { sp, so: r.startOffset, ep, eo: r.endOffset };
    }
    return { html: editor.innerHTML, sel, page: JSON.stringify(FW.page) };
  };
  const restore = (snap) => {
    editor.innerHTML = snap.html;
    if (snap.page) { const p = JSON.parse(snap.page); if (JSON.stringify(FW.page) !== snap.page) { FW.page = p; FW.applyPageSetup(false); } }
    if (snap.sel) {
      const s = fromPath(snap.sel.sp), e = fromPath(snap.sel.ep);
      if (s && e) {
        try {
          const r = document.createRange();
          r.setStart(s, Math.min(snap.sel.so, s.nodeType === 3 ? s.length : s.childNodes.length));
          r.setEnd(e, Math.min(snap.sel.eo, e.nodeType === 3 ? e.length : e.childNodes.length));
          const sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(r);
          FW.lastRange = r.cloneRange();
        } catch {}
      }
    }
    FW.afterChange(true);
  };
  const history = FW.history = { undo: [], redo: [], lastKind: null, lastTime: 0 };
  FW.capture = (kind = 'cmd') => {
    const now = Date.now();
    if (kind !== 'cmd' && kind === history.lastKind && now - history.lastTime < 1500) { history.lastTime = now; return; }
    history.undo.push(snapshot());
    if (history.undo.length > 150) history.undo.shift();
    history.redo.length = 0;
    history.lastKind = kind; history.lastTime = now;
    FW.updateUndoButtons && FW.updateUndoButtons();
  };
  FW.undo = () => {
    if (!history.undo.length) return;
    history.redo.push(snapshot());
    restore(history.undo.pop());
    history.lastKind = null;
    FW.markDirty();
    FW.updateUndoButtons();
  };
  FW.redo = () => {
    if (!history.redo.length) return;
    history.undo.push(snapshot());
    restore(history.redo.pop());
    history.lastKind = null;
    FW.markDirty();
    FW.updateUndoButtons();
  };
  FW.resetHistory = () => { history.undo = []; history.redo = []; history.lastKind = null; FW.updateUndoButtons && FW.updateUndoButtons(); };

  // run a document mutation as a single undoable step
  FW.mutate = (fn, opts = {}) => {
    if (!opts.noFocus) FW.restoreSelection();
    FW.capture('cmd');
    const res = fn();
    FW.afterChange();
    return res;
  };
  FW.exec = (cmd, value = null, css = false) => {
    document.execCommand('styleWithCSS', false, css);
    return document.execCommand(cmd, false, value);
  };

  // ------------------------------------------------------------ dirty / title
  FW.markDirty = () => {
    if (!FW.doc.dirty) { FW.doc.dirty = true; FW.updateTitle(); }
  };
  FW.updateTitle = () => {
    const t = `${FW.doc.name}${FW.doc.dirty ? '' : ''} - Noon Writer`;
    $('#doc-title').textContent = t;
    document.title = t;
    window.host && window.host.setTitle(t);
  };

  // ------------------------------------------------------------ normalisation after edits
  let pendingFontSize = null;
  FW.setPendingFontSize = (pt) => { pendingFontSize = pt; };
  FW.normalize = () => {
    // <font size=7> placeholders → spans with real point size
    const fonts = $$('font[size]', editor);
    if (fonts.length) {
      const s = window.getSelection();
      const r = s.rangeCount ? s.getRangeAt(0) : null;
      const sc = r && r.startContainer, so = r && r.startOffset, ec = r && r.endContainer, eo = r && r.endOffset;
      for (const f of fonts) {
        const span = document.createElement('span');
        if (f.getAttribute('size') === '7' && pendingFontSize) span.style.fontSize = pendingFontSize + 'pt';
        else span.style.fontSize = ({ 1: 8, 2: 10, 3: 12, 4: 14, 5: 18, 6: 24, 7: 36 }[f.getAttribute('size')] || 11) + 'pt';
        if (f.color) span.style.color = f.color;
        if (f.face) span.style.fontFamily = f.face;
        // inner explicit sizes would override; strip them
        $$('[style]', f).forEach(e => { e.style.fontSize = ''; if (!e.getAttribute('style')) e.removeAttribute('style'); });
        while (f.firstChild) span.appendChild(f.firstChild);
        f.replaceWith(span);
      }
      if (r) { try { const nr = document.createRange(); nr.setStart(sc, so); nr.setEnd(ec, eo); s.removeAllRanges(); s.addRange(nr); } catch {} }
    }
    // stray inline content at root → wrap in paragraphs; root divs → paragraphs
    const isTB = (n) => n.nodeType === 1 && n.classList.contains('fw-textbox');
    let needs = false;
    for (const n of editor.childNodes) {
      if (isTB(n)) continue;
      if (n.nodeType === 3 ? n.nodeValue !== '' : (n.nodeType === 1 && !/^(P|H[1-6]|UL|OL|TABLE|HR|BLOCKQUOTE|PRE)$/.test(n.tagName))) { needs = true; break; }
    }
    if (needs) {
      const s = window.getSelection();
      const r = s.rangeCount ? s.getRangeAt(0) : null;
      const caret = r ? { n: r.startContainer, o: r.startOffset } : null;
      let cur = null;
      for (const n of Array.from(editor.childNodes)) {
        const isText = n.nodeType === 3;
        if (isTB(n)) { cur = null; continue; }
        if (isText && !n.nodeValue.trim() && !cur) { if (n !== caret?.n) n.remove(); continue; }
        if (n.nodeType === 1 && n.tagName === 'DIV' && !n.querySelector('p,h1,h2,h3,h4,ul,ol,table,div')) {
          const p = document.createElement('p');
          for (const a of n.attributes) if (a.name === 'style' || a.name === 'class') p.setAttribute(a.name, a.value);
          while (n.firstChild) p.appendChild(n.firstChild);
          if (!p.firstChild) p.innerHTML = '<br>';
          n.replaceWith(p); cur = null; continue;
        }
        if (n.nodeType === 1 && n.tagName === 'DIV') { while (n.firstChild) editor.insertBefore(n.firstChild, n); n.remove(); continue; }
        if (isText || (n.nodeType === 1 && !/^(P|H[1-6]|UL|OL|TABLE|HR|BLOCKQUOTE|PRE)$/.test(n.tagName))) {
          if (!cur) { cur = document.createElement('p'); editor.insertBefore(cur, n); }
          cur.appendChild(n);
        } else cur = null;
      }
      if (caret && document.contains(caret.n)) { try { FW.placeCaret(caret.n, caret.o); } catch {} }
    }
    const sl = window.getSelection();
    if (sl.rangeCount && sl.isCollapsed && sl.anchorNode === editor) {
      const c = editor.childNodes[sl.anchorOffset] || editor.lastChild;
      if (c && c.nodeType === 1 && /^(P|H[1-6])$/.test(c.tagName)) FW.placeCaret(c, sl.anchorOffset >= editor.childNodes.length ? c.childNodes.length && c.lastChild.nodeName !== 'BR' ? c.childNodes.length : 0 : 0);
    }
    // text box contents: always at least one paragraph, no stray text
    for (const inn of editor.querySelectorAll(':scope > .fw-textbox > .fw-tb-inner')) {
      const stray = Array.from(inn.childNodes).filter(n => n.nodeType === 3 ? n.nodeValue.trim() : (n.nodeType === 1 && !/^(P|H[1-6]|UL|OL|TABLE|HR)$/.test(n.tagName)));
      if (stray.length) {
        const s2 = window.getSelection(); const r2 = s2.rangeCount ? s2.getRangeAt(0) : null; const c2 = r2 ? { n: r2.startContainer, o: r2.startOffset } : null;
        let cur = null;
        for (const n of Array.from(inn.childNodes)) {
          if (n.nodeType === 1 && /^(P|H[1-6]|UL|OL|TABLE|HR)$/.test(n.tagName)) { cur = null; continue; }
          if (n.nodeType === 1 && n.tagName === 'DIV') { const p = document.createElement('p'); while (n.firstChild) p.appendChild(n.firstChild); if (!p.firstChild) p.innerHTML = '<br>'; n.replaceWith(p); cur = null; continue; }
          if (!cur) { cur = document.createElement('p'); inn.insertBefore(cur, n); }
          cur.appendChild(n);
        }
        if (c2 && document.contains(c2.n)) { try { FW.placeCaret(c2.n, c2.o); } catch {} }
      }
      if (!inn.firstElementChild) inn.innerHTML = '<p><br></p>';
    }
    if (!FW.lastBlock()) {
      editor.insertAdjacentHTML('afterbegin', FW.defaultParagraphHTML ? FW.defaultParagraphHTML() : '<p><br></p>');
      FW.placeCaret(editor.firstChild, 0);
    }
  };

  // ------------------------------------------------------------ rich header / footer
  const hfMeasure = (kind, html) => {
    let m = document.getElementById('hf-measure-' + kind);
    if (!m) {
      m = document.createElement('div');
      m.id = 'hf-measure-' + kind; m.className = 'hf-rich';
      m.style.cssText = 'position:absolute;left:-20000px;top:0;visibility:hidden;pointer-events:none';
      document.getElementById('zoom-inner').appendChild(m);
    }
    const w = (FW.page.width - FW.page.margins.left - FW.page.margins.right) + 'px';
    if (m.style.width !== w) m.style.width = w;
    if (m.__html !== html) {
      m.__html = html; m.innerHTML = html;
      m.querySelectorAll('img').forEach(i => { if (!i.complete) i.addEventListener('load', () => FW.paginate(), { once: true }); });
    }
    return m.offsetHeight;
  };
  // page position of a picture anchored in the header or footer
  FW.floatPicPos = (p) => {
    const pg = FW.page, m = pg.margins, H = p.h_ || {}, V = p.v_ || {};
    const hs = (from) => from === 'page' ? [0, pg.width] : from === 'leftMargin' || from === 'insideMargin' ? [0, m.left] : from === 'rightMargin' || from === 'outsideMargin' ? [pg.width - m.right, pg.width] : [m.left, pg.width - m.right];
    const [a0, a1] = hs(H.from);
    const x = H.align ? (H.align === 'center' ? a0 + (a1 - a0 - p.w) / 2 : (H.align === 'right' || H.align === 'outside') ? a1 - p.w : a0) : a0 + (H.off || 0);
    const footer = p.part === 'footer';
    const vs = (from) => from === 'page' ? [0, pg.height] : from === 'topMargin' ? [0, m.top] : from === 'bottomMargin' ? [pg.height - m.bottom, pg.height] : from === 'margin' ? [m.top, pg.height - m.bottom]
      : footer ? [pg.height - FW.hfDist('footer') - 20, pg.height] : [FW.hfDist('header'), pg.height];   // paragraph / line: the header or footer text
    const [b0, b1] = vs(V.from);
    const y = V.align ? (V.align === 'center' ? b0 + (b1 - b0 - p.h) / 2 : (V.align === 'bottom' || V.align === 'outside') ? b1 - p.h : b0) : b0 + (V.off || 0);
    return { x: Math.round(x), y: Math.round(y) };
  };
  FW.hfDist = (kind) => { const v = kind === 'header' ? FW.page.headerDist : FW.page.footerDist; return v != null ? v : 48; };
  /** Margins actually used for the body: a header/footer taller than the margin pushes the text (as in Word). */
  FW.effMargins = () => {
    const pg = FW.page, m = { ...pg.margins };
    if (pg.header && pg.header.html) m.top = Math.max(m.top, FW.hfDist('header') + hfMeasure('header', pg.header.html) + 4);
    if (pg.footer && pg.footer.html) m.bottom = Math.max(m.bottom, FW.hfDist('footer') + hfMeasure('footer', pg.footer.html) + 4);
    return m;
  };
  const fillFields = (html, i, n, hindi) => html.replace(/(<span[^>]*data-field="(PAGE|NUMPAGES)"[^>]*>)[^<]*(<\/span>)/g, (all, a, f, b) => a + (hindi ? FW.toArabicDigits(f === 'PAGE' ? i + 1 : n) : (f === 'PAGE' ? i + 1 : n)) + b);

  // ------------------------------------------------------------ pagination
  const pagStyle = $('#pagination-style');
  const pageStyle = $('#page-style');
  const selectorFor = (el) => {
    const parts = [];
    for (let e = el; e && e !== editor; e = e.parentElement) {
      const idx = Array.prototype.indexOf.call(e.parentElement.children, e) + 1;
      parts.unshift(`:nth-child(${idx})`);
    }
    return '#editor > ' + parts.join(' > ');
  };
  const units = () => {
    const out = [];
    const walk = (parent) => {
      for (const el of parent.children) {
        if (el.classList.contains('fw-textbox')) continue;
        if (el.tagName === 'UL' || el.tagName === 'OL') walk(el);
        else out.push(el);
      }
    };
    walk(editor);
    return out;
  };

  const paginateOnce = () => {
    if (FW.Borders && FW.Borders.groupParas) { try { FW.Borders.groupParas(); } catch {} }
    const pg = FW.page;
    const mode = FW.view.mode;
    if (mode !== 'print') {
      pagStyle.textContent = '';
      FW.pageCount = 1;
      FW.renderSheets(0);
      FW.positionTbHandles && FW.positionTbHandles();
      FW.layoutZoom();
      return;
    }
    const gap = FW.view.printing ? 0 : FW.view.gap;
    const stride = pg.height + gap;
    const em = FW.effMargins();
    if (editor.style.paddingTop !== em.top + 'px') editor.style.paddingTop = em.top + 'px';
    const contentH = pg.height - em.top - em.bottom;
    pagStyle.textContent = '';
    editor.style.minHeight = '';
    const eRect = editor.getBoundingClientRect();
    // the scale actually on screen (the new zoom is applied only after this pass)
    const scale = editor.offsetWidth ? eRect.width / editor.offsetWidth : (FW.view.printing ? 1 : FW.view.zoom);
    const list = units();
    const measures = list.map(el => {
      const r = el.getBoundingClientRect();
      return { el, top: (r.top - eRect.top) / scale, h: r.height / scale };
    });
    const cTop = (p) => p * stride + em.top;
    const cBot = (p) => cTop(p) + contentH;
    let acc = 0, page = 0, force = false;
    const rules = [];
    const obstacles = (FW.textboxObstacles ? FW.textboxObstacles() : []).map(o => ({ top: o.page * stride + o.y - 2, bot: o.page * stride + o.y + o.h + 6, square: o.square, x0: o.x - 12, x1: o.x + o.w + 12 }));
    // horizontal extent of a block's text (Square wrapping lets text stay beside a box when it does not reach under it)
    const spanCache = new Map();
    const hSpan = (el) => {
      if (spanCache.has(el)) return spanCache.get(el);
      let span;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (el.tagName === 'TABLE' || el.querySelector('img,table')) span = [(r.left - eRect.left) / scale, (r.right - eRect.left) / scale];
      else if (!el.textContent.trim()) {
        // empty paragraph: just its paragraph mark at the start side
        const rtl = cs.direction === 'rtl';
        const x = rtl ? (r.right - eRect.left) / scale - (parseFloat(cs.paddingRight) || 0) : (r.left - eRect.left) / scale + (parseFloat(cs.paddingLeft) || 0);
        span = rtl ? [x - 8, x] : [x, x + 8];
      } else {
        const rg = document.createRange(); rg.selectNodeContents(el);
        let a = Infinity, b = -Infinity;
        for (const q of rg.getClientRects()) { if (!q.width) continue; a = Math.min(a, q.left); b = Math.max(b, q.right); }
        span = a < b ? [(a - eRect.left) / scale, (b - eRect.left) / scale] : [(r.left - eRect.left) / scale, (r.right - eRect.left) / scale];
      }
      spanCache.set(el, span);
      return span;
    };
    const hits = (o, el) => !o.square || (() => { const [a, b] = hSpan(el); return a < o.x1 && b > o.x0; })();
    for (const m of measures) {
      const el = m.el;
      if (el.tagName === 'HR' && el.classList.contains('fw-pagebreak')) { force = true; continue; }
      if (!m.h && el.tagName !== 'TABLE') continue;
      let t = m.top + acc;
      let push = 0;
      if (force) {
        page = Math.max(page + 1, 0);
        while (cBot(page) <= t) page++;
        push = Math.max(0, cTop(page) - t);
        force = false;
      } else {
        while (t >= cBot(page) - 0.5) page++;
        if (t < cTop(page) - 0.5 && page > 0) push = cTop(page) - t;
        else if (t + m.h > cBot(page) + 0.5 && t > cTop(page) + 0.5 && m.h <= contentH) { page++; push = cTop(page) - t; }
      }
      // keep clear of text boxes with Top-and-Bottom wrapping
      for (let k = 0; k < 6 && obstacles.length; k++) {
        const ob = obstacles.find(o => t + push < o.bot && t + push + m.h > o.top && hits(o, el));
        if (!ob) break;
        push = ob.bot - t;
        if (t + push + m.h > cBot(page) + 0.5 && m.h <= contentH) { page++; push = Math.max(push, cTop(page) - t); }
      }
      if (push > 0.5) {
        const cs = getComputedStyle(el);
        if (FW.view.printing && Math.abs(t + push - cTop(page)) < 1) {
          // printing: use real forced page breaks so Chromium's fragmentation matches our layout exactly
          if (el.tagName === 'TABLE') rules.push(`${selectorFor(el)}{break-before:page !important;margin-top:${em.top}px !important}`);
          else rules.push(`${selectorFor(el)}{break-before:page !important;margin-top:0 !important;padding-top:${(parseFloat(cs.paddingTop) || 0) + em.top}px !important}`);
        } else if (el.tagName === 'TABLE') {
          const prev = el.previousElementSibling;
          const prevMB = prev ? parseFloat(getComputedStyle(prev).marginBottom) || 0 : 0;
          const own = parseFloat(cs.marginTop) || 0;
          rules.push(`${selectorFor(el)}{margin-top:${(push + Math.max(prevMB, own)).toFixed(2)}px !important}`);
        } else {
          const own = parseFloat(cs.paddingTop) || 0;
          rules.push(`${selectorFor(el)}{padding-top:${(own + push).toFixed(2)}px !important}`);
        }
        acc += push; t += push;
      }
      if (m.h > contentH) while (t + m.h > cBot(page) + 0.5) page++;
    }
    pagStyle.textContent = rules.join('\n');
    FW.pageCount = page + 1;
    const total = FW.pageCount * stride - gap;
    editor.style.minHeight = total + 'px';
    FW.renderSheets(stride);
    FW.positionTextboxes && FW.positionTextboxes();
    FW.layoutZoom();
    FW.updateCaretPage && FW.updateCaretPage();
  };
  // text beside Square / Tight / Through objects changes the layout, so lay out again until it settles
  FW.paginate = () => {
    paginateOnce();
    for (let i = 0; i < 3 && FW.updateWrapFloats && FW.updateWrapFloats(); i++) paginateOnce();
  };

  FW.renderSheets = (stride) => {
    const host = $('#sheets');
    const pg = FW.page;
    if (FW.view.mode !== 'print') { host.innerHTML = ''; return; }
    const n = FW.pageCount;
    const bg = '#' + (pg.pageColor || 'FFFFFF');
    const hfText = (part, kind, i) => {
      let t = part.text || '';
      const pn = pg.pageNumbers;
      if (pn.enabled && pn.where === kind) {
        const D = (v) => pn.digits === 'hindi' ? FW.toArabicDigits(String(v)) : String(v);
        const num = pn.format === 'xofy' ? (pn.digits === 'hindi' ? `صفحة ${D(i + 1)} من ${D(n)}` : `Page ${i + 1} of ${n}`) : D(i + 1);
        t = t ? (pn.align === 'left' ? num + '    ' + t : t + '    ' + num) : num;
        return { t, align: pn.align };
      }
      return { t, align: part.align || 'center' };
    };
    let html = '';
    const em = FW.effMargins();
    const ml = pg.margins.left, mr = pg.margins.right, mt = em.top, mb = em.bottom;
    const tw = pg.width - ml - mr;
    const hindi = pg.pageNumbers && pg.pageNumbers.digits === 'hindi';
    const pb = FW.Borders ? FW.Borders.normalize(pg.pageBorder) : null;
    const pbSvg = pb ? FW.Borders.pageSVG(pb, pg.width, pg.height, pg.margins) : '';
    // pictures anchored in the header/footer (logos, picture watermarks) repeat on every page
    const picsHTML = (front) => (pg.floatPics || []).filter(p => (p.wrap !== 'behind') === front).map(p => {
      const { x, y } = FW.floatPicPos(p);
      const op = p.washout ? 0.35 : p.alpha || 1;
      return `<img class="hf-pic" src="${p.src}" alt="" style="left:${x}px;top:${y}px;width:${p.w}px;height:${p.h}px${op < 1 ? ';opacity:' + op : ''}">`;
    }).join('');
    const picsBack = picsHTML(false), picsFront = picsHTML(true);
    for (let i = 0; i < n; i++) {
      const h = hfText(pg.header, 'header', i), f = hfText(pg.footer, 'footer', i);
      // plain text line: the whole header when it is simple text, or just the page number next to a rich header
      const hdrPlain = (x, kind) => { const part = pg[kind]; if (!part || !part.html) return x.t; const pn = pg.pageNumbers; return pn.enabled && pn.where === kind ? hfText({ text: '' }, kind, i).t : ''; };
      const hfStyle = (al) => `padding-left:${ml}px;padding-right:${mr}px;text-align:${al};direction:${/[\u0590-\u08FF]/.test((h.t || '') + (f.t || '')) ? 'rtl' : 'ltr'};unicode-bidi:plaintext`;
      html += `<div class="sheet" style="top:${i * stride}px;width:${pg.width}px;height:${pg.height}px;background:${bg}">
        <div class="crop tl" style="left:${ml - 15}px;top:${mt - 15}px"></div><div class="crop tr" style="left:${pg.width - mr + 1}px;top:${mt - 15}px"></div>
        <div class="crop bl" style="left:${ml - 15}px;top:${pg.height - mb + 1}px"></div><div class="crop br" style="left:${pg.width - mr + 1}px;top:${pg.height - mb + 1}px"></div>
        <div class="tbound" style="left:${ml}px;top:${mt}px;width:${tw}px;height:${pg.height - mt - mb}px"></div>
        ${pbSvg && (pb.display === 'firstPage' ? i === 0 : pb.display === 'notFirstPage' ? i > 0 : true) ? pbSvg : ''}
        ${picsBack}
        ${pg.watermark ? `<div class="watermark" style="font-size:${Math.round(Math.min(pg.width, pg.height) / Math.max(4, pg.watermark.length) * 1.25)}px">${FW.esc(pg.watermark)}</div>` : ''}
        ${pg.header && pg.header.html ? `<div class="hf hf-rich" data-hf="header" style="top:${FW.hfDist('header')}px;left:${ml}px;width:${tw}px">${fillFields(pg.header.html, i, n, hindi)}</div>` : ''}
        ${pg.footer && pg.footer.html ? `<div class="hf hf-rich" data-hf="footer" style="bottom:${FW.hfDist('footer')}px;left:${ml}px;width:${tw}px">${fillFields(pg.footer.html, i, n, hindi)}</div>` : ''}
        ${hdrPlain(h, 'header') ? `<div class="hf" style="top:${pg.header && pg.header.html ? 8 : Math.max(24, Math.min(48, mt / 2))}px;${hfStyle(h.align)}">${FW.esc(hdrPlain(h, 'header'))}</div>` : ''}
        ${hdrPlain(f, 'footer') ? `<div class="hf" style="bottom:${pg.footer && pg.footer.html ? 8 : Math.max(24, Math.min(48, mb / 2))}px;${hfStyle(f.align)}">${FW.esc(hdrPlain(f, 'footer'))}</div>` : ''}
        ${picsFront}
      </div>`;
    }
    host.innerHTML = html;
  };

  // ------------------------------------------------------------ page setup → CSS
  FW.applyPageSetup = (repaginate = true) => {
    const pg = FW.page;
    const m = pg.margins;
    if (FW.view.mode === 'print') {
      editor.style.width = pg.width + 'px';
      editor.style.padding = `${FW.effMargins().top}px ${m.right}px 0 ${m.left}px`;
    }
    pageStyle.textContent = `@page { size: ${pg.width / IN}in ${pg.height / IN}in; margin: 0; }`;
    $('#pgborder-btn') && $('#pgborder-btn').classList.toggle('checked', !!(FW.Borders && FW.Borders.normalize(pg.pageBorder)));
    document.documentElement.style.setProperty('--pc', '#' + (pg.pageColor || 'FFFFFF'));
    if (repaginate) FW.paginate();
    FW.drawRuler && FW.drawRuler();
  };

  // ------------------------------------------------------------ views & zoom
  FW.setView = (mode) => {
    FW.view.mode = mode;
    document.body.classList.remove('view-print', 'view-web', 'view-draft');
    document.body.classList.add('view-' + mode);
    $$('[data-view]').forEach(b => b.classList.toggle('checked', b.dataset.view === mode));
    if (mode === 'print') FW.applyPageSetup(false);
    else {
      editor.style.width = ''; editor.style.minHeight = '';
      editor.style.padding = mode === 'web' ? '16px 24px' : '12px 18px';
    }
    FW.paginate();
    FW.drawRuler && FW.drawRuler();
  };

  FW.layoutZoom = () => {
    const z = FW.view.printing ? 1 : FW.view.zoom;
    const inner = $('#zoom-inner'), outer = $('#zoom-outer');
    if (FW.view.mode === 'print') {
      inner.style.transform = z === 1 ? '' : `scale(${z})`;
      const w = FW.page.width, h = editor.offsetHeight;
      outer.style.width = (w * z) + 'px';
      outer.style.height = (h * z) + 'px';
      inner.style.width = w + 'px';
    } else {
      // web/draft layouts reflow to the window width
      const avail = workspace.clientWidth / z;
      editor.style.width = avail + 'px';
      inner.style.transform = z === 1 ? '' : `scale(${z})`;
      inner.style.width = avail + 'px';
      outer.style.width = (avail * z) + 'px';
      outer.style.height = Math.max(editor.offsetHeight * z, workspace.clientHeight - 2) + 'px';
      editor.style.minHeight = (workspace.clientHeight - 2) / z + 'px';
    }
    FW.positionImageHandles && FW.positionImageHandles();
    FW.positionTbHandles && FW.positionTbHandles();
  };

  FW.setZoom = (z, keepCaret = true) => {
    z = Math.max(0.1, Math.min(5, z));
    const oldZ = FW.view.zoom;
    const centerY = (workspace.scrollTop + workspace.clientHeight / 2) / oldZ;
    FW.view.zoom = z;
    $('#sb-zoom').textContent = Math.round(z * 100) + '%';
    $('#zoom-slider').value = Math.round(z * 100);
    FW.paginate();
    workspace.scrollTop = centerY * z - workspace.clientHeight / 2;
    FW.drawRuler && FW.drawRuler();
  };

  // ------------------------------------------------------------ after-change pipeline
  let rafPending = false;
  FW.afterChange = (fromHistory) => {
    if (!fromHistory) FW.markDirty();
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      FW.normalize();
      FW.paginate();
      FW.updateStatusSoon && FW.updateStatusSoon();
      FW.updateRibbonState && FW.updateRibbonState();
      FW.onDocChanged && FW.onDocChanged();
    });
  };

  // ------------------------------------------------------------ ruler
  const ruler = $('#ruler');
  FW.drawRuler = () => {
    if (!FW.view.ruler || FW.view.mode !== 'print') return;
    const wrap = $('#ruler-wrap');
    const dpr = window.devicePixelRatio || 1;
    const W = wrap.clientWidth, H = 16;
    ruler.width = W * dpr; ruler.height = H * dpr;
    ruler.style.width = W + 'px'; ruler.style.height = H + 'px';
    const ctx = ruler.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const z = FW.view.zoom;
    const outer = $('#zoom-outer');
    const pageLeft = outer.getBoundingClientRect().left - wrap.getBoundingClientRect().left;
    const pg = FW.page;
    const x0 = pageLeft, x1 = pageLeft + pg.width * z;
    const ml = x0 + pg.margins.left * z, mr = x1 - pg.margins.right * z;
    FW.rulerGeom = { x0, x1, ml, mr, z };
    ctx.fillStyle = '#c3cdca'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#dfe6e4'; ctx.fillRect(x0, 1, x1 - x0, H - 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ml, 1, mr - ml, H - 2);
    ctx.strokeStyle = '#9fb3b0'; ctx.strokeRect(x0 + .5, .5, x1 - x0 - 1, H - 1);
    // ticks relative to left margin (Word style)
    ctx.fillStyle = '#35504d'; ctx.strokeStyle = '#35504d';
    ctx.font = '9px Segoe UI, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // ticks in the unit chosen in Options › Advanced (inches, cm, mm, points, picas)
    const [major, subs, mul] = (FW.unit ? FW.unit().ruler : null) || [IN, 8, 1];
    const step = major * z / subs;
    const half = subs % 2 === 0 ? subs / 2 : -1, quarter = subs % 4 === 0 ? subs / 4 : -1;
    for (let dir = -1; dir <= 1; dir += 2) {
      for (let i = dir === 1 ? 0 : 1; ; i++) {
        const x = ml + dir * i * step;
        if (x < x0 - 1 || x > x1 + 1) break;
        const k = i % subs;
        if (k === 0 && i) { if (step * subs > 18) ctx.fillText(String((i / subs) * mul), x, H / 2 + .5); else ctx.fillRect(Math.round(x), 4, 1, 8); }
        else if (k === half) { ctx.fillRect(Math.round(x), 5, 1, 6); }
        else if (z > 0.6 && quarter > 0 && k % quarter === 0) { ctx.fillRect(Math.round(x), 7, 1, 2); }
        else if (z > 1.2 && step > 3) { ctx.fillRect(Math.round(x), 7.5, 1, 1); }
      }
    }
    // indent markers for the current paragraph (mirrored for right-to-left paragraphs)
    const b = FW.currentBlock();
    let li = 0, fi = 0, ri = 0, rtl = false;
    if (b) {
      const cs = getComputedStyle(b);
      rtl = cs.direction === 'rtl';
      li = parseFloat(rtl ? cs.marginRight : cs.marginLeft) || 0; ri = parseFloat(rtl ? cs.marginLeft : cs.marginRight) || 0; fi = parseFloat(cs.textIndent) || 0;
      const list = b.closest('ul,ol');
      if (list && FW.inEditor(list)) { let e = b; let extra = 0; while (e && e !== editor) { if (/^(UL|OL)$/.test(e.tagName)) extra += parseFloat(getComputedStyle(e).paddingInlineStart) || 0; e = e.parentElement; } li += extra; }
      const box = b.closest('td,th,.fw-textbox');
      if (box && FW.inEditor(box)) {
        const r = box.getBoundingClientRect(), er = editor.getBoundingClientRect();
        const leftIn = (r.left - er.left) / z - pg.margins.left + 7, rightIn = (er.right - r.right) / z - pg.margins.right + 7;
        li += rtl ? rightIn : leftIn; ri += rtl ? leftIn : rightIn;
      }
    }
    FW.rulerIndents = { li, fi, ri, rtl };
    const S = rtl ? mr : ml, E = rtl ? ml : mr, d = rtl ? -1 : 1;
    const lx = S + d * li * z, fx = S + d * (li + fi) * z, rx = E - d * ri * z;
    FW.rulerMarks = { lx, fx, rx };
    ctx.fillStyle = '#f4f7fb'; ctx.strokeStyle = '#4d6185';
    const tri = (x, up) => { ctx.beginPath(); if (up) { ctx.moveTo(x - 4.5, 15.5); ctx.lineTo(x + 4.5, 15.5); ctx.lineTo(x, 10.5); } else { ctx.moveTo(x - 4.5, .5); ctx.lineTo(x + 4.5, .5); ctx.lineTo(x, 5.5); } ctx.closePath(); ctx.fill(); ctx.stroke(); };
    tri(fx, false);         // first line indent
    tri(lx, true);          // hanging indent
    tri(rx, true);          // end (right / left) indent
    FW.drawVRuler && FW.drawVRuler();
  };

  // ------------------------------------------------------------ vertical ruler
  // Word shows it beside the page that holds the cursor: grey margins, white text area,
  // numbers counted from the top margin; dragging a margin edge changes the top / bottom margin.
  const vruler = $('#vruler');
  FW.drawVRuler = () => {
    if (!vruler || !FW.view.ruler || FW.view.mode !== 'print') return;
    const wrap = $('#vruler-wrap');
    const dpr = window.devicePixelRatio || 1;
    const W = 16, H = wrap.clientHeight;
    if (!H) return;
    vruler.width = W * dpr; vruler.height = H * dpr;
    vruler.style.height = H + 'px';
    const ctx = vruler.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const z = FW.view.zoom, pg = FW.page;
    const page = Math.max(1, Math.min(FW.pageCount || 1, +($('#sb-page') && $('#sb-page').dataset.page) || 1));
    const sheet = $('#sheets') && $('#sheets').children[page - 1];
    if (!sheet) return;
    const y0 = sheet.getBoundingClientRect().top - wrap.getBoundingClientRect().top, y1 = y0 + pg.height * z;
    const mt = y0 + pg.margins.top * z, mb = y1 - pg.margins.bottom * z;
    FW.vrulerGeom = { y0, y1, mt, mb, z };
    ctx.fillStyle = '#dfe6e4'; ctx.fillRect(1, y0, W - 2, y1 - y0);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(1, mt, W - 2, mb - mt);
    ctx.strokeStyle = '#9fb3b0'; ctx.strokeRect(.5, y0 + .5, W - 1, y1 - y0 - 1);
    ctx.fillStyle = '#35504d';
    ctx.font = '9px Segoe UI, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const [major, subs, mul] = (FW.unit ? FW.unit().ruler : null) || [IN, 8, 1];
    const step = major * z / subs;
    const half = subs % 2 === 0 ? subs / 2 : -1, quarter = subs % 4 === 0 ? subs / 4 : -1;
    for (let dir = -1; dir <= 1; dir += 2) {
      for (let i = dir === 1 ? 0 : 1; ; i++) {
        const y = mt + dir * i * step;
        if (y < y0 - 1 || y > y1 + 1) break;
        if (y < -20 || y > H + 20) { if ((dir === 1 && y > H) || (dir === -1 && y < 0)) break; continue; }
        const k = i % subs;
        if (k === 0 && i) { if (step * subs > 18) ctx.fillText(String((i / subs) * mul), W / 2, y + .5); else ctx.fillRect(4, Math.round(y), 8, 1); }
        else if (k === half) { ctx.fillRect(5, Math.round(y), 6, 1); }
        else if (z > 0.6 && quarter > 0 && k % quarter === 0) { ctx.fillRect(7, Math.round(y), 2, 1); }
        else if (z > 1.2 && step > 3) { ctx.fillRect(7.5, Math.round(y), 1, 1); }
      }
    }
  };
  (() => {
    if (!vruler) return;
    let drag = null;
    const hit = (y) => { const g = FW.vrulerGeom; if (!g) return null; if (Math.abs(y - g.mt) <= 3) return 'mtop'; if (Math.abs(y - g.mb) <= 3) return 'mbottom'; return null; };
    vruler.addEventListener('mousemove', (e) => {
      if (drag) return;
      const h = hit(e.offsetY);
      vruler.style.cursor = h ? 'ns-resize' : 'default';
      vruler.title = h === 'mtop' ? (FW.t ? FW.t('Top Margin') : 'Top Margin') : h === 'mbottom' ? (FW.t ? FW.t('Bottom Margin') : 'Bottom Margin') : '';
    });
    vruler.addEventListener('mousedown', (e) => {
      const h = hit(e.offsetY);
      if (!h) return;
      e.preventDefault();
      FW.capture('cmd');
      drag = { h, startY: e.clientY, margins: { ...FW.page.margins } };
    });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const g = FW.vrulerGeom, pg = FW.page;
      const dy = (e.clientY - drag.startY) / g.z;
      const snap = (v) => Math.round(v / (IN / 16)) * (IN / 16);
      if (drag.h === 'mtop') pg.margins.top = Math.max(0, Math.min(pg.height - pg.margins.bottom - IN / 2, snap(drag.margins.top + dy)));
      else pg.margins.bottom = Math.max(0, Math.min(pg.height - pg.margins.top - IN / 2, snap(drag.margins.bottom - dy)));
      FW.applyPageSetup();
      FW.markDirty();
    });
    window.addEventListener('mouseup', () => { if (drag) { drag = null; FW.afterChange(); } });
  })();

  // ruler dragging: margins and indents
  (() => {
    let drag = null;
    const hit = (x, y) => {
      const g = FW.rulerGeom, mk = FW.rulerMarks;
      if (!g || !mk) return null;
      const { lx, fx, rx } = mk;
      if (Math.abs(x - fx) <= 5 && y < 7) return 'first';
      if (Math.abs(x - lx) <= 5 && y >= 9) return 'left';
      if (Math.abs(x - rx) <= 5 && y >= 9) return 'right';
      if (Math.abs(x - g.ml) <= 3) return 'mleft';
      if (Math.abs(x - g.mr) <= 3) return 'mright';
      return null;
    };
    ruler.addEventListener('mousemove', (e) => {
      if (drag) return;
      const h = hit(e.offsetX, e.offsetY);
      ruler.style.cursor = h === 'mleft' || h === 'mright' ? 'ew-resize' : h ? 'pointer' : 'default';
      ruler.title = { first: 'First Line Indent', left: 'Hanging Indent', right: 'Right Indent', mleft: 'Left Margin', mright: 'Right Margin' }[h] || '';
    });
    ruler.addEventListener('mousedown', (e) => {
      const h = hit(e.offsetX, e.offsetY);
      if (!h) return;
      e.preventDefault();
      const blocks = FW.selectedBlocks();
      FW.capture('cmd');
      drag = { h, startX: e.clientX, blocks, ind: { ...FW.rulerIndents }, margins: { ...FW.page.margins } };
    });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const g = FW.rulerGeom;
      const dx = (e.clientX - drag.startX) / g.z;
      const ldx = drag.ind.rtl ? -dx : dx;          // movement in the paragraph's reading direction
      const SP = drag.ind.rtl ? 'marginRight' : 'marginLeft', EP = drag.ind.rtl ? 'marginLeft' : 'marginRight';
      const snap = (v) => Math.round(v / (IN / 16)) * (IN / 16);
      const pg = FW.page;
      if (drag.h === 'mleft') pg.margins.left = Math.max(0, Math.min(pg.width - pg.margins.right - IN / 2, snap(drag.margins.left + dx)));
      else if (drag.h === 'mright') pg.margins.right = Math.max(0, Math.min(pg.width - pg.margins.left - IN / 2, snap(drag.margins.right - dx)));
      else {
        for (const b of drag.blocks) {
          if (b.tagName === 'TD' || b.tagName === 'TH') continue;
          const listPad = b.tagName === 'LI' ? drag.ind.li - (parseFloat(b.style[SP]) || 0) : 0;
          if (drag.h === 'left') {
            const li = Math.max(0, snap(drag.ind.li + ldx) - listPad);
            b.style[SP] = li ? (li * 0.75).toFixed(1) + 'pt' : '';
            const fi = drag.ind.fi - ldx;
            b.style.textIndent = Math.abs(fi) > 0.5 ? (snap(fi) * 0.75).toFixed(1) + 'pt' : '';
          } else if (drag.h === 'first') {
            const fi = snap(drag.ind.fi + ldx);
            b.style.textIndent = Math.abs(fi) > 0.5 ? (fi * 0.75).toFixed(1) + 'pt' : '';
          } else if (drag.h === 'right') {
            const ri = Math.max(0, snap(drag.ind.ri - ldx));
            b.style[EP] = ri ? (ri * 0.75).toFixed(1) + 'pt' : '';
          }
        }
      }
      FW.applyPageSetup();
      FW.markDirty();
    });
    window.addEventListener('mouseup', () => { if (drag) { drag = null; FW.afterChange(); } });
  })();
})();
