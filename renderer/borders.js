/* Noon Writer — Borders and Shading: page borders (lines + art) rendered as SVG, paragraph borders, shading */
(function () {
  'use strict';
  let FW_ARTMAP;
  const { $, $$, esc } = FW;
  const PT = FW.PT;

  // ------------------------------------------------------------ line styles (OOXML ST_Border names)
  // segs run from the outer edge inwards: L = line of the chosen width, l = thin line, g = gap (s/m/L)
  const STYLES = [
    { id: 'single', name: 'Single', segs: ['L'], css: 'solid' },
    { id: 'dotted', name: 'Dotted', segs: ['L'], dash: 'dot', css: 'dotted' },
    { id: 'dashSmallGap', name: 'Dashed (small gap)', segs: ['L'], dash: 'dashSmall', css: 'dashed' },
    { id: 'dashed', name: 'Dashed', segs: ['L'], dash: 'dash', css: 'dashed' },
    { id: 'dotDash', name: 'Dot dash', segs: ['L'], dash: 'dotDash' },
    { id: 'dotDotDash', name: 'Dot dot dash', segs: ['L'], dash: 'dotDotDash' },
    { id: 'double', name: 'Double', segs: ['L', 'gL', 'L'], css: 'double' },
    { id: 'triple', name: 'Triple', segs: ['L', 'gL', 'L', 'gL', 'L'] },
    { id: 'thinThickSmallGap', name: 'Thin-thick (small gap)', segs: ['l', 'gs', 'T'] },
    { id: 'thickThinSmallGap', name: 'Thick-thin (small gap)', segs: ['T', 'gs', 'l'] },
    { id: 'thinThickThinSmallGap', name: 'Thin-thick-thin (small gap)', segs: ['l', 'gs', 'T', 'gs', 'l'] },
    { id: 'thinThickMediumGap', name: 'Thin-thick (medium gap)', segs: ['l', 'gm', 'T'] },
    { id: 'thickThinMediumGap', name: 'Thick-thin (medium gap)', segs: ['T', 'gm', 'l'] },
    { id: 'thinThickThinMediumGap', name: 'Thin-thick-thin (medium gap)', segs: ['l', 'gm', 'T', 'gm', 'l'] },
    { id: 'thinThickLargeGap', name: 'Thin-thick (large gap)', segs: ['l', 'gL', 'T'] },
    { id: 'thickThinLargeGap', name: 'Thick-thin (large gap)', segs: ['T', 'gL', 'l'] },
    { id: 'thinThickThinLargeGap', name: 'Thin-thick-thin (large gap)', segs: ['l', 'gL', 'T', 'gL', 'l'] },
    { id: 'wave', name: 'Wave', wave: 1 },
    { id: 'doubleWave', name: 'Double wave', wave: 2 },
    { id: 'dashDotStroked', name: 'Dash dot stroked', segs: ['L'], dash: 'stroked' },
    { id: 'threeDEmboss', name: '3-D emboss', segs: ['Tlight', 'Tdark'], css: 'ridge' },
    { id: 'threeDEngrave', name: '3-D engrave', segs: ['Tdark', 'Tlight'], css: 'groove' },
    { id: 'outset', name: 'Outset', segs: ['T'], bevel: 'out', css: 'outset' },
    { id: 'inset', name: 'Inset', segs: ['T'], bevel: 'in', css: 'inset' },
  ];
  const STYLE = Object.fromEntries(STYLES.map(s => [s.id, s]));
  const LINE_WIDTHS = [0.25, 0.5, 0.75, 1, 1.5, 2.25, 3, 4.5, 6];

  // ------------------------------------------------------------ art borders (motifs on a 20×20 tile; C = colour)
  const ART = {
    apples: { name: 'Apples', svg: () => '<circle cx="10" cy="12" r="6.3" fill="#d7262b"/><path d="M10 6.5c0-2.6.8-3.8 2.6-4.8" stroke="#6b3e1d" fill="none" stroke-width="1.3"/><path d="M11.2 4.6c2-2.6 4.8-2 5.8-1.2-1.8 2-4 2.2-5.8 1.2z" fill="#3e9b3e"/><circle cx="7.6" cy="10" r="1.4" fill="#fff" opacity=".45"/>' },
    hearts: { name: 'Hearts', svg: () => '<path d="M10 17.2S2.8 12.6 2.8 7.9A3.9 3.9 0 0 1 10 5.8a3.9 3.9 0 0 1 7.2 2.1c0 4.7-7.2 9.3-7.2 9.3z" fill="#e0334a"/>' },
    heartGray: { name: 'Hearts (gray)', svg: () => '<path d="M10 17.2S2.8 12.6 2.8 7.9A3.9 3.9 0 0 1 10 5.8a3.9 3.9 0 0 1 7.2 2.1c0 4.7-7.2 9.3-7.2 9.3z" fill="#8c8c8c"/>' },
    stars: { name: 'Stars', svg: () => '<path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.2 5.7L10 14.6l-5.2 2.9L6 11.8 1.7 7.8l5.8-.7z" fill="#ffd23f" stroke="#d58a00" stroke-width=".8"/>' },
    starsBlack: { name: 'Stars (black)', color: true, svg: (c) => `<path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.2 5.7L10 14.6l-5.2 2.9L6 11.8 1.7 7.8l5.8-.7z" fill="${c}"/>` },
    sun: { name: 'Suns', svg: () => '<g stroke="#f29d0b" stroke-width="1.4"><path d="M10 1v3M10 16v3M1 10h3M16 10h3M3.6 3.6l2.1 2.1M14.3 14.3l2.1 2.1M3.6 16.4l2.1-2.1M14.3 5.7l2.1-2.1"/></g><circle cx="10" cy="10" r="4.6" fill="#ffd23f" stroke="#f29d0b"/>' },
    flowersTiny: { name: 'Tiny flowers', svg: () => '<g fill="#ef6fa7"><circle cx="10" cy="5.2" r="3"/><circle cx="14.6" cy="8.6" r="3"/><circle cx="12.8" cy="14" r="3"/><circle cx="7.2" cy="14" r="3"/><circle cx="5.4" cy="8.6" r="3"/></g><circle cx="10" cy="10" r="2.4" fill="#ffd23f"/>' },
    musicNotes: { name: 'Music notes', color: true, svg: (c) => `<path d="M7.6 15V4.2l8.4-2.2v11" stroke="${c}" fill="none" stroke-width="1.5"/><ellipse cx="5.4" cy="15.2" rx="2.7" ry="2.1" fill="${c}"/><ellipse cx="13.8" cy="13.2" rx="2.7" ry="2.1" fill="${c}"/>` },
    christmasTree: { name: 'Christmas trees', svg: () => '<path d="M10 1.5l5.2 7.3h-3l4.3 6.4H3.5l4.3-6.4h-3z" fill="#2e8b3a"/><rect x="8.8" y="15.2" width="2.4" height="3.2" fill="#6b3e1d"/><circle cx="10" cy="2" r="1.2" fill="#ffd23f"/>' },
    basicBlackDots: { name: 'Dots', color: true, svg: (c) => `<circle cx="10" cy="10" r="3.2" fill="${c}"/>` },
    basicWhiteDots: { name: 'Open dots', color: true, svg: (c) => `<circle cx="10" cy="10" r="3.6" fill="#fff" stroke="${c}" stroke-width="1.2"/>` },
    basicBlackSquares: { name: 'Squares', color: true, svg: (c) => `<rect x="5.5" y="5.5" width="9" height="9" fill="${c}"/>` },
    triangles: { name: 'Triangles', svg: () => '<path d="M10 2.5l7.5 15h-15z" fill="#4f81bd"/>' },
    zigZag: { name: 'Zig zag', color: true, svg: (c) => `<path d="M0 14.5l5-9 5 9 5-9 5 9" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="miter"/>` },
    diamondsGray: { name: 'Diamonds (gray)', svg: () => '<path d="M10 1.5l7.5 8.5-7.5 8.5L2.5 10z" fill="#9a9a9a"/>' },
    doubleDiamonds: { name: 'Double diamonds', color: true, svg: (c) => `<path d="M5.5 4l3.5 6-3.5 6L2 10zM14.5 4l3.5 6-3.5 6-3.5-6z" fill="${c}"/>` },
    checkedBarBlack: { name: 'Checked bar', color: true, svg: (c) => `<rect width="10" height="10" fill="${c}"/><rect x="10" y="10" width="10" height="10" fill="${c}"/>` },
    weavingBraid: { name: 'Braid', color: true, svg: (c) => `<path d="M0 5c5 0 5 10 10 10s5-10 10-10M0 15c5 0 5-10 10-10s5 10 10 10" fill="none" stroke="${c}" stroke-width="1.9"/>` },
    twistedLines1: { name: 'Twisted lines', color: true, svg: (c) => `<path d="M-2 14C3 14 5 6 10 6s7 8 12 8" fill="none" stroke="${c}" stroke-width="2.2"/><path d="M-2 6C3 6 5 14 10 14s7-8 12-8" fill="none" stroke="${c}" stroke-width="2.2"/><path d="M0 10h20" stroke="${c}" stroke-width=".8"/>` },
    twistedLines2: { name: 'Twisted lines 2', color: true, svg: (c) => `<path d="M0 16c4-12 8-12 10 0s6 12 10 0" fill="none" stroke="${c}" stroke-width="2"/><path d="M0 4c4 12 8 12 10 0s6-12 10 0" fill="none" stroke="${c}" stroke-width="2"/>` },
    celticKnotwork: { name: 'Celtic knot', color: true, svg: (c) => `<path d="M0 10c3-6 7-6 10 0s7 6 10 0M0 10c3 6 7 6 10 0s7-6 10 0" fill="none" stroke="${c}" stroke-width="2.4"/><circle cx="10" cy="10" r="2" fill="none" stroke="${c}" stroke-width="1.2"/>` },
    // line-type art borders: continuous bands (fractions of the border width, measured from the outside edge)
    basicThinLines: { name: 'Thin lines', color: true, bands: [[0, 0.1], [0.45, 0.55], [0.9, 1]] },
    // Word's "Basic Wide Outline": a hollow outlined band, a thick band over its inner edge, hollow squares at the corners
    basicWideOutline: { name: 'Wide outline', color: true, custom: (o) => wideOutline(o) },
    basicWideInline: { name: 'Wide inline', color: true, bands: [[0.14, 0.66], [0.88, 1]] },
    basicWideMidline: { name: 'Wide midline', color: true, bands: [[0, 0.34], [0.45, 0.55], [0.66, 1]] },
    basicWhiteDashes: { name: 'Open dashes', color: true, svg: (c) => `<rect x="3" y="7.5" width="14" height="5" fill="#fff" stroke="${c}" stroke-width="1.2"/>` },
    basicWhiteSquares: { name: 'Open squares', color: true, svg: (c) => `<rect x="5.5" y="5.5" width="9" height="9" fill="#fff" stroke="${c}" stroke-width="1.2"/>` },
    basicBlackDashes: { name: 'Dashes', color: true, svg: (c) => `<rect x="3" y="8" width="14" height="4" fill="${c}"/>` },
    sawtooth: { name: 'Sawtooth', color: true, svg: (c) => `<path d="M0 18L10 2l10 16z" fill="${c}"/>` },
    decoArch: { name: 'Arches', color: true, svg: (c) => `<path d="M2 18V10a8 8 0 0116 0v8" fill="none" stroke="${c}" stroke-width="2"/>` },
    circlesLines: { name: 'Circles and lines', color: true, svg: (c) => `<circle cx="10" cy="10" r="4.5" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M0 10h5.5M14.5 10H20" stroke="${c}" stroke-width="1.6"/>` },
  };
  // the rest of Word's art borders (borderart.js); the line-type basics above keep their own drawing
  if (window.FW_BORDER_ART) for (const [k, v] of Object.entries(window.FW_BORDER_ART)) if (!/^basic/.test(k)) ART[k] = v;
  for (const k of ['basicBlackDashes', 'basicBlackDots', 'basicBlackSquares', 'basicWhiteDashes', 'basicWhiteDots', 'basicWhiteSquares', 'basicThinLines', 'basicWideInline', 'basicWideMidline', 'basicWideOutline']) if (ART[k]) ART[k].rot = !!(ART[k].bands || ART[k].custom || /Dashes/.test(k));
  // the Art list: Word's basic black-and-white borders first, then the rest by name
  const ART_ORDER = Object.keys(ART).sort((a, b) => (/^basic/.test(b) - /^basic/.test(a)) || ART[a].name.localeCompare(ART[b].name));
  // closest motif for art borders we do not draw exactly (the original name is kept when saving)
  const ARTMAP = [[/twist|rope|braid|weav|ribbon|strip/i, 'twistedLines1'], [/celtic|knot|chain|cross|maze|hypnotic|swirl/i, 'celticKnotwork'], [/heart/i, 'hearts'], [/star|sun|sky|fire/i, 'starsBlack'],
    [/flower|rose|vine|daisy|pansy|holly|poinsett|leaf|palm|tree|teacup/i, 'flowersTiny'], [/diamond|gem|double|eclips/i, 'doubleDiamonds'], [/triang|pyramid|saw|shark|tooth|zany|corner/i, 'triangles'],
    [/zig|light|wave|papyrus|classical/i, 'zigZag'], [/dash|coupon/i, 'basicBlackDashes'], [/dot|confetti|eggs/i, 'basicBlackDots'], [/square|check|mosaic|quadrant|block|shadowed|woodwork|film|postage|marquee/i, 'basicBlackSquares'],
    [/arch|deco|fan|oval|ring|circle|moon|earth|clock|compass/i, 'decoArch'], [/music/i, 'musicNotes'], [/apple|pumpkin|cake|candy|ice|cup|muffin|gingerbread/i, 'apples'], [/thin|line|outline|inline|midline|gradient/i, 'basicThinLines']];
  FW_ARTMAP = (name) => { if (ART[name]) return name; for (const [re, v] of ARTMAP) if (re.test(name)) return v; return 'basicThinLines'; };
  const isArt = (s) => !!ART[s];

  const hexToRgb = (h) => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16));
  const tint = (h, t) => '#' + hexToRgb(h).map(c => Math.round(c + (255 - c) * t).toString(16).padStart(2, '0')).join('');
  const colOf = (c) => (!c || c === 'auto') ? '000000' : c.replace('#', '').toUpperCase();

  // ------------------------------------------------------------ model
  const pen = (style = 'single', color = 'auto', width = 0.5) => ({ style, color, width });
  FW.Borders = {
    STYLES, STYLE, ART, ART_ORDER, LINE_WIDTHS, isArt, artLookAlike: (n) => FW_ARTMAP(n),
    defaultPage: () => ({ setting: 'box', sides: { top: pen(), left: pen(), bottom: pen(), right: pen() }, shadow: false, frame: false, offsetFrom: 'page', space: { top: 24, left: 24, bottom: 24, right: 24 }, display: 'all' }),
    normalize(pb) {
      if (!pb) return null;
      if (pb === true) return FW.Borders.defaultPage();
      if (!pb.sides || !['top', 'left', 'bottom', 'right'].some(s => pb.sides[s])) return null;
      return pb;
    },
  };

  // Word's geometry for each line style, in points from the outside edge inwards: [kind, thickness]
  // ('L' line, 'g' gap); w = the border width (w:sz / 8). Compound lines follow Word: small gaps and thin
  // lines are ¾ pt, medium-gap styles use half the width, large-gap styles use the width as the gap.
  const T = 0.75;
  const GEOM = {
    double: (w) => [['L', w], ['g', w], ['L', w]],
    triple: (w) => [['L', w], ['g', w], ['L', w], ['g', w], ['L', w]],
    thinThickSmallGap: (w) => [['L', T], ['g', T], ['L', w]],
    thickThinSmallGap: (w) => [['L', w], ['g', T], ['L', T]],
    thinThickThinSmallGap: (w) => [['L', T], ['g', T], ['L', w], ['g', T], ['L', T]],
    thinThickMediumGap: (w) => [['L', w / 2], ['g', w / 2], ['L', w]],
    thickThinMediumGap: (w) => [['L', w], ['g', w / 2], ['L', w / 2]],
    thinThickThinMediumGap: (w) => [['L', w / 2], ['g', w / 2], ['L', w], ['g', w / 2], ['L', w / 2]],
    thinThickLargeGap: (w) => [['L', T], ['g', w], ['L', 1.5]],
    thickThinLargeGap: (w) => [['L', 1.5], ['g', w], ['L', T]],
    thinThickThinLargeGap: (w) => [['L', T], ['g', w], ['L', 1.5], ['g', w], ['L', T]],
    threeDEmboss: (w) => [['Llight', w], ['Ldark', w]],
    threeDEngrave: (w) => [['Ldark', w], ['Llight', w]],
    outset: (w) => [['L', w + 0.5]],
    inset: (w) => [['L', w + 0.5]],
  };
  // the widths Word offers for each style (others: all nine)
  const WIDTHS_FOR = { wave: [0.75], doubleWave: [0.75], dashDotStroked: [3] };
  const widthsFor = (style, cur) => { const l = (WIDTHS_FOR[style] || LINE_WIDTHS).slice(); if (cur && !WIDTHS_FOR[style] && !l.includes(cur)) { l.push(cur); l.sort((a, b) => a - b); } return l; };
  FW.Borders.widthsFor = widthsFor;
  FW.Borders.GEOM = GEOM;

  // thickness (px) of each segment for a style at width w(px)
  function layout(styleId, w) {
    const st = STYLE[styleId] || STYLE.single;
    if (st.wave) { const a = Math.max(2.2, w * 1.6); const one = 2 * a + w; return { total: st.wave === 2 ? one * 2 + w : one, wave: st.wave, a }; }
    const g = GEOM[styleId];
    const parts = g ? g(w / PT).map(([k, t]) => [k, Math.max(k[0] === 'L' ? 0.75 : 0, t * PT)]) : [['L', Math.max(w, 0.75)]];
    const segs = []; let o = 0;
    for (const [k, t] of parts) {
      if (k === 'g') { o += t; continue; }
      segs.push({ o, t, tone: k.slice(1) || null });
      o += t;
    }
    return { total: o, segs };
  }
  FW.Borders.thickness = (side) => side ? (isArt(side.style) ? side.width * PT : layout(side.style, side.width * PT).total) : 0;

  let uid = 0;
  /** Draw one side. r = outer rectangle; side = 'top'|'right'|'bottom'|'left'; on = which sides exist */
  function wideOutline({ r, side, s, color, on }) {
    const sw = Math.max(0.6, s * 0.07), h = s * 0.42, c = s * 1.0, st = s * 0.42, e = s * 0.03;
    const box = (x, y, w, hh) => w > 0 && hh > 0 ? `<rect x="${x + sw / 2}" y="${y + sw / 2}" width="${Math.max(0, w - sw)}" height="${Math.max(0, hh - sw)}" fill="none" stroke="${color}" stroke-width="${sw}"/>` : '';
    const bar = (x, y, w, hh) => w > 0 && hh > 0 ? `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${color}"/>` : '';
    const sol0 = s * 0.42, solT = s * 0.5;               // thick band: offset and thickness from the outside edge
    let out = '';
    if (side === 'top' || side === 'bottom') {
      const top = side === 'top';
      const yo = top ? r.y0 + e : r.y1 - e - h;            // hollow band
      const xa = r.x0 + (on.left ? c + e : 0), xb = r.x1 - (on.right ? c + e : 0);
      out += box(xa, yo, xb - xa, h);
      // hollow corner squares with a small step square beside them
      for (const [cx, use] of [[r.x0 + e, on.left], [r.x1 - e - c, on.right]]) {
        if (!use) continue;
        const cy = top ? r.y0 + e : r.y1 - e - c;
        out += box(cx, cy, c, c);
        const sx = cx === r.x0 + e ? cx : cx + c - st;
        out += box(sx, top ? cy + c : cy - st, st, st);
        out += box(cx === r.x0 + e ? cx + c : cx - st, top ? cy : cy + c - st, st, st);
      }
      const ys = top ? r.y0 + sol0 : r.y1 - sol0 - solT;
      const xs0 = r.x0 + (on.left ? sol0 : 0), xs1 = r.x1 - (on.right ? sol0 : 0);
      out += bar(xs0, ys, xs1 - xs0, solT);
    } else {
      const left = side === 'left';
      const xo = left ? r.x0 + e : r.x1 - e - h;
      const ya = r.y0 + (on.top ? c + e + st : 0), yb = r.y1 - (on.bottom ? c + e + st : 0);
      out += box(xo, ya, h, yb - ya);
      const xs = left ? r.x0 + sol0 : r.x1 - sol0 - solT;
      const ys0 = r.y0 + (on.top ? sol0 : 0), ys1 = r.y1 - (on.bottom ? sol0 : 0);
      out += bar(xs, ys0, solT, ys1 - ys0);
    }
    return out;
  }

  function drawSide(r, side, spec, on, extra) {
    const color = '#' + colOf(spec.color);
    const w = spec.width * PT;
    const horiz = side === 'top' || side === 'bottom';
    let out = '';
    if (isArt(spec.style)) {
      const s = spec.width * PT;
      const art = ART[spec.style];
      const id = 'fwart' + (uid++);
      let x, y, W, H;
      if (side === 'top') { x = r.x0; y = r.y0; W = r.x1 - r.x0; H = s; }
      else if (side === 'bottom') { x = r.x0; y = r.y1 - s; W = r.x1 - r.x0; H = s; }
      else if (side === 'left') { x = r.x0; y = r.y0 + (on.top ? s : 0); W = s; H = r.y1 - r.y0 - (on.top ? s : 0) - (on.bottom ? s : 0); }
      else { x = r.x1 - s; y = r.y0 + (on.top ? s : 0); W = s; H = r.y1 - r.y0 - (on.top ? s : 0) - (on.bottom ? s : 0); }
      if (W <= 0 || H <= 0) return '';
      if (art.custom) return art.custom({ r, side, s, color, on });
      if (art.bands) {
        // concentric bands that meet at the corners like Word's line art borders
        for (const [a, b] of art.bands) {
          const o = a * s, t = (b - a) * s;
          if (side === 'top' || side === 'bottom') {
            const bx0 = r.x0 + (on.left ? o : 0), bx1 = r.x1 - (on.right ? o : 0);
            const by = side === 'top' ? r.y0 + o : r.y1 - o - t;
            out += `<rect x="${bx0}" y="${by}" width="${Math.max(0, bx1 - bx0)}" height="${t}" fill="${color}"/>`;
          } else {
            const by0 = r.y0 + (on.top ? o : 0), by1 = r.y1 - (on.bottom ? o : 0);
            const bx = side === 'left' ? r.x0 + o : r.x1 - o - t;
            out += `<rect x="${bx}" y="${by0}" width="${t}" height="${Math.max(0, by1 - by0)}" fill="${color}"/>`;
          }
        }
        return out;
      }
      // fit a whole number of tiles along the side
      const len = horiz ? W : H, n = Math.max(1, Math.round(len / s)), step = len / n;
      if (art.rot && side !== 'top') {
        // the tile's top is its outside edge: turn the strip so it faces outwards on this side too
        const tr = side === 'bottom' ? `translate(${x + W} ${y + H}) rotate(180)` : side === 'left' ? `translate(${x} ${y + H}) rotate(-90)` : `translate(${x + W} ${y}) rotate(90)`;
        out += `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" x="0" y="0" width="${step}" height="${s}" viewBox="0 0 20 20" preserveAspectRatio="none">${art.svg(color)}</pattern></defs><rect transform="${tr}" x="0" y="0" width="${len}" height="${s}" fill="url(#${id})"/>`;
        return out;
      }
      out += `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" x="${x}" y="${y}" width="${horiz ? step : s}" height="${horiz ? s : step}" viewBox="0 0 20 20" preserveAspectRatio="none">${art.svg(color)}</pattern></defs><rect x="${x}" y="${y}" width="${W}" height="${H}" fill="url(#${id})"/>`;
      return out;
    }
    const st = STYLE[spec.style] || STYLE.single;
    const L = layout(spec.style, w);
    const light = tint(colOf(spec.color) === '000000' ? '808080' : colOf(spec.color), 0.55);
    const sideColor = (tone) => {
      if (tone === 'light') return light;
      if (tone === 'dark') return color;
      if (st.bevel) return (st.bevel === 'out') === (side === 'top' || side === 'left') ? light : color;
      if (extra && extra.frame) return (side === 'top' || side === 'left') ? light : color;
      return color;
    };
    if (L.wave) {
      const a = L.a, p = a * 6;
      for (let k = 0; k < L.wave; k++) {
        const c = k * (2 * a + w * 2) + a + w / 2;
        const start = horiz ? r.x0 : r.y0, end = horiz ? r.x1 : r.y1;
        const len = end - start, n = Math.max(1, Math.round(len / (p / 2)));
        const half = len / n;
        let d = `M0 0`;
        for (let i = 0; i < n; i++) d += ` q${half / 2} ${(i % 2 ? 1 : -1) * 2 * a} ${half} 0`;
        let tr;
        if (side === 'top') tr = `translate(${start} ${r.y0 + c})`;
        else if (side === 'bottom') tr = `translate(${start} ${r.y1 - c})`;
        else if (side === 'left') tr = `translate(${r.x0 + c} ${start}) rotate(90)`;
        else tr = `translate(${r.x1 - c} ${start}) rotate(90)`;
        out += `<path d="${d}" transform="${tr}" fill="none" stroke="${sideColor()}" stroke-width="${w}"/>`;
      }
      return out;
    }
    for (const sg of L.segs) {
      const c = sg.o + sg.t / 2, t = sg.t;
      let x1, y1, x2, y2;
      if (side === 'top') { y1 = y2 = r.y0 + c; x1 = on.left ? r.x0 + sg.o : r.x0; x2 = on.right ? r.x1 - sg.o : r.x1; }
      else if (side === 'bottom') { y1 = y2 = r.y1 - c; x1 = on.left ? r.x0 + sg.o : r.x0; x2 = on.right ? r.x1 - sg.o : r.x1; }
      else if (side === 'left') { x1 = x2 = r.x0 + c; y1 = on.top ? r.y0 + sg.o : r.y0; y2 = on.bottom ? r.y1 - sg.o : r.y1; }
      else { x1 = x2 = r.x1 - c; y1 = on.top ? r.y0 + sg.o : r.y0; y2 = on.bottom ? r.y1 - sg.o : r.y1; }
      let dash = '', cap = 'butt';
      const u = Math.max(t, 1);
      if (st.dash === 'dot') { dash = `0.01 ${u * 2}`; cap = 'round'; }
      else if (st.dash === 'dash') dash = `${u * 4} ${u * 3}`;
      else if (st.dash === 'dashSmall') dash = `${u * 3} ${u * 1.2}`;
      else if (st.dash === 'dotDash') dash = `${u * 4} ${u * 2} ${u} ${u * 2}`;
      else if (st.dash === 'dotDotDash') dash = `${u * 4} ${u * 2} ${u} ${u * 2} ${u} ${u * 2}`;
      else if (st.dash === 'stroked') dash = `${u * 6} ${u * 1.5} ${u * 1.5} ${u * 1.5}`;
      out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${sideColor(sg.tone)}" stroke-width="${t}" stroke-linecap="${cap}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
    }
    return out;
  }

  /** Full page border SVG (page coordinates in px). */
  FW.Borders.pageSVG = (pb, W, H, margins, opts = {}) => {
    pb = FW.Borders.normalize(pb);
    if (!pb) return '';
    const sides = pb.sides, sp = pb.space || {};
    const on = { top: !!sides.top, left: !!sides.left, bottom: !!sides.bottom, right: !!sides.right };
    const k = opts.spaceScale || 1;
    const th = (s) => FW.Borders.thickness(sides[s]);
    let r;
    if (pb.offsetFrom === 'text') {
      r = { x0: margins.left - (sp.left ?? 4) * PT * k - th('left'), y0: margins.top - (sp.top ?? 4) * PT * k - th('top'), x1: W - margins.right + (sp.right ?? 4) * PT * k + th('right'), y1: H - margins.bottom + (sp.bottom ?? 4) * PT * k + th('bottom') };
    } else {
      r = { x0: (sp.left ?? 24) * PT * k, y0: (sp.top ?? 24) * PT * k, x1: W - (sp.right ?? 24) * PT * k, y1: H - (sp.bottom ?? 24) * PT * k };
    }
    let body = '';
    for (const s of ['top', 'left', 'bottom', 'right']) if (sides[s]) body += drawSide(r, s, sides[s], on, { frame: pb.frame });
    if (pb.shadow && on.right && on.bottom) {
      const ref = sides.right;
      const shw = Math.max(3, FW.Borders.thickness(ref) * 1.6);
      const c = '#' + colOf(ref.color);
      body += `<rect x="${r.x1}" y="${r.y0 + shw}" width="${shw}" height="${r.y1 - r.y0}" fill="${c}"/><rect x="${r.x0 + shw}" y="${r.y1}" width="${r.x1 - r.x0}" height="${shw}" fill="${c}"/>`;
    }
    return `<svg class="pborder-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;pointer-events:none;overflow:visible">${body}</svg>`;
  };

  /** Small horizontal sample of a line style / art for list boxes. */
  FW.Borders.sample = (styleId, color = 'auto', widthPt = 0.75, W = 120, H = 14) => {
    const spec = { style: styleId, color, width: widthPt };
    let body;
    if (isArt(styleId) && ART[styleId].custom) {
      const s = H * 0.42, on = { top: true, left: true, right: true };
      const r = { x0: W * 0.12, y0: 1, x1: W * 0.88, y1: H * 3 };
      body = ['top', 'left', 'right'].map(sd => drawSide(r, sd, { ...spec, width: s / PT }, on, {})).join('');
    } else if (isArt(styleId)) {
      const s = H;
      const r = { x0: 0, y0: 0, x1: W, y1: H };
      body = drawSide(r, 'top', { ...spec, width: s / PT }, { top: true }, {});
    } else {
      const t = FW.Borders.thickness(spec);
      const y0 = Math.max(0, (H - t) / 2);
      body = drawSide({ x0: 2, y0, x1: W - 2, y1: y0 + t }, 'top', spec, { top: true }, {});
    }
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block">${body}</svg>`;
  };

  // ------------------------------------------------------------ paragraph border helpers (CSS)
  const PARA_STYLES = STYLES;
  const cssToStyle = { solid: 'single', dotted: 'dotted', dashed: 'dashed', double: 'double', ridge: 'threeDEmboss', groove: 'threeDEngrave', outset: 'outset', inset: 'inset' };
  FW.Borders.cssToStyle = cssToStyle;
  const SIDES = ['top', 'left', 'bottom', 'right'];
  const DEF_SPACE = { top: 1, bottom: 1, left: 4, right: 4, between: 1 };

  // ---- the exact Word paragraph border, kept on the paragraph as data-bdr="top:single,0.5,1,auto;…;shadow"
  FW.Borders.parseBdr = (str) => {
    const spec = { sides: { top: null, left: null, bottom: null, right: null }, shadow: false };
    for (const part of String(str || '').split(';')) {
      if (part === 'shadow') { spec.shadow = true; continue; }
      const m = part.match(/^(top|left|bottom|right|between):([A-Za-z0-9]+),([\d.]+),([\d.]+),(auto|[0-9A-Fa-f]{6})$/);
      if (m) spec.sides[m[1]] = { style: m[2], width: +m[3], space: +m[4], color: m[5] === 'auto' ? 'auto' : m[5].toUpperCase() };
    }
    return spec;
  };
  FW.Borders.bdrString = (spec) => {
    const out = [];
    for (const k of [...SIDES, 'between']) { const d = spec.sides[k]; if (d) out.push(`${k}:${d.style},${+(+d.width).toFixed(3)},${+(d.space ?? DEF_SPACE[k]).toFixed(2)},${d.color && d.color !== 'auto' ? colOf(d.color) : 'auto'}`); }
    if (spec.shadow && out.length) out.push('shadow');
    return out.join(';');
  };
  const CSS_EXACT = { single: 'solid', thick: 'solid', dotted: 'dotted', dashed: 'dashed', dashSmallGap: 'dashed', double: 'double' };
  const PERIOD = { dotDash: 9, dotDotDash: 12, dashDotStroked: 10.5 };
  /** CSS that draws a paragraph's borders like Word (plain CSS when it is exact, otherwise an SVG border image). */
  FW.Borders.paraCss = (spec) => {
    const on = {}; let any = false;
    for (const k of SIDES) { on[k] = !!spec.sides[k]; any = any || on[k]; }
    if (!any) return '';
    const css = [];
    const th = (k) => on[k] ? Math.max(0.5, FW.Borders.thickness(spec.sides[k])) : 0;
    const exact = SIDES.every(k => !on[k] || CSS_EXACT[spec.sides[k].style]);
    for (const k of SIDES) {
      const d = spec.sides[k];
      if (!d) continue;
      css.push(`padding-${k}:${+(d.space ?? DEF_SPACE[k]).toFixed(2)}pt`);
      if (exact) css.push(`border-${k}:${th(k).toFixed(2)}px ${CSS_EXACT[d.style]} #${colOf(d.color)}`);
    }
    if (!exact) {
      // one SVG with all four sides; its middle stretches (solid lines) or repeats (patterned lines)
      const T = {}; for (const k of SIDES) T[k] = +th(k).toFixed(2);
      let mid = 12, rep = 'stretch';
      for (const k of SIDES) {
        const d = spec.sides[k]; if (!d) continue;
        const st = STYLE[d.style] || STYLE.single, w = Math.max(d.width * PT, 1);
        if (st.wave) { const a = Math.max(2.2, d.width * PT * 1.6); mid = Math.max(mid, a * 6); rep = 'round'; }
        else if (PERIOD[d.style]) { mid = Math.max(mid, PERIOD[d.style] * w); rep = 'round'; }
      }
      mid = +mid.toFixed(2);
      const W = T.left + mid + T.right, H = T.top + mid + T.bottom;
      const r = { x0: 0, y0: 0, x1: W, y1: H };
      let body = '';
      for (const k of SIDES) if (on[k]) body += drawSide(r, k, spec.sides[k], on, {});
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
      css.push(`border-style:solid`, `border-color:transparent`, `border-width:${T.top}px ${T.right}px ${T.bottom}px ${T.left}px`,
        `border-image:url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29')}") ${T.top} ${T.right} ${T.bottom} ${T.left} ${rep}`);
    }
    if (spec.shadow && on.right && on.bottom) css.push(`box-shadow:${Math.max(2, th('right'))}px ${Math.max(2, th('bottom'))}px 0 #${colOf(spec.sides.right.color)}`);
    return css.join(';');
  };
  const BORDER_PROPS = ['border', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderStyle', 'borderColor', 'borderWidth', 'borderImage', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'boxShadow'];
  /** The Word border of a paragraph: from data-bdr, or worked out from plain CSS borders (pasted / older documents). */
  FW.Borders.paraSpec = (b) => {
    if (b.dataset.bdr) return FW.Borders.parseBdr(b.dataset.bdr);
    const cs = getComputedStyle(b), spec = { sides: { top: null, left: null, bottom: null, right: null }, shadow: false };
    for (const s of SIDES) {
      const S = s[0].toUpperCase() + s.slice(1);
      const st = cs['border' + S + 'Style'];
      if (st && st !== 'none' && parseFloat(cs['border' + S + 'Width']) > 0 && (b.style['border' + S] || b.style.border || b.style['border' + S + 'Style'])) {
        const px = parseFloat(cs['border' + S + 'Width']);
        spec.sides[s] = { style: cssToStyle[st] || 'single', color: DocxIO.cssColorToHex(cs['border' + S + 'Color']) || 'auto', width: Math.round(px * 0.75 / (st === 'double' ? 3 : 1) * 8) / 8, space: Math.round((parseFloat(cs['padding' + S]) || 0) * 0.75 * 4) / 4 };
      }
    }
    spec.shadow = !!(b.style.boxShadow && b.style.boxShadow !== 'none');
    return spec;
  };
  FW.Borders.setParaSpec = (b, spec) => {
    for (const p of BORDER_PROPS) b.style[p] = '';
    const str = spec ? FW.Borders.bdrString(spec) : '';
    if (str) {
      b.dataset.bdr = str;
      for (const decl of FW.Borders.paraCss(spec).split(/;(?=[a-z-]+:)/)) { const k = decl.indexOf(':'); if (k > 0) b.style.setProperty(decl.slice(0, k), decl.slice(k + 1)); }
    } else delete b.dataset.bdr;
    if (!b.getAttribute('style')) b.removeAttribute('style');
  };
  /** Word draws one box around consecutive paragraphs with the same border: join them (no inner lines, no gap). */
  FW.Borders.groupParas = (root) => {
    root = root || FW.editor;
    root.querySelectorAll('.bdr-join-up, .bdr-join-down').forEach(e => { e.classList.remove('bdr-join-up', 'bdr-join-down'); e.style.removeProperty('--bdr-gap'); });
    const els = root.querySelectorAll('[data-bdr]');
    for (const el of els) {
      const nx = el.nextElementSibling;
      if (!nx || nx.dataset.bdr !== el.dataset.bdr || /between:/.test(el.dataset.bdr)) continue;
      if (el.style.marginLeft !== nx.style.marginLeft || el.style.marginRight !== nx.style.marginRight) continue;
      const gap = Math.max(parseFloat(getComputedStyle(el).marginBottom) || 0, parseFloat(getComputedStyle(nx).marginTop) || 0);
      el.style.setProperty('--bdr-gap', gap + 'px');
      el.classList.add('bdr-join-down'); nx.classList.add('bdr-join-up');
    }
  };
  function readParaBorders(b) {
    const spec = FW.Borders.paraSpec(b);
    const sides = spec.sides;
    const all = SIDES.every(s => sides[s]);
    return { sides, between: sides.between || null, shadow: spec.shadow, space: Object.fromEntries(SIDES.map(s => [s, sides[s] ? sides[s].space : DEF_SPACE[s]])), setting: !SIDES.some(s => sides[s]) ? 'none' : all ? (spec.shadow ? 'shadow' : 'box') : 'custom' };
  }
  function applyParaBorders(blocks, st) {
    const sides = {};
    for (const s of SIDES) sides[s] = st.sides[s] ? { ...st.sides[s], space: st.sides[s].space ?? (st.space || {})[s] ?? DEF_SPACE[s] } : null;
    if (st.between) sides.between = st.between;
    for (const b of blocks) FW.Borders.setParaSpec(b, { sides, shadow: !!(st.shadow && sides.right && sides.bottom) });
    FW.Borders.groupParas();
  }

  // ---- shading: fill + pattern (OOXML w:shd), kept on the paragraph as data-shd="val,color,fill"
  const SHADING = [['clear', 'Clear'], ['solid', 'Solid (100%)'], ...[5, 10, 12.5, 15, 20, 25, 30, 35, 37.5, 40, 45, 50, 55, 60, 62.5, 65, 70, 75, 80, 85, 87.5, 90, 95].map(n => ['pct' + Math.floor(n), n + '%']),
    ['horzStripe', 'Dk Horizontal'], ['vertStripe', 'Dk Vertical'], ['reverseDiagStripe', 'Dk Down Diagonal'], ['diagStripe', 'Dk Up Diagonal'], ['horzCross', 'Dk Grid'], ['diagCross', 'Dk Trellis'],
    ['thinHorzStripe', 'Lt Horizontal'], ['thinVertStripe', 'Lt Vertical'], ['thinReverseDiagStripe', 'Lt Down Diagonal'], ['thinDiagStripe', 'Lt Up Diagonal'], ['thinHorzCross', 'Lt Grid'], ['thinDiagCross', 'Lt Trellis']];
  FW.Borders.SHADING = SHADING;
  const PCT = { pct12: 12.5, pct37: 37.5, pct62: 62.5, pct87: 87.5 };
  const mix = (a, b, t) => '#' + hexToRgb(a).map((x, i) => Math.round(x + (hexToRgb(b)[i] - x) * t).toString(16).padStart(2, '0')).join('');
  /** CSS for a Word shading: val = pattern, color = pattern colour, fill = background ('auto' = none). */
  FW.Borders.shadeCss = (val, color, fill) => {
    const F = fill && fill !== 'auto' ? colOf(fill) : null, C = color && color !== 'auto' ? colOf(color) : '000000';
    if (!val || val === 'clear' || val === 'nil') return F ? `background-color:#${F}` : '';
    if (val === 'solid') return `background-color:#${C}`;
    const pm = val.match(/^pct(\d+)$/);
    if (pm) return `background-color:${mix(F || 'FFFFFF', C, (PCT[val] || +pm[1]) / 100)}`;
    const thin = /^thin/.test(val), k = val.replace(/^thin/, '').replace(/^./, ch => ch.toLowerCase());
    const t = thin ? 1 : 2, P = 4, c = '#' + C;
    const stripe = (deg, per) => `repeating-linear-gradient(${deg}deg,${c} 0 ${t}px,transparent ${t}px ${per}px)`;
    const D = +(P * Math.SQRT2 / 1.4).toFixed(2);
    const img = { horzStripe: [stripe(180, P)], vertStripe: [stripe(90, P)], reverseDiagStripe: [stripe(45, D)], diagStripe: [stripe(-45, D)], horzCross: [stripe(180, P), stripe(90, P)], diagCross: [stripe(45, D), stripe(-45, D)] }[k];
    if (!img) return F ? `background-color:#${F}` : '';
    return `${F ? `background-color:#${F};` : ''}background-image:${img.join(',')}`;
  };
  FW.Borders.setShading = (b, val, color, fill) => {
    b.style.backgroundColor = ''; b.style.backgroundImage = '';
    if (!val || (val === 'clear' && (!fill || fill === 'auto'))) { delete b.dataset.shd; }
    else {
      if (val === 'clear') delete b.dataset.shd; else b.dataset.shd = `${val},${color || 'auto'},${fill || 'auto'}`;
      for (const decl of FW.Borders.shadeCss(val, color, fill).split(/;(?=[a-z-]+:)/)) { const i = decl.indexOf(':'); if (i > 0) b.style.setProperty(decl.slice(0, i), decl.slice(i + 1)); }
    }
    if (!b.getAttribute('style')) b.removeAttribute('style');
  };
  FW.Borders.getShading = (b) => {
    if (b.dataset.shd) { const [val, color, fill] = b.dataset.shd.split(','); return { val, color, fill: fill === 'auto' ? null : fill }; }
    return { val: 'clear', color: 'auto', fill: DocxIO.cssColorToHex(b.style.backgroundColor) || null };
  };

  // ------------------------------------------------------------ dialog
  const SETTING_ICONS = {
    none: '<rect x="4" y="3" width="20" height="26" fill="#fff" stroke="#9aa7b8"/><path d="M8 9h12M8 13h12M8 17h12M8 21h8" stroke="#b8c3d1"/>',
    box: '<rect x="4" y="3" width="20" height="26" fill="#fff" stroke="#222" stroke-width="1.6"/><path d="M8 9h12M8 13h12M8 17h12M8 21h8" stroke="#b8c3d1"/>',
    shadow: '<rect x="7" y="6" width="20" height="26" fill="#444"/><rect x="4" y="3" width="20" height="26" fill="#fff" stroke="#222" stroke-width="1.4"/><path d="M8 9h12M8 13h12M8 17h12M8 21h8" stroke="#b8c3d1"/>',
    '3d': '<rect x="4" y="3" width="20" height="26" fill="#fff" stroke="#bbb" stroke-width="2"/><path d="M24 3v26H4" fill="none" stroke="#333" stroke-width="2"/><path d="M8 9h12M8 13h12M8 17h12M8 21h8" stroke="#b8c3d1"/>',
    custom: '<rect x="4" y="3" width="20" height="26" fill="#fff" stroke="#9aa7b8" stroke-dasharray="2 2"/><path d="M4 3h20M4 29h20" stroke="#222" stroke-width="1.6"/><path d="M8 9h12M8 13h12M8 17h12M8 21h8" stroke="#b8c3d1"/>',
  };
  const sideIcon = (s) => {
    const d = { top: 'M3 4h18', bottom: 'M3 20h18', left: 'M4 3v18', right: 'M20 3v18' }[s];
    return `<svg width="22" height="22" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" fill="#fff" stroke="#b5c0cf" stroke-dasharray="1.5 1.5"/><path d="${d}" stroke="#1e395b" stroke-width="2.4"/></svg>`;
  };

  FW.bordersDialog = async (tab = 'page') => {
    FW.restoreSelection();
    const savedRange = FW.range() && FW.range().cloneRange();
    const blocks = FW.selectedBlocks().filter(b => b.tagName !== 'TD' && b.tagName !== 'TH');
    const pg = FW.page;
    const clone = (o) => JSON.parse(JSON.stringify(o));
    // ---- state
    const page = (() => {
      const pb = FW.Borders.normalize(pg.pageBorder);
      const st = pb ? clone(pb) : { ...FW.Borders.defaultPage(), setting: 'none', sides: { top: null, left: null, bottom: null, right: null } };
      const first = ['top', 'left', 'bottom', 'right'].map(s => st.sides[s]).find(Boolean);
      st.pen = first ? clone(first) : pen('single', 'auto', 0.5);
      st.art = first && isArt(first.style) ? first.style : '';
      return st;
    })();
    const para = (() => {
      const st = blocks[0] ? readParaBorders(blocks[0]) : { sides: { top: null, left: null, bottom: null, right: null }, shadow: false, setting: 'none' };
      const first = ['top', 'left', 'bottom', 'right'].map(s => st.sides[s]).find(Boolean);
      st.pen = first ? clone(first) : pen('single', 'auto', 0.5);
      delete st.pen.space;
      st.space = st.space || { ...DEF_SPACE };
      return st;
    })();
    const shading = { ...(blocks[0] ? FW.Borders.getShading(blocks[0]) : { val: 'clear', color: 'auto', fill: null }), applyTo: 'paragraph' };

    const panel = (kind) => `
      <div class="bd-grid">
        <div class="bd-col bd-settings"><div class="bd-h">Setting:</div>
          ${['none', 'box', 'shadow', ...(kind === 'page' ? ['3d'] : []), 'custom'].map(s => `<button class="bd-set" data-set="${s}"><svg width="30" height="32" viewBox="0 0 30 34">${SETTING_ICONS[s]}</svg><span>${{ none: 'None', box: 'Box', shadow: 'Shadow', '3d': '3-D', custom: 'Custom' }[s]}</span></button>`).join('')}
        </div>
        <div class="bd-col bd-style"><div class="bd-h">Style:</div>
          <div class="listbox bd-styles" data-notr>${(kind === 'page' ? STYLES : PARA_STYLES).map(s => `<div data-style="${s.id}" title="${esc(s.name)}">${FW.Borders.sample(s.id, 'auto', s.id === 'single' || s.dash ? 0.75 : 1.5, 150, 14)}</div>`).join('')}</div>
          <div class="bd-h" style="margin-top:8px">Color:</div><button class="btn bd-color" style="width:100%;display:flex;align-items:center;gap:6px;justify-content:space-between"><span class="bd-sw" style="flex:1;height:12px;border:1px solid #888"></span><span class="caret"></span></button>
          <div class="bd-h" style="margin-top:8px">Width:</div>
          <select class="bd-width" style="width:100%"></select>
          ${kind === 'page' ? `<div class="bd-h" style="margin-top:8px">Art:</div><button class="btn bd-art" style="width:100%;height:42px;display:flex;align-items:center;justify-content:space-between;padding:0 6px"><span class="bd-art-prev" data-notr></span><span class="caret"></span></button>` : ''}
        </div>
        <div class="bd-col bd-prevcol"><div class="bd-h">Preview</div>
          <div class="hint" style="margin-bottom:4px">Click on diagram below or use buttons to apply borders</div>
          <div class="bd-prevwrap">
            <div class="bd-sidebtns-v"><button class="bd-side" data-side="top" title="Top border">${sideIcon('top')}</button><button class="bd-side" data-side="bottom" title="Bottom border">${sideIcon('bottom')}</button></div>
            <div class="bd-preview" data-notr></div>
          </div>
          <div class="bd-sidebtns-h"><button class="bd-side" data-side="left" title="Left border">${sideIcon('left')}</button><button class="bd-side" data-side="right" title="Right border">${sideIcon('right')}</button></div>
          <div class="bd-h" style="margin-top:8px">Apply to:</div>
          ${kind === 'page'
            ? `<select class="bd-apply" style="width:100%"><option value="all">Whole document</option><option value="firstPage">This section - First page only</option><option value="notFirstPage">This section - All except first page</option></select><button class="btn bd-options" style="margin-top:8px;float:right">Options...</button>`
            : `<select class="bd-apply" style="width:100%"><option value="paragraph">Paragraph</option></select><button class="btn bd-options" style="margin-top:8px;float:right">Options...</button>`}
        </div>
      </div>`;
    const body = document.createElement('div');
    body.innerHTML = `<div class="tabs"><button data-t="borders">Borders</button><button data-t="page">Page Border</button><button data-t="shading">Shading</button></div>
      <div data-p="borders">${panel('para')}</div>
      <div data-p="page">${panel('page')}</div>
      <div data-p="shading"><div class="bd-grid"><div class="bd-col" style="flex:1"><div class="bd-h">Fill</div><div class="bd-fill"></div><div class="bd-h" style="margin-top:8px">Current fill:</div><div class="bd-fillnow" style="height:20px;border:1px solid #888;width:140px"></div>
        <div class="bd-h" style="margin-top:10px">Patterns</div><div class="grid2" style="gap:6px;align-items:center"><span>Style:</span><select class="bd-shval" style="width:170px">${SHADING.map(([v, l]) => `<option value="${v}">${esc(FW.t(l))}</option>`).join('')}</select>
        <span>Color:</span><button class="btn bd-shcol" style="width:170px;display:flex;align-items:center;gap:6px;justify-content:space-between"><span class="bd-shsw" style="flex:1;height:12px;border:1px solid #888"></span><span class="caret"></span></button></div></div>
        <div class="bd-col bd-prevcol"><div class="bd-h">Preview</div><div class="bd-shprev" style="border:1px solid #a0a0a0;background:#fff;height:150px;padding:18px 14px"><div class="bd-shbox" style="padding:6px;font:11px Calibri,Arial;color:#333">AaBbCcYyZz — أبجد هوز. Sample paragraph text shows how the shading looks.</div></div>
        <div class="bd-h" style="margin-top:8px">Apply to:</div><select class="bd-shapply" style="width:100%"><option value="paragraph">Paragraph</option><option value="text">Text</option></select></div></div></div>`;
    const q = (s, root = body) => root.querySelector(s);

    const wire = (kind, state) => {
      const root = q(`[data-p=${kind === 'page' ? 'page' : 'borders'}]`);
      const widthSel = q('.bd-width', root);
      const fillWidths = () => {
        const art = kind === 'page' && state.art;
        widthSel.innerHTML = (art ? Array.from({ length: 31 }, (_, i) => i + 1) : widthsFor(state.pen.style, state.pen.width)).map(w => `<option value="${w}">${art ? w + ' pt' : ({ 0.25: '¼', 0.5: '½', 0.75: '¾', 1.5: '1 ½', 2.25: '2 ¼', 4.5: '4 ½' }[w] || w) + ' pt'}</option>`).join('');
        const cur = state.pen.width;
        const opts = Array.from(widthSel.options).map(o => +o.value);
        const best = opts.reduce((a, b) => Math.abs(b - cur) < Math.abs(a - cur) ? b : a, opts[0]);
        widthSel.value = String(best); state.pen.width = best;
      };
      const allSame = () => { const v = ['top', 'left', 'bottom', 'right'].map(s => state.sides[s]); return v.every(Boolean) && v.every(x => JSON.stringify(x) === JSON.stringify(v[0])); };
      const recompute = () => {
        if (!Object.values(state.sides).some(Boolean)) state.setting = 'none';
        else if (!allSame()) { state.setting = 'custom'; state.shadow = false; state.frame = false; }
        else if (state.setting === 'none' || state.setting === 'custom') state.setting = state.shadow ? 'shadow' : state.frame ? '3d' : 'box';
      };
      const penNow = () => ({ ...state.pen, style: (kind === 'page' && state.art) ? state.art : state.pen.style });
      const applyPenToAll = () => { for (const s of ['top', 'left', 'bottom', 'right']) if (state.sides[s] || state.setting !== 'custom') state.sides[s] = penNow(); };
      const penChanged = () => {
        if (state.setting === 'none') { state.setting = 'box'; applyPenToAll(); }
        else if (state.setting !== 'custom') applyPenToAll();
        render();
      };
      const render = () => {
        $$('.bd-set', root).forEach(b => b.classList.toggle('sel', b.dataset.set === state.setting));
        $$('.bd-styles [data-style]', root).forEach(d => d.classList.toggle('sel', d.dataset.style === state.pen.style && !(kind === 'page' && state.art)));
        $$('.bd-side', root).forEach(b => b.classList.toggle('on', !!state.sides[b.dataset.side]));
        q('.bd-sw', root).style.background = '#' + colOf(state.pen.color);
        if (kind === 'page') {
          q('.bd-art-prev', root).innerHTML = state.art ? FW.Borders.sample(state.art, state.pen.color, 0, 150, 34) : '<span style="color:#666">(none)</span>';
          q('.bd-apply', root).value = state.display || 'all';
          // preview: scaled page with real line widths
          const W = 150, H = Math.round(150 * pg.height / pg.width), s = W / pg.width;
          const m = { top: pg.margins.top * s, left: pg.margins.left * s, right: pg.margins.right * s, bottom: pg.margins.bottom * s };
          const pb = { ...state, sides: { ...state.sides } };
          if (state.art) for (const k of Object.keys(pb.sides)) if (pb.sides[k] && isArt(pb.sides[k].style)) pb.sides[k] = { ...pb.sides[k], width: Math.max(4, pb.sides[k].width * 0.45) };
          const lines = Array.from({ length: 9 }, (_, i) => `<rect x="${m.left}" y="${m.top + i * 9}" width="${(W - m.left - m.right) * (i % 3 === 2 ? 0.6 : 1)}" height="3" fill="#c9d2de"/>`).join('');
          const svg = FW.Borders.normalize(pb) ? FW.Borders.pageSVG(pb, W, H, m, { spaceScale: s * 1.6 }) : '';
          q('.bd-preview', root).innerHTML = `<div style="position:relative;width:${W}px;height:${H}px;background:#fff;box-shadow:0 0 0 1px #b8c3d1">${svg}<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0">${lines}</svg></div>`;
        } else {
          const box = document.createElement('div');
          box.style.cssText = 'padding:8px;font:10px Calibri,Arial;color:#666;line-height:1.35;background:#fff';
          box.textContent = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. نص تجريبي للفقرة يظهر شكل الحدود. Sed do eiusmod tempor incididunt.';
          box.style.cssText += ';' + FW.Borders.paraCss({ sides: Object.fromEntries(SIDES.map(k => [k, state.sides[k] ? { ...state.sides[k], space: 2 } : null])), shadow: state.shadow });
          const pv = q('.bd-preview', root);
          pv.innerHTML = '<div style="width:150px;height:150px;background:#fff;box-shadow:0 0 0 1px #b8c3d1;padding:22px 12px;box-sizing:border-box"></div>';
          pv.firstChild.appendChild(box);
        }
      };
      $$('.bd-set', root).forEach(b => b.onclick = () => {
        const s = b.dataset.set;
        state.setting = s; state.shadow = s === 'shadow'; state.frame = s === '3d';
        if (s === 'none') for (const k of Object.keys(state.sides)) state.sides[k] = null;
        else if (s !== 'custom') for (const k of ['top', 'left', 'bottom', 'right']) state.sides[k] = penNow();
        render();
      });
      $$('.bd-styles [data-style]', root).forEach(d => d.onclick = () => { state.pen.style = d.dataset.style; if (kind === 'page' && state.art) state.art = ''; fillWidths(); penChanged(); });
      widthSel.onchange = () => { state.pen.width = +widthSel.value; penChanged(); };
      q('.bd-color', root).onclick = (e) => FW.openMenu(e.currentTarget, [{ element: () => FW.palette({ autoLabel: 'Automatic', autoValue: 'auto', onPick: (h) => { state.pen.color = h || 'auto'; penChanged(); } }) }]);
      $$('.bd-side', root).forEach(b => b.onclick = () => {
        const s = b.dataset.side; const now = penNow();
        state.sides[s] = state.sides[s] && JSON.stringify(state.sides[s]) === JSON.stringify(now) ? null : now;
        if (state.setting !== 'custom') { state.setting = 'custom'; }
        recompute(); render();
      });
      q('.bd-preview', root).onclick = (e) => {
        const r = e.currentTarget.firstElementChild.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        const d = { top: y, bottom: 1 - y, left: x, right: 1 - x };
        const side = Object.entries(d).sort((a, b) => a[1] - b[1])[0][0];
        $(`.bd-side[data-side=${side}]`, root).click();
      };
      if (kind !== 'page') {
        q('.bd-options', root).onclick = async () => {
          const sp = state.space || (state.space = { ...DEF_SPACE });
          const r = await FW.dialog({
            title: 'Border and Shading Options', width: 330, restoreFocus: false,
            body: `<fieldset><legend>From text</legend><div class="grid4"><span>Top:</span><input type="number" id="bo-t" min="0" max="31" step="0.5" value="${sp.top}"><span>Left:</span><input type="number" id="bo-l" min="0" max="31" step="0.5" value="${sp.left}"><span>Bottom:</span><input type="number" id="bo-b" min="0" max="31" step="0.5" value="${sp.bottom}"><span>Right:</span><input type="number" id="bo-r" min="0" max="31" step="0.5" value="${sp.right}"></div><div class="hint" style="margin-top:4px">Values in points (0–31).</div></fieldset>`,
          });
          if (r.value !== 'ok') return;
          const g = (id) => Math.max(0, Math.min(31, parseFloat(r.el.querySelector(id).value) || 0));
          state.space = { top: g('#bo-t'), left: g('#bo-l'), bottom: g('#bo-b'), right: g('#bo-r') };
          for (const k of SIDES) if (state.sides[k]) state.sides[k] = { ...state.sides[k], space: state.space[k] };
          state.pen = { ...state.pen }; delete state.pen.space;
          render();
        };
      }
      if (kind === 'page') {
        q('.bd-art', root).onclick = (e) => FW.openMenu(e.currentTarget, [{ label: '(none)', action: () => { state.art = ''; fillWidths(); penChanged(); } }, { sep: true },
          ...ART_ORDER.map(k => [k, ART[k]]).map(([k, a]) => ({ html: `<span data-notr style="display:inline-block;vertical-align:middle">${FW.Borders.sample(k, state.pen.color, 0, 170, 28)}</span>`, title: a.name, action: () => { if (!state.art) state.pen.width = 15; state.art = k; fillWidths(); penChanged(); } }))], { className: 'art-menu' });
        q('.bd-apply', root).onchange = (e) => { state.display = e.target.value; };
        q('.bd-options', root).onclick = async () => {
          const sp = state.space;
          const r = await FW.dialog({
            title: 'Border and Shading Options', width: 330, restoreFocus: false,
            body: `<fieldset><legend>Margin</legend><div class="grid4"><span>Top:</span><input type="number" id="bo-t" min="0" max="31" value="${sp.top}"><span>Left:</span><input type="number" id="bo-l" min="0" max="31" value="${sp.left}"><span>Bottom:</span><input type="number" id="bo-b" min="0" max="31" value="${sp.bottom}"><span>Right:</span><input type="number" id="bo-r" min="0" max="31" value="${sp.right}"></div><div class="hint" style="margin-top:4px">Values in points (0–31).</div></fieldset>
              <div class="grid2"><span>Measure from:</span><select id="bo-from"><option value="page">Edge of page</option><option value="text">Text</option></select></div>`,
            onInit: (el) => { el.querySelector('#bo-from').value = state.offsetFrom; },
          });
          if (r.value !== 'ok') return;
          const g = (id) => Math.max(0, Math.min(31, parseFloat(r.el.querySelector(id).value) || 0));
          const from = r.el.querySelector('#bo-from').value;
          if (from !== state.offsetFrom && [sp.top, sp.left, sp.bottom, sp.right].every(v => v === (state.offsetFrom === 'page' ? 24 : 4))) {
            const d = from === 'page' ? 24 : 4; state.space = { top: d, left: d, bottom: d, right: d };
          } else state.space = { top: g('#bo-t'), left: g('#bo-l'), bottom: g('#bo-b'), right: g('#bo-r') };
          state.offsetFrom = from;
          render();
        };
      }
      fillWidths();
      render();
    };

    const res = await FW.dialog({
      title: 'Borders and Shading', width: 590, body, restoreFocus: false,
      onInit: (el) => {
        const setTab = (t) => { $$('.tabs button', body).forEach(b => b.classList.toggle('active', b.dataset.t === t)); $$('[data-p]', body).forEach(p => p.hidden = p.dataset.p !== t); };
        $$('.tabs button', body).forEach(b => b.onclick = () => setTab(b.dataset.t));
        wire('para', para);
        wire('page', page);
        // shading
        const fillHost = q('.bd-fill');
        const showFill = () => {
          const c = shading.fill ? '#' + shading.fill : 'transparent';
          q('.bd-fillnow').style.background = shading.fill ? c : 'repeating-linear-gradient(45deg,#fff 0 4px,#eee 4px 8px)';
          const bx = q('.bd-shbox'); bx.style.background = ''; bx.style.backgroundImage = '';
          for (const decl of FW.Borders.shadeCss(shading.val, shading.color, shading.fill).split(/;(?=[a-z-]+:)/)) { const i = decl.indexOf(':'); if (i > 0) bx.style.setProperty(decl.slice(0, i), decl.slice(i + 1)); }
          q('.bd-shval').value = shading.val || 'clear';
          q('.bd-shsw').style.background = shading.color && shading.color !== 'auto' ? '#' + shading.color : '#000';
          q('.bd-shcol').disabled = !shading.val || shading.val === 'clear';
        };
        q('.bd-shval').onchange = (e) => { shading.val = e.target.value; showFill(); };
        q('.bd-shcol').onclick = (e) => FW.openMenu(e.currentTarget, [{ element: () => FW.palette({ autoLabel: 'Automatic', autoValue: 'auto', onPick: (h) => { shading.color = h || 'auto'; showFill(); } }) }]);
        fillHost.appendChild(FW.palette({ none: 'No Color', more: true, onPick: (h) => { shading.fill = h; showFill(); } }));
        q('.bd-shapply').onchange = (e) => { shading.applyTo = e.target.value; };
        showFill();
        if (!blocks.length) { q('[data-t=borders]').disabled = true; q('[data-t=shading]').disabled = true; if (tab !== 'page') tab = 'page'; }
        setTab(tab);
      },
    });
    editor.focus();
    if (savedRange) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(savedRange); }
    if (res.value !== 'ok') return;
    FW.capture('cmd');
    // page
    const sides = page.sides;
    if (Object.values(sides).some(Boolean)) {
      FW.page.pageBorder = { setting: page.setting, sides: clone(sides), shadow: page.setting === 'shadow', frame: page.setting === '3d', offsetFrom: page.offsetFrom, space: clone(page.space), display: page.display || 'all' };
    } else FW.page.pageBorder = null;
    // paragraph
    if (blocks.length) {
      applyParaBorders(blocks, para);
      if (shading.applyTo === 'text' && savedRange && !savedRange.collapsed) FW.exec('hiliteColor', shading.fill ? '#' + shading.fill : 'transparent', true);
      else blocks.forEach(b => FW.Borders.setShading(b, shading.val || 'clear', shading.color, shading.fill || 'auto'));
    }
    FW.applyPageSetup();
    FW.afterChange();
  };
  const editor = FW.editor;
})();
FW.addTranslations && FW.addTranslations({
  'Patterns': 'النقوش', 'Style:': 'النمط:', 'Color:': 'اللون:', 'From text': 'من النص', 'Clear': 'شفاف', 'Solid (100%)': 'خالص (100%)',
  'Dk Horizontal': 'أفقي داكن', 'Dk Vertical': 'عمودي داكن', 'Dk Down Diagonal': 'قطري هابط داكن', 'Dk Up Diagonal': 'قطري صاعد داكن', 'Dk Grid': 'شبكة داكنة', 'Dk Trellis': 'تعريشة داكنة',
  'Lt Horizontal': 'أفقي فاتح', 'Lt Vertical': 'عمودي فاتح', 'Lt Down Diagonal': 'قطري هابط فاتح', 'Lt Up Diagonal': 'قطري صاعد فاتح', 'Lt Grid': 'شبكة فاتحة', 'Lt Trellis': 'تعريشة فاتحة',
});
