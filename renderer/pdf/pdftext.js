/* Noon PDF — drawing text into a PDF page with correct Arabic.
   pdf-lib on its own writes Arabic letters unjoined, in the wrong order and without the marks' positions.
   Here every line is split into bidi runs (bidi-js), each run is shaped by fontkit (joining, ligatures,
   GSUB/GPOS), and every glyph is placed at its own position — so the result looks like Word's output.
   Coordinates are "display" coordinates: points from the top-left of the page as it is shown, y down. */
(function (root) {
  'use strict';
  const AR = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
  // base direction from the first strong character (Unicode bidi rule P2)
  const isRtl = (t) => { const m = String(t).match(/[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]|[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/); return !!m && AR.test(m[0]); };

  function create({ PDFLib, fontkit, bidi, getFontBytes }) {
    const B = typeof bidi === 'function' ? bidi() : bidi;
    const { StandardFonts, PDFHexString, PDFName } = PDFLib;
    const cache = new Map();   // per document: key → entry

    /** A font entry: { pdf: PDFFont, fk: fontkit font | null, std: bool, family } */
    async function font(doc, family, bold, italic) {
      let map = cache.get(doc); if (!map) cache.set(doc, map = new Map());
      const key = `${family}|${bold ? 1 : 0}|${italic ? 1 : 0}`;
      if (map.has(key)) return map.get(key);
      const p = (async () => {
        const bytes = getFontBytes ? await getFontBytes(family, bold, italic) : null;
        if (bytes) {
          const fk = fontkit.create(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
          const big = bytes.byteLength > 400000;
          let pdf;
          try { pdf = await doc.embedFont(bytes, { subset: big }); } catch { pdf = await doc.embedFont(bytes, { subset: false }); }
          return { pdf, fk, std: false, family };
        }
        const serif = /times|serif|roman|georgia|cambria|garamond|book/i.test(family), mono = /courier|mono|consol/i.test(family);
        const name = mono ? (bold ? (italic ? 'CourierBoldOblique' : 'CourierBold') : italic ? 'CourierOblique' : 'Courier')
          : serif ? (bold ? (italic ? 'TimesRomanBoldItalic' : 'TimesRomanBold') : italic ? 'TimesRomanItalic' : 'TimesRoman')
            : (bold ? (italic ? 'HelveticaBoldOblique' : 'HelveticaBold') : italic ? 'HelveticaOblique' : 'Helvetica');
        return { pdf: await doc.embedFont(StandardFonts[name]), fk: null, std: true, family: name };
      })();
      map.set(key, p);
      return p;
    }
    const stdCan = (ch) => { const c = ch.codePointAt(0); return c < 0x250 || '‘’“”–—•…€™'.includes(ch); };
    const canDraw = (f, ch) => f.std ? stdCan(ch) : (/\s/.test(ch) || f.fk.hasGlyphForCodePoint(ch.codePointAt(0)));

    /** fonts for a style: the chosen family, the Arabic fallback and the Latin fallback */
    async function fontSet(doc, st) {
      const main = await font(doc, st.family || 'Arial', st.bold, st.italic);
      const arabic = await font(doc, st.arabicFamily || 'Noto Naskh Arabic', st.bold, false);
      const latin = await font(doc, /times|serif|roman/i.test(st.family || '') ? 'Times New Roman' : 'Arial', st.bold, st.italic);
      return { main, arabic, latin };
    }
    const pick = (fs, ch) => canDraw(fs.main, ch) ? fs.main : AR.test(ch) ? (canDraw(fs.arabic, ch) ? fs.arabic : fs.main) : (canDraw(fs.latin, ch) ? fs.latin : fs.main);

    // ---- shaping: a run of text in one font and one direction → glyphs with advances/offsets in points
    function shapeRun(f, text, rtl, size) {
      if (f.std) {
        const s = Array.from(text).filter(stdCan).join('');
        const vis = rtl ? Array.from(s).reverse().join('') : s;
        return { std: true, text: vis, width: f.pdf.widthOfTextAtSize(vis, size) };
      }
      const fk = f.fk, k = size / fk.unitsPerEm;
      const str = rtl ? text : text;
      const run = fk.layout(str, undefined, undefined, undefined, rtl ? 'rtl' : 'ltr');
      let glyphs = run.glyphs, pos = run.positions;
      // fontkit gives right-to-left runs already in visual order; a run it treated as left-to-right
      // (only neutrals in a right-to-left context) is turned round here
      if (rtl && run.direction !== 'rtl') { glyphs = glyphs.slice().reverse(); pos = pos.slice().reverse(); }
      const out = []; let x = 0;
      for (let i = 0; i < glyphs.length; i++) {
        const p = pos[i];
        out.push({ g: glyphs[i], x: x + p.xOffset * k, y: p.yOffset * k });
        x += p.xAdvance * k;
      }
      return { std: false, glyphs: out, width: x };
    }

    // ---- one line → visual runs
    const MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '«': '»', '»': '«' };
    function lineRuns(fs, line, baseRtl, size) {
      if (!line) return { runs: [], width: 0 };
      const lv = B.getEmbeddingLevels(line, baseRtl ? 'rtl' : 'ltr');
      const levels = lv.levels;
      const chars = Array.from(line);
      // code-unit index of each char
      const idx = []; { let u = 0; for (const c of chars) { idx.push(u); u += c.length; } }
      // logical runs: same level and same font
      const logical = [];
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i], level = levels[idx[i]], f = /\s/.test(ch) && logical.length ? logical[logical.length - 1].f : pick(fs, ch);
        const last = logical[logical.length - 1];
        if (last && last.level === level && last.f === f) last.text += ch;
        else logical.push({ text: ch, level, f });
      }
      // visual order of runs (rule L2: reverse from the highest level down)
      let order = logical.map((r, i) => i);
      const maxL = Math.max(...logical.map(r => r.level)), minOdd = logical.reduce((m, r) => (r.level % 2 ? Math.min(m, r.level) : m), 99);
      for (let L = maxL; L >= Math.min(minOdd, maxL) && L > 0; L--) {
        let i = 0;
        while (i < order.length) {
          if (logical[order[i]].level >= L) { let j = i; while (j < order.length && logical[order[j]].level >= L) j++; order = order.slice(0, i).concat(order.slice(i, j).reverse(), order.slice(j)); i = j; }
          else i++;
        }
      }
      const runs = []; let width = 0;
      for (const oi of order) {
        const r = logical[oi], rtl = r.level % 2 === 1;
        const text = rtl ? Array.from(r.text).map(c => MIRROR[c] || c).join('') : r.text;
        const sh = shapeRun(r.f, text, rtl, size);
        runs.push({ f: r.f, sh, x: width });
        width += sh.width;
      }
      return { runs, width };
    }

    /** Word-wrap a paragraph to a width (points); returns lines of text */
    function wrap(fs, text, baseRtl, size, maxW) {
      const out = [];
      for (const para of String(text).split(/\r?\n/)) {
        if (!maxW) { out.push(para); continue; }
        const words = para.split(/(\s+)/);
        let cur = '';
        for (const w of words) {
          const trial = cur + w;
          if (cur && lineRuns(fs, trial.trim(), baseRtl, size).width > maxW && w.trim()) { out.push(cur.replace(/\s+$/, '')); cur = w.replace(/^\s+/, ''); }
          else cur = trial;
        }
        out.push(cur.replace(/\s+$/, ''));
      }
      return out;
    }

    // ---- low-level drawing into the page's content stream (inside the caller's display→user transform)
    const ops = () => PDFLib;
    function fontKey(page, f) { return page.node.newFontDictionary(f.pdf.name, f.pdf.ref); }
    function glyphId(f, g) {
      const e = f.pdf.embedder;
      if (e.subset) { const sid = e.subset.includeGlyph(g); e.glyphs[sid - 1] = g; e.glyphIdMap.set(g.id, sid); e.glyphCache.invalidate(); return sid; }
      return g.id;
    }
    const hex4 = (n) => n.toString(16).padStart(4, '0');

    /**
     * Draw text. o = { x, y, w, h, size, lineHeight (multiple), align: 'left'|'right'|'center'|'start'|'end', rtl (base direction),
     *   color: [r,g,b] 0..1, family, bold, italic, underline }  — display coordinates (y down), box top-left at x,y.
     */
    async function draw(doc, page, text, o) {
      const P = ops();
      const fs = await fontSet(doc, o);
      const size = o.size || 12, lh = size * (o.lineHeight || 1.2);
      const rtl = o.rtl != null ? o.rtl : isRtl(text);
      const lines = wrap(fs, text, rtl, size, o.wrap === false ? 0 : o.w);
      const col = o.color || [0, 0, 0];
      const list = [P.pushGraphicsState(), P.setFillingRgbColor(col[0], col[1], col[2])];
      let y = o.y + size * 0.93 + (lh - size * 1.2) / 2 + size * 0.135;   // first baseline
      for (const line of lines) {
        const L = lineRuns(fs, line, rtl, size);
        const al = o.align === 'start' ? (rtl ? 'right' : 'left') : o.align === 'end' ? (rtl ? 'left' : 'right') : (o.align || (rtl ? 'right' : 'left'));
        let x0 = o.x;
        if (o.w) { if (al === 'right') x0 = o.x + o.w - L.width; else if (al === 'center') x0 = o.x + (o.w - L.width) / 2; }
        // the line's real text for copying and searching (shaped glyphs alone do not carry it reliably)
        if (line) list.push(P.PDFOperator.of('BDC', [PDFName.of('Span'), doc.context.obj({ ActualText: PDFHexString.fromText(line) })]));
        for (const r of L.runs) {
          const key = fontKey(page, r.f);
          list.push(P.beginText(), P.setFontAndSize(key, size));
          if (r.sh.std) {
            list.push(P.setTextMatrix(1, 0, 0, -1, x0 + r.x, y), P.showText(r.f.pdf.encodeText(r.sh.text)));
          } else {
            for (const gl of r.sh.glyphs) {
              if (!gl.g || gl.g.id === 0 && !/\s/.test(String.fromCodePoint(...(gl.g.codePoints || [32])))) continue;
              list.push(P.setTextMatrix(1, 0, 0, -1, x0 + r.x + gl.x, y - gl.y), P.showText(PDFHexString.of(hex4(glyphId(r.f, gl.g)))));
            }
          }
          list.push(P.endText());
        }
        if (line) list.push(P.PDFOperator.of('EMC', []));
        if (o.underline && L.width) {
          const uy = y + size * 0.12, t = Math.max(0.5, size / 18);
          list.push(P.rectangle ? P.rectangle(x0, uy, L.width, t) : P.appendRectangle(x0, uy, L.width, t), P.fill());
        }
        y += lh;
      }
      list.push(P.popGraphicsState());
      page.pushOperators(...list);
      return { lines: lines.length, height: lines.length * lh };
    }
    /** width of one line of text in points (for measuring boxes) */
    async function measure(doc, text, o) { const fs = await fontSet(doc, o); return lineRuns(fs, text, o.rtl != null ? o.rtl : isRtl(text), o.size || 12).width; }

    return { font, fontSet, draw, measure, wrap: async (doc, text, o) => wrap(await fontSet(doc, o), text, o.rtl != null ? o.rtl : isRtl(text), o.size || 12, o.w) };
  }
  root.NoonPdfText = { create, AR, isRtl };
})(typeof window !== 'undefined' ? window : globalThis);
