/* Noon Slides — presentation model: themes, layouts, slides, objects, and rendering a slide as HTML */
(function () {
  'use strict';
  const { esc } = FW;
  const P = window.Pres = {};

  // ================================================================ themes (original designs)
  P.THEMES = {
    noon: { name: 'Noon', bg: { type: 'solid', color: '#FFFFFF' }, title: '#0F6B6F', text: '#1F2A2A', accents: ['#0F6B6F', '#F2B52B', '#C85A35', '#1D7F4E', '#2B6CC4', '#7D3CBE'], major: ['Segoe UI Semibold', 'Segoe UI'], minor: ['Segoe UI', 'Tahoma'], decor: [{ shape: 'rect', x: 0, y: 0, w: 1, h: 0.012, fill: 'accent1' }, { shape: 'rect', x: 0, y: 0.012, w: 0.18, h: 0.006, fill: 'accent2' }] },
    desert: { name: 'Desert', bg: { type: 'solid', color: '#F6EFE3' }, title: '#A8462A', text: '#3B2F2A', accents: ['#A8462A', '#D9A441', '#6B8F71', '#3E5C76', '#8C5E3C', '#C4704F'], major: ['Georgia', 'Traditional Arabic'], minor: ['Georgia', 'Traditional Arabic'], decor: [{ shape: 'rect', x: 0, y: 0.955, w: 1, h: 0.045, fill: 'accent1' }] },
    night: { name: 'Night', bg: { type: 'solid', color: '#13233A' }, title: '#F2B52B', text: '#E9EEF5', accents: ['#F2B52B', '#4FB3BF', '#E76F51', '#8AB17D', '#B9A3E3', '#F4A261'], major: ['Segoe UI Semibold', 'Dubai'], minor: ['Segoe UI', 'Dubai'], decor: [{ shape: 'ellipse', x: 0.82, y: -0.25, w: 0.34, h: 0.6, fill: '#1C3354' }] },
    palm: { name: 'Palm', bg: { type: 'solid', color: '#FFFFFF' }, title: '#17663F', text: '#253A2E', accents: ['#1D7F4E', '#9BC53D', '#E1BC29', '#3E8EDE', '#C85A35', '#6D597A'], major: ['Calibri', 'Simplified Arabic'], minor: ['Calibri', 'Simplified Arabic'], decor: [{ shape: 'rect', x: 0, y: 0, w: 0.022, h: 1, fill: 'accent1' }, { shape: 'rect', x: 0.022, y: 0, w: 0.008, h: 1, fill: 'accent2' }] },
    ink: { name: 'Ink', bg: { type: 'solid', color: '#FFFFFF' }, title: '#111111', text: '#2A2A2A', accents: ['#E63946', '#1D3557', '#457B9D', '#A8DADC', '#F4A261', '#2A9D8F'], major: ['Arial', 'Arial'], minor: ['Arial', 'Arial'], decor: [{ shape: 'rect', x: 0.06, y: 0.205, w: 0.09, h: 0.008, fill: 'accent1' }] },
    sky: { name: 'Sky', bg: { type: 'grad', c1: '#E6F0FB', c2: '#FFFFFF', angle: 180 }, title: '#1F4E8C', text: '#22313F', accents: ['#2B6CC4', '#4BACC6', '#F79646', '#9BBB59', '#8064A2', '#C0504D'], major: ['Trebuchet MS', 'Tahoma'], minor: ['Trebuchet MS', 'Tahoma'], decor: [] },
    kufi: { name: 'Kufi', bg: { type: 'solid', color: '#0F3D3E' }, title: '#F2D27A', text: '#EAF4F2', accents: ['#F2D27A', '#7FCDBB', '#E07A5F', '#81B29A', '#F2CC8F', '#A8DADC'], major: ['Segoe UI Semibold', 'Sakkal Majalla'], minor: ['Segoe UI', 'Sakkal Majalla'], decor: [{ shape: 'pattern', x: 0, y: 0.93, w: 1, h: 0.07, fill: 'accent1' }] },
    rose: { name: 'Rose', bg: { type: 'solid', color: '#FFF6F5' }, title: '#9D174D', text: '#3A2A30', accents: ['#9D174D', '#E76F51', '#F4A261', '#2A9D8F', '#264653', '#E9C46A'], major: ['Cambria', 'Times New Roman'], minor: ['Calibri', 'Arial'], decor: [{ shape: 'ellipse', x: -0.08, y: 0.78, w: 0.22, h: 0.4, fill: '#F7D6DA' }] },
  };
  P.themeColor = (theme, c) => (!c ? null : /^accent(\d)$/.test(c) ? theme.accents[+c.slice(6) - 1] : c === 'title' ? theme.title : c === 'text' ? theme.text : c);
  P.fontStack = (pair) => `'${pair[0]}', '${pair[1]}', 'Segoe UI', Tahoma, Arial, sans-serif`;

  // ================================================================ layouts (positions as fractions of the slide)
  P.LAYOUTS = {
    title: { name: 'Title Slide', ph: [{ ph: 'title', x: 0.075, y: 0.3, w: 0.85, h: 0.22, size: 44, align: 'center', anchor: 'bottom' }, { ph: 'subtitle', x: 0.15, y: 0.55, w: 0.7, h: 0.17, size: 24, align: 'center', anchor: 'top' }] },
    titleContent: { name: 'Title and Content', ph: [{ ph: 'title', x: 0.05, y: 0.04, w: 0.9, h: 0.16, size: 40, anchor: 'middle' }, { ph: 'body', x: 0.05, y: 0.23, w: 0.9, h: 0.69, size: 24, bullets: true }] },
    section: { name: 'Section Header', ph: [{ ph: 'title', x: 0.075, y: 0.42, w: 0.85, h: 0.18, size: 40, anchor: 'bottom' }, { ph: 'body', x: 0.075, y: 0.62, w: 0.85, h: 0.12, size: 20, anchor: 'top', sub: true }] },
    twoContent: { name: 'Two Content', ph: [{ ph: 'title', x: 0.05, y: 0.04, w: 0.9, h: 0.16, size: 40, anchor: 'middle' }, { ph: 'body', x: 0.05, y: 0.23, w: 0.44, h: 0.69, size: 24, bullets: true }, { ph: 'body2', x: 0.51, y: 0.23, w: 0.44, h: 0.69, size: 24, bullets: true }] },
    comparison: { name: 'Comparison', ph: [{ ph: 'title', x: 0.05, y: 0.04, w: 0.9, h: 0.14, size: 36, anchor: 'middle' }, { ph: 'head1', x: 0.05, y: 0.2, w: 0.44, h: 0.09, size: 24, bold: true, anchor: 'bottom' }, { ph: 'body', x: 0.05, y: 0.3, w: 0.44, h: 0.62, size: 20, bullets: true }, { ph: 'head2', x: 0.51, y: 0.2, w: 0.44, h: 0.09, size: 24, bold: true, anchor: 'bottom' }, { ph: 'body2', x: 0.51, y: 0.3, w: 0.44, h: 0.62, size: 20, bullets: true }] },
    titleOnly: { name: 'Title Only', ph: [{ ph: 'title', x: 0.05, y: 0.04, w: 0.9, h: 0.16, size: 40, anchor: 'middle' }] },
    blank: { name: 'Blank', ph: [] },
  };
  P.PH_PROMPT = { title: 'Click to add title', subtitle: 'Click to add subtitle', body: 'Click to add text', body2: 'Click to add text', head1: 'Click to add text', head2: 'Click to add text' };

  // ================================================================ objects
  P.SIZES = { wide: { w: 1280, h: 720, label: 'Widescreen (16:9)' }, standard: { w: 960, h: 720, label: 'Standard (4:3)' } };
  P.blank = (sizeKey = 'wide', themeKey = 'noon') => ({ size: { ...P.SIZES[sizeKey], key: sizeKey }, themeKey, theme: JSON.parse(JSON.stringify(P.THEMES[themeKey])), slides: [], hf: { num: false, date: false, footer: '', notOnTitle: true }, props: { title: '', author: '' }, rtl: false });
  P.uid = () => 's' + Math.random().toString(36).slice(2, 9);
  P.placeholderObj = (pres, def) => {
    const W = pres.size.w, H = pres.size.h;
    return { id: P.uid(), type: 'text', ph: def.ph, x: Math.round(def.x * W), y: Math.round(def.y * H), w: Math.round(def.w * W), h: Math.round(def.h * H), rot: 0, html: '', va: def.anchor || 'top', defSize: def.size, bullets: !!def.bullets, align: def.align || null, bold: !!def.bold, sub: !!def.sub };
  };
  P.newSlide = (pres, layout = 'titleContent') => ({ id: P.uid(), layout, bg: null, hidden: false, transition: { type: 'none', dur: 0.7, advAfter: null }, notes: '', objs: (P.LAYOUTS[layout] || P.LAYOUTS.blank).ph.map(d => P.placeholderObj(pres, d)) });
  P.isEmptyHTML = (html) => !html || !String(html).replace(/<br\s*\/?>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  P.textOf = (html) => { const d = document.createElement('div'); d.innerHTML = html || ''; return Array.from(d.querySelectorAll('p')).map(p => p.textContent).join('\n') || d.textContent; };
  /** paragraph HTML from plain lines */
  P.htmlFromText = (text, opts = {}) => String(text).split('\n').map(l => `<p${FW.isRTLText(l) ? ' dir="rtl"' : ''}${opts.bullets ? ' class="bl"' : ''}>${esc(l) || '<br>'}</p>`).join('');

  // ================================================================ shapes (SVG paths in a 0..100 box)
  P.SHAPES = {
    rect: { name: 'Rectangle', d: () => 'M0 0H100V100H0Z' },
    roundRect: { name: 'Rounded Rectangle', d: (w, h) => { const r = Math.min(16, 1600 / Math.max(w, 1) * 0.5) ; void h; return `M${r} 0H${100 - r}Q100 0 100 ${r * w / h}V${100 - r * w / h}Q100 100 ${100 - r} 100H${r}Q0 100 0 ${100 - r * w / h}V${r * w / h}Q0 0 ${r} 0Z`; } },
    ellipse: { name: 'Oval', d: () => 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z' },
    triangle: { name: 'Isosceles Triangle', d: () => 'M50 0L100 100H0Z' },
    rtTriangle: { name: 'Right Triangle', d: () => 'M0 0L100 100H0Z' },
    diamond: { name: 'Diamond', d: () => 'M50 0L100 50L50 100L0 50Z' },
    pentagon: { name: 'Pentagon', d: () => 'M50 0L100 38L81 100H19L0 38Z' },
    hexagon: { name: 'Hexagon', d: () => 'M25 0H75L100 50L75 100H25L0 50Z' },
    octagon: { name: 'Octagon', d: () => 'M29 0H71L100 29V71L71 100H29L0 71V29Z' },
    star5: { name: '5-Point Star', d: () => 'M50 0L61 35H98L68 57L79 92L50 70L21 92L32 57L2 35H39Z' },
    rightArrow: { name: 'Right Arrow', d: () => 'M0 25H60V0L100 50L60 100V75H0Z' },
    leftArrow: { name: 'Left Arrow', d: () => 'M100 25H40V0L0 50L40 100V75H100Z' },
    upArrow: { name: 'Up Arrow', d: () => 'M25 100V40H0L50 0L100 40H75V100Z' },
    downArrow: { name: 'Down Arrow', d: () => 'M25 0V60H0L50 100L100 60H75V0Z' },
    chevron: { name: 'Chevron', d: () => 'M0 0H70L100 50L70 100H0L30 50Z' },
    homePlate: { name: 'Pentagon Arrow', d: () => 'M0 0H75L100 50L75 100H0Z' },
    parallelogram: { name: 'Parallelogram', d: () => 'M25 0H100L75 100H0Z' },
    trapezoid: { name: 'Trapezoid', d: () => 'M20 0H80L100 100H0Z' },
    plus: { name: 'Plus', d: () => 'M35 0H65V35H100V65H65V100H35V65H0V35H35Z' },
    heart: { name: 'Heart', d: () => 'M50 100C20 75 0 55 0 30A25 25 0 0 1 50 20A25 25 0 0 1 100 30C100 55 80 75 50 100Z' },
    wedgeRectCallout: { name: 'Rectangular Callout', d: () => 'M0 0H100V75H45L25 100L30 75H0Z' },
    cloud: { name: 'Cloud', d: () => 'M25 85C5 85 0 65 12 58C2 45 15 28 30 33C33 12 60 8 68 25C80 15 98 25 92 42C104 50 100 72 85 75C82 90 60 92 52 82C45 92 30 92 25 85Z' },
    moon: { name: 'Moon', d: () => 'M70 0A50 50 0 1 0 70 100A40 40 0 1 1 70 0Z' },
    line: { name: 'Line', line: true, d: () => 'M0 50H100' },
    arrowLine: { name: 'Arrow', line: true, arrow: true, d: () => 'M0 50H100' },
  };
  P.shapeSVG = (o, theme) => {
    const S = P.SHAPES[o.shape] || P.SHAPES.rect;
    const fill = o.fill === 'none' ? 'none' : P.themeColor(theme, o.fill || 'accent1');
    const line = o.line === 'none' ? 'none' : P.themeColor(theme, o.line || (S.line ? 'text' : 'none'));
    const lw = o.lineW != null ? o.lineW : S.line ? 2.5 : 0;
    const d = S.d(o.w, o.h);
    const marker = S.arrow ? `<defs><marker id="ah-${o.id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${line}"/></marker></defs>` : '';
    return `<svg class="shp" viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" overflow="visible">${marker}<path d="${d}" fill="${S.line ? 'none' : fill}" stroke="${line}" stroke-width="${lw}" vector-effect="non-scaling-stroke"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${S.arrow ? ` marker-end="url(#ah-${o.id})"` : ''}/></svg>`;
  };

  // ================================================================ rendering a slide (editor, thumbnails, slide show, printing)
  P.bgCSS = (bg) => {
    if (!bg) return '#ffffff';
    if (bg.type === 'grad') return `linear-gradient(${bg.angle != null ? bg.angle : 180}deg, ${bg.c1}, ${bg.c2})`;
    if (bg.type === 'image') return `center / cover no-repeat url("${bg.src}")`;
    return bg.color || '#ffffff';
  };
  P.slideBG = (pres, s) => s.bg || pres.theme.bg;
  const decorHTML = (pres) => (pres.theme.decor || []).map(d => {
    const W = pres.size.w, H = pres.size.h; const fill = P.themeColor(pres.theme, d.fill);
    const st = `position:absolute;left:${d.x * W}px;top:${d.y * H}px;width:${d.w * W}px;height:${d.h * H}px;`;
    if (d.shape === 'pattern') return `<div class="decor" style="${st}background:repeating-linear-gradient(45deg, ${fill} 0 6px, transparent 6px 18px), repeating-linear-gradient(-45deg, ${fill} 0 6px, transparent 6px 18px);opacity:.35"></div>`;
    return `<div class="decor" style="${st}background:${fill};${d.shape === 'ellipse' ? 'border-radius:50%;' : ''}"></div>`;
  }).join('');
  /** text box CSS for an object */
  P.textCSS = (pres, o) => {
    const th = pres.theme; const isTitle = o.ph === 'title';
    const fam = o.font ? `'${String(o.font).replace(/'/g, '')}', ${P.fontStack(th.minor)}` : P.fontStack(isTitle || o.ph === 'head1' || o.ph === 'head2' ? th.major : th.minor);
    const size = o.defSize || (o.type === 'shape' ? 18 : 18);
    const color = o.color ? P.themeColor(th, o.color) : o.type === 'shape' && o.fill !== 'none' ? '#FFFFFF' : isTitle ? th.title : th.text;
    return `font-family:${fam};font-size:${size}pt;color:${color};${o.bold || (isTitle && false) ? 'font-weight:bold;' : ''}${o.align ? 'text-align:' + o.align + ';' : ''}`;
  };
  P.renderObj = (pres, o, opts = {}) => {
    const st = `left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px;${o.rot ? `transform:rotate(${o.rot}deg);` : ''}`;
    const empty = P.isEmptyHTML(o.html);
    const prompt = o.ph && empty && opts.editor ? `<div class="ph-prompt" style="${P.textCSS(pres, o)}">${esc(FW.t ? FW.t(P.PH_PROMPT[o.ph] || 'Click to add text') : P.PH_PROMPT[o.ph])}</div>` : '';
    const anim = opts.show && o.anim && o.anim.type !== 'none' ? ' data-anim="1"' : '';
    if (o.type === 'image') return `<div class="obj img" data-id="${o.id}" style="${st}"${anim}><img src="${esc(o.src)}" draggable="false" style="${o.crop ? '' : ''}${o.line && o.line !== 'none' ? `outline:${o.lineW || 2}px solid ${P.themeColor(pres.theme, o.line)};outline-offset:-${o.lineW || 2}px;` : ''}"></div>`;
    if (o.type === 'table') return `<div class="obj tbl" data-id="${o.id}" style="${st}"${anim}><div class="tx" style="${P.textCSS(pres, o)}">${o.html}</div></div>`;
    const shape = o.type === 'shape' ? P.shapeSVG(o, pres.theme) : '';
    if (opts.show && o.ph && empty) return '';
    if (!opts.editor && !opts.show && o.ph && empty) return '';
    return `<div class="obj ${o.type}${o.ph ? ' ph ph-' + o.ph : ''}${o.bullets ? ' bul' : ''}${o.sub ? ' subph' : ''}" data-id="${o.id}" style="${st}"${anim}>${shape}<div class="tx va-${o.va || (o.type === 'shape' ? 'middle' : 'top')}" style="${P.textCSS(pres, o)}${o.autoShrink ? `font-size:${(o.defSize || 18) * o.autoShrink}pt;` : ''}">${o.html || ''}</div>${prompt}</div>`;
  };
  P.footerHTML = (pres, s, idx) => {
    const hf = pres.hf || {}; if (!hf.num && !hf.date && !hf.footer) return '';
    if (hf.notOnTitle && s.layout === 'title') return '';
    const W = pres.size.w, H = pres.size.h; const col = pres.theme.text; const rtl = pres.rtl;
    const dateText = hf.date ? (hf.dateText || new Date().toLocaleDateString(rtl ? 'ar-IQ' : 'en-GB')) : '';
    const num = hf.num ? Suite.digits(idx + 1, rtl) : '';
    const box = (x, w, txt, al) => `<div class="hf" style="position:absolute;left:${x}px;top:${H * 0.92}px;width:${w}px;height:${H * 0.06}px;font:${12 * 96 / 72}px ${P.fontStack(pres.theme.minor)};color:${col};opacity:.7;text-align:${al};display:flex;align-items:center;justify-content:${al === 'center' ? 'center' : al === 'right' ? 'flex-end' : 'flex-start'}" dir="auto">${esc(txt)}</div>`;
    return (dateText ? box(W * 0.05, W * 0.22, dateText, rtl ? 'right' : 'left') : '') + (hf.footer ? box(W * 0.33, W * 0.34, hf.footer, 'center') : '') + (num ? box(W * 0.73, W * 0.22, num, rtl ? 'left' : 'right') : '');
  };
  P.renderSlide = (pres, s, idx, opts = {}) => {
    const el = document.createElement('div');
    el.className = 'slide' + (pres.rtl ? ' rtl' : '');
    el.style.width = pres.size.w + 'px'; el.style.height = pres.size.h + 'px';
    el.style.background = P.bgCSS(P.slideBG(pres, s));
    el.innerHTML = (s.hideDecor ? '' : decorHTML(pres)) + s.objs.map(o => P.renderObj(pres, o, opts)).join('') + P.footerHTML(pres, s, idx);
    el.dataset.slide = s.id;
    return el;
  };
})();
