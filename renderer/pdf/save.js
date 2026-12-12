/* Noon PDF Editor — writing the changes into a PDF with pdf-lib.
   Untouched page order: the original file is changed in place (bookmarks, links, forms and metadata stay).
   Pages moved, deleted, inserted or merged: a new PDF is assembled from the pages.
   Added items are drawn into the page content (so every PDF viewer shows them); sticky notes become real
   PDF comments. Arabic text goes through NoonPdfText (shaping + bidi). */
(function () {
  'use strict';
  const V = window.PdfView, E = window.PdfEdit;
  const L = window.PDFLib;
  const t = (s) => (FW.t ? FW.t(s) : s);

  // ---------------------------------------------------------------- fonts
  const b64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const bundled = new Map();
  const bundledFont = (file) => {
    if (bundled.has(file)) return bundled.get(file);
    const p = (async () => {
      const A = window.NOON_PDF_ASSETS;
      if (A && A[file]) return b64(A[file]);
      try { const r = await fetch('fonts/' + file); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } catch {}
      return null;
    })();
    bundled.set(file, p);
    return p;
  };
  const sysCache = new Map();
  /** bytes of a font: the bundled Noto Naskh Arabic, or (desktop) the Windows font of that name */
  const getFontBytes = async (family, bold, italic) => {
    if (/noto naskh/i.test(family)) return bundledFont(bold ? 'NotoNaskhArabic-Bold.ttf' : 'NotoNaskhArabic-Regular.ttf');
    if (window.host && host.fontFile) {
      const k = family + bold + italic;
      if (!sysCache.has(k)) sysCache.set(k, host.fontFile(family, !!bold, !!italic).then(b => (b ? new Uint8Array(b) : null)).catch(() => null));
      return sysCache.get(k);
    }
    return null;
  };
  const TX = () => NoonPdfText.create({ PDFLib: L, fontkit: window.fontkit, bidi: window.bidi_js, getFontBytes });

  // ---------------------------------------------------------------- colours and drawing helpers
  const rgb = (hex) => { const h = String(hex || '#000').replace('#', ''); const f = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0'); return [0, 2, 4].map(i => parseInt(f.substr(i, 2), 16) / 255); };
  const K = 0.5522847498;
  function ellipseOps(x, y, w, h) {
    const rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
    return [L.moveTo(cx + rx, cy), L.appendBezierCurve(cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry), L.appendBezierCurve(cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy),
      L.appendBezierCurve(cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry), L.appendBezierCurve(cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy), L.closePath()];
  }
  function gs(doc, page, { opacity = 1, multiply = false } = {}) {
    if (opacity >= 1 && !multiply) return null;
    const dict = { Type: 'ExtGState', ca: opacity, CA: opacity };
    if (multiply) dict.BM = 'Multiply';
    return page.node.newExtGState('GS', doc.context.obj(dict));
  }
  async function embedImage(doc, src, cache) {
    if (cache.has(src)) return cache.get(src);
    const m = /^data:image\/(png|jpe?g|webp|gif|bmp);base64,(.*)$/i.exec(src);
    let img;
    if (m && /jpe?g/i.test(m[1])) img = await doc.embedJpg(b64(m[2]));
    else if (m && /png/i.test(m[1])) img = await doc.embedPng(b64(m[2]));
    else {
      // other formats: through a canvas as PNG
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
      img = await doc.embedPng(b64(c.toDataURL('image/png').split(',')[1]));
    }
    cache.set(src, img);
    return img;
  }

  /** Draw a page's added items. M = doc-space → user-space matrix of that page. */
  async function drawItems(doc, page, items, M, tx, imgCache) {
    if (!items.length) return;
    try { page.node.normalize(); } catch {}
    page.pushOperators(L.pushGraphicsState(), L.concatTransformationMatrix(...M));
    // whiteouts and covers first, highlights next, the rest on top (like the screen)
    const order = { whiteout: 0, edit: 1, highlight: 2 };
    const sorted = items.slice().sort((a, b) => (order[a.type] ?? 3) - (order[b.type] ?? 3));
    // the covers of edited lines go down first, in page directions
    for (const o of sorted.filter(i => i.type === 'edit')) page.pushOperators(L.pushGraphicsState(), L.setFillingRgbColor(...rgb(o.cover.color || '#fff')), L.rectangle(o.cover.x, o.cover.y, o.cover.w, o.cover.h), L.fill(), L.popGraphicsState());
    for (const o of sorted) {
      // an item turned with its page: rotate the drawing around the item's centre
      const turned = o.angle && ['text', 'edit', 'image'].includes(o.type);
      if (turned) {
        const a = o.angle * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), cx = o.x + o.w / 2, cy = o.y + o.h / 2;
        page.pushOperators(L.pushGraphicsState(), L.concatTransformationMatrix(c, sn, -sn, c, cx - cx * c + cy * sn, cy - cx * sn - cy * c));
      }
      await drawOne(o);
      if (turned) page.pushOperators(L.popGraphicsState());
    }
    page.pushOperators(L.popGraphicsState());
    async function drawOne(o) {
      const ops = [L.pushGraphicsState()];
      const push = () => { ops.push(L.popGraphicsState()); page.pushOperators(...ops); };
      switch (o.type) {
        case 'whiteout': { const c = rgb(o.color || '#fff'); ops.push(L.setFillingRgbColor(...c), L.rectangle(o.x, o.y, o.w, o.h), L.fill()); push(); break; }
        case 'edit': {
          push();
          if (o.text) await tx.draw(doc, page, o.text, { x: o.x + 1, y: o.y + 1, w: o.w - 2, size: o.size, lineHeight: o.lineHeight || 1.2, family: o.family, bold: o.bold, italic: o.italic, underline: o.underline, color: rgb(o.color), rtl: o.rtl, align: o.align, wrap: false });
          break;
        }
        case 'text': {
          if (o.bg) { ops.push(L.setFillingRgbColor(...rgb(o.bg)), L.rectangle(o.x, o.y, o.w, o.h), L.fill()); }
          push();
          await tx.draw(doc, page, o.text, { x: o.x + 1, y: o.y + 1, w: o.w - 2, size: o.size, lineHeight: o.lineHeight || 1.2, family: o.family, bold: o.bold, italic: o.italic, underline: o.underline, color: rgb(o.color), rtl: o.rtl, align: o.align });
          break;
        }
        case 'image': {
          const img = await embedImage(doc, o.src, imgCache);
          const name = page.node.newXObject('Im', img.ref);
          ops.push(L.concatTransformationMatrix(o.w, 0, 0, -o.h, o.x, o.y + o.h), L.drawObject(name)); push(); break;
        }
        case 'rect': case 'ellipse': {
          const g = gs(doc, page, { opacity: o.opacity || 1 }); if (g) ops.push(L.setGraphicsState(g));
          const sw = o.width || 1, x = o.x + sw / 2, y = o.y + sw / 2, w = Math.max(0, o.w - sw), h = Math.max(0, o.h - sw);
          ops.push(...(o.type === 'rect' ? [L.rectangle(x, y, w, h)] : ellipseOps(x, y, w, h)));
          const hasFill = !!o.fill, hasStroke = !!o.stroke;
          if (hasFill) ops.splice(1, 0, L.setFillingRgbColor(...rgb(o.fill)));
          if (hasStroke) ops.splice(1, 0, L.setStrokingRgbColor(...rgb(o.stroke)), L.setLineWidth(sw));
          ops.push(hasFill && hasStroke ? L.fillAndStroke() : hasFill ? L.fill() : L.stroke());
          push(); break;
        }
        case 'line': case 'arrow': case 'ink': {
          const g = gs(doc, page, { opacity: o.opacity || 1 }); if (g) ops.push(L.setGraphicsState(g));
          const c = rgb(o.stroke);
          ops.push(L.setStrokingRgbColor(...c), L.setFillingRgbColor(...c), L.setLineWidth(o.width || 1), L.setLineCap(1), L.setLineJoin(1));
          const pts = o.type === 'ink' ? o.points : [[o.x1, o.y1], [o.x2, o.y2]];
          pts.forEach((q, i) => ops.push(i ? L.lineTo(q[0], q[1]) : L.moveTo(q[0], q[1])));
          ops.push(L.stroke());
          if (o.type === 'arrow') { const [hx, hy, ax, ay, bx, by] = E.arrowHead(o); ops.push(L.moveTo(hx, hy), L.lineTo(ax, ay), L.lineTo(bx, by), L.closePath(), L.fill()); }
          push(); break;
        }
        case 'highlight': case 'underline': case 'strike': {
          const c = rgb(o.color);
          if (o.type === 'highlight') { const g = gs(doc, page, { multiply: true }); if (g) ops.push(L.setGraphicsState(g)); }
          ops.push(L.setFillingRgbColor(...c));
          for (const r of o.rects) {
            if (o.type === 'highlight') ops.push(L.rectangle(r.x, r.y, r.w, r.h));
            else { const th = Math.max(0.6, r.h * 0.07), y = o.type === 'underline' ? r.y + r.h - th * 1.2 : r.y + r.h * 0.52 - th / 2; ops.push(L.rectangle(r.x, y, r.w, th)); }
          }
          ops.push(L.fill()); push(); break;
        }
        default: break;
      }
    }
  }

  /** sticky notes → PDF Text annotations (comments other PDF readers show and let people answer) */
  function addNotes(doc, page, items, M) {
    for (const o of items.filter(i => i.type === 'note')) {
      const [x1, y1] = V.apply(M, o.x, o.y), [x2, y2] = V.apply(M, o.x + 20, o.y + 20);
      const rect = [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
      const c = rgb(o.color || '#ffd84a');
      const ap = doc.context.formXObject([
        L.setFillingRgbColor(...c), L.rectangle(0, 0, 20, 20), L.fill(), L.setStrokingRgbColor(0.42, 0.34, 0), L.setLineWidth(1.2),
        L.moveTo(4, 15), L.lineTo(16, 15), L.moveTo(4, 11), L.lineTo(16, 11), L.moveTo(4, 7), L.lineTo(12, 7), L.stroke()], { BBox: [0, 0, 20, 20], Resources: {} });
      const apRef = doc.context.register(ap);
      const annot = doc.context.obj({
        Type: 'Annot', Subtype: 'Text', Rect: rect, Contents: L.PDFHexString.fromText(o.text || ''), T: L.PDFHexString.fromText(o.author || FW.settings.userName || ''),
        M: L.PDFString.fromDate(o.date ? new Date(o.date) : new Date()), Name: 'Comment', C: c, F: 4, Open: false, AP: { N: apRef },
      });
      page.node.addAnnot(doc.context.register(annot));
    }
  }

  // ---------------------------------------------------------------- forms
  async function fillForms(doc, tx) {
    if (!E.formsTouched) return;
    let form; try { form = doc.getForm(); } catch { return; }
    let arabic = false;
    for (const [name, val] of Object.entries(E.forms)) {
      let f; try { f = form.getField(name); } catch { continue; }
      try {
        if (f instanceof L.PDFTextField) { f.setText(String(val || '')); if (/[\u0600-\u06FF]/.test(String(val))) arabic = true; }
        else if (f instanceof L.PDFCheckBox) { val ? f.check() : f.uncheck(); }
        else if (f instanceof L.PDFRadioGroup) { if (val) f.select(String(val)); }
        else if (f instanceof L.PDFDropdown || f instanceof L.PDFOptionList) { if (val != null) f.select(String(val)); }
      } catch (e) { console.warn('field', name, e); }
    }
    // text fields: Noon draws the appearance itself, so Arabic is joined and in the right order
    for (const [name, val] of Object.entries(E.forms)) {
      let f; try { f = form.getField(name); } catch { continue; }
      if (!(f instanceof L.PDFTextField)) continue;
      try { await fieldAppearance(doc, tx, f, String(val || '')); form.markFieldAsClean(f.ref); } catch (e) { console.warn('appearance', name, e); }
    }
    // the other fields (check boxes, lists): pdf-lib's own appearances
    try { form.updateFieldAppearances(await doc.embedFont(L.StandardFonts.Helvetica)); } catch (e) { console.warn(e); try { form.acroForm.dict.set(L.PDFName.of('NeedAppearances'), L.PDFBool.True); } catch {} }
  }
  async function fieldAppearance(doc, tx, field, text) {
    const da = (field.acroField.getDefaultAppearance && field.acroField.getDefaultAppearance()) || '';
    const m = /([\d.]+)\s+Tf/.exec(da), daSize = m ? +m[1] : 0;
    const q = field.acroField.getQuadding ? field.acroField.getQuadding() : 0;
    for (const w of field.acroField.getWidgets()) {
      const r = w.getRectangle(), W = r.width, H = r.height;
      const fonts = {}, ops = [];
      const target = { node: { newFontDictionary: (nm, ref) => { const k = 'NF' + (Object.keys(fonts).length + 1); fonts[k] = ref; return k; } }, pushOperators: (...o) => ops.push(...o) };
      const multi = field.isMultiline && field.isMultiline();
      const size = daSize || Math.max(6, Math.min(12, (multi ? 12 : H * 0.62)));
      const rtl = NoonPdfText.isRtl(text);
      const align = q === 1 ? 'center' : q === 2 ? 'right' : (rtl ? 'right' : 'left');
      const y = multi ? 2 : Math.max(0, (H - size * 1.2) / 2);
      await tx.draw(doc, target, text, { x: 2, y, w: W - 4, size, family: 'Arial', rtl, align, wrap: multi, color: [0, 0, 0] });
      const fontDict = doc.context.obj({}); for (const [k, ref] of Object.entries(fonts)) fontDict.set(L.PDFName.of(k), ref);
      // the field's own background and border (as Word/Acrobat draw them)
      const deco = [];
      try {
        const mk = w.getAppearanceCharacteristics && w.getAppearanceCharacteristics();
        const bs = w.getBorderStyle && w.getBorderStyle();
        const bw = bs && bs.getWidth ? bs.getWidth() : 1;
        const col = (c) => (c && c.length === 3 ? c : c && c.length === 1 ? [c[0], c[0], c[0]] : null);
        const bg = mk && col(mk.getBackgroundColor()), bc = mk && col(mk.getBorderColor());
        if (bg) deco.push(L.setFillingRgbColor(...bg), L.rectangle(0, 0, W, H), L.fill());
        if (bc && bw) deco.push(L.setStrokingRgbColor(...bc), L.setLineWidth(bw), L.rectangle(bw / 2, bw / 2, W - bw, H - bw), L.stroke());
      } catch {}
      const xo = doc.context.formXObject([L.pushGraphicsState(), ...deco, L.concatTransformationMatrix(1, 0, 0, -1, 0, H), ...ops, L.popGraphicsState()], { BBox: [0, 0, W, H], Resources: { Font: fontDict } });
      w.setNormalAppearance(doc.context.register(xo));
    }
  }

  // ---------------------------------------------------------------- the whole document
  const libCache = new Map();
  async function libDoc(src) {
    if (libCache.has(src)) return libCache.get(src);
    const p = L.PDFDocument.load(V.sources[src].bytes, { ignoreEncryption: true, updateMetadata: false });
    libCache.set(src, p);
    return p;
  }
  /** Build the edited PDF. pages: which pages (default all, in order). */
  async function build(pageList) {
    libCache.clear();
    const pages = pageList || V.pages;
    await V.ensureAll(pages);   // every page's own rotation and size, not the first page's stand-in
    const tx = TX();
    const imgCache = new Map();
    const src0 = V.sources[0];
    const inPlace = src0 && !pageList && pages.length === src0.pdf.numPages && pages.every((p, i) => p.src === 0 && p.index === i);
    let doc;
    if (inPlace) {
      doc = await libDoc(0);
      doc.registerFontkit(window.fontkit);
      await fillForms(doc, tx);
      const lp = doc.getPages();
      pages.forEach((p, i) => { if (p.rot) lp[i].setRotation(L.degrees(V.docRot(p))); });
    } else {
      doc = await L.PDFDocument.create();
      doc.registerFontkit(window.fontkit);
      if (src0 && E.formsTouched) { const d0 = await libDoc(0); d0.registerFontkit(window.fontkit); await fillForms(d0, tx); try { d0.getForm().flatten(); } catch {} }
      for (const p of pages) {
        if (p.blank) { doc.addPage([p.blank.w, p.blank.h]); continue; }
        const [cp] = await doc.copyPages(await libDoc(p.src), [p.index]);
        doc.addPage(cp);
        cp.setRotation(L.degrees(V.docRot(p)));
      }
      try { const info = src0 && (await libDoc(0)); if (info) { const tt = info.getTitle(); if (tt) doc.setTitle(tt); const au = info.getAuthor(); if (au) doc.setAuthor(au); } } catch {}
    }
    const out = doc.getPages();
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i], items = E.objs[p.id] || [];
      if (!items.length) continue;
      const M = V.invert(V.docMatrix(p));
      await drawItems(doc, out[i], items.filter(o => o.type !== 'note'), M, tx, imgCache);
      addNotes(doc, out[i], items, M);
    }
    doc.setProducer('Noon PDF Editor (Noon Office)');
    doc.setModificationDate(new Date());
    return doc.save({ useObjectStreams: true, updateFieldAppearances: false });
  }
  window.PdfSave = { build, getFontBytes };
})();
