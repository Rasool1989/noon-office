/* Noon Writer — DOCX (Office Open XML) reader & writer.
   Reads .docx into the editor's HTML model and writes the editor DOM back to .docx.
   Requires JSZip (global). */
(function () {
  'use strict';

  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PX_PER_PT = 96 / 72;
  const TWIP_PER_PX = 15;           // 1440 twips/in ÷ 96 px/in
  const EMU_PER_PX = 9525;

  // Word wrapping element for a floating object (Square / Tight / Through keep their wrap side)
  const WRAP_POLY = '<wp:wrapPolygon edited="0"><wp:start x="0" y="0"/><wp:lineTo x="0" y="21600"/><wp:lineTo x="21600" y="21600"/><wp:lineTo x="21600" y="0"/><wp:lineTo x="0" y="0"/></wp:wrapPolygon>';
  const wrapXml = (wrap, side) => {
    const s = { left: 'left', right: 'right', largest: 'largest' }[side] || 'bothSides';
    return wrap === 'topbottom' ? '<wp:wrapTopAndBottom/>' : wrap === 'square' ? `<wp:wrapSquare wrapText="${s}"/>`
      : wrap === 'tight' ? `<wp:wrapTight wrapText="${s}">${WRAP_POLY}</wp:wrapTight>` : wrap === 'through' ? `<wp:wrapThrough wrapText="${s}">${WRAP_POLY}</wp:wrapThrough>` : '<wp:wrapNone/>';
  };
  // distT/B/L/R attributes from data-dist ("top,right,bottom,left" in px), or the given defaults (EMU)
  const distAttrs = (dist, def) => {
    const d = (dist || '').split(',').map(Number);
    const v = d.length === 4 && d.every(n => isFinite(n)) ? { T: d[0], R: d[1], B: d[2], L: d[3] } : null;
    const e = (k) => v ? Math.round(v[k] * EMU_PER_PX) : def[k];
    return `distT="${e('T')}" distB="${e('B')}" distL="${e('L')}" distR="${e('R')}"`;
  };

  // Default formatting of each block type — must match styles.css and the styles.xml we write.
  const BLOCK_DEFAULTS = {
    Normal:       { font: 'Calibri', size: 11, color: '000000', bold: false, italic: false, before: 0,  after: 10, line: 1.15 },
    NoSpacing:    { font: 'Calibri', size: 11, color: '000000', bold: false, italic: false, before: 0,  after: 0,  line: 1 },
    Heading1:     { font: 'Cambria', size: 14, color: '365F91', bold: true,  italic: false, before: 24, after: 0,  line: 1.15 },
    Heading2:     { font: 'Cambria', size: 13, color: '4F81BD', bold: true,  italic: false, before: 10, after: 0,  line: 1.15 },
    Heading3:     { font: 'Cambria', size: 11, color: '4F81BD', bold: true,  italic: false, before: 10, after: 0,  line: 1.15 },
    Heading4:     { font: 'Cambria', size: 11, color: '4F81BD', bold: true,  italic: true,  before: 10, after: 0,  line: 1.15 },
    Title:        { font: 'Cambria', size: 26, color: '17365D', bold: false, italic: false, before: 0,  after: 15, line: 1 },
    Subtitle:     { font: 'Cambria', size: 12, color: '4F81BD', bold: false, italic: true,  before: 0,  after: 10, line: 1.15 },
    Quote:        { font: 'Calibri', size: 11, color: '000000', bold: false, italic: true,  before: 0,  after: 10, line: 1.15 },
    IntenseQuote: { font: 'Calibri', size: 11, color: '4F81BD', bold: true,  italic: true,  before: 10, after: 14, line: 1.15 },
    ListParagraph:{ font: 'Calibri', size: 11, color: '000000', bold: false, italic: false, before: 0,  after: 0,  line: 1.15 },
  };
  const CLASS_STYLES = ['Title', 'Subtitle', 'Quote', 'IntenseQuote', 'NoSpacing'];

  function blockStyleOf(el) {
    const t = el.tagName;
    if (/^H[1-6]$/.test(t)) return 'Heading' + Math.min(4, +t[1]);
    if (t === 'LI') return 'ListParagraph';
    for (const c of CLASS_STYLES) if (el.classList && el.classList.contains(c)) return c;
    return 'Normal';
  }

  const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
  const VML_NS = 'urn:schemas-microsoft-com:vml';
  const RTL_CH = '\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF';
  const RTL_TEST = new RegExp('[' + RTL_CH + ']');
  // strong right-to-left runs, including spaces/digits/punctuation between RTL letters
  const RTL_SEG = new RegExp('[' + RTL_CH + '](?:[' + RTL_CH + '\\s\\d.,:;!?\'"()\\[\\]\\-\u2013\u2014\u060C\u061B\u061F\u0640]*[' + RTL_CH + '])?', 'g');
  function splitScript(text) {
    const out = []; let last = 0; let m;
    RTL_SEG.lastIndex = 0;
    while ((m = RTL_SEG.exec(text))) {
      if (m.index > last) out.push({ t: text.slice(last, m.index), rtl: false });
      out.push({ t: m[0], rtl: true });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ t: text.slice(last), rtl: false });
    return out;
  }
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const HIGHLIGHTS = {
    yellow: 'FFFF00', green: '00FF00', cyan: '00FFFF', magenta: 'FF00FF', blue: '0000FF', red: 'FF0000',
    darkBlue: '000080', darkCyan: '008080', darkGreen: '008000', darkMagenta: '800080', darkRed: '800000',
    darkYellow: '808000', darkGray: '808080', lightGray: 'C0C0C0', black: '000000', white: 'FFFFFF',
  };
  const HIGHLIGHT_BY_HEX = Object.fromEntries(Object.entries(HIGHLIGHTS).map(([k, v]) => [v, k]));

  function cssColorToHex(c) {
    if (!c) return null;
    c = c.trim();
    if (c === 'transparent') return null;
    let m = c.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)$/i);
    if (m) {
      if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
      return [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
    }
    m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) {
      let h = m[1];
      if (h.length === 3) h = h.split('').map(x => x + x).join('');
      return h.toUpperCase();
    }
    // named colours: resolve through a canvas
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillStyle = c;
    const v = ctx.fillStyle;
    return v.startsWith('#') ? v.slice(1).toUpperCase() : cssColorToHex(v);
  }

  // Parse a CSS length to points (accepts pt, px, in, cm, mm, em, unitless px)
  function cssLenToPt(v, fontPt) {
    if (v == null || v === '') return null;
    const m = String(v).trim().match(/^(-?[\d.]+)\s*(pt|px|in|cm|mm|em|rem|%)?$/i);
    if (!m) return null;
    const n = parseFloat(m[1]);
    switch ((m[2] || 'px').toLowerCase()) {
      case 'pt': return n;
      case 'px': return n * 0.75;
      case 'in': return n * 72;
      case 'cm': return n * 72 / 2.54;
      case 'mm': return n * 72 / 25.4;
      case 'em': case 'rem': return n * (fontPt || 11);
      default: return null;
    }
  }
  // the font's natural ("single") line height as a multiple of its size, as Word uses it
  const ratioCache = new Map();
  const normalRatio = (font, bold) => {
    const key = font + (bold ? '|b' : '');
    if (ratioCache.has(key)) return ratioCache.get(key);
    let r = 1.17;
    try {
      const d = document.createElement('div');
      d.style.cssText = `position:absolute;left:-9999px;top:0;font-family:'${String(font).replace(/'/g, '')}', Calibri, Carlito, sans-serif;font-size:100px;line-height:normal;white-space:nowrap;font-weight:${bold ? 700 : 400}`;
      d.textContent = 'Ag عربي';
      document.body.appendChild(d); r = d.getBoundingClientRect().height / 100; d.remove();
      if (!(r > 0.8 && r < 3)) r = 1.17;
    } catch {}
    ratioCache.set(key, r);
    return r;
  };
  // compound line kinds (DrawingML a:ln/@cmpd): bands as fractions of the line width, from top/left
  const COMPOUND = { dbl: [[0, 0.33], [0.67, 1]], thinThick: [[0, 0.2], [0.42, 1]], thickThin: [[0, 0.58], [0.8, 1]], tri: [[0, 0.2], [0.4, 0.6], [0.8, 1]] };
  const firstFont = (ff) => ((window.FW && FW.cleanFamily ? FW.cleanFamily(ff) : ff) || '').split(',')[0].trim().replace(/^["']|["']$/g, '');

  /* =========================================================================
     WRITER
     ========================================================================= */
  const BLOCK_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DIV', 'UL', 'OL', 'TABLE', 'BLOCKQUOTE', 'PRE', 'HR', 'LI', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'FIGURE']);

  // Word bullet text (often a Symbol/Wingdings private-use code) → CSS list-style-type
  const WINGDINGS = { 'Ø': '➢', 'ü': '✓', '§': '▪', 'q': '❑', 'v': '❖', 'n': '■', 'l': '●', 'Ÿ': '•', 'à': '➔', 'ð': '⇨', 'Ø': '➢' };
  function bulletStyle(text, lvl) {
    const def = lvl % 3 === 1 ? 'circle' : lvl % 3 === 2 ? 'square' : 'disc';
    if (!text) return def;
    const pua = /[\uF000-\uF0FF]/.test(text);
    let t = Array.from(text).map(ch => { const c = ch.charCodeAt(0); return c >= 0xF000 && c <= 0xF0FF ? String.fromCharCode(c - 0xF000) : ch; }).join('');
    if (t === '\u00b7' || t === '•') return 'disc';
    if (t === 'o') return 'circle';
    if (pua && t === '\u00a7') return 'square';
    if (t === '▪' || t === '■') return 'square';
    if (WINGDINGS[t] && (pua || /^[ØüŸ§]$/.test(t))) t = WINGDINGS[t];
    if (t === '▪') return 'square';
    if (!t.trim()) return def;
    return JSON.stringify(t + '\u00a0');
  }

  class Writer {
    constructor(state) {
      this.state = state;
      this.rels = [];
      this.media = [];
      this.abstractNums = [];
      this.nums = [];
      this.relSeq = 10;
      this.docPrId = 1;
      this.bookmarkId = 0;
    }
    addRel(type, target, external) {
      const id = 'rId' + (this.relSeq++);
      (this.partRels || this.rels).push({ id, type, target, external });
      return id;
    }

    // ---------- blocks ----------
    blocks(nodes, ctx = {}) {
      let out = '';
      let loose = [];
      const flushLoose = () => {
        if (loose.length && loose.some(n => n.nodeType !== 3 || n.textContent.trim())) {
          out += this.paragraph(null, loose, ctx);
        }
        loose = [];
      };
      for (const n of nodes) {
        if (n.nodeType === 1 && n.classList && (n.classList.contains('fw-textbox') || n.classList.contains('fw-tb-anchor'))) continue;
        if (n.nodeType === 1 && (BLOCK_TAGS.has(n.tagName))) {
          flushLoose();
          out += this.block(n, ctx);
        } else if (n.nodeType === 1 || n.nodeType === 3) {
          loose.push(n);
        }
      }
      flushLoose();
      return out;
    }

    block(el, ctx) {
      const t = el.tagName;
      if (t === 'UL' || t === 'OL') return this.list(el, ctx);
      if (t === 'TABLE') return this.table(el, ctx);
      if (t === 'HR') {
        if (el.classList.contains('fw-pagebreak')) return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
        return '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="auto"/></w:pBdr></w:pPr></w:p>';
      }
      // container with nested blocks?
      const hasBlockChild = Array.from(el.children).some(c => BLOCK_TAGS.has(c.tagName));
      if ((t === 'DIV' || t === 'BLOCKQUOTE' || t === 'SECTION' || t === 'ARTICLE' || t === 'FIGURE' || t === 'HEADER' || t === 'FOOTER') && hasBlockChild) {
        return this.blocks(el.childNodes, ctx);
      }
      if (hasBlockChild) {
        // paragraph-like element containing blocks: write inline parts and blocks in order
        return this.mixed(el, ctx);
      }
      return this.paragraph(el, el.childNodes, ctx);
    }

    mixed(el, ctx) {
      let out = '';
      let inl = [];
      const flush = () => { if (inl.length) out += this.paragraph(el, inl, ctx); inl = []; };
      for (const n of el.childNodes) {
        if (n.nodeType === 1 && BLOCK_TAGS.has(n.tagName)) { flush(); out += this.block(n, ctx); }
        else inl.push(n);
      }
      flush();
      return out;
    }

    pPr(el, styleId, extra = {}) {
      const P = {};
      if (styleId && styleId !== 'Normal') P.pStyle = `<w:pStyle w:val="${styleId}"/>`;
      if (extra.numPr) P.numPr = extra.numPr;
      const rtl = !!(el && el.nodeType === 1 && getComputedStyle(el).direction === 'rtl');
      if (rtl) P.bidi = '<w:bidi/>';
      let indS = null, indE = null, ti = null;   // logical start / end indents (pt)
      if (el && el.classList && el.classList.contains('TextBox')) {
        P.pBdr = '<w:pBdr><w:top w:val="single" w:sz="6" w:space="4" w:color="4F81BD"/><w:left w:val="single" w:sz="6" w:space="4" w:color="4F81BD"/><w:bottom w:val="single" w:sz="6" w:space="4" w:color="4F81BD"/><w:right w:val="single" w:sz="6" w:space="4" w:color="4F81BD"/></w:pBdr>';
        P.shd = '<w:shd w:val="clear" w:color="auto" w:fill="EEF3FA"/>';
        indS = 36; indE = 36;
      } else if (el && el.style) {
        const s = el.style;
        const def = BLOCK_DEFAULTS[styleId] || BLOCK_DEFAULTS.Normal;
        if (el.dataset && el.dataset.bdr && window.FW && FW.Borders) {
          // the exact Word border kept on the paragraph
          const spec = FW.Borders.parseBdr(el.dataset.bdr);
          const side = (n) => { const d = spec.sides[n]; if (!d) return ''; return `<w:${n} w:val="${d.style}" w:sz="${Math.max(2, Math.min(96, Math.round(d.width * 8)))}" w:space="${Math.max(0, Math.min(31, Math.round(d.space)))}" w:color="${d.color && d.color !== 'auto' ? d.color : 'auto'}"${spec.shadow && n !== 'between' ? ' w:shadow="1"' : ''}/>`; };
          P.pBdr = '<w:pBdr>' + side('top') + side('left') + side('bottom') + side('right') + side('between') + '</w:pBdr>';
        } else if (s.borderTopStyle && s.borderTopStyle !== 'none' || s.borderBottomStyle && s.borderBottomStyle !== 'none' || s.borderLeftStyle && s.borderLeftStyle !== 'none' || s.borderRightStyle && s.borderRightStyle !== 'none') {
          const cs = getComputedStyle(el);
          const shadow = s.boxShadow && s.boxShadow !== 'none' ? ' w:shadow="1"' : '';
          const side = (n) => {
            const st = cs['border' + n + 'Style'];
            if (!st || st === 'none') return '';
            const w = Math.max(2, Math.min(96, Math.round(parseFloat(cs['border' + n + 'Width']) * 0.75 * 8 / (st === 'double' ? 3 : 1))));
            const col = cssColorToHex(cs['border' + n + 'Color']) || 'auto';
            const val = { double: 'double', dashed: 'dashed', dotted: 'dotted', ridge: 'threeDEmboss', groove: 'threeDEngrave', inset: 'inset', outset: 'outset' }[st] || 'single';
            return `<w:${n.toLowerCase()} w:val="${val}" w:sz="${w}" w:space="${n === 'Left' || n === 'Right' ? 4 : 1}" w:color="${col}"${shadow}/>`;
          };
          P.pBdr = '<w:pBdr>' + side('Top') + side('Left') + side('Bottom') + side('Right') + '</w:pBdr>';
        }
        const bg = cssColorToHex(s.backgroundColor);
        if (el.dataset && el.dataset.shd) { const [v, c, f] = el.dataset.shd.split(','); P.shd = `<w:shd w:val="${v}" w:color="${c || 'auto'}" w:fill="${f || 'auto'}"/>`; }
        else if (bg) P.shd = `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>`;
        const before = cssLenToPt(s.marginTop), after = cssLenToPt(s.marginBottom);
        const lh = s.lineHeight;
        let sp = '';
        if (before != null && Math.abs(before - def.before) > 0.1) sp += ` w:before="${Math.round(before * 20)}"`;
        if (after != null && Math.abs(after - def.after) > 0.1) sp += ` w:after="${Math.round(after * 20)}"`;
        // Word line multiples imported from a file are shown as (multiple × the font's natural line height);
        // data-lh keeps the original multiple while the paragraph's line height is unchanged
        const lhm = el && el.dataset && el.dataset.lh ? el.dataset.lh.split('|') : null;
        if (lhm && el.style.lineHeight === lhm[1]) { const m = parseFloat(lhm[0]); if (Math.abs(m - def.line) > 0.001) sp += ` w:line="${Math.round(m * 240)}" w:lineRule="auto"`; }
        else if (lh === 'normal') { if (Math.abs(1 - def.line) > 0.001) sp += ` w:line="240" w:lineRule="auto"`; }
        else if (lh) {
          if (/^[\d.]+$/.test(lh)) { const m = parseFloat(lh); if (Math.abs(m - def.line) > 0.001) sp += ` w:line="${Math.round(m * 240)}" w:lineRule="auto"`; }
          else { const pt = cssLenToPt(lh); if (pt) sp += ` w:line="${Math.round(pt * 20)}" w:lineRule="exact"`; }
        }
        if (sp) P.spacing = `<w:spacing${sp}/>`;
        const ml = cssLenToPt(s.marginLeft), mr = cssLenToPt(s.marginRight);
        ti = cssLenToPt(s.textIndent);
        if (rtl) { indS = mr; indE = ml; } else { indS = ml; indE = mr; }
        const ta = s.textAlign;
        // OOXML left/right are logical (start/end) in right-to-left paragraphs
        const jc = ta === 'center' ? 'center' : ta === 'justify' ? 'both' : ta === 'left' ? (rtl ? 'right' : '') : ta === 'right' ? (rtl ? '' : 'right') : '';
        if (jc) P.jc = `<w:jc w:val="${jc}"/>`;
      }
      if (extra.indTw != null && !indS) indS = extra.indTw / 20;
      let ind = '';
      if (indS) ind += ` w:left="${Math.round(indS * 20)}"`;
      if (indE) ind += ` w:right="${Math.round(indE * 20)}"`;
      if (ti) ind += ti > 0 ? ` w:firstLine="${Math.round(ti * 20)}"` : ` w:hanging="${Math.round(-ti * 20)}"`;
      if (ind) P.ind = `<w:ind${ind}/>`;
      const x = ['pStyle', 'numPr', 'pBdr', 'shd', 'bidi', 'spacing', 'ind', 'jc'].map(k => P[k] || '').join('');
      return x ? `<w:pPr>${x}</w:pPr>` : '';
    }

    paragraph(el, nodes, ctx, pPrOverride) {
      const styleId = el ? blockStyleOf(el) : (ctx.inList ? 'ListParagraph' : 'Normal');
      const blockEl = el || (nodes[0] && nodes[0].parentElement);
      const def = BLOCK_DEFAULTS[styleId] || BLOCK_DEFAULTS.Normal;
      let pPr = pPrOverride != null ? pPrOverride : this.pPr(el, styleId);
      let runs = this.inlines(nodes, blockEl, def);
      // empty paragraph: its height comes from the paragraph mark's font
      if (el && pPrOverride == null && !el.textContent.replace(/\u200b/g, '').trim() && !el.querySelector('img,table')) {
        const br = el.querySelector('br');
        const mp = br && br.parentElement !== el ? this.runProps(br.parentElement, blockEl, def, el.getAttribute('dir') === 'rtl') : '';
        if (mp) pPr = pPr ? pPr.slice(0, -8) + `<w:rPr>${mp}</w:rPr></w:pPr>` : `<w:pPr><w:rPr>${mp}</w:rPr></w:pPr>`;
      }
      const anc = this.anchorInfo && el && this.anchorInfo.map.get(el);
      if (anc) runs = anc.map(info => this.textbox(info)).join('') + runs;
      return `<w:p>${pPr}${runs}</w:p>`;
    }

    // ---------- inline ----------
    inlines(nodes, blockEl, def) {
      const items = [];
      // the last <br> of a paragraph only keeps an empty line open in the editor: it is not a line break
      const isTrailing = (br) => {
        for (let n = br; n && n !== blockEl; n = n.parentNode) {
          for (let x = n.nextSibling; x; x = x.nextSibling) {
            if (x.nodeType === 3 ? x.nodeValue.replace(/[\u200b\s]/g, '') : x.nodeType === 1 && !(x.classList && (x.classList.contains('fw-tb-anchor'))) && (x.textContent.trim() || x.querySelector('img,br') || /^(IMG|BR)$/.test(x.tagName) || (x.classList && x.classList.contains('fw-shape')))) return false;
          }
        }
        return true;
      };
      const walk = (n) => {
        if (n.nodeType === 3) {
          const text = n.nodeValue.replace(/ /g, ' ').replace(/​/g, '');
          if (!text) return;
          const link = this.linkOf(n, blockEl);
          // a typed line break (Shift+Enter) can be a newline character in the text
          text.split('\n').forEach((part, i, all) => {
            if (i > 0 && !(i === all.length - 1 && !part && isTrailing(n))) items.push({ kind: 'br', props: '', link });
            for (const seg of splitScript(part)) if (seg.t) items.push({ kind: 'text', text: seg.t, props: this.runProps(n.parentElement, blockEl, def, seg.rtl), link });
          });
          return;
        }
        if (n.nodeType !== 1) return;
        const t = n.tagName;
        if (t === 'BR') { if (!isTrailing(n)) items.push({ kind: 'br', props: '', link: this.linkOf(n, blockEl) }); return; }
        if (t === 'IMG') { const x = this.image(n); if (x) items.push({ kind: 'raw', xml: x, link: this.linkOf(n, blockEl) }); return; }
        if (t === 'SCRIPT' || t === 'STYLE') return;
        if (n.classList && n.classList.contains('fw-imgwrap-handle')) return;
        if (n.classList && n.classList.contains('fw-shape')) { items.push({ kind: 'raw', xml: this.lineShapeXml(n) }); return; }
        if (n.classList && n.classList.contains('fw-field')) {
          const props = this.runProps(n, blockEl, def, false);
          const instr = n.dataset.field === 'NUMPAGES' ? 'NUMPAGES' : 'PAGE';
          items.push({ kind: 'raw', xml: `<w:fldSimple w:instr=" ${instr} "><w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t>${esc(n.textContent || '1')}</w:t></w:r></w:fldSimple>`, link: this.linkOf(n, blockEl) });
          return;
        }
        const cm = n.classList && n.classList.contains('fw-comment') ? this.commentFor(n) : null;
        if (cm && cm.first === n) items.push({ kind: 'cstart', id: cm.id, link: this.linkOf(n, blockEl) });
        for (const c of n.childNodes) walk(c);
        if (cm && cm.last === n) items.push({ kind: 'cend', id: cm.id, link: this.linkOf(n, blockEl) });
      };
      nodes.forEach(walk);

      // build runs, grouping by hyperlink and merging identical properties
      let out = '';
      let curLink = null, linkBuf = '';
      let last = null, lastBuf = '';
      const flushRun = () => {
        if (last !== null) { linkBuf += `<w:r>${last ? `<w:rPr>${last}</w:rPr>` : ''}${lastBuf}</w:r>`; }
        last = null; lastBuf = '';
      };
      const flushLink = () => {
        flushRun();
        if (curLink) {
          if (curLink.startsWith('#')) out += `<w:hyperlink w:anchor="${esc(curLink.slice(1))}">${linkBuf}</w:hyperlink>`;
          else out += `<w:hyperlink r:id="${this.addRel('http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', curLink, true)}" w:history="1">${linkBuf}</w:hyperlink>`;
        } else out += linkBuf;
        linkBuf = '';
      };
      for (const it of items) {
        if (it.link !== curLink) { flushLink(); curLink = it.link; }
        if (it.kind === 'raw') { flushRun(); linkBuf += it.xml; continue; }
        if (it.kind === 'cstart') { flushRun(); linkBuf += `<w:commentRangeStart w:id="${it.id}"/>`; continue; }
        if (it.kind === 'cend') { flushRun(); linkBuf += `<w:commentRangeEnd w:id="${it.id}"/><w:r><w:commentReference w:id="${it.id}"/></w:r>`; continue; }
        const props = it.link ? '<w:rStyle w:val="Hyperlink"/>' + it.props.replace(/<w:color [^>]*\/>|<w:u [^>]*\/>/g, (m) => /0000FF|0563C1/i.test(m) || /single/.test(m) ? '' : m) : it.props;
        if (props !== last) { flushRun(); last = props; }
        if (it.kind === 'br') lastBuf += '<w:br/>';
        else {
          const parts = it.text.split('\t');
          parts.forEach((p, i) => {
            if (i > 0) lastBuf += '<w:tab/>';
            if (p) lastBuf += `<w:t xml:space="preserve">${esc(p)}</w:t>`;
          });
        }
      }
      flushLink();
      return out;
    }

    commentFor(span) {
      const cid = span.dataset.cid;
      if (!cid) return null;
      if (!this.commentMap) this.commentMap = {};
      if (!this.commentMap[cid]) {
        const all = Array.from((this.root || span.ownerDocument).querySelectorAll(`.fw-comment[data-cid="${CSS.escape(cid)}"]`));
        this.commentMap[cid] = { id: Object.keys(this.commentMap).length, first: all[0], last: all[all.length - 1], author: span.dataset.author || '', date: span.dataset.date || '', text: span.dataset.text || '' };
      }
      return this.commentMap[cid];
    }

    commentsXml() {
      const list = Object.values(this.commentMap || {});
      if (!list.length) return null;
      const initials = (a) => (a.match(/\b\w/g) || []).join('').slice(0, 3).toUpperCase();
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:comments xmlns:w="${W}">` + list.map(c => `<w:comment w:id="${c.id}" w:author="${esc(c.author)}" w:date="${esc((c.date || new Date().toISOString()).replace(/\.\d+Z$/, 'Z'))}" w:initials="${esc(initials(c.author))}">${c.text.split(/\n/).map(t => `<w:p><w:r><w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p>`).join('')}</w:comment>`).join('') + '</w:comments>';
    }

    linkOf(node, blockEl) {
      for (let e = node.nodeType === 1 ? node : node.parentElement; e && e !== blockEl && e.parentElement; e = e.parentElement) {
        if (e.tagName === 'A' && e.getAttribute('href')) return e.getAttribute('href');
      }
      return null;
    }

    runProps(el, blockEl, def, rtl) {
      if (!el) return rtl ? '<w:rtl/>' : '';
      this.rprCache = this.rprCache || new Map();
      const key = el;
      let c = this.rprCache.get(key);
      if (!c) { c = {}; this.rprCache.set(key, c); }
      const k = rtl ? 'r' : 'l';
      if (c[k] != null) return c[k];
      const cs = getComputedStyle(el);
      const R = {};
      const font = firstFont(cs.fontFamily);
      if (font && font.toLowerCase() !== def.font.toLowerCase()) R.rFonts = `<w:rFonts w:ascii="${esc(font)}" w:hAnsi="${esc(font)}" w:eastAsia="${esc(font)}" w:cs="${esc(font)}"/>`;
      const bold = parseInt(cs.fontWeight, 10) >= 600;
      if (bold !== def.bold) R.b = bold ? '<w:b/><w:bCs/>' : '<w:b w:val="0"/><w:bCs w:val="0"/>';
      const italic = cs.fontStyle === 'italic' || cs.fontStyle === 'oblique';
      if (italic !== def.italic) R.i = italic ? '<w:i/><w:iCs/>' : '<w:i w:val="0"/><w:iCs w:val="0"/>';
      if (cs.textTransform === 'uppercase') R.caps = '<w:caps/>';
      if (cs.fontVariantCaps === 'small-caps' || cs.fontVariant === 'small-caps') R.smallCaps = '<w:smallCaps/>';
      let underline = false, strike = false, va = null, bg = null;
      for (let e = el; e && e !== blockEl.parentElement; e = e.parentElement) {
        const t = e.tagName;
        const s = e.style || {};
        const dl = (s.textDecorationLine || s.textDecoration || '');
        if (t === 'U' || t === 'INS' || /underline/.test(dl)) underline = true;
        if (t === 'S' || t === 'STRIKE' || t === 'DEL' || /line-through/.test(dl)) strike = true;
        if (!va && (t === 'SUB' || s.verticalAlign === 'sub')) va = 'subscript';
        if (!va && (t === 'SUP' || s.verticalAlign === 'super')) va = 'superscript';
        if (!bg && e !== blockEl && s.backgroundColor) bg = cssColorToHex(s.backgroundColor);
        if (!bg && t === 'MARK') bg = 'FFFF00';
        if (e === blockEl) break;
      }
      if (strike) R.strike = '<w:strike/>';
      const color = cssColorToHex(cs.color) || '000000';
      if (color !== def.color && !(color === '000000' && def.color === '000000')) R.color = `<w:color w:val="${color}"/>`;
      let sizePt = parseFloat(cs.fontSize) * 0.75;
      if (va) {
        const p = el.parentElement ? getComputedStyle(el.closest('sub,sup') ? el.closest('sub,sup').parentElement : el.parentElement) : null;
        if (p) sizePt = parseFloat(p.fontSize) * 0.75;
      }
      const hp = Math.round(sizePt * 2);
      if (hp !== Math.round(def.size * 2)) R.sz = `<w:sz w:val="${hp}"/><w:szCs w:val="${hp}"/>`;
      if (bg) { if (HIGHLIGHT_BY_HEX[bg]) R.highlight = `<w:highlight w:val="${HIGHLIGHT_BY_HEX[bg]}"/>`; else R.shd = `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>`; }
      if (underline) R.u = '<w:u w:val="single"/>';
      if (va) R.vertAlign = `<w:vertAlign w:val="${va}"/>`;
      if (rtl) R.rtl = '<w:rtl/>';
      c[k] = ['rFonts', 'b', 'i', 'caps', 'smallCaps', 'strike', 'color', 'sz', 'highlight', 'u', 'shd', 'vertAlign', 'rtl'].map(n => R[n] || '').join('');
      return c[k];
    }

    // ---------- floating text box (DrawingML with VML fallback) ----------
    textbox(info) {
      const tb = info.tb;
      if (tb.dataset.pic) {
        const img = tb.querySelector('img');
        if (!img) return '';
        const op = parseFloat(tb.style.opacity);
        return this.floatingPictureXml({ img, w: tb.offsetWidth || parseFloat(tb.style.width) || 100, h: tb.offsetHeight || parseFloat(tb.style.height) || 100,
          H: info.orig ? info.orig.h_ : { from: 'page', off: +tb.dataset.x || 0 }, V: info.orig ? info.orig.v_ : { from: info.rel === 'paragraph' ? 'paragraph' : 'page', off: info.y != null ? info.y : (+tb.dataset.y || 0) },
          wrap: tb.dataset.wrap, side: tb.dataset.side, dist: tb.dataset.dist, washout: tb.dataset.pic === 'washout', alpha: tb.dataset.pic !== 'washout' && op < 1 ? op : 0 });
      }
      const cs = getComputedStyle(tb);
      const wpx = tb.offsetWidth || parseFloat(tb.style.width) || 200, hpx = tb.offsetHeight || parseFloat(tb.style.height) || 80;
      const xpx = +tb.dataset.x || 0, ypx = info.y != null ? info.y : (+tb.dataset.y || 0);
      const E = (v) => Math.round(v * EMU_PER_PX);
      const relV = info.rel === 'paragraph' ? 'paragraph' : 'page';
      const fill = cssColorToHex(cs.backgroundColor);
      const bst = cs.borderTopStyle, bw = parseFloat(cs.borderTopWidth) || 0, bcol = cssColorToHex(cs.borderTopColor) || '000000';
      const hasLine = bst !== 'none' && bw > 0;
      const dash = { dashed: 'dash', dotted: 'sysDot' }[bst];
      const ln = hasLine ? `<a:ln w="${E(bw)}"${bst === 'double' ? ' cmpd="dbl"' : ''}><a:solidFill><a:srgbClr val="${bcol}"/></a:solidFill>${dash ? `<a:prstDash val="${dash}"/>` : ''}</a:ln>` : '<a:ln><a:noFill/></a:ln>';
      const fillX = fill ? `<a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>` : '<a:noFill/>';
      const shadow = cs.boxShadow && cs.boxShadow !== 'none' ? '<a:effectLst><a:outerShdw blurRad="50800" dist="50800" dir="2700000" algn="tl" rotWithShape="0"><a:prstClr val="black"><a:alpha val="45000"/></a:prstClr></a:outerShdw></a:effectLst>' : '';
      const wrap = tb.dataset.wrap || 'front';
      const wrapX = wrapXml(wrap, tb.dataset.side);
      const behind = wrap === 'behind' ? 1 : 0;
      const id = this.docPrId++;
      const inner = tb.querySelector('.fw-tb-inner');
      let content = inner ? this.blocks(inner.childNodes, {}) : '';
      if (!content || content.endsWith('</w:tbl>')) content += '<w:p/>';
      const valign = { middle: 'ctr', bottom: 'b' }[tb.dataset.valign] || 't';
      const z = 251659264 + (this.tbSeq = (this.tbSeq || 0) + 1) * 1024;
      const ins = (v) => E(parseFloat(v) || 0);
      // a box still where the imported file put it keeps its original anchoring (relative to its paragraph, margins…)
      const O = info.orig;
      const posX = (P, tag) => `<wp:${tag} relativeFrom="${P.from}">${P.align ? `<wp:align>${P.align}</wp:align>` : `<wp:posOffset>${E(P.off || 0)}</wp:posOffset>`}</wp:${tag}>`;
      const posH = O ? posX(O.h_, 'positionH') : `<wp:positionH relativeFrom="page"><wp:posOffset>${E(xpx)}</wp:posOffset></wp:positionH>`;
      const posV = O ? posX(O.v_, 'positionV') : `<wp:positionV relativeFrom="${relV}"><wp:posOffset>${E(ypx)}</wp:posOffset></wp:positionV>`;
      const drawing = `<w:drawing><wp:anchor ${distAttrs(tb.dataset.dist, { T: 45720, B: 45720, L: 114300, R: 114300 })} simplePos="0" relativeHeight="${z}" behindDoc="${behind}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>${posH}${posV}<wp:extent cx="${E(wpx)}" cy="${E(hpx)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>${wrapX}<wp:docPr id="${id}" name="Text Box ${id}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="${A_NS}"><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${E(wpx)}" cy="${E(hpx)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fillX}${ln}${shadow}</wps:spPr><wps:txbx><w:txbxContent>${content}</w:txbxContent></wps:txbx><wps:bodyPr rot="0" vert="horz" wrap="square" lIns="${ins(cs.paddingLeft)}" tIns="${ins(cs.paddingTop)}" rIns="${ins(cs.paddingRight)}" bIns="${ins(cs.paddingBottom)}" anchor="${valign}" anchorCtr="0"><a:noAutofit/></wps:bodyPr></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing>`;
      const pt = (px) => (px * 0.75).toFixed(2);
      const vmlPos = (o) => {
        const H = { column: 'text', character: 'char', page: 'page', margin: 'margin', leftMargin: 'left-margin-area', rightMargin: 'right-margin-area' }, V = { paragraph: 'text', line: 'line', page: 'page', margin: 'margin', topMargin: 'top-margin-area', bottomMargin: 'bottom-margin-area' };
        return `${o.h_.align ? `mso-position-horizontal:${o.h_.align};` : ''}mso-position-horizontal-relative:${H[o.h_.from] || 'text'};${o.v_.align ? `mso-position-vertical:${o.v_.align};` : ''}mso-position-vertical-relative:${V[o.v_.from] || 'text'}`;
      };
      const shapetype = this.vmlType ? '' : (this.vmlType = true, '<v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>');
      const vml = `<w:pict>${shapetype}<v:shape id="Text Box ${id}" o:spid="_x0000_s${1025 + id}" type="#_x0000_t202" style="position:absolute;margin-left:${pt(O && !O.h_.align ? O.h_.off || 0 : xpx)}pt;margin-top:${pt(O && !O.v_.align ? O.v_.off || 0 : ypx)}pt;width:${pt(wpx)}pt;height:${pt(hpx)}pt;z-index:${behind ? -1 : 1};${O ? vmlPos(O) : `mso-position-horizontal-relative:page;mso-position-vertical-relative:${relV === 'page' ? 'page' : 'text'}`}" ${fill ? `fillcolor="#${fill}"` : 'filled="f"'} ${hasLine ? `strokecolor="#${bcol}" strokeweight="${pt(bw)}pt"` : 'stroked="f"'}><v:textbox><w:txbxContent>${content}</w:txbxContent></v:textbox>${wrap === 'topbottom' ? '<w10:wrap type="topAndBottom"/>' : wrap === 'square' ? '<w10:wrap type="square"/>' : ''}</v:shape></w:pict>`;
      return `<w:r><mc:AlternateContent><mc:Choice Requires="wps">${drawing}</mc:Choice><mc:Fallback>${vml}</mc:Fallback></mc:AlternateContent></w:r>`;
    }

    image(img) {
      const md = this.imageMedia(img);
      if (!md) return '';
      const { rid, name } = md;
      const wpx = img.width || parseFloat(img.style.width) || img.naturalWidth || 100;
      const hpx = img.height || parseFloat(img.style.height) || img.naturalHeight || 100;
      const cx = Math.round(wpx * EMU_PER_PX), cy = Math.round(hpx * EMU_PER_PX);
      const id = this.docPrId++;
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${id}" name="Picture ${id}" descr="${esc(img.alt || '')}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    }
    // floating picture: o = { img|src, w, h, H:{from, off|align}, V:{from, off|align}, wrap, washout, alpha }
    floatingPictureXml(o) {
      let img = o.img;
      if (!img) { img = new Image(); img.src = o.src; }
      const md = this.imageMedia(img);
      if (!md) return '';
      const E = (v) => Math.round(v * EMU_PER_PX);
      const id = this.docPrId++;
      const posX = (P, tag) => `<wp:${tag} relativeFrom="${P.from}">${P.align ? `<wp:align>${P.align}</wp:align>` : `<wp:posOffset>${E(P.off || 0)}</wp:posOffset>`}</wp:${tag}>`;
      const wrap = o.wrap || 'front';
      const wrapX = wrapXml(wrap, o.side);
      const effect = o.washout ? '<a:lum bright="70000" contrast="-70000"/>' : o.alpha && o.alpha < 1 ? `<a:alphaModFix amt="${Math.round(o.alpha * 100000)}"/>` : '';
      const z = 251658240 + (this.tbSeq = (this.tbSeq || 0) + 1) * 1024;
      const cx = E(o.w), cy = E(o.h);
      return `<w:r><w:rPr><w:noProof/></w:rPr><w:drawing><wp:anchor ${distAttrs(o.dist, { T: 0, B: 0, L: 114300, R: 114300 })} simplePos="0" relativeHeight="${z}" behindDoc="${wrap === 'behind' ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>${posX(o.H, 'positionH')}${posX(o.V, 'positionV')}<wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>${wrapX}<wp:docPr id="${id}" name="Picture ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="${A_NS}" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="${A_NS}"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${md.name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${md.rid}">${effect}</a:blip><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`;
    }
    lineShapeXml(n) {
      const E = (v) => Math.round(v * EMU_PER_PX);
      const d = n.dataset, w = +d.w || 0, h = +d.h || 0, id = this.docPrId++;
      const dash = { dashed: '<a:prstDash val="dash"/>', dotted: '<a:prstDash val="sysDot"/>' }[d.style] || '';
      const z = 251658240 + (this.tbSeq = (this.tbSeq || 0) + 1) * 1024;
      return `<w:r><w:rPr><w:noProof/></w:rPr><w:drawing><wp:anchor distT="0" distB="0" distL="114300" distR="114300" simplePos="0" relativeHeight="${z}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>${E(+d.x || 0)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>${E(+d.y || 0)}</wp:posOffset></wp:positionV><wp:extent cx="${E(w)}" cy="${E(h)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Line ${id}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="${A_NS}"><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvCnPr/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${E(w)}" cy="${E(h)}"/></a:xfrm><a:prstGeom prst="straightConnector1"><a:avLst/></a:prstGeom><a:noFill/><a:ln w="${E(+d.weight || 1)}"${d.cmpd ? ` cmpd="${d.cmpd}"` : ''}><a:solidFill><a:srgbClr val="${d.color || '000000'}"/></a:solidFill>${dash}</a:ln></wps:spPr><wps:bodyPr/></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`;
    }
    imageMedia(img) {
      let src = img.getAttribute('src') || '';
      let mime, b64;
      let m = src.match(/^data:image\/([\w+.-]+);base64,(.*)$/);
      if (m) { mime = m[1].toLowerCase(); b64 = m[2]; }
      if (!m || !['png', 'jpeg', 'jpg', 'gif'].includes(mime)) {
        try {
          const c = document.createElement('canvas');
          c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
          if (!c.width || !c.height) return null;
          c.getContext('2d').drawImage(img, 0, 0);
          b64 = c.toDataURL('image/png').split(',')[1]; mime = 'png';
        } catch { return null; }
      }
      if (mime === 'jpg') mime = 'jpeg';
      const ext = mime === 'jpeg' ? 'jpeg' : mime;
      const name = `image${this.media.length + 1}.${ext}`;
      this.media.push({ name, b64 });
      const rid = this.addRel('http://schemas.openxmlformats.org/officeDocument/2006/relationships/image', 'media/' + name);
      return { rid, name };
    }

    // ---------- lists ----------
    listFormat(listEl) {
      const type = (listEl.style.listStyleType || getComputedStyle(listEl).listStyleType || (listEl.tagName === 'OL' ? 'decimal' : 'disc')).toLowerCase();
      const map = {
        disc: ['bullet', '•', 'Symbol'], circle: ['bullet', 'o', 'Courier New'], square: ['bullet', '▪', 'Wingdings'],
        decimal: ['decimal'], 'lower-alpha': ['lowerLetter'], 'lower-latin': ['lowerLetter'], 'upper-alpha': ['upperLetter'], 'upper-latin': ['upperLetter'],
        'lower-roman': ['lowerRoman'], 'upper-roman': ['upperRoman'], none: ['none'],
        'arabic-indic': ['hindiNumbers'], 'fw-abjad': ['arabicAbjad'], 'fw-arabic-alpha': ['arabicAlpha'],
      };
      const custom = type.match(/^["'](.+?)["']$/);
      if (custom && listEl.tagName === 'UL') return ['bullet', custom[1].replace(/\u00a0/g, '').trim() || '•'];
      return map[type] || (listEl.tagName === 'OL' ? ['decimal'] : ['bullet', '•']);
    }

    list(listEl, ctx) {
      // one abstract numbering definition per top-level list
      const levels = [];
      const scan = (l, depth) => {
        if (depth > 8) return;
        if (!levels[depth]) levels[depth] = this.listFormat(l);
        for (const li of l.children) {
          if (li.tagName === 'UL' || li.tagName === 'OL') { scan(li, depth + 1); continue; }
          for (const c of li.children) if (c.tagName === 'UL' || c.tagName === 'OL') scan(c, depth + 1);
        }
      };
      scan(listEl, 0);
      const defaultsBullet = [['bullet', '•'], ['bullet', 'o'], ['bullet', '▪']];
      const defaultsNum = [['decimal'], ['lowerLetter'], ['lowerRoman']];
      const absId = this.abstractNums.length;
      let lvls = '';
      for (let i = 0; i < 9; i++) {
        const f = levels[i] || (levels[0] && levels[0][0] === 'bullet' ? defaultsBullet[i % 3] : defaultsNum[i % 3]);
        const fmt = f[0];
        const text = fmt === 'bullet' ? f[1] : fmt === 'none' ? '' : `%${i + 1}.`;
        const left = 720 * (i + 1);
        const rpr = fmt === 'bullet' ? (f[1] === 'o' ? '<w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:hint="default"/></w:rPr>' : '') : '';
        lvls += `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${esc(text)}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${left}" w:hanging="360"/></w:pPr>${rpr}</w:lvl>`;
      }
      const start = parseInt(listEl.getAttribute('start') || '1', 10);
      this.abstractNums.push(`<w:abstractNum w:abstractNumId="${absId}"><w:multiLevelType w:val="hybridMultilevel"/>${lvls}</w:abstractNum>`);
      const numId = this.nums.length + 1;
      this.nums.push(`<w:num w:numId="${numId}"><w:abstractNumId w:val="${absId}"/>${start !== 1 ? `<w:lvlOverride w:ilvl="0"><w:startOverride w:val="${start}"/></w:lvlOverride>` : ''}</w:num>`);
      return this.listItems(listEl, 0, numId, ctx);
    }

    listItems(listEl, level, numId, ctx) {
      let out = '';
      for (const li of listEl.children) {
        if (li.tagName === 'UL' || li.tagName === 'OL') { out += this.listItems(li, level + 1, numId, ctx); continue; }
        if (li.tagName !== 'LI') { out += this.block(li, ctx); continue; }
        let inl = [];
        let first = true;
        const flush = () => {
          if (!inl.length && !first) return;
          const extra = first ? { numPr: `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${numId}"/></w:numPr>` } : { indTw: 720 * (level + 1) };
          const pPr = this.pPr(li, 'ListParagraph', extra);
          out += this.paragraph(li, inl, { ...ctx, inList: true }, pPr);
          inl = []; first = false;
        };
        for (const c of li.childNodes) {
          if (c.nodeType === 1 && (c.tagName === 'UL' || c.tagName === 'OL')) { flush(); out += this.listItems(c, level + 1, numId, ctx); }
          else if (c.nodeType === 1 && (c.tagName === 'P' || c.tagName === 'DIV') && !inl.some(n => n.nodeType === 1 || n.textContent.trim())) {
            // <li><p>text</p></li>
            inl = Array.from(c.childNodes); flush();
          } else if (c.nodeType === 1 && c.tagName === 'TABLE') { flush(); out += this.table(c, ctx); }
          else inl.push(c);
        }
        if (inl.length || first) flush();
      }
      return out;
    }

    // ---------- tables ----------
    table(tbl, ctx) {
      const rows = Array.from(tbl.rows);
      if (!rows.length) return '';
      // build grid occupancy for rowspan/colspan
      const grid = [];
      let nCols = 0;
      rows.forEach((tr, r) => {
        grid[r] = grid[r] || [];
        let c = 0;
        for (const td of tr.cells) {
          while (grid[r][c]) c++;
          const cs = td.colSpan || 1, rs = td.rowSpan || 1;
          for (let dr = 0; dr < rs; dr++) {
            grid[r + dr] = grid[r + dr] || [];
            for (let dc = 0; dc < cs; dc++) grid[r + dr][c + dc] = { td, origin: dr === 0 && dc === 0, cont: dr > 0 && dc === 0, span: cs };
          }
          c += cs;
        }
        nCols = Math.max(nCols, grid[r].length);
      });
      // column widths: measure first row cells of single span
      const contentW = (this.state.width - this.state.margins.left - this.state.margins.right);
      const tblW = Math.min(tbl.offsetWidth || contentW, contentW);
      const colW = new Array(nCols).fill(0);
      for (let r = 0; r < grid.length; r++) for (let c = 0; c < nCols; c++) {
        const g = grid[r][c];
        if (g && g.origin && g.span === 1 && !colW[c]) colW[c] = g.td.offsetWidth;
      }
      const known = colW.filter(Boolean).reduce((a, b) => a + b, 0);
      const unknown = colW.filter(v => !v).length;
      for (let c = 0; c < nCols; c++) if (!colW[c]) colW[c] = unknown ? Math.max(20, (tblW - known) / unknown) : tblW / nCols;
      const twips = colW.map(w => Math.round(w * TWIP_PER_PX));
      const bordered = !tbl.classList.contains('fw-noborder');
      const b = (n) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`;
      const borders = bordered ? `<w:tblBorders>${b('top')}${b('left')}${b('bottom')}${b('right')}${b('insideH')}${b('insideV')}</w:tblBorders>` : '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
      const tblRtl = getComputedStyle(tbl).direction === 'rtl';
      let x = `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/>${tblRtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${twips.reduce((a, c) => a + c, 0)}" w:type="dxa"/>${borders}<w:tblLayout w:type="fixed"/><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>${twips.map(t => `<w:gridCol w:w="${t}"/>`).join('')}</w:tblGrid>`;
      for (let r = 0; r < grid.length; r++) {
        x += '<w:tr>';
        let c = 0;
        while (c < nCols) {
          const g = grid[r][c];
          if (!g) { x += `<w:tc><w:tcPr><w:tcW w:w="${twips[c]}" w:type="dxa"/></w:tcPr><w:p/></w:tc>`; c++; continue; }
          const span = g.span;
          const w = twips.slice(c, c + span).reduce((a, v) => a + v, 0);
          if (g.cont) {
            x += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}<w:vMerge/></w:tcPr><w:p/></w:tc>`;
          } else if (g.origin) {
            const td = g.td;
            const bg = cssColorToHex(td.style.backgroundColor);
            const va = { middle: 'center', bottom: 'bottom' }[td.style.verticalAlign];
            let content = this.blocks(td.childNodes, ctx);
            if (!content || content.endsWith('</w:tbl>')) content += '<w:p/>';
            x += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${(td.rowSpan || 1) > 1 ? '<w:vMerge w:val="restart"/>' : ''}${bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>` : ''}${va ? `<w:vAlign w:val="${va}"/>` : ''}</w:tcPr>${content}</w:tc>`;
          }
          c += span;
        }
        x += '</w:tr>';
      }
      x += '</w:tbl>';
      // Word requires a paragraph after a table at the end of a cell/body; caller adds sectPr after
      return x;
    }

    watermarkRun() {
      const st = this.state;
      return `<w:r><w:rPr><w:noProof/></w:rPr><w:pict><v:shapetype id="_x0000_t136" coordsize="21600,21600" o:spt="136" adj="10800" path="m@7,l@8,m@5,21600l@6,21600e"><v:formulas><v:f eqn="sum #0 0 10800"/><v:f eqn="prod #0 2 1"/><v:f eqn="sum 21600 0 @1"/><v:f eqn="sum 0 0 @2"/><v:f eqn="sum 21600 0 @3"/><v:f eqn="if @0 @3 0"/><v:f eqn="if @0 21600 @1"/><v:f eqn="if @0 0 @2"/><v:f eqn="if @0 @4 21600"/><v:f eqn="mid @5 @6"/><v:f eqn="mid @8 @5"/><v:f eqn="mid @7 @8"/><v:f eqn="mid @6 @7"/><v:f eqn="sum @6 0 @5"/></v:formulas><v:path textpathok="t" o:connecttype="custom" o:connectlocs="@9,0;@10,10800;@11,21600;@12,10800" o:connectangles="270,180,90,0"/><v:textpath on="t" fitshape="t"/><o:lock v:ext="edit" text="t" shapetype="t"/></v:shapetype><v:shape id="PowerPlusWaterMarkObject1" o:spid="_x0000_s2049" type="#_x0000_t136" style="position:absolute;margin-left:0;margin-top:0;width:468pt;height:117pt;rotation:315;z-index:-251657216;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" o:allowincell="f" fillcolor="silver" stroked="f"><v:fill opacity=".5"/><v:textpath style="font-family:&quot;Calibri&quot;;font-size:1pt" string="${esc(st.watermark)}"/></v:shape></w:pict></w:r>`;
    }
    hfPics(kind) { return (this.state.floatPics || []).filter(p => (p.part || 'header') === kind); }

    // ---------- header / footer ----------
    hfXml(kind, part) {
      if (part && part.html) return this.hfRichXml(kind, part);
      if (this.hfPics(kind).length) {
        // pictures need the part's own relationships: write it the rich way
        const st = this.state, pn = st.pageNumbers && st.pageNumbers.enabled && st.pageNumbers.where === kind;
        const text = (part && part.text) || '';
        const al = (part && part.align) || 'center';
        return this.hfRichXml(kind, { html: text ? `<p dir="${RTL_TEST.test(text) ? 'rtl' : 'ltr'}" style="text-align:${al};margin:0">${esc(text)}</p>` : '', _pn: pn });
      }
      const st = this.state;
      const pn = st.pageNumbers && st.pageNumbers.enabled && st.pageNumbers.where === kind;
      const text = (part && part.text) || '';
      const align = pn ? st.pageNumbers.align : (part && part.align) || 'center';
      const jc = { left: '', center: 'center', right: 'right' }[align];
      const run = (t) => splitScript(t).map(g => `<w:r>${g.rtl ? '<w:rPr><w:rtl/></w:rPr>' : ''}<w:t xml:space="preserve">${esc(g.t)}</w:t></w:r>`).join('');
      const hindi = pn && st.pageNumbers.digits === 'hindi';
      const field = (instr) => `<w:fldSimple w:instr=" ${instr} "><w:r><w:rPr><w:noProof/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>`;
      let runs = '';
      if (text) runs += run(text);
      if (pn) {
        if (text) runs += run('    ');
        runs += st.pageNumbers.format === 'xofy' ? run(hindi ? 'صفحة ' : 'Page ') + field('PAGE') + run(hindi ? ' من ' : ' of ') + field('NUMPAGES') : field('PAGE');
      }
      const tag = kind === 'header' ? 'hdr' : 'ftr';
      if (kind === 'header' && st.watermark) runs += this.watermarkRun();
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:${tag} xmlns:w="${W}" xmlns:r="${R}" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w10="urn:schemas-microsoft-com:office:word"><w:p><w:pPr><w:pStyle w:val="${kind === 'header' ? 'Header' : 'Footer'}"/>${RTL_TEST.test(text) || hindi ? '<w:bidi/>' : ''}${jc ? `<w:jc w:val="${(RTL_TEST.test(text) || hindi) && jc !== 'center' ? (jc === 'right' ? 'left' : 'right') : jc}"/>` : (RTL_TEST.test(text) || hindi) ? '<w:jc w:val="right"/>' : ''}</w:pPr>${runs}</w:p></w:${tag}>`;
    }

    // header/footer with tables, pictures and fields: laid out in a hidden page-width box so computed styles are real
    hfRichXml(kind, part) {
      const st = this.state;
      const box = document.createElement('div');
      box.className = 'hf-rich';
      box.style.cssText = `position:absolute;left:-10000px;top:0;width:${st.width - st.margins.left - st.margins.right}px;visibility:hidden`;
      box.innerHTML = part.html;
      (document.getElementById('zoom-inner') || document.body).appendChild(box);
      this.partRels = [];
      let body;
      let extra = '';
      try {
        body = this.blocks(box.childNodes, {});
        // floating pictures and the text watermark (their images belong to this part)
        extra = this.hfPics(kind).map(p => this.floatingPictureXml({ src: p.src, w: p.w, h: p.h, H: p.h_ || { from: 'page', off: 0 }, V: p.v_ || { from: 'page', off: 0 }, wrap: p.wrap, washout: p.washout, alpha: p.alpha })).join('');
      } finally { box.remove(); }
      const rels = this.partRels; this.partRels = null;
      const pn = st.pageNumbers && st.pageNumbers.enabled && st.pageNumbers.where === kind;
      if (pn) {
        const jc = { left: '', center: 'center', right: 'right' }[st.pageNumbers.align];
        const f = (i) => `<w:fldSimple w:instr=" ${i} "><w:r><w:t>1</w:t></w:r></w:fldSimple>`;
        body += `<w:p><w:pPr>${jc ? `<w:jc w:val="${jc}"/>` : ''}</w:pPr>${st.pageNumbers.format === 'xofy' ? `<w:r><w:t xml:space="preserve">Page </w:t></w:r>${f('PAGE')}<w:r><w:t xml:space="preserve"> of </w:t></w:r>${f('NUMPAGES')}` : f('PAGE')}</w:p>`;
      }
      if (!body || body.endsWith('</w:tbl>')) body += '<w:p/>';
      // floating pictures and the text watermark go into the last top-level paragraph
      if (kind === 'header' && st.watermark) extra += this.watermarkRun();
      if (extra) body = body.endsWith('<w:p/>') ? body.slice(0, -6) + `<w:p>${extra}</w:p>` : body.slice(0, body.lastIndexOf('</w:p>')) + extra + body.slice(body.lastIndexOf('</w:p>'));
      this.hfRels = this.hfRels || {};
      this.hfRels[kind] = rels;
      const tag = kind === 'header' ? 'hdr' : 'ftr';
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:${tag} xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:r="${R}" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:wp="${WP_NS}" xmlns:w10="urn:schemas-microsoft-com:office:word" xmlns:w="${W}" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">${body}</w:${tag}>`;
    }

    async build(root, meta) {
      const st = this.state;
      this.root = root;
      this.anchorInfo = meta.anchors || null;
      let body = this.blocks(root.childNodes, {});
      if (this.anchorInfo && this.anchorInfo.tail.length) body += '<w:p>' + this.anchorInfo.tail.map(i => this.textbox(i)).join('') + '</w:p>';
      if (!body) body = '<w:p/>';
      if (body.endsWith('</w:tbl>')) body += '<w:p/>';

      const hasHeader = (st.header && (st.header.text || st.header.html)) || st.watermark || this.hfPics('header').length || (st.pageNumbers && st.pageNumbers.enabled && st.pageNumbers.where === 'header');
      const hasFooter = (st.footer && (st.footer.text || st.footer.html)) || this.hfPics('footer').length || (st.pageNumbers && st.pageNumbers.enabled && st.pageNumbers.where === 'footer');
      let hfRefs = '';
      if (hasHeader) hfRefs += `<w:headerReference w:type="default" r:id="${this.addRel('http://schemas.openxmlformats.org/officeDocument/2006/relationships/header', 'header1.xml')}"/>`;
      if (hasFooter) hfRefs += `<w:footerReference w:type="default" r:id="${this.addRel('http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer', 'footer1.xml')}"/>`;

      const tw = (px) => Math.round(px * TWIP_PER_PX);
      const landscape = st.width > st.height;
      let pgBorders = '';
      const pb = window.FW && FW.Borders ? FW.Borders.normalize(st.pageBorder) : null;
      if (pb) {
        const side = (n) => {
          const sd = pb.sides[n];
          if (!sd) return '';
          const art = FW.Borders.isArt(sd.style);
          const sz = art ? Math.max(1, Math.min(31, Math.round(sd.width))) : Math.max(2, Math.min(96, Math.round(sd.width * 8)));
          const space = Math.max(0, Math.min(31, Math.round((pb.space || {})[n] ?? (pb.offsetFrom === 'text' ? 4 : 24))));
          const col = !sd.color || sd.color === 'auto' ? 'auto' : sd.color;
          return `<w:${n} w:val="${sd.orig && sd.mapped === sd.style ? sd.orig : sd.style}" w:sz="${sz}" w:space="${space}" w:color="${col}"${pb.shadow ? ' w:shadow="1"' : ''}${pb.frame ? ' w:frame="1"' : ''}/>`;
        };
        pgBorders = `<w:pgBorders w:offsetFrom="${pb.offsetFrom === 'text' ? 'text' : 'page'}"${pb.display && pb.display !== 'all' ? ` w:display="${pb.display}"` : ''}>${side('top')}${side('left')}${side('bottom')}${side('right')}</w:pgBorders>`;
      }
      const pgNum = st.pageNumbers && st.pageNumbers.digits === 'hindi' ? '<w:pgNumType w:fmt="hindiNumbers"/>' : '';
      const firstBlk = Array.from(root.children).find(e => /^(P|H[1-6]|UL|OL|TABLE)$/.test(e.tagName));
      const sectBidi = firstBlk && getComputedStyle(firstBlk).direction === 'rtl' ? '<w:bidi/>' : '';
      const sect = `<w:sectPr>${hfRefs}<w:pgSz w:w="${tw(st.width)}" w:h="${tw(st.height)}"${landscape ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${tw(st.margins.top)}" w:right="${tw(st.margins.right)}" w:bottom="${tw(st.margins.bottom)}" w:left="${tw(st.margins.left)}" w:header="${tw(st.headerDist != null ? st.headerDist : 48)}" w:footer="${tw(st.footerDist != null ? st.footerDist : 48)}" w:gutter="0"/>${pgBorders}${pgNum}<w:cols w:space="720"/>${sectBidi}<w:docGrid w:linePitch="360"/></w:sectPr>`;
      const pageColor = st.pageColor && st.pageColor.toUpperCase() !== 'FFFFFF' ? `<w:background w:color="${st.pageColor}"/>` : '';

      const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:r="${R}" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:w10="urn:schemas-microsoft-com:office:word" xmlns:w="${W}" xmlns:wne="http://schemas.microsoft.com/office/word/2006/wordml" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">${pageColor}<w:body>${body}${sect}</w:body></w:document>`;

      const zip = new JSZip();
      const ct = [
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
        '<Default Extension="xml" ContentType="application/xml"/>',
        '<Default Extension="png" ContentType="image/png"/>',
        '<Default Extension="jpeg" ContentType="image/jpeg"/>',
        '<Default Extension="gif" ContentType="image/gif"/>',
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>',
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>',
        '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>',
        '<Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>',
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
        '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>',
      ];
      if (this.nums.length) ct.push('<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>');
      if (hasHeader) ct.push('<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>');
      if (hasFooter) ct.push('<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>');
      zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${ct.join('')}</Types>`);
      zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`);

      const baseRels = [
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>`,
        `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>`,
      ];
      if (this.nums.length) baseRels.push(`<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>`);
      const rels = baseRels.concat(this.rels.map(r => `<Relationship Id="${r.id}" Type="${r.type}" Target="${esc(r.target)}"${r.external ? ' TargetMode="External"' : ''}/>`));
      zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
      zip.file('word/document.xml', documentXml);
      zip.file('word/styles.xml', STYLES_XML);
      zip.file('word/fontTable.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:fonts xmlns:w="${W}"><w:font w:name="Calibri"><w:panose1 w:val="020F0502020204030204"/><w:charset w:val="00"/><w:family w:val="swiss"/><w:pitch w:val="variable"/></w:font><w:font w:name="Times New Roman"><w:panose1 w:val="02020603050405020304"/><w:charset w:val="00"/><w:family w:val="roman"/><w:pitch w:val="variable"/></w:font><w:font w:name="Cambria"><w:panose1 w:val="02040503050406030204"/><w:charset w:val="00"/><w:family w:val="roman"/><w:pitch w:val="variable"/></w:font></w:fonts>`);
      zip.file('word/settings.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:settings xmlns:w="${W}">${pageColor ? '<w:displayBackgroundShape/>' : ''}<w:zoom w:percent="100"/><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="14"/></w:compat></w:settings>`);
      if (this.nums.length) zip.file('word/numbering.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:numbering xmlns:w="${W}">${this.abstractNums.join('')}${this.nums.join('')}</w:numbering>`);
      if (hasHeader) zip.file('word/header1.xml', this.hfXml('header', st.header));
      if (hasFooter) zip.file('word/footer1.xml', this.hfXml('footer', st.footer));
      for (const [kind, list] of Object.entries(this.hfRels || {})) {
        if (!list.length) continue;
        zip.file(`word/_rels/${kind}1.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(r => `<Relationship Id="${r.id}" Type="${r.type}" Target="${esc(r.target)}"${r.external ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`);
      }
      const cx = this.commentsXml();
      if (cx) {
        zip.file('word/comments.xml', cx);
        ct.push('<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/>');
        rels.push('<Relationship Id="rIdComments" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/>');
        zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${ct.join('')}</Types>`);
        zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
      }
      for (const m of this.media) zip.file('word/media/' + m.name, m.b64, { base64: true });

      const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
      const created = meta.created ? new Date(meta.created).toISOString().replace(/\.\d+Z$/, 'Z') : now;
      zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(meta.title || '')}</dc:title><dc:creator>${esc(meta.author || '')}</dc:creator><cp:lastModifiedBy>${esc(meta.author || '')}</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${created}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
      zip.file('docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Noon Writer</Application><Pages>${meta.pages || 1}</Pages><Words>${meta.words || 0}</Words><Characters>${meta.chars || 0}</Characters></Properties>`);
      return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    }
  }

  const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W}">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="200" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:link w:val="Heading1Char"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="480" w:after="0"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria" w:eastAsia="Cambria" w:cs="Times New Roman"/><w:b/><w:bCs/><w:color w:val="365F91"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:unhideWhenUsed/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="200" w:after="0"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria" w:eastAsia="Cambria" w:cs="Times New Roman"/><w:b/><w:bCs/><w:color w:val="4F81BD"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:unhideWhenUsed/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="200" w:after="0"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria" w:eastAsia="Cambria" w:cs="Times New Roman"/><w:b/><w:bCs/><w:color w:val="4F81BD"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading4"><w:name w:val="heading 4"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:unhideWhenUsed/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="200" w:after="0"/><w:outlineLvl w:val="3"/></w:pPr><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria" w:eastAsia="Cambria" w:cs="Times New Roman"/><w:b/><w:bCs/><w:i/><w:iCs/><w:color w:val="4F81BD"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="10"/><w:qFormat/><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="4F81BD"/></w:pBdr><w:spacing w:after="300" w:line="240" w:lineRule="auto"/><w:contextualSpacing/></w:pPr><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria" w:eastAsia="Cambria" w:cs="Times New Roman"/><w:color w:val="17365D"/><w:spacing w:val="5"/><w:kern w:val="28"/><w:sz w:val="52"/><w:szCs w:val="52"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="11"/><w:qFormat/><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria" w:eastAsia="Cambria" w:cs="Times New Roman"/><w:i/><w:iCs/><w:color w:val="4F81BD"/><w:spacing w:val="15"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="NoSpacing"><w:name w:val="No Spacing"/><w:uiPriority w:val="1"/><w:qFormat/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="29"/><w:qFormat/><w:rPr><w:i/><w:iCs/><w:color w:val="000000"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="IntenseQuote"><w:name w:val="Intense Quote"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="30"/><w:qFormat/><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="4F81BD"/></w:pBdr><w:spacing w:before="200" w:after="280"/><w:ind w:left="936" w:right="936"/></w:pPr><w:rPr><w:b/><w:bCs/><w:i/><w:iCs/><w:color w:val="4F81BD"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="34"/><w:qFormat/><w:pPr><w:spacing w:after="0"/><w:ind w:left="720"/><w:contextualSpacing/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="center" w:pos="4680"/><w:tab w:val="right" w:pos="9360"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="center" w:pos="4680"/><w:tab w:val="right" w:pos="9360"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:basedOn w:val="DefaultParagraphFont"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:color w:val="0000FF"/><w:u w:val="single"/></w:rPr></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:uiPriority w:val="59"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/></w:tblBorders></w:tblPr></w:style>
<w:style w:type="numbering" w:default="1" w:styleId="NoList"><w:name w:val="No List"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/></w:style>
</w:styles>`;

  /* =========================================================================
     READER
     ========================================================================= */
  const kids = (el, name) => el ? Array.from(el.childNodes).filter(n => n.nodeType === 1 && (!name || n.localName === name)) : [];
  const kid = (el, name) => kids(el, name)[0] || null;
  function attr(el, name) {
    if (!el) return null;
    let v = el.getAttributeNS(W, name);
    if (v === null || v === '') v = el.getAttribute('w:' + name);
    return v === '' ? null : v;
  }
  const onOff = (el) => {
    if (!el) return undefined;
    const v = attr(el, 'val');
    return !(v === '0' || v === 'false' || v === 'off' || v === 'none');
  };

  class Reader {
    async load(buf) {
      this.zip = await JSZip.loadAsync(buf);
      const xml = async (p) => {
        const f = this.zip.file(p);
        if (!f) return null;
        return new DOMParser().parseFromString(await f.async('string'), 'application/xml');
      };
      this.xml = xml;
      this.doc = await xml('word/document.xml');
      if (!this.doc) throw new Error('This file is not a valid Word document (word/document.xml missing).');
      this.rels = await this.readRels('word/_rels/document.xml.rels');
      // theme fonts
      this.themeFonts = { minor: 'Calibri', major: 'Cambria', minorCs: 'Arial', majorCs: 'Times New Roman' };
      const theme = await xml('word/theme/theme1.xml');
      if (theme) {
        const mj = theme.getElementsByTagNameNS('*', 'majorFont')[0], mn = theme.getElementsByTagNameNS('*', 'minorFont')[0];
        const lat = (e) => e && e.getElementsByTagNameNS('*', 'latin')[0] && e.getElementsByTagNameNS('*', 'latin')[0].getAttribute('typeface');
        if (lat(mj)) this.themeFonts.major = lat(mj);
        if (lat(mn)) this.themeFonts.minor = lat(mn);
        const arab = (e) => { if (!e) return null; const f = Array.from(e.getElementsByTagNameNS('*', 'font')).find(x => x.getAttribute('script') === 'Arab'); const cs = e.getElementsByTagNameNS('*', 'cs')[0]; return (f && f.getAttribute('typeface')) || (cs && cs.getAttribute('typeface')) || null; };
        if (arab(mj)) this.themeFonts.majorCs = arab(mj);
        if (arab(mn)) this.themeFonts.minorCs = arab(mn);
      }
      this.comments = {};
      const cdoc = await xml('word/comments.xml');
      if (cdoc) for (const c of cdoc.getElementsByTagNameNS(W, 'comment')) {
        const paras = Array.from(c.getElementsByTagNameNS(W, 'p')).map(p => Array.from(p.getElementsByTagNameNS(W, 't')).map(t => t.textContent).join(''));
        this.comments[attr(c, 'id')] = { author: attr(c, 'author') || '', date: attr(c, 'date') || '', text: paras.join('\n') };
      }
      this.openComments = [];
      await this.readStyles(await xml('word/styles.xml'));
      await this.readNumbering(await xml('word/numbering.xml'));
    }

    async readRels(p) {
      const d = await this.xml(p);
      const map = {};
      if (d) for (const r of d.getElementsByTagNameNS('*', 'Relationship')) map[r.getAttribute('Id')] = { target: r.getAttribute('Target'), type: r.getAttribute('Type'), external: r.getAttribute('TargetMode') === 'External' };
      return map;
    }

    parseRPr(rPr) {
      const p = {};
      if (!rPr) return p;
      for (const e of kids(rPr)) {
        switch (e.localName) {
          case 'rFonts': {
            const a = attr(e, 'ascii') || attr(e, 'hAnsi');
            const th = attr(e, 'asciiTheme') || attr(e, 'hAnsiTheme');
            if (a) p.font = a; else if (th) p.font = /major/i.test(th) ? this.themeFonts.major : this.themeFonts.minor;
            const c = attr(e, 'cs'), ct = attr(e, 'cstheme');
            if (c) p.csFont = c; else if (ct) p.csFont = /major/i.test(ct) ? this.themeFonts.majorCs : this.themeFonts.minorCs;
            break;
          }
          case 'bCs': p.csBold = onOff(e); break;
          case 'iCs': p.csItalic = onOff(e); break;
          case 'szCs': p.csSize = parseInt(attr(e, 'val'), 10) / 2; break;
          case 'rtl': p.rtl = onOff(e); break;
          case 'b': p.bold = onOff(e); break;
          case 'i': p.italic = onOff(e); break;
          case 'u': p.underline = onOff(e) && attr(e, 'val') !== 'none'; break;
          case 'strike': case 'dstrike': p.strike = onOff(e); break;
          case 'caps': p.caps = onOff(e); break;
          case 'smallCaps': p.smallCaps = onOff(e); break;
          case 'vanish': p.hidden = onOff(e); break;
          case 'color': { const v = attr(e, 'val'); p.color = v && v !== 'auto' ? v.toUpperCase() : '000000'; break; }
          case 'sz': p.size = parseInt(attr(e, 'val'), 10) / 2; break;
          case 'highlight': { const v = attr(e, 'val'); p.bg = HIGHLIGHTS[v] || null; break; }
          case 'shd': { const f = attr(e, 'fill'); if (f && f !== 'auto') p.bg = f.toUpperCase(); break; }
          case 'vertAlign': { const v = attr(e, 'val'); p.va = v === 'superscript' ? 'sup' : v === 'subscript' ? 'sub' : null; break; }
          case 'rStyle': p.rStyle = attr(e, 'val'); break;
        }
      }
      return p;
    }

    parsePPr(pPr) {
      const p = {};
      if (!pPr) return p;
      for (const e of kids(pPr)) {
        switch (e.localName) {
          case 'pStyle': p.pStyle = attr(e, 'val'); break;
          case 'jc': { const v = attr(e, 'val'); p.jc = { center: 'center', right: 'end', end: 'end', both: 'justify', distribute: 'justify', lowKashida: 'justify', mediumKashida: 'justify', highKashida: 'justify' }[v] || 'start'; break; }
          case 'bidi': p.bidi = onOff(e); break;
          case 'spacing': {
            const b = attr(e, 'before'), a = attr(e, 'after'), l = attr(e, 'line'), rule = attr(e, 'lineRule');
            if (b != null && attr(e, 'beforeAutospacing') !== '1') p.before = parseInt(b, 10) / 20;
            if (a != null && attr(e, 'afterAutospacing') !== '1') p.after = parseInt(a, 10) / 20;
            if (l != null) { const n = parseInt(l, 10); if (!rule || rule === 'auto') p.line = n / 240; else p.lineExact = n / 20; }
            break;
          }
          case 'ind': {
            const l = attr(e, 'left') || attr(e, 'start'), r = attr(e, 'right') || attr(e, 'end'), fl = attr(e, 'firstLine'), h = attr(e, 'hanging');
            if (l != null) p.indLeft = parseInt(l, 10) / 20;
            if (r != null) p.indRight = parseInt(r, 10) / 20;
            if (fl != null) p.firstLine = parseInt(fl, 10) / 20;
            if (h != null) p.firstLine = -parseInt(h, 10) / 20;
            break;
          }
          case 'numPr': {
            const ilvl = kid(e, 'ilvl'), numId = kid(e, 'numId');
            p.numPr = { ilvl: ilvl ? parseInt(attr(ilvl, 'val'), 10) : 0, numId: numId ? attr(numId, 'val') : null };
            break;
          }
          case 'shd': { const f = attr(e, 'fill'), v = attr(e, 'val') || 'clear', c = attr(e, 'color'); p.shading = f && f !== 'auto' ? f.toUpperCase() : null; p.shdVal = v; p.shdColor = c && c !== 'auto' ? c.toUpperCase() : 'auto'; break; }
          case 'pBdr': {
            // kept exactly as Word stores it (style, width, space, colour); drawn by FW.Borders.paraCss
            p.borders = {};
            for (const s of kids(e)) {
              const v = attr(s, 'val'), n = { start: 'left', end: 'right' }[s.localName] || s.localName;
              if (!['top', 'left', 'bottom', 'right', 'between'].includes(n)) continue;
              if (v && v !== 'nil' && v !== 'none') {
                const sz = parseInt(attr(s, 'sz') || '4', 10), col = attr(s, 'color');
                p.borders[n] = { val: v === 'thick' ? 'single' : v, width: Math.max(0.25, sz / 8), space: parseFloat(attr(s, 'space') || (n === 'left' || n === 'right' ? '4' : '1')) || 0, color: !col || col === 'auto' ? 'auto' : col.toUpperCase(), shadow: attr(s, 'shadow') === '1' || attr(s, 'shadow') === 'true' };
              } else p.borders[n] = null;
            }
            break;
          }
          case 'pageBreakBefore': p.pageBreakBefore = onOff(e); break;
          case 'outlineLvl': p.outline = parseInt(attr(e, 'val'), 10); break;
        }
      }
      return p;
    }

    async readStyles(d) {
      this.styles = {};
      this.defaults = { r: { font: this.themeFonts.minor, size: 10, color: '000000', csFont: 'Times New Roman' }, p: {} };
      this.defaultParaStyle = null;
      if (!d) return;
      // Word's built-in paragraph spacing applies when the document does not set its own
      this.defaults.p = { before: 0, after: 0, line: 1 };
      this.wordSpacing = true;          // line spacing follows Word (multiples of the font's natural line height)
      const dd = d.getElementsByTagNameNS(W, 'docDefaults')[0];
      if (dd) {
        const rp = dd.getElementsByTagNameNS(W, 'rPr')[0];
        const pp = dd.getElementsByTagNameNS(W, 'pPr')[0];
        Object.assign(this.defaults.r, this.parseRPr(rp));
        Object.assign(this.defaults.p, this.parsePPr(pp));
      }
      for (const s of d.getElementsByTagNameNS(W, 'style')) {
        const id = attr(s, 'styleId');
        const nameEl = kid(s, 'name');
        const basedOn = kid(s, 'basedOn');
        const st = {
          id, type: attr(s, 'type'), name: nameEl ? (attr(nameEl, 'val') || '').toLowerCase() : '',
          basedOn: basedOn ? attr(basedOn, 'val') : null,
          r: this.parseRPr(kid(s, 'rPr')), p: this.parsePPr(kid(s, 'pPr')),
          tblBorders: null,
        };
        const tp = kid(s, 'tblPr');
        if (tp) { const tb = kid(tp, 'tblBorders'); if (tb) st.tblBorders = kids(tb).some(b => !['nil', 'none'].includes(attr(b, 'val'))); }
        this.styles[id] = st;
        if (st.type === 'paragraph' && (attr(s, 'default') === '1' || attr(s, 'default') === 'true')) this.defaultParaStyle = id;
      }
    }

    styleChain(id) {
      const chain = [];
      const seen = new Set();
      while (id && this.styles[id] && !seen.has(id)) { seen.add(id); chain.unshift(this.styles[id]); id = this.styles[id].basedOn; }
      return chain;
    }

    async readNumbering(d) {
      this.abstract = {}; this.numMap = {};
      if (!d) return;
      for (const a of d.getElementsByTagNameNS(W, 'abstractNum')) {
        const id = attr(a, 'abstractNumId');
        const lv = {};
        for (const l of kids(a, 'lvl')) {
          const fmt = kid(l, 'numFmt'), txt = kid(l, 'lvlText'), start = kid(l, 'start');
          lv[attr(l, 'ilvl')] = { fmt: fmt ? attr(fmt, 'val') : 'decimal', text: txt ? attr(txt, 'val') : '', start: start ? parseInt(attr(start, 'val'), 10) : 1 };
        }
        this.abstract[id] = lv;
      }
      for (const n of d.getElementsByTagNameNS(W, 'num')) {
        const a = kid(n, 'abstractNumId');
        const overrides = {};
        for (const o of kids(n, 'lvlOverride')) { const so = kid(o, 'startOverride'); if (so) overrides[attr(o, 'ilvl')] = parseInt(attr(so, 'val'), 10); }
        this.numMap[attr(n, 'numId')] = { abs: a ? attr(a, 'val') : null, overrides };
      }
    }

    levelInfo(numId, ilvl) {
      const n = this.numMap[numId];
      if (!n) return null;
      const lv = this.abstract[n.abs] && this.abstract[n.abs][String(ilvl)];
      if (!lv) return { fmt: 'decimal', start: 1 };
      return { ...lv, start: n.overrides[ilvl] != null ? n.overrides[ilvl] : lv.start };
    }

    // map a paragraph style id → [tag, className, defaultsKey]
    blockFor(styleId) {
      const chain = this.styleChain(styleId);
      for (let i = chain.length - 1; i >= 0; i--) {
        const n = chain[i].name, id = (chain[i].id || '').toLowerCase();
        let m = n.match(/^heading (\d)$/) || id.match(/^heading(\d)$/);
        if (m) { const lvl = Math.min(4, parseInt(m[1], 10)); return ['H' + lvl, '', 'Heading' + lvl]; }
        if (n === 'title' || id === 'title') return ['P', 'Title', 'Title'];
        if (n === 'subtitle' || id === 'subtitle') return ['P', 'Subtitle', 'Subtitle'];
        if (n === 'quote' || id === 'quote') return ['P', 'Quote', 'Quote'];
        if (n === 'intense quote' || id === 'intensequote') return ['P', 'IntenseQuote', 'IntenseQuote'];
        if (n === 'no spacing' || id === 'nospacing') return ['P', 'NoSpacing', 'NoSpacing'];
      }
      return ['P', '', 'Normal'];
    }

    effectivePara(pPrEl) {
      const direct = this.parsePPr(pPrEl);
      const sid = direct.pStyle || this.defaultParaStyle;
      const p = { ...this.defaults.p };
      const r = { ...this.defaults.r };
      for (const s of this.styleChain(sid)) { Object.assign(p, s.p); Object.assign(r, s.r); }
      // numbering from style
      Object.assign(p, direct);
      delete p.pStyle;
      return { p, r, styleId: sid, direct };
    }

    effectiveRun(paraR, rPrEl) {
      const direct = this.parseRPr(rPrEl);
      const r = { ...paraR };
      if (direct.rStyle) for (const s of this.styleChain(direct.rStyle)) Object.assign(r, s.r);
      Object.assign(r, direct);
      return r;
    }

    // ---- conversion ----
    async toHTML() {
      this.out = document.createElement('div');
      this.imageCache = {};
      { const base = this.effectivePara(null); this.baseCsFont = base.r.csFont || 'Times New Roman'; }
      const body = this.doc.getElementsByTagNameNS(W, 'body')[0];
      await this.convertBlocks(body, this.out, true);
      // page setup
      const sects = body ? kids(body, 'sectPr') : [];
      const sect = sects[sects.length - 1] || (body && body.getElementsByTagNameNS(W, 'sectPr')[0]);
      const page = { width: 816, height: 1056, margins: { top: 96, right: 96, bottom: 96, left: 96 }, pageBorder: false, pageColor: 'FFFFFF', watermark: '', header: { text: '', align: 'center' }, footer: { text: '', align: 'center' }, pageNumbers: { enabled: false, where: 'footer', align: 'center', format: 'n' } };
      if (sect) {
        const sz = kid(sect, 'pgSz'), mar = kid(sect, 'pgMar');
        if (sz) { page.width = Math.round(parseInt(attr(sz, 'w'), 10) / TWIP_PER_PX); page.height = Math.round(parseInt(attr(sz, 'h'), 10) / TWIP_PER_PX); }
        if (mar) for (const k of ['top', 'right', 'bottom', 'left']) { const v = attr(mar, k); if (v != null) page.margins[k] = Math.max(0, Math.round(Math.abs(parseInt(v, 10)) / TWIP_PER_PX)); }
        this.pageMarginLeft = page.margins.left;
        if (mar && attr(mar, 'header') != null) page.headerDist = Math.round(parseInt(attr(mar, 'header'), 10) / TWIP_PER_PX);
        if (mar && attr(mar, 'footer') != null) page.footerDist = Math.round(parseInt(attr(mar, 'footer'), 10) / TWIP_PER_PX);
        const pgb = kid(sect, 'pgBorders');
        if (pgb) {
          const sides = {}, space = {};
          let shadow = false, frame = false;
          for (const n of ['top', 'left', 'bottom', 'right']) {
            const e = kid(pgb, n);
            const v = e && attr(e, 'val');
            if (!e || !v || v === 'nil' || v === 'none') { sides[n] = null; continue; }
            const B = window.FW && FW.Borders;
            const sz = parseInt(attr(e, 'sz') || '4', 10);
            const color = attr(e, 'color') && attr(e, 'color') !== 'auto' ? attr(e, 'color').toUpperCase() : 'auto';
            if (B && B.STYLE[v]) sides[n] = { style: v, color, width: sz / 8 };
            else if (v === 'thick') sides[n] = { style: 'single', orig: v, mapped: 'single', color, width: sz / 8 };
            else if (B && B.isArt(v)) sides[n] = { style: v, color, width: Math.max(1, Math.min(31, sz)) };
            else { const m = B ? B.artLookAlike(v) : 'basicThinLines'; sides[n] = { style: m, orig: v, mapped: m, color, width: Math.max(1, Math.min(31, sz)) }; }   // a name we do not know: drawn with a look-alike, saved under its own name
            space[n] = parseInt(attr(e, 'space') || '0', 10);
            if (attr(e, 'shadow') === '1' || attr(e, 'shadow') === 'true') shadow = true;
            if (attr(e, 'frame') === '1' || attr(e, 'frame') === 'true') frame = true;
          }
          const on = Object.values(sides).filter(Boolean);
          if (on.length) {
            const same = on.length === 4 && on.every(x => JSON.stringify(x) === JSON.stringify(on[0]));
            page.pageBorder = { setting: same ? (shadow ? 'shadow' : frame ? '3d' : 'box') : 'custom', sides, shadow: same && shadow, frame: same && frame, offsetFrom: pgb.getAttributeNS(W, 'offsetFrom') || pgb.getAttribute('w:offsetFrom') || 'text', space, display: pgb.getAttributeNS(W, 'display') || pgb.getAttribute('w:display') || 'all' };
          }
        }
        const pnt = kid(sect, 'pgNumType');
        if (pnt && attr(pnt, 'fmt') === 'hindiNumbers') page._hindi = true;
        for (const kind of ['header', 'footer']) {
          const refs = kids(sect, kind + 'Reference');
          const ref = refs.find(r => attr(r, 'type') === 'default') || refs[0];
          if (ref) {
            const rid = ref.getAttributeNS(R, 'id') || ref.getAttribute('r:id');
            const rel = this.rels[rid];
            if (rel) {
              const partPath = 'word/' + rel.target.replace(/^\/?word\//, '');
              const d = await this.xml(partPath);
              if (d) {
                const tp = Array.from(d.getElementsByTagNameNS('urn:schemas-microsoft-com:vml', 'textpath')).find(e => e.getAttribute('string'));
                if (tp && tp.getAttribute('string')) page.watermark = tp.getAttribute('string');
                // convert the whole part (tables, pictures, borders, fields) with the part's own relationships
                const saveRels = this.rels, saveStack = this.listStack;
                this.rels = await this.readRels(partPath.replace(/([^/]+)$/, '_rels/$1.rels'));
                this.inHeader = true; this.fld = null; this.hfPics = [];
                const tmp = document.createElement('div');
                await this.convertBlocks(d.documentElement, tmp, false);
                this.inHeader = false; this.rels = saveRels; this.listStack = saveStack;
                if (this.hfPics.length) page.floatPics = (page.floatPics || []).concat(this.hfPics.map(p => ({ ...p, part: kind })));
                this.hfPics = null;
                const text = tmp.innerText.replace(/\s+/g, ' ').trim();
                const fields = Array.from(tmp.querySelectorAll('.fw-field')).map(f => f.dataset.field);
                const jcEl = d.getElementsByTagNameNS(W, 'jc')[0];
                const al = jcEl ? ({ center: 'center', right: 'right', end: 'right' }[attr(jcEl, 'val')] || 'left') : 'left';
                const simplePage = fields.includes('PAGE') && !tmp.querySelector('table,img') && tmp.querySelectorAll('p,h1,h2,h3,h4,li').length <= 1 && !text.replace(/\d+/g, '').replace(/(Page|of|صفحة|من)/gi, '').trim();
                if (simplePage) {
                  page[kind] = { text: '', align: al };
                  page.pageNumbers = { enabled: true, where: kind, align: al, format: fields.includes('NUMPAGES') ? 'xofy' : 'n', digits: 'western' };
                } else if (text || tmp.querySelector('img,table,hr') || tmp.querySelector('[style*=border]')) {
                  page[kind] = { text, align: al, html: tmp.innerHTML };
                }
              }
            }
          }
        }
      }
      if (page._hindi) { page.pageNumbers.digits = 'hindi'; }
      delete page._hindi;
      // floating text boxes: positioned once the layout is known (see FW.resolvePendingTextboxes)
      for (const t of this.textboxes || []) {
        const d = document.createElement('div');
        d.className = 'fw-textbox';
        d.setAttribute('contenteditable', 'false');
        d.dataset.tbid = t.id;
        d.dataset.wrap = t.info.wrap || 'front';
        if (t.info.side) d.dataset.side = t.info.side;
        if (t.info.dist) d.dataset.dist = t.info.dist;
        if (t.info.valign) d.dataset.valign = t.info.valign;
        if (t.info.pic) { d.classList.add('fw-picbox'); d.dataset.pic = t.info.washout ? 'washout' : '1'; }
        d.dataset.pending = JSON.stringify(t.info);
        d.style.width = Math.round(t.info.w) + 'px';
        d.style.height = Math.round(t.info.h) + 'px';
        for (const [k, v] of Object.entries(t.style || {})) d.style[k] = v;
        d.innerHTML = `<div class="fw-tb-inner" contenteditable="${t.info.pic ? 'false' : 'true'}">${t.html}</div>`;
        this.out.appendChild(d);
      }
      const bg = this.doc.getElementsByTagNameNS(W, 'background')[0];
      if (bg && attr(bg, 'color') && attr(bg, 'color') !== 'auto') page.pageColor = attr(bg, 'color').toUpperCase();
      // properties
      const core = await this.xml('docProps/core.xml');
      const props = {};
      if (core) {
        const g = (n) => { const e = core.getElementsByTagNameNS('*', n)[0]; return e ? e.textContent : ''; };
        props.title = g('title'); props.author = g('creator'); props.created = g('created');
      }
      return { html: this.out.innerHTML, page, props };
    }

    async convertBlocks(container, target, isBody) {
      this.listStack = [];
      const children = kids(container);
      for (const el of children) {
        switch (el.localName) {
          case 'p': await this.convertParagraph(el, target); break;
          case 'tbl': this.listStack = []; await this.convertTable(el, target); break;
          case 'sdt': { const c = kid(el, 'sdtContent'); if (c) await this.convertBlocksInline(c, target); break; }
          case 'customXml': await this.convertBlocksInline(el, target); break;
          case 'AlternateContent': { const ch = kid(el, 'Choice') || kid(el, 'Fallback'); if (ch) await this.convertBlocksInline(ch, target); break; }
        }
      }
      this.listStack = [];
    }
    async convertBlocksInline(container, target) {
      for (const el of kids(container)) {
        if (el.localName === 'p') await this.convertParagraph(el, target);
        else if (el.localName === 'tbl') { this.listStack = []; await this.convertTable(el, target); }
        else if (el.localName === 'sdt') { const c = kid(el, 'sdtContent'); if (c) await this.convertBlocksInline(c, target); }
      }
    }

    paraCss(eff, defKey, inList) {
      const def = BLOCK_DEFAULTS[defKey] || BLOCK_DEFAULTS.Normal;
      const p = eff.p;
      const css = [];
      const rtl = !!p.bidi;
      if (p.jc === 'center' || p.jc === 'justify') css.push(`text-align:${p.jc}`);
      else if (p.jc === 'end') css.push(`text-align:${rtl ? 'left' : 'right'}`);
      if (!inList) {
        if (p.indLeft) css.push(`margin-${rtl ? 'right' : 'left'}:${+p.indLeft.toFixed(1)}pt`);
        if (p.firstLine) css.push(`text-indent:${+p.firstLine.toFixed(1)}pt`);
      }
      if (p.indRight) css.push(`margin-${rtl ? 'left' : 'right'}:${+p.indRight.toFixed(1)}pt`);
      if (!inList) {
        if (p.before != null && Math.abs(p.before - def.before) > 0.1) css.push(`margin-top:${+p.before.toFixed(1)}pt`);
        if (p.after != null && Math.abs(p.after - def.after) > 0.1) css.push(`margin-bottom:${+p.after.toFixed(1)}pt`);
      }
      this._lhm = null;
      if (p.lineExact) css.push(`line-height:${+p.lineExact.toFixed(1)}pt`);
      else if (p.line && Math.abs(p.line - 1) < 0.005) { if (this.wordSpacing || Math.abs(p.line - def.line) > 0.005) css.push('line-height:normal'); }
      else if (p.line && this.wordSpacing) {
        // Word: a multiple of the font's own single line height
        // the paragraph mark's font (what Word sizes an empty or uniform line by), bold included
        const r = this._markR || eff.r || {}, font = (rtl ? r.csFont || r.font : r.font || r.csFont) || 'Calibri';
        const bold = rtl ? (r.csBold != null ? r.csBold : r.bold) : r.bold;
        css.push(`line-height:${+(p.line * normalRatio(font, !!bold)).toFixed(3)}`); this._lhm = p.line;
      }
      else if (p.line && Math.abs(p.line - def.line) > 0.005) css.push(`line-height:${+p.line.toFixed(2)}`);
      this._shd = '';
      if (p.shdVal && p.shdVal !== 'clear' && p.shdVal !== 'nil' && window.FW && FW.Borders && FW.Borders.shadeCss) {
        const sc = FW.Borders.shadeCss(p.shdVal, p.shdColor, p.shading || 'auto');
        if (sc) { css.push(sc); this._shd = `${p.shdVal},${p.shdColor || 'auto'},${p.shading || 'auto'}`; }
      } else if (p.shading) css.push(`background-color:#${p.shading}`);
      this._bdr = '';
      if (p.borders && (defKey !== 'Title' && defKey !== 'IntenseQuote') && window.FW && FW.Borders && FW.Borders.paraCss) {
        const sides = {}; let shadow = false;
        for (const k of ['top', 'left', 'bottom', 'right', 'between']) { const b = p.borders[k]; sides[k] = b ? { style: FW.Borders.STYLE[b.val] ? b.val : 'single', width: b.width, space: b.space, color: b.color } : null; if (b && b.shadow) shadow = true; }
        const spec = { sides, shadow };
        const bc = FW.Borders.paraCss(spec);
        if (bc) { css.push(bc); this._bdr = FW.Borders.bdrString(spec); }
      }
      return css.join(';');
    }

    runCss(r, def, inLink) {
      const css = [];
      if (r.cs) { if (r.font && r.font.toLowerCase() !== (this.baseCsFont || '').toLowerCase()) css.push(`font-family:'${r.font.replace(/'/g, '')}'`); }
      else if (r.font && r.font.toLowerCase() !== def.font.toLowerCase()) css.push(`font-family:'${r.font.replace(/'/g, '')}'`);
      if (r.size && Math.abs(r.size - def.size) > 0.01) css.push(`font-size:${r.size}pt`);
      const color = r.color || '000000';
      if (color !== def.color && !(inLink && /^(0000FF|0563C1)$/i.test(color))) css.push(`color:#${color}`);
      if (r.bg) css.push(`background-color:#${r.bg}`);
      if (r.caps) css.push('text-transform:uppercase');
      if (r.smallCaps) css.push('font-variant:small-caps');
      if (r.bold === false && def.bold) css.push('font-weight:normal');
      if (r.italic === false && def.italic) css.push('font-style:normal');
      return css.join(';');
    }

    wrapRun(html, r, def, inLink) {
      if (!html) return '';
      if (r.va === 'sup') html = `<sup>${html}</sup>`;
      if (r.va === 'sub') html = `<sub>${html}</sub>`;
      if (r.strike) html = `<s>${html}</s>`;
      if (r.underline && !inLink) html = `<u>${html}</u>`;
      if (r.italic && !def.italic) html = `<i>${html}</i>`;
      if (r.bold && !def.bold) html = `<b>${html}</b>`;
      const css = this.runCss(r, def, inLink);
      if (css) html = `<span style="${css}">${html}</span>`;
      return html;
    }

    async imageFromRel(rid, wpx, hpx) {
      const rel = this.rels[rid];
      if (!rel || rel.external) return '';
      let path = rel.target.replace(/^\//, '');
      if (!path.startsWith('word/')) path = 'word/' + path;
      path = path.replace(/\/\.\//g, '/');
      const f = this.zip.file(path);
      if (!f) return '';
      if (!this.imageCache[path]) {
        const ext = path.split('.').pop().toLowerCase();
        const mime = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', bmp: 'bmp', webp: 'webp', tif: 'tiff', tiff: 'tiff', emf: 'emf', wmf: 'wmf' }[ext] || 'png';
        if (mime === 'emf' || mime === 'wmf') return '';
        this.imageCache[path] = `data:image/${mime};base64,` + await f.async('base64');
      }
      const dims = (wpx ? ` width="${Math.round(wpx)}"` : '') + (hpx ? ` height="${Math.round(hpx)}"` : '');
      return `<img src="${this.imageCache[path]}"${dims}>`;
    }

    async runContent(run, r, def, ctx) {
      // returns array of html pieces; string '\u0000PB' marks a page break
      const pieces = [];
      let buf = '';
      const csOf = (x) => ({ ...x, cs: true, font: x.csFont || this.baseCsFont, size: x.csSize != null ? x.csSize : x.size, bold: x.csBold != null ? x.csBold : x.bold, italic: x.csItalic != null ? x.csItalic : x.italic });
      const flush = () => {
        if (!buf) return;
        if (r.rtl) pieces.push(this.wrapRun(esc(buf), csOf(r), def, ctx.inLink));
        else for (const g of splitScript(buf)) pieces.push(this.wrapRun(esc(g.t), g.rtl ? csOf(r) : r, def, ctx.inLink));
        buf = '';
      };
      if (r.hidden) return pieces;
      for (const c of kids(run)) {
        switch (c.localName) {
          case 't': buf += c.textContent; break;
          case 'tab': case 'ptab': buf += '\t'; break;
          case 'noBreakHyphen': buf += '‑'; break;
          case 'softHyphen': break;
          case 'sym': { const ch = attr(c, 'char'); if (ch) { const code = parseInt(ch, 16); buf += String.fromCharCode(code >= 0xF000 ? code - 0xF000 : code); } break; }
          case 'br': case 'cr': {
            if (attr(c, 'type') === 'page') { flush(); pieces.push('\u0000PB'); }
            else { flush(); pieces.push('<br>'); }
            break;
          }
          case 'drawing': {
            flush();
            const anchorEl = c.getElementsByTagNameNS(WP_NS, 'anchor')[0];
            const txbxEl = c.getElementsByTagNameNS(W, 'txbxContent')[0];
            if (anchorEl && txbxEl) { pieces.push(await this.floatingTextbox(anchorEl, txbxEl)); break; }
            const ext = c.getElementsByTagNameNS('*', 'extent')[0];
            const blip = c.getElementsByTagNameNS('*', 'blip')[0];
            const geom = c.getElementsByTagNameNS(A_NS, 'prstGeom')[0];
            if (anchorEl && !blip && geom && /^(line|straightConnector1|bentConnector\d|curvedConnector\d)$/.test(geom.getAttribute('prst') || '')) {
              pieces.push(this.lineShape(anchorEl));
              break;
            }
            if (blip && anchorEl) {
              // floating picture (logo behind text, picture watermark, wrapped picture): keep it out of the text flow
              const rid = blip.getAttributeNS(R, 'embed') || blip.getAttribute('r:embed');
              const info = this.anchorGeometry(anchorEl);
              const lum = blip.getElementsByTagNameNS(A_NS, 'lum')[0], amf = blip.getElementsByTagNameNS(A_NS, 'alphaModFix')[0];
              if (lum && parseInt(lum.getAttribute('bright') || '0', 10) > 0 && parseInt(lum.getAttribute('contrast') || '0', 10) < 0) info.washout = true;
              if (amf && amf.getAttribute('amt')) info.alpha = Math.max(0.05, Math.min(1, parseInt(amf.getAttribute('amt'), 10) / 100000));
              pieces.push(await this.floatingPicture(rid, info));
              break;
            }
            if (blip) {
              const rid = blip.getAttributeNS(R, 'embed') || blip.getAttribute('r:embed');
              const w = ext ? parseInt(ext.getAttribute('cx'), 10) / EMU_PER_PX : 0, h = ext ? parseInt(ext.getAttribute('cy'), 10) / EMU_PER_PX : 0;
              pieces.push(await this.imageFromRel(rid, w, h));
            } else {
              // text boxes inside drawings: pull their text
              const txbx = c.getElementsByTagNameNS('*', 'txbxContent')[0];
              if (txbx) { const tmp = document.createElement('div'); await this.convertBlocksInline(txbx, tmp); pieces.push(`<span>${tmp.innerText}</span>`); }
            }
            break;
          }
          case 'pict': case 'object': {
            flush();
            const vtb = c.getElementsByTagNameNS(VML_NS, 'textbox')[0];
            const vtx = vtb && vtb.getElementsByTagNameNS(W, 'txbxContent')[0];
            if (vtx) { pieces.push(await this.vmlTextbox(vtb.parentNode, vtx)); break; }
            const im = c.getElementsByTagNameNS('*', 'imagedata')[0];
            if (im) {
              const rid = im.getAttributeNS(R, 'id') || im.getAttribute('r:id');
              const shape = im.parentNode; const st = (shape && shape.getAttribute && shape.getAttribute('style')) || '';
              if (/position:\s*absolute/.test(st)) {
                const info = this.vmlGeometry(shape);
                if (im.getAttribute('gain') || im.getAttribute('blacklevel')) info.washout = true;
                pieces.push(await this.floatingPicture(rid, info));
                break;
              }
              const wm = st.match(/width:\s*([\d.]+)pt/), hm = st.match(/height:\s*([\d.]+)pt/);
              pieces.push(await this.imageFromRel(rid, wm ? parseFloat(wm[1]) * PX_PER_PT : 0, hm ? parseFloat(hm[1]) * PX_PER_PT : 0));
            }
            break;
          }
          case 'AlternateContent': {
            flush();
            const ch = kid(c, 'Choice') || kid(c, 'Fallback');
            if (ch) pieces.push(...await this.runContent(ch, r, def, ctx));
            break;
          }
        }
      }
      flush();
      return pieces;
    }

    async textboxHTML(txbx) {
      const tmp = document.createElement('div');
      const saveStack = this.listStack; this.listStack = [];
      await this.convertBlocksInline(txbx, tmp);
      this.listStack = saveStack;
      return tmp.innerHTML || '<p><br></p>';
    }
    addTextbox(info, html, style) {
      this.textboxes = this.textboxes || [];
      const id = 'tb' + (this.textboxes.length + 1);
      this.textboxes.push({ id, info, html, style });
      return `<span class="fw-tb-anchor" data-tb="${id}"></span>`;
    }
    // position, size and wrapping of a DrawingML anchor (shared by text boxes and pictures)
    anchorGeometry(anchor) {
      const ext = anchor.getElementsByTagNameNS(WP_NS, 'extent')[0];
      const w = ext ? parseInt(ext.getAttribute('cx'), 10) / EMU_PER_PX : 200, h = ext ? parseInt(ext.getAttribute('cy'), 10) / EMU_PER_PX : 80;
      const pos = (tag) => {
        const e = anchor.getElementsByTagNameNS(WP_NS, tag)[0];
        if (!e) return { from: 'page', off: 0 };
        const off = e.getElementsByTagNameNS(WP_NS, 'posOffset')[0], al = e.getElementsByTagNameNS(WP_NS, 'align')[0];
        return { from: e.getAttribute('relativeFrom') || 'page', off: off ? parseInt(off.textContent, 10) / EMU_PER_PX : 0, align: al ? al.textContent.trim() : null };
      };
      let wrap = 'front', side = null;
      const wEl = (n) => anchor.getElementsByTagNameNS(WP_NS, n)[0];
      const sideOf = (el) => ({ left: 'left', right: 'right', largest: 'largest' }[el.getAttribute('wrapText')] || 'both');
      if (wEl('wrapTopAndBottom')) wrap = 'topbottom';
      else if (wEl('wrapSquare')) { wrap = 'square'; side = sideOf(wEl('wrapSquare')); }
      else if (wEl('wrapTight')) { wrap = 'tight'; side = sideOf(wEl('wrapTight')); }
      else if (wEl('wrapThrough')) { wrap = 'through'; side = sideOf(wEl('wrapThrough')); }
      else if (anchor.getAttribute('behindDoc') === '1') wrap = 'behind';
      const dA = (k) => { const v = anchor.getAttribute('dist' + k); return v == null ? null : parseInt(v, 10) / EMU_PER_PX; };
      const dist = ['T', 'R', 'B', 'L'].map(dA);
      return { w, h, h_: pos('positionH'), v_: pos('positionV'), wrap, side, dist: dist.every(v => v != null && isFinite(v)) ? dist.map(v => Math.round(v * 10) / 10).join(',') : null };
    }
    // position, size and wrapping of a VML shape
    vmlGeometry(shape) {
      const st = (shape.getAttribute && shape.getAttribute('style')) || '';
      const get = (k) => { const m = st.match(new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*([^;]+)')); return m ? m[1].trim() : null; };
      const len = (v) => { if (!v) return 0; const m = v.match(/(-?[\d.]+)(pt|in|px|cm|mm)?/); if (!m) return 0; const n = parseFloat(m[1]); return { pt: n * PX_PER_PT, in: n * 96, px: n, cm: n * 96 / 2.54, mm: n * 96 / 25.4 }[m[2] || 'px']; };
      const relH = get('mso-position-horizontal-relative') || 'text', relV = get('mso-position-vertical-relative') || 'text';
      const mapH = { page: 'page', margin: 'margin', text: 'column', char: 'character' }, mapV = { page: 'page', margin: 'margin', text: 'paragraph', line: 'line' };
      const alH = get('mso-position-horizontal'), alV = get('mso-position-vertical');
      const wrapEl = shape.getElementsByTagNameNS('urn:schemas-microsoft-com:office:word', 'wrap')[0];
      const wt = wrapEl ? wrapEl.getAttribute('type') : null;
      const wrap = wt === 'topAndBottom' ? 'topbottom' : (wt === 'square' || wt === 'tight' || wt === 'through') ? wt : /z-index:\s*-/.test(st) ? 'behind' : 'front';
      return {
        w: len(get('width')) || 200, h: len(get('height')) || 80, wrap,
        h_: { from: mapH[relH] || 'column', off: len(get('margin-left')) + len(get('left')), align: alH && alH !== 'absolute' ? alH : null },
        v_: { from: mapV[relV] || 'paragraph', off: len(get('margin-top')) + len(get('top')), align: alV && alV !== 'absolute' ? alV : null },
      };
    }
    // a drawn line (e.g. the rule under a letterhead), positioned against its paragraph
    lineShape(anchor) {
      const g = this.anchorGeometry(anchor);
      const ln = anchor.getElementsByTagNameNS(A_NS, 'ln')[0];
      const wEmu = ln && ln.getAttribute('w') ? parseInt(ln.getAttribute('w'), 10) : 9525;
      const weight = Math.max(0.75, wEmu / EMU_PER_PX);
      const sr = ln && ln.getElementsByTagNameNS(A_NS, 'srgbClr')[0];
      const color = sr ? sr.getAttribute('val') : '000000';
      const dash = ln && ln.getElementsByTagNameNS(A_NS, 'prstDash')[0];
      const x = g.h_.from === 'page' ? g.h_.off - (this.pageMarginLeft || 0) : g.h_.off;
      const y = g.v_.off;
      const horiz = g.h <= g.w;
      const w = horiz ? g.w : 0, h = horiz ? 0 : g.h;
      const style = dash && /dash|dot/i.test(dash.getAttribute('val') || '') ? (/dot/i.test(dash.getAttribute('val')) ? 'dotted' : 'dashed') : 'solid';
      const cmpd = ln && ln.getAttribute('cmpd');
      if (cmpd && cmpd !== 'sng' && COMPOUND[cmpd]) {
        // double / thin-thick / thick-thin / triple lines drawn as bands across the line's width, centred on it
        const bands = COMPOUND[cmpd].map(([a, b]) => `#${color} ${(a * 100).toFixed(1)}%, #${color} ${(b * 100).toFixed(1)}%`);
        const stops = []; COMPOUND[cmpd].forEach(([a, b], i) => { if (i) stops.push(`transparent ${(COMPOUND[cmpd][i - 1][1] * 100).toFixed(1)}%, transparent ${(a * 100).toFixed(1)}%`); stops.push(bands[i]); });
        const bg = `linear-gradient(to ${horiz ? 'bottom' : 'right'}, ${stops.join(', ')})`;
        return `<span class="fw-shape" contenteditable="false" data-shape="line" data-cmpd="${cmpd}" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" data-w="${w.toFixed(1)}" data-h="${h.toFixed(1)}" data-weight="${weight.toFixed(2)}" data-color="${color}" data-style="solid" style="left:${(horiz ? x : x - weight / 2).toFixed(1)}px;top:${(horiz ? y - weight / 2 : y).toFixed(1)}px;width:${(horiz ? w : weight).toFixed(1)}px;height:${(horiz ? weight : h).toFixed(1)}px;background:${bg}"></span>`;
      }
      return `<span class="fw-shape" contenteditable="false" data-shape="line" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" data-w="${w.toFixed(1)}" data-h="${h.toFixed(1)}" data-weight="${weight.toFixed(2)}" data-color="${color}" data-style="${style}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${horiz ? w.toFixed(1) + 'px' : '0'};height:${horiz ? '0' : h.toFixed(1) + 'px'};border-${horiz ? 'top' : 'left'}:${weight.toFixed(2)}px ${style} #${color}"></span>`;
    }
    async floatingPicture(rid, info) {
      const tag = await this.imageFromRel(rid, 0, 0);
      const src = (tag.match(/src="([^"]+)"/) || [])[1];
      if (!src) return '';
      // pictures anchored in a header or footer repeat on every page, behind the text
      if (this.inHeader) { (this.hfPics = this.hfPics || []).push({ src, ...info }); return ''; }
      info.pic = true;
      const style = { backgroundColor: 'transparent', borderStyle: 'none', padding: '0' };
      if (info.washout) style.opacity = '0.35'; else if (info.alpha) style.opacity = String(info.alpha);
      return this.addTextbox(info, `<img class="fw-pic" src="${src}" alt="" draggable="false">`, style);
    }
    async floatingTextbox(anchor, txbx) {
      if (this.inHeader) { const h = await this.textboxHTML(txbx); const t = document.createElement('div'); t.innerHTML = h; return `<span style="display:inline-block">${esc(t.innerText)}</span>`; }
      const ext = anchor.getElementsByTagNameNS(WP_NS, 'extent')[0];
      const w = ext ? parseInt(ext.getAttribute('cx'), 10) / EMU_PER_PX : 200, h = ext ? parseInt(ext.getAttribute('cy'), 10) / EMU_PER_PX : 80;
      const pos = (tag) => {
        const e = anchor.getElementsByTagNameNS(WP_NS, tag)[0];
        if (!e) return { from: 'page', off: 0 };
        const off = e.getElementsByTagNameNS(WP_NS, 'posOffset')[0], al = e.getElementsByTagNameNS(WP_NS, 'align')[0];
        return { from: e.getAttribute('relativeFrom') || 'page', off: off ? parseInt(off.textContent, 10) / EMU_PER_PX : 0, align: al ? al.textContent.trim() : null };
      };
      const ag = this.anchorGeometry(anchor);
      const wrap = ag.wrap;
      const style = {};
      const spPr = anchor.getElementsByTagNameNS('*', 'spPr')[0];
      const SCHEME = { bg1: 'FFFFFF', lt1: 'FFFFFF', tx1: '000000', dk1: '000000', accent1: '4F81BD', accent2: 'C0504D', accent3: '9BBB59', accent4: '8064A2', accent5: '4BACC6', accent6: 'F79646', tx2: '1F497D', bg2: 'EEECE1' };
      const colorIn = (e) => { if (!e) return null; const sr = e.getElementsByTagNameNS(A_NS, 'srgbClr')[0]; if (sr) return sr.getAttribute('val'); const sc = e.getElementsByTagNameNS(A_NS, 'schemeClr')[0]; return sc ? (SCHEME[sc.getAttribute('val')] || null) : null; };
      if (spPr) {
        const kidsA = Array.from(spPr.children);
        const sf = kidsA.find(k => k.localName === 'solidFill'), nf = kidsA.find(k => k.localName === 'noFill');
        if (nf) style.backgroundColor = 'transparent'; else if (sf) { const c = colorIn(sf); if (c) style.backgroundColor = '#' + c; }
        const ln = kidsA.find(k => k.localName === 'ln');
        if (ln) {
          if (Array.from(ln.children).some(k => k.localName === 'noFill')) style.borderStyle = 'none';
          else {
            const c = colorIn(Array.from(ln.children).find(k => k.localName === 'solidFill'));
            const wv = ln.getAttribute('w');
            const dash = ln.getElementsByTagNameNS(A_NS, 'prstDash')[0];
            const dv = dash ? dash.getAttribute('val') : 'solid';
            style.border = `${wv ? Math.max(0.5, parseInt(wv, 10) / EMU_PER_PX).toFixed(2) : 1}px ${ln.getAttribute('cmpd') === 'dbl' ? 'double' : /dot/i.test(dv) ? 'dotted' : /dash/i.test(dv) ? 'dashed' : 'solid'} #${c || '000000'}`;
          }
        }
        if (spPr.getElementsByTagNameNS(A_NS, 'outerShdw')[0]) style.boxShadow = '4px 4px 4px rgba(0, 0, 0, 0.45)';
      }
      const bodyPr = anchor.getElementsByTagNameNS('*', 'bodyPr')[0];
      if (bodyPr) {
        const g = (n, d) => { const v = bodyPr.getAttribute(n); return (v != null ? parseInt(v, 10) : d) / EMU_PER_PX; };
        style.padding = `${g('tIns', 45720).toFixed(1)}px ${g('rIns', 91440).toFixed(1)}px ${g('bIns', 45720).toFixed(1)}px ${g('lIns', 91440).toFixed(1)}px`;
      }
      const html = await this.textboxHTML(txbx);
      return this.addTextbox({ w, h, h_: pos('positionH'), v_: pos('positionV'), wrap, side: ag.side, dist: ag.dist, valign: bodyPr && { ctr: 'middle', b: 'bottom' }[bodyPr.getAttribute('anchor')] }, html, style);
    }
    async vmlTextbox(shape, txbx) {
      if (this.inHeader) { const h = await this.textboxHTML(txbx); const t = document.createElement('div'); t.innerHTML = h; return `<span style="display:inline-block">${esc(t.innerText)}</span>`; }
      const st = (shape.getAttribute && shape.getAttribute('style')) || '';
      const get = (k) => { const m = st.match(new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*([^;]+)')); return m ? m[1].trim() : null; };
      const len = (v) => { if (!v) return 0; const m = v.match(/(-?[\d.]+)(pt|in|px|cm|mm)?/); if (!m) return 0; const n = parseFloat(m[1]); return { pt: n * PX_PER_PT, in: n * 96, px: n, cm: n * 96 / 2.54, mm: n * 96 / 25.4 }[m[2] || 'px']; };
      const relH = get('mso-position-horizontal-relative') || 'text', relV = get('mso-position-vertical-relative') || 'text';
      const style = {};
      const fc = shape.getAttribute('fillcolor'); if (fc && /^#/.test(fc)) style.backgroundColor = fc; if (shape.getAttribute('filled') === 'f') style.backgroundColor = 'transparent';
      if (shape.getAttribute('stroked') === 'f') style.borderStyle = 'none';
      else { const sc = shape.getAttribute('strokecolor'); const sw = shape.getAttribute('strokeweight'); if (sc || sw) style.border = `${sw ? len(sw).toFixed(2) : 1}px solid ${/^#/.test(sc || '') ? sc : '#000000'}`; }
      const wrapEl = shape.getElementsByTagNameNS('urn:schemas-microsoft-com:office:word', 'wrap')[0];
      const wt = wrapEl ? wrapEl.getAttribute('type') : null;
      const wrap = wt === 'topAndBottom' ? 'topbottom' : (wt === 'square' || wt === 'tight' || wt === 'through') ? wt : /z-index:\s*-/.test(st) ? 'behind' : 'front';
      const html = await this.textboxHTML(txbx);
      const mapH = { page: 'page', margin: 'margin', text: 'column', char: 'character' }, mapV = { page: 'page', margin: 'margin', text: 'paragraph', line: 'line' };
      return this.addTextbox({ w: len(get('width')) || 200, h: len(get('height')) || 80, h_: { from: mapH[relH] || 'column', off: len(get('margin-left')) }, v_: { from: mapV[relV] || 'paragraph', off: len(get('margin-top')) }, wrap }, html, style);
    }

    async inlineContent(node, paraR, def, ctx) {
      const pieces = [];
      for (const c of kids(node)) {
        switch (c.localName) {
          case 'r': {
            const r = this.effectiveRun(paraR, kid(c, 'rPr'));
            const fc = kid(c, 'fldChar'), it = kid(c, 'instrText');
            if (fc) {
              const t = attr(fc, 'fldCharType');
              if (t === 'begin') this.fld = { instr: '', state: 'instr' };
              else if (t === 'separate' && this.fld) this.fld.state = 'result';
              else if (t === 'end' && this.fld) { const f = fieldKind(this.fld.instr); if (f) pieces.push(this.wrapRun(`<span class="fw-field" data-field="${f}" contenteditable="false">1</span>`, r, def, ctx.inLink)); this.fld = null; }
              break;
            }
            if (it && this.fld) { this.fld.instr += it.textContent; break; }
            if (this.fld && (this.fld.state === 'instr' || fieldKind(this.fld.instr))) break;   // result of a field we render ourselves
            pieces.push(...await this.runContent(c, r, def, ctx));
            break;
          }
          case 'fldSimple': {
            const f = fieldKind(attr(c, 'instr') || '');
            if (f) { const rr = kid(c, 'r'); const r = this.effectiveRun(paraR, rr ? kid(rr, 'rPr') : null); pieces.push(this.wrapRun(`<span class="fw-field" data-field="${f}" contenteditable="false">1</span>`, r, def, ctx.inLink)); }
            else pieces.push(...await this.inlineContent(c, paraR, def, ctx));
            break;
          }
          case 'hyperlink': {
            const rid = c.getAttributeNS(R, 'id') || c.getAttribute('r:id');
            const anchor = attr(c, 'anchor');
            const href = rid && this.rels[rid] ? this.rels[rid].target : anchor ? '#' + anchor : null;
            const inner = await this.inlineContent(c, paraR, def, { ...ctx, inLink: !!href });
            if (href) {
              // split around page-break markers
              let cur = '';
              for (const p of inner) {
                if (p === '\u0000PB') { if (cur) pieces.push(`<a href="${esc(href)}">${cur}</a>`); pieces.push(p); cur = ''; }
                else cur += p;
              }
              if (cur) pieces.push(`<a href="${esc(href)}">${cur}</a>`);
            } else pieces.push(...inner);
            break;
          }
          case 'smartTag': case 'ins': case 'customXml': case 'bdo': case 'dir':
            pieces.push(...await this.inlineContent(c, paraR, def, ctx)); break;
          case 'sdt': { const sc = kid(c, 'sdtContent'); if (sc) pieces.push(...await this.inlineContent(sc, paraR, def, ctx)); break; }
          case 'commentRangeStart': pieces.push('\u0000CS' + attr(c, 'id')); break;
          case 'commentRangeEnd': pieces.push('\u0000CE' + attr(c, 'id')); break;
          case 'bookmarkStart': { const n = attr(c, 'name'); if (n && !n.startsWith('_')) pieces.push(`<a id="${esc(n)}"></a>`); break; }
          case 'oMath': case 'oMathPara': pieces.push(`<span>${esc(c.textContent)}</span>`); break;
        }
      }
      return pieces;
    }

    async convertParagraph(pEl, target) {
      const eff = this.effectiveParaOrCache(pEl);
      const [tag, cls, defKey] = this.blockFor(eff.styleId);
      const def = BLOCK_DEFAULTS[defKey] || BLOCK_DEFAULTS.Normal;
      const num = eff.p.numPr && eff.p.numPr.numId && eff.p.numPr.numId !== '0' ? eff.p.numPr : null;
      const info = num ? this.levelInfo(num.numId, num.ilvl) : null;
      const pieces = await this.inlineContent(pEl, eff.r, def, {});

      if (eff.p.pageBreakBefore) { this.closeLists(); target.appendChild(this.pageBreakEl()); }

      // apply comment ranges: wrap pieces while a comment is open
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        if (typeof p === 'string' && p.startsWith('\u0000C')) {
          const id = p.slice(3);
          if (p[2] === 'S' && this.comments[id]) this.openComments.push(id);
          else this.openComments = this.openComments.filter(x => x !== id);
          pieces.splice(i--, 1);
          continue;
        }
        if (p === '\u0000PB' || !this.openComments.length || !p || p.startsWith('<a id=')) continue;
        let html = p;
        for (const id of this.openComments) {
          const c = this.comments[id];
          html = `<span class="fw-comment" data-cid="w${id}" data-author="${esc(c.author)}" data-date="${esc(c.date)}" data-text="${esc(c.text)}" title="${esc(c.author + ': ' + c.text)}">${html}</span>`;
        }
        pieces[i] = html;
      }

      // split into segments around page breaks
      const segs = [[]];
      for (const p of pieces) { if (p === '\u0000PB') segs.push('PB', []); else segs[segs.length - 1].push(p); }

      // an empty paragraph is as tall as its paragraph mark's font (often larger than the default)
      const pPrEl = kid(pEl, 'pPr');
      const markR = this.effectiveRun(eff.r, pPrEl ? kid(pPrEl, 'rPr') : null);
      this._markR = markR;
      const markCss = this.runCss(markR, def, false);
      const markBr = markCss ? `<span style="${markCss}"><br></span>` : '<br>';
      const textless = (h) => !h.replace(/<span class="fw-(tb-anchor|shape)"[^>]*><\/span>/g, '').replace(/<a id="[^"]*"><\/a>/g, '');
      const makeBlock = (html, forceEmptyOk) => {
        if (html && textless(html)) html += markBr;
        if (info && tag === 'P' && !cls) {
          const li = this.listItem(num, info, target, !!eff.p.bidi);
          li.innerHTML = html || markBr;
          if (eff.p.bidi) li.setAttribute('dir', 'rtl');
          const css = this.paraCss(eff, 'ListParagraph', true);
          if (css) li.setAttribute('style', css);
          if (this._bdr) li.dataset.bdr = this._bdr;
          if (this._shd) li.dataset.shd = this._shd;
          if (this._lhm) li.dataset.lh = this._lhm + '|' + li.style.lineHeight;
          return;
        }
        this.closeLists();
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (eff.p.bidi) el.setAttribute('dir', 'rtl');
        const css = this.paraCss(eff, defKey, false);
        if (css) el.setAttribute('style', css);
        if (this._bdr) el.dataset.bdr = this._bdr;
        if (this._shd) el.dataset.shd = this._shd;
        if (this._lhm) el.dataset.lh = this._lhm + '|' + el.style.lineHeight;
        el.innerHTML = html || markBr;
        target.appendChild(el);
      };

      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (s === 'PB') { this.closeLists(); target.appendChild(this.pageBreakEl()); continue; }
        const html = s.join('');
        const isEmpty = !html.replace(/<a id="[^"]*"><\/a>/g, '');
        // skip the empty paragraph remainder produced by a page break that ends a paragraph
        if (isEmpty && segs.length > 1 && (i === segs.length - 1 || i === 0)) continue;
        makeBlock(html);
      }
    }
    effectiveParaOrCache(pEl) { return this.effectivePara(kid(pEl, 'pPr')); }

    pageBreakEl() { const hr = document.createElement('hr'); hr.className = 'fw-pagebreak'; hr.setAttribute('contenteditable', 'false'); return hr; }

    closeLists() { this.listStack = []; }

    listItem(num, info, target, rtl) {
      const lvl = Math.max(0, Math.min(8, num.ilvl || 0));
      const isBullet = info.fmt === 'bullet';
      const tag = isBullet ? 'UL' : 'OL';
      const styleType = isBullet ? bulletStyle(info.text, lvl)
        : ({ decimal: 'decimal', lowerLetter: 'lower-alpha', upperLetter: 'upper-alpha', lowerRoman: 'lower-roman', upperRoman: 'upper-roman', decimalZero: 'decimal-leading-zero', none: 'none', hindiNumbers: 'arabic-indic', arabicAbjad: 'fw-abjad', arabicAlpha: 'fw-arabic-alpha' }[info.fmt] || 'decimal');
      const st = this.listStack;
      // pop deeper levels
      while (st.length && st[st.length - 1].lvl > lvl) st.pop();
      let top = st[st.length - 1];
      if (top && top.lvl === lvl && (top.tag !== tag || (lvl === 0 && top.numId !== num.numId))) { st.pop(); top = st[st.length - 1]; }
      if (!top || top.lvl < lvl) {
        // open a new list (nested inside the last li of the parent, if any)
        const list = document.createElement(tag);
        if (styleType !== (isBullet ? ['disc', 'circle', 'square'][lvl % 3] : 'decimal')) list.style.listStyleType = styleType;
        if (!isBullet && info.start && info.start !== 1) list.setAttribute('start', info.start);
        if (rtl) list.setAttribute('dir', 'rtl');
        if (top) {
          const parentLi = top.el.lastElementChild || top.el.appendChild(document.createElement('li'));
          parentLi.appendChild(list);
        } else target.appendChild(list);
        st.push({ el: list, lvl, numId: num.numId, tag });
        top = st[st.length - 1];
      }
      const li = document.createElement('li');
      top.el.appendChild(li);
      return li;
    }

    async convertTable(tblEl, target) {
      const table = document.createElement('table');
      const tblPr = kid(tblEl, 'tblPr');
      let bordered = null;
      if (tblPr) {
        const tb = kid(tblPr, 'tblBorders');
        if (tb) bordered = kids(tb).some(b => !['nil', 'none'].includes(attr(b, 'val')));
        if (bordered === null) { const ts = kid(tblPr, 'tblStyle'); if (ts) for (const s of this.styleChain(attr(ts, 'val'))) if (s.tblBorders !== null) bordered = s.tblBorders; }
        const jc = kid(tblPr, 'jc'); if (jc && attr(jc, 'val') === 'center') table.style.marginLeft = table.style.marginRight = 'auto';
      }
      if (!bordered) {
        // borders may be set per cell instead (LibreOffice, Google Docs)
        const tcb = tblEl.getElementsByTagNameNS(W, 'tcBorders')[0];
        if (tcb && kids(tcb).some(b => !['nil', 'none'].includes(attr(b, 'val')))) bordered = true;
      }
      if (!bordered) table.className = 'fw-noborder';
      if (tblPr && kid(tblPr, 'bidiVisual') && onOff(kid(tblPr, 'bidiVisual'))) table.setAttribute('dir', 'rtl');
      const grid = kids(kid(tblEl, 'tblGrid'), 'gridCol').map(g => parseInt(attr(g, 'w') || '0', 10) / TWIP_PER_PX);
      if (grid.length && grid.every(w => w > 0)) {
        const cg = document.createElement('colgroup');
        grid.forEach(w => { const c = document.createElement('col'); c.style.width = Math.round(w) + 'px'; cg.appendChild(c); });
        table.appendChild(cg);
        table.style.width = Math.round(grid.reduce((a, b) => a + b, 0)) + 'px';
      }
      const tbody = document.createElement('tbody');
      table.appendChild(tbody);
      const vmergeOrigin = {}; // gridCol -> td
      for (const tr of kids(tblEl, 'tr')) {
        const row = document.createElement('tr');
        let col = 0;
        const cells = [];
        for (const c of kids(tr)) {
          if (c.localName === 'tc') cells.push(c);
          else if (c.localName === 'sdt') { const sc = kid(c, 'sdtContent'); if (sc) cells.push(...kids(sc, 'tc')); }
        }
        for (const tc of cells) {
          const tcPr = kid(tc, 'tcPr');
          const gs = tcPr && kid(tcPr, 'gridSpan') ? parseInt(attr(kid(tcPr, 'gridSpan'), 'val'), 10) : 1;
          const vm = tcPr && kid(tcPr, 'vMerge');
          const vmVal = vm ? (attr(vm, 'val') || 'continue') : null;
          if (vmVal === 'continue' && vmergeOrigin[col]) { vmergeOrigin[col].rowSpan += 1; col += gs; continue; }
          const td = document.createElement('td');
          if (gs > 1) td.colSpan = gs;
          if (vmVal === 'restart') vmergeOrigin[col] = td; else delete vmergeOrigin[col];
          if (tcPr) {
            const shd = kid(tcPr, 'shd'); const f = shd && attr(shd, 'fill');
            if (f && f !== 'auto') td.style.backgroundColor = '#' + f;
            const va = kid(tcPr, 'vAlign'); if (va) { const v = attr(va, 'val'); if (v === 'center') td.style.verticalAlign = 'middle'; else if (v === 'bottom') td.style.verticalAlign = 'bottom'; }
          }
          const saveStack = this.listStack;
          this.listStack = [];
          await this.convertBlocksInline(tc, td);
          this.listStack = saveStack;
          // tables cells: single plain paragraph → keep as <p> so formatting survives
          if (!td.firstChild) td.innerHTML = '<p><br></p>';
          row.appendChild(td);
          col += gs;
        }
        tbody.appendChild(row);
      }
      target.appendChild(table);
    }
  }

  function fieldKind(instr) {
    const m = String(instr).trim().match(/^(\w+)/);
    const k = m ? m[1].toUpperCase() : '';
    return k === 'PAGE' ? 'PAGE' : (k === 'NUMPAGES' || k === 'SECTIONPAGES') ? 'NUMPAGES' : null;
  }

  async function readDocx(buf) {
    const r = new Reader();
    await r.load(buf);
    return r.toHTML();
  }

  async function writeDocx(root, state, meta) {
    const w = new Writer(state);
    return w.build(root, meta || {});
  }

  window.DocxIO = { readDocx, writeDocx, BLOCK_DEFAULTS, cssColorToHex };
})();
