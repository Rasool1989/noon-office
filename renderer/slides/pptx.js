/* Noon Slides — PowerPoint files: .pptx read and write (themes, layouts, text, shapes, pictures, tables, notes,
   transitions, animations) and a built-in text reader for PowerPoint 97-2003 (.ppt) */
(function () {
  'use strict';
  const { kids, kid, desc, desc1, attr, xmlEsc: X, esc } = FW;
  const IO = window.SlideIO = {};
  const EMU = 9525;
  const px = (emu) => Math.round(+emu / EMU);
  const emu = (p) => Math.round(p * EMU);

  // ================================================================ text: HTML ↔ DrawingML paragraphs
  const cssColorHex = (c) => {
    if (!c) return null; c = c.trim();
    if (/^#[0-9a-f]{6}$/i.test(c)) return c.slice(1).toUpperCase();
    if (/^#[0-9a-f]{3}$/i.test(c)) return c.slice(1).split('').map(x => x + x).join('').toUpperCase();
    const m = /rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(c); if (m) return [m[1], m[2], m[3]].map(v => (+v).toString(16).padStart(2, '0')).join('').toUpperCase();
    return null;
  };
  const firstFamily = (f) => (f || '').split(',')[0].replace(/["']/g, '').trim();
  /** paragraphs of a text body as XML; o is the object (for defaults), pres for direction */
  IO.parasXML = function (html, o, pres) {
    const d = document.createElement('div'); d.innerHTML = html || '';
    let paras = Array.from(d.children).filter(e => /^(P|DIV|LI|H\d)$/.test(e.tagName));
    if (!paras.length) { const p = document.createElement('p'); p.innerHTML = d.innerHTML; paras = [p]; }
    const out = [];
    for (const p of paras) {
      const dir = p.getAttribute('dir') || (pres.rtl ? 'rtl' : FW.isRTLText(p.textContent) ? 'rtl' : '');
      const al = p.style.textAlign || o.align || '';
      const algn = { left: 'l', center: 'ctr', right: 'r', justify: 'just', start: dir === 'rtl' ? 'r' : 'l', end: dir === 'rtl' ? 'l' : 'r' }[al] || (dir === 'rtl' && !o.ph ? 'r' : '');
      const lvl = +(p.dataset.lvl || 0);
      let bu = '';
      const isBodyPh = o.ph && /^body/.test(o.ph) && o.bullets;
      if (p.classList.contains('nl')) bu = `<a:buFont typeface="+mj-lt"/><a:buAutoNum type="${dir === 'rtl' ? 'arabicPeriod' : 'arabicPeriod'}"/>`;
      else if (p.classList.contains('bl') && !isBodyPh) bu = '<a:buFont typeface="Arial"/><a:buChar char="•"/>';
      else if (isBodyPh && p.classList.contains('nb')) bu = '<a:buNone/>';
      const marL = (p.classList.contains('bl') || p.classList.contains('nl')) && !isBodyPh ? ` marL="${342900 + lvl * 457200}" indent="-342900"` : '';
      const lh = parseFloat(p.style.lineHeight); const spc = lh ? `<a:lnSpc><a:spcPct val="${Math.round(lh * 100000)}"/></a:lnSpc>` : '';
      const pPr = `<a:pPr${marL}${lvl ? ` lvl="${lvl}"` : ''}${algn ? ` algn="${algn}"` : ''}${dir === 'rtl' ? ' rtl="1"' : ''}>${spc}${bu}</a:pPr>`;
      let runs = '';
      const walk = (node, st) => {
        for (const n of node.childNodes) {
          if (n.nodeType === 3) { if (n.nodeValue) runs += runXML(n.nodeValue, st); continue; }
          if (n.nodeType !== 1) continue;
          if (n.tagName === 'BR') { if (n.nextSibling || n.previousSibling) runs += `<a:br>${rPr(st, '')}</a:br>`; continue; }
          if (n.classList && n.classList.contains('fld-num')) { runs += `<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum">${rPr(st, '')}<a:t>‹#›</a:t></a:fld>`; continue; }
          const s2 = { ...st };
          const cs = n.style;
          if (n.tagName === 'B' || n.tagName === 'STRONG' || /bold|[6-9]00/.test(cs.fontWeight)) s2.b = true; if (cs.fontWeight === 'normal' || cs.fontWeight === '400') s2.b = false;
          if (n.tagName === 'I' || n.tagName === 'EM' || cs.fontStyle === 'italic') s2.i = true;
          if (n.tagName === 'U' || /underline/.test(cs.textDecoration || cs.textDecorationLine)) s2.u = true;
          if (n.tagName === 'S' || n.tagName === 'STRIKE' || /line-through/.test(cs.textDecoration || cs.textDecorationLine)) s2.s = true;
          if (cs.fontSize) { const v = parseFloat(cs.fontSize); s2.sz = /px/.test(cs.fontSize) ? v * 72 / 96 : v; }
          if (cs.color) s2.color = cssColorHex(cs.color);
          if (n.tagName === 'FONT' && n.getAttribute('color')) s2.color = cssColorHex(n.getAttribute('color'));
          if (cs.fontFamily) s2.font = firstFamily(cs.fontFamily);
          if (n.tagName === 'FONT' && n.getAttribute('face')) s2.font = n.getAttribute('face');
          if (cs.backgroundColor) s2.hl = cssColorHex(cs.backgroundColor);
          if (n.tagName === 'SUP' || cs.verticalAlign === 'super') s2.base = 30000; if (n.tagName === 'SUB' || cs.verticalAlign === 'sub') s2.base = -25000;
          walk(n, s2);
        }
      };
      const base = {}; const pcs = p.style;
      if (/bold|[6-9]00/.test(pcs.fontWeight)) base.b = true; if (pcs.fontStyle === 'italic') base.i = true; if (/underline/.test(pcs.textDecoration)) base.u = true;
      if (pcs.fontSize) { const v = parseFloat(pcs.fontSize); base.sz = /px/.test(pcs.fontSize) ? v * 72 / 96 : v; }
      if (pcs.color) base.color = cssColorHex(pcs.color); if (pcs.fontFamily) base.font = firstFamily(pcs.fontFamily);
      walk(p, base);
      out.push(`<a:p>${pPr}${runs}<a:endParaRPr lang="${dir === 'rtl' ? 'ar-IQ' : 'en-US'}" dirty="0"${base.sz ? ` sz="${Math.round(base.sz * 100)}"` : ''}/></a:p>`);
    }
    return out.join('');
  };
  function rPr(st, text) {
    const ar = FW.hasArabic(text);
    const fill = st.color ? `<a:solidFill><a:srgbClr val="${st.color}"/></a:solidFill>` : '';
    const hl = st.hl && st.hl !== 'FFFFFF' ? `<a:highlight><a:srgbClr val="${st.hl}"/></a:highlight>` : '';
    const font = st.font ? `<a:latin typeface="${X(st.font)}"/><a:cs typeface="${X(st.font)}"/>` : '';
    return `<a:rPr lang="${ar ? 'ar-IQ' : 'en-US'}"${ar ? ' altLang="en-US"' : ''}${st.sz ? ` sz="${Math.round(st.sz * 100)}"` : ''}${st.b ? ' b="1"' : st.b === false ? ' b="0"' : ''}${st.i ? ' i="1"' : ''}${st.u ? ' u="sng"' : ''}${st.s ? ' strike="sngStrike"' : ''}${st.base ? ` baseline="${st.base}"` : ''} dirty="0">${fill}${hl}${font}</a:rPr>`;
  }
  const runXML = (text, st) => `<a:r>${rPr(st, text)}<a:t>${X(text)}</a:t></a:r>`;

  // ================================================================ write .pptx
  const PH_TYPE = { title: 'title', subtitle: 'subTitle', body: null, body2: null, head1: null, head2: null };
  const PH_IDX = { titleContent: { body: 1 }, section: { body: 1 }, twoContent: { body: 1, body2: 2 }, comparison: { head1: 1, body: 2, head2: 3, body2: 4 }, title: { subtitle: 1 } };
  const LAYOUT_ORDER = ['title', 'titleContent', 'section', 'twoContent', 'comparison', 'titleOnly', 'blank'];
  const LAYOUT_TYPE = { title: 'title', titleContent: 'obj', section: 'secHead', twoContent: 'twoObj', comparison: 'twoTxTwoObj', titleOnly: 'titleOnly', blank: 'blank' };
  const PRESET = { rect: 'rect', roundRect: 'roundRect', ellipse: 'ellipse', triangle: 'triangle', rtTriangle: 'rtTriangle', diamond: 'diamond', pentagon: 'pentagon', hexagon: 'hexagon', octagon: 'octagon', star5: 'star5', rightArrow: 'rightArrow', leftArrow: 'leftArrow', upArrow: 'upArrow', downArrow: 'downArrow', chevron: 'chevron', homePlate: 'homePlate', parallelogram: 'parallelogram', trapezoid: 'trapezoid', plus: 'plus', heart: 'heart', wedgeRectCallout: 'wedgeRectCallout', cloud: 'cloud', moon: 'moon', line: 'line', arrowLine: 'line' };
  const colorXML = (theme, c) => { if (!c || c === 'none') return '<a:noFill/>'; const m = /^accent(\d)$/.exec(c); if (m) return `<a:solidFill><a:schemeClr val="accent${m[1]}"/></a:solidFill>`; if (c === 'text') return '<a:solidFill><a:schemeClr val="tx1"/></a:solidFill>'; if (c === 'title') return '<a:solidFill><a:schemeClr val="tx2"/></a:solidFill>'; return `<a:solidFill><a:srgbClr val="${cssColorHex(c) || '000000'}"/></a:solidFill>`; };
  const xfrm = (o, tag = 'a:xfrm') => `<${tag}${o.rot ? ` rot="${Math.round(o.rot * 60000)}"` : ''}${o.flipH ? ' flipH="1"' : ''}><a:off x="${emu(o.x)}" y="${emu(o.y)}"/><a:ext cx="${emu(Math.max(1, o.w))}" cy="${emu(Math.max(1, o.h))}"/></${tag}>`;
  const anchorOf = (va) => ({ top: 't', middle: 'ctr', bottom: 'b' }[va] || 't');
  const TRANS = { fade: '<p:fade/>', push: '<p:push dir="u"/>', wipe: '<p:wipe dir="r"/>', split: '<p:split orient="vert" dir="out"/>', cover: '<p:cover dir="l"/>', zoom: '<p:zoom/>', dissolve: '<p:dissolve/>', circle: '<p:circle/>', randomBar: '<p:randomBar dir="vert"/>', blinds: '<p:blinds dir="horz"/>' };
  const bgFill = (bg, rel) => {
    if (!bg) return null;
    if (bg.type === 'grad') { const ang = Math.round((((bg.angle != null ? bg.angle : 180) - 90 + 360) % 360) * 60000); return `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:srgbClr val="${cssColorHex(bg.c1)}"/></a:gs><a:gs pos="100000"><a:srgbClr val="${cssColorHex(bg.c2)}"/></a:gs></a:gsLst><a:lin ang="${ang}" scaled="0"/></a:gradFill>`; }
    if (bg.type === 'image') return rel ? `<a:blipFill dpi="0" rotWithShape="1"><a:blip r:embed="${rel}"/><a:srcRect/><a:stretch><a:fillRect/></a:stretch></a:blipFill>` : null;
    return `<a:solidFill><a:srgbClr val="${cssColorHex(bg.color) || 'FFFFFF'}"/></a:solidFill>`;
  };
  // entrance animations (PowerPoint preset ids)
  const ANIM = { appear: [1, 0], fade: [10, 0], fly: [2, 4], wipe: [22, 4], zoom: [53, 16], float: [42, 0] };
  function timingXML(slide, spIds) {
    const items = slide.objs.filter(o => o.anim && o.anim.type && o.anim.type !== 'none' && spIds[o.id]).sort((a, b) => (a.anim.order || 0) - (b.anim.order || 0));
    if (!items.length) return '';
    let id = 3; const groups = [];
    for (const o of items) { if (!groups.length || (o.anim.start || 'click') === 'click') groups.push([]); groups[groups.length - 1].push(o); }
    const tgt = (sp) => `<p:tgtEl><p:spTgt spid="${sp}"/></p:tgtEl>`;
    const effect = (o, nodeType, delay) => {
      const sp = spIds[o.id]; const [preset, sub] = ANIM[o.anim.type] || ANIM.fade; const dur = Math.round((o.anim.dur || 0.5) * 1000);
      const set = `<p:set><p:cBhvr><p:cTn id="${id++}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${tgt(sp)}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`;
      let body = set;
      const anim = (attrName, from, to) => `<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="${id++}" dur="${dur}" fill="hold"/>${tgt(sp)}<p:attrNameLst><p:attrName>${attrName}</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val><p:strVal val="${from}"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="${to}"/></p:val></p:tav></p:tavLst></p:anim>`;
      if (o.anim.type === 'fade') body += `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${id++}" dur="${dur}"/>${tgt(sp)}</p:cBhvr></p:animEffect>`;
      else if (o.anim.type === 'wipe') body += `<p:animEffect transition="in" filter="wipe(down)"><p:cBhvr><p:cTn id="${id++}" dur="${dur}"/>${tgt(sp)}</p:cBhvr></p:animEffect>`;
      else if (o.anim.type === 'fly') body += anim('ppt_x', '#ppt_x', '#ppt_x') + anim('ppt_y', '1+#ppt_h/2', '#ppt_y');
      else if (o.anim.type === 'zoom') body += anim('ppt_w', '0', '#ppt_w') + anim('ppt_h', '0', '#ppt_h') + `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${id++}" dur="${dur}"/>${tgt(sp)}</p:cBhvr></p:animEffect>`;
      else if (o.anim.type === 'float') body += `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${id++}" dur="${dur}"/>${tgt(sp)}</p:cBhvr></p:animEffect>` + anim('ppt_y', '#ppt_y+.1', '#ppt_y');
      const cid = id++;
      return `<p:par><p:cTn id="${cid}" presetID="${preset}" presetClass="entr" presetSubtype="${sub}" fill="hold" grpId="0" nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${body}</p:childTnLst></p:cTn></p:par>`;
    };
    let seq = '';
    for (const g of groups) {
      const outerId = id++; let inner = ''; let t0 = 0; let blocks = []; let cur = [];
      g.forEach((o, i) => { const st = o.anim.start || 'click'; if (i > 0 && st === 'after') { blocks.push(cur); cur = []; } cur.push(o); });
      blocks.push(cur);
      for (const blk of blocks) {
        const bid = id++;
        const effects = blk.map((o, i) => effect(o, i === 0 && blocks.indexOf(blk) === 0 ? ((o.anim.start || 'click') === 'click' ? 'clickEffect' : (o.anim.start === 'after' ? 'afterEffect' : 'withEffect')) : i === 0 ? 'afterEffect' : 'withEffect', Math.round((o.anim.delay || 0) * 1000))).join('');
        inner += `<p:par><p:cTn id="${bid}" fill="hold"><p:stCondLst><p:cond delay="${t0}"/></p:stCondLst><p:childTnLst>${effects}</p:childTnLst></p:cTn></p:par>`;
        t0 += Math.round(Math.max(...blk.map(o => ((o.anim.dur || 0.5) + (o.anim.delay || 0)) * 1000)));
      }
      const first = g[0].anim.start || 'click';
      seq += `<p:par><p:cTn id="${outerId}" fill="hold"><p:stCondLst><p:cond delay="${first === 'click' ? 'indefinite' : '0'}"/>${first !== 'click' && seq === '' ? '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>' : ''}</p:stCondLst><p:childTnLst>${inner}</p:childTnLst></p:cTn></p:par>`;
    }
    const bld = items.filter(o => o.type !== 'image' && o.type !== 'table').map(o => `<p:bldP spid="${spIds[o.id]}" grpId="0"${o.type === 'shape' ? ' animBg="1"' : ''}/>`).join('');
    return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${seq}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>${bld ? `<p:bldLst>${bld}</p:bldLst>` : ''}</p:timing>`;
  }

  IO.writePPTX = async function (pres) {
    const zip = new JSZip();
    const th = pres.theme; const W = pres.size.w, H = pres.size.h;
    const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const rels = (list) => `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map((r, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${r[0]}" Target="${X(r[1])}"/>`).join('')}</Relationships>`;
    const ct = []; const media = new Set(); let imgNo = 0;
    const addMedia = (src) => { const m = /^data:image\/([a-z+]+);base64,(.*)$/.exec(src || ''); if (!m) return null; imgNo++; const ext = m[1] === 'jpeg' ? 'jpeg' : m[1] === 'svg+xml' ? 'svg' : m[1]; media.add(ext); zip.file(`ppt/media/image${imgNo}.${ext}`, m[2], { base64: true }); return `../media/image${imgNo}.${ext}`; };
    const hex = (c) => cssColorHex(c) || '000000';
    // ---- theme
    const themeXML = (name) => `${head}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${X(name)}"><a:themeElements><a:clrScheme name="${X(name)}"><a:dk1><a:srgbClr val="${hex(th.text)}"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="${hex(th.title)}"/></a:dk2><a:lt2><a:srgbClr val="${hex(th.bg.type === 'solid' ? th.bg.color : th.bg.c1 || '#EEEEEE')}"/></a:lt2>${th.accents.map((c, i) => `<a:accent${i + 1}><a:srgbClr val="${hex(c)}"/></a:accent${i + 1}>`).join('')}<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="${X(name)}"><a:majorFont><a:latin typeface="${X(th.major[0])}"/><a:ea typeface=""/><a:cs typeface="${X(th.major[1])}"/><a:font script="Arab" typeface="${X(th.major[1])}"/></a:majorFont><a:minorFont><a:latin typeface="${X(th.minor[0])}"/><a:ea typeface=""/><a:cs typeface="${X(th.minor[1])}"/><a:font script="Arab" typeface="${X(th.minor[1])}"/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="38100"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
    zip.file('ppt/theme/theme1.xml', themeXML('Noon ' + th.name)); ct.push(['/ppt/theme/theme1.xml', 'application/vnd.openxmlformats-officedocument.theme+xml']);
    const rtl = !!pres.rtl;
    const lvlP = (i, sz, bu) => `<a:lvl${i}pPr marL="${bu ? 228600 + (i - 1) * 457200 : 0}" indent="${bu ? -228600 : 0}" algn="${rtl ? 'r' : 'l'}" defTabSz="914400" rtl="${rtl ? 1 : 0}" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:lnSpc><a:spcPct val="90000"/></a:lnSpc><a:spcBef><a:spcPts val="${bu ? 1000 : 0}"/></a:spcBef>${bu ? '<a:buFont typeface="Arial"/><a:buChar char="•"/>' : '<a:buNone/>'}<a:defRPr sz="${sz}" kern="1200"><a:solidFill><a:schemeClr val="${bu === 'title' ? 'tx2' : 'tx1'}"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${i}pPr>`;
    // ---- master
    const decor = (th.decor || []).map((d, i) => { const o = { x: d.x * W, y: d.y * H, w: d.w * W, h: d.h * H }; return `<p:sp><p:nvSpPr><p:cNvPr id="${20 + i}" name="Decoration ${i + 1}"/><p:cNvSpPr/><p:nvPr userDrawn="1"/></p:nvSpPr><p:spPr>${xfrm(o)}<a:prstGeom prst="${d.shape === 'ellipse' ? 'ellipse' : 'rect'}"><a:avLst/></a:prstGeom>${colorXML(th, d.fill)}<a:ln><a:noFill/></a:ln></p:spPr></p:sp>`; }).join('');
    let masterBgRel = null; const masterRels = [];
    LAYOUT_ORDER.forEach((k, i) => masterRels.push(['slideLayout', `../slideLayouts/slideLayout${i + 1}.xml`]));
    masterRels.push(['theme', '../theme/theme1.xml']);
    if (th.bg.type === 'image') { const m = addMedia(th.bg.src); if (m) { masterRels.push(['image', m]); masterBgRel = 'rId' + masterRels.length; } }
    const phSp = (id, name, type, idx, o, extra = '') => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${X(name)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph${type ? ` type="${type}"` : ''}${idx != null ? ` idx="${idx}"` : ''}${extra}/></p:nvPr></p:nvSpPr><p:spPr>${o ? xfrm(o) : ''}</p:spPr>`;
    const hfPh = (id) => {
      const y = H * 0.92, h = H * 0.06;
      return `${phSp(id, 'Date Placeholder', 'dt', 10, { x: W * 0.05, y, w: W * 0.22, h }, ' sz="half"')}<p:txBody><a:bodyPr/><a:lstStyle><a:lvl1pPr algn="${rtl ? 'r' : 'l'}"><a:defRPr sz="1200"/></a:lvl1pPr></a:lstStyle><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`
        + `${phSp(id + 1, 'Footer Placeholder', 'ftr', 11, { x: W * 0.33, y, w: W * 0.34, h }, ' sz="quarter"')}<p:txBody><a:bodyPr/><a:lstStyle><a:lvl1pPr algn="ctr"><a:defRPr sz="1200"/></a:lvl1pPr></a:lstStyle><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`
        + `${phSp(id + 2, 'Slide Number Placeholder', 'sldNum', 12, { x: W * 0.73, y, w: W * 0.22, h }, ' sz="quarter"')}<p:txBody><a:bodyPr/><a:lstStyle><a:lvl1pPr algn="${rtl ? 'l' : 'r'}"><a:defRPr sz="1200"/></a:lvl1pPr></a:lstStyle><a:p><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="en-US"/><a:t>‹#›</a:t></a:fld><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`;
    };
    const titleBox = { x: W * 0.05, y: H * 0.04, w: W * 0.9, h: H * 0.16 }, bodyBox = { x: W * 0.05, y: H * 0.23, w: W * 0.9, h: H * 0.69 };
    const masterXML = `${head}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr>${bgFill(th.bg, masterBgRel) || '<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>'}<a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${decor}${phSp(2, 'Title Placeholder 1', 'title', null, titleBox)}<p:txBody><a:bodyPr vert="horz" lIns="91440" tIns="45720" rIns="91440" bIns="45720" rtlCol="0" anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>Click to edit Master title style</a:t></a:r></a:p></p:txBody></p:sp>${phSp(3, 'Text Placeholder 2', 'body', 1, bodyBox)}<p:txBody><a:bodyPr vert="horz" lIns="91440" tIns="45720" rIns="91440" bIns="45720" rtlCol="0"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr lvl="0"/><a:r><a:rPr lang="en-US"/><a:t>Click to edit Master text styles</a:t></a:r></a:p></p:txBody></p:sp>${hfPh(4)}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst>${LAYOUT_ORDER.map((k, i) => `<p:sldLayoutId id="${2147483649 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="${rtl ? 'r' : 'l'}" defTabSz="914400" rtl="${rtl ? 1 : 0}" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:lnSpc><a:spcPct val="90000"/></a:lnSpc><a:spcBef><a:spcPct val="0"/></a:spcBef><a:buNone/><a:defRPr sz="4000" kern="1200"><a:solidFill><a:schemeClr val="tx2"/></a:solidFill><a:latin typeface="+mj-lt"/><a:ea typeface="+mj-ea"/><a:cs typeface="+mj-cs"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle>${lvlP(1, 2400, true)}${lvlP(2, 2000, true)}${lvlP(3, 1800, true)}${lvlP(4, 1600, true)}${lvlP(5, 1600, true)}</p:bodyStyle><p:otherStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr>${lvlP(1, 1800, false)}</p:otherStyle></p:txStyles></p:sldMaster>`;
    zip.file('ppt/slideMasters/slideMaster1.xml', masterXML); zip.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', rels(masterRels));
    ct.push(['/ppt/slideMasters/slideMaster1.xml', 'application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml']);
    // ---- layouts
    LAYOUT_ORDER.forEach((k, i) => {
      const L = Pres.LAYOUTS[k]; let id = 2;
      const sps = L.ph.map(d => {
        const o = { x: d.x * W, y: d.y * H, w: d.w * W, h: d.h * H };
        const type = k === 'title' && d.ph === 'title' ? 'ctrTitle' : PH_TYPE[d.ph] || (d.ph === 'body' && k === 'section' ? 'body' : null);
        const idx = d.ph === 'title' ? null : (PH_IDX[k] || {})[d.ph];
        const al = d.align === 'center' ? 'ctr' : null;
        const lst = `<a:lstStyle><a:lvl1pPr${al ? ` algn="${al}"` : ''}${d.bullets ? '' : ' marL="0" indent="0"'}>${d.bullets ? '' : '<a:buNone/>'}<a:defRPr sz="${d.size * 100}"${d.bold ? ' b="1"' : ''}/></a:lvl1pPr></a:lstStyle>`;
        return `${phSp(id++, (d.ph === 'title' ? 'Title' : 'Content Placeholder') + ' ' + (id - 1), type, idx, o, d.ph === 'body' && k === 'section' ? '' : '')}<p:txBody><a:bodyPr anchor="${anchorOf(d.anchor)}"><a:normAutofit/></a:bodyPr>${lst}<a:p><a:r><a:rPr lang="en-US"/><a:t>${X(Pres.PH_PROMPT[d.ph] || 'Click to add text')}</a:t></a:r></a:p></p:txBody></p:sp>`;
      }).join('');
      const xml = `${head}<p:sldLayout ${NS} type="${LAYOUT_TYPE[k]}" preserve="1"><p:cSld name="${X(L.name)}"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${sps}${hfPh(id)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
      zip.file(`ppt/slideLayouts/slideLayout${i + 1}.xml`, xml); zip.file(`ppt/slideLayouts/_rels/slideLayout${i + 1}.xml.rels`, rels([['slideMaster', '../slideMasters/slideMaster1.xml']]));
      ct.push([`/ppt/slideLayouts/slideLayout${i + 1}.xml`, 'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml']);
    });
    // ---- slides
    const hasNotes = pres.slides.some(s => s.notes && s.notes.trim());
    pres.slides.forEach((s, si) => {
      const n = si + 1; const R = [['slideLayout', `../slideLayouts/slideLayout${Math.max(1, LAYOUT_ORDER.indexOf(s.layout) + 1)}.xml`]];
      let id = 2; const spIds = {}; let tree = '';
      for (const o of s.objs) {
        const myId = id++; spIds[o.id] = myId;
        if (o.type === 'image') {
          const m = addMedia(o.src); if (!m) continue; R.push(['image', m]);
          tree += `<p:pic><p:nvPicPr><p:cNvPr id="${myId}" name="Picture ${myId}"${o.alt ? ` descr="${X(o.alt)}"` : ''}/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId${R.length}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(o)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${o.line && o.line !== 'none' ? `<a:ln w="${emu(o.lineW || 2)}">${colorXML(th, o.line)}</a:ln>` : ''}</p:spPr></p:pic>`;
          continue;
        }
        if (o.type === 'table') { tree += tableXML(o, myId, th, pres); continue; }
        const ph = o.ph; const empty = Pres.isEmptyHTML(o.html);
        const type = ph === 'title' ? (s.layout === 'title' ? 'ctrTitle' : 'title') : ph === 'subtitle' ? 'subTitle' : null;
        const idx = ph && ph !== 'title' ? (PH_IDX[s.layout] || {})[ph] || 1 : null;
        const nv = ph ? `<p:nvSpPr><p:cNvPr id="${myId}" name="${ph === 'title' ? 'Title' : 'Content Placeholder'} ${myId}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph${type ? ` type="${type}"` : ''}${idx != null ? ` idx="${idx}"` : ''}/></p:nvPr></p:nvSpPr>` : `<p:nvSpPr><p:cNvPr id="${myId}" name="${o.type === 'shape' ? 'Shape' : 'TextBox'} ${myId}"/><p:cNvSpPr${o.type === 'text' ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr>`;
        const geom = o.type === 'shape' ? `<a:prstGeom prst="${PRESET[o.shape] || 'rect'}"><a:avLst/></a:prstGeom>${Pres.SHAPES[o.shape] && Pres.SHAPES[o.shape].line ? '<a:noFill/>' : colorXML(th, o.fill || 'accent1')}<a:ln w="${emu(o.lineW != null ? o.lineW : (Pres.SHAPES[o.shape] && Pres.SHAPES[o.shape].line ? 2.5 : 0))}">${(o.line && o.line !== 'none') || (Pres.SHAPES[o.shape] && Pres.SHAPES[o.shape].line) ? colorXML(th, o.line && o.line !== 'none' ? o.line : 'text') : '<a:noFill/>'}${o.dash ? '<a:prstDash val="dash"/>' : ''}${o.shape === 'arrowLine' ? '<a:tailEnd type="triangle"/>' : ''}</a:ln>` : ph ? '' : `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/>`;
        const tx = empty && ph ? '<a:p><a:endParaRPr lang="en-US"/></a:p>' : IO.parasXML(o.html, o, pres);
        const autofit = o.type === 'text' && !ph ? '<a:spAutoFit/>' : o.autoShrink ? `<a:normAutofit fontScale="${Math.round(o.autoShrink * 100000)}"/>` : ph ? '<a:normAutofit/>' : '';
        const defSz = !ph && o.defSize && o.defSize !== 18 ? `<a:lstStyle><a:lvl1pPr><a:defRPr sz="${o.defSize * 100}"/></a:lvl1pPr></a:lstStyle>` : '<a:lstStyle/>';
        const color = o.color ? `<a:lstStyle><a:lvl1pPr><a:defRPr${!ph && o.defSize ? ` sz="${o.defSize * 100}"` : ''}>${colorXML(th, o.color)}</a:defRPr></a:lvl1pPr></a:lstStyle>` : defSz;
        tree += `<p:sp>${nv}<p:spPr>${xfrm(o)}${geom}</p:spPr>${o.type === 'shape' ? `<p:style><a:lnRef idx="0"><a:schemeClr val="accent1"/></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></p:style>` : ''}<p:txBody><a:bodyPr${o.type !== 'shape' && !ph ? ' wrap="square"' : ''} rtlCol="0" anchor="${anchorOf(o.va || (o.type === 'shape' ? 'middle' : 'top'))}">${autofit}</a:bodyPr>${color}${tx}</p:txBody></p:sp>`;
      }
      // footer fields on the slide
      const hf = pres.hf || {};
      if ((hf.num || hf.date || hf.footer) && !(hf.notOnTitle && s.layout === 'title')) {
        const y = H * 0.92, h = H * 0.06;
        if (hf.date) tree += `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="Date Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="dt" sz="half" idx="10"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm({ x: W * 0.05, y, w: W * 0.22, h })}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>${X(hf.dateText || new Date().toLocaleDateString(rtl ? 'ar-IQ' : 'en-GB'))}</a:t></a:r></a:p></p:txBody></p:sp>`;
        if (hf.footer) tree += `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="Footer Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="ftr" sz="quarter" idx="11"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm({ x: W * 0.33, y, w: W * 0.34, h })}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r>${rPr({}, hf.footer)}<a:t>${X(hf.footer)}</a:t></a:r></a:p></p:txBody></p:sp>`;
        if (hf.num) tree += `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="Slide Number Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldNum" sz="quarter" idx="12"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm({ x: W * 0.73, y, w: W * 0.22, h })}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="en-US"/><a:t>${n}</a:t></a:fld><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`;
      }
      let bg = '';
      if (s.bg) { let rel = null; if (s.bg.type === 'image') { const m = addMedia(s.bg.src); if (m) { R.push(['image', m]); rel = 'rId' + R.length; } } const f = bgFill(s.bg, rel); if (f) bg = `<p:bg><p:bgPr>${f}<a:effectLst/></p:bgPr></p:bg>`; }
      const tr = s.transition && s.transition.type && s.transition.type !== 'none' && TRANS[s.transition.type] ? `<p:transition spd="${(s.transition.dur || 0.7) <= 0.5 ? 'fast' : (s.transition.dur || 0.7) >= 1.2 ? 'slow' : 'med'}"${s.transition.advAfter != null ? ` advTm="${Math.round(s.transition.advAfter * 1000)}"` : ''}>${TRANS[s.transition.type]}</p:transition>` : (s.transition && s.transition.advAfter != null ? `<p:transition advTm="${Math.round(s.transition.advAfter * 1000)}"/>` : '');
      if (hasNotes) R.push(['notesSlide', `../notesSlides/notesSlide${n}.xml`]);
      const xml = `${head}<p:sld ${NS}${s.hidden ? ' show="0"' : ''}><p:cSld>${bg}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${tree}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${tr}${timingXML(s, spIds)}</p:sld>`;
      zip.file(`ppt/slides/slide${n}.xml`, xml); zip.file(`ppt/slides/_rels/slide${n}.xml.rels`, rels(R));
      ct.push([`/ppt/slides/slide${n}.xml`, 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml']);
      if (hasNotes) {
        const notes = (s.notes || '').split('\n').map(l => `<a:p>${FW.isRTLText(l) ? '<a:pPr algn="r" rtl="1"/>' : ''}${l ? `<a:r>${rPr({}, l)}<a:t>${X(l)}</a:t></a:r>` : ''}<a:endParaRPr lang="en-US"/></a:p>`).join('');
        zip.file(`ppt/notesSlides/notesSlide${n}.xml`, `${head}<p:notes ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${notes || '<a:p><a:endParaRPr lang="en-US"/></a:p>'}</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`);
        zip.file(`ppt/notesSlides/_rels/notesSlide${n}.xml.rels`, rels([['notesMaster', '../notesMasters/notesMaster1.xml'], ['slide', `../slides/slide${n}.xml`]]));
        ct.push([`/ppt/notesSlides/notesSlide${n}.xml`, 'application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml']);
      }
    });
    if (hasNotes) {
      zip.file('ppt/theme/theme2.xml', themeXML('Notes')); ct.push(['/ppt/theme/theme2.xml', 'application/vnd.openxmlformats-officedocument.theme+xml']);
      const NW = 6858000, NH = 9144000;
      zip.file('ppt/notesMasters/notesMaster1.xml', `${head}<p:notesMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${Math.round(NW * 0.1)}" y="${Math.round(NH * 0.08)}"/><a:ext cx="${Math.round(NW * 0.8)}" cy="${Math.round(NW * 0.8 * H / W)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln w="12700"><a:solidFill><a:prstClr val="black"/></a:solidFill></a:ln></p:spPr></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" sz="quarter" idx="3"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${Math.round(NW * 0.1)}" y="${Math.round(NH * 0.48)}"/><a:ext cx="${Math.round(NW * 0.8)}" cy="${Math.round(NH * 0.4)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:notesStyle>${lvlP(1, 1200, false)}</p:notesStyle></p:notesMaster>`);
      zip.file('ppt/notesMasters/_rels/notesMaster1.xml.rels', rels([['theme', '../theme/theme2.xml']]));
      ct.push(['/ppt/notesMasters/notesMaster1.xml', 'application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml']);
    }
    // ---- presentation
    const N = pres.slides.length;
    const presRels = [['slideMaster', 'slideMasters/slideMaster1.xml']];
    pres.slides.forEach((s, i) => presRels.push(['slide', `slides/slide${i + 1}.xml`]));
    if (hasNotes) presRels.push(['notesMaster', 'notesMasters/notesMaster1.xml']);
    presRels.push(['presProps', 'presProps.xml'], ['viewProps', 'viewProps.xml'], ['theme', 'theme/theme1.xml'], ['tableStyles', 'tableStyles.xml']);
    const defTx = Array.from({ length: 5 }, (_, i) => `<a:lvl${i + 1}pPr marL="${i * 457200}" algn="${rtl ? 'r' : 'l'}" defTabSz="914400" rtl="${rtl ? 1 : 0}" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:defRPr sz="1800" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${i + 1}pPr>`).join('');
    zip.file('ppt/presentation.xml', `${head}<p:presentation ${NS} saveSubsetFonts="1"${rtl ? ' rtl="1"' : ''}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${hasNotes ? `<p:notesMasterIdLst><p:notesMasterId r:id="rId${N + 2}"/></p:notesMasterIdLst>` : ''}<p:sldIdLst>${pres.slides.map((s, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${emu(W)}" cy="${emu(H)}"${pres.size.key === 'standard' ? ' type="screen4x3"' : ''}/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr>${defTx}</p:defaultTextStyle></p:presentation>`);
    zip.file('ppt/_rels/presentation.xml.rels', rels(presRels));
    zip.file('ppt/presProps.xml', `${head}<p:presentationPr ${NS}>${pres.loop ? '<p:showPr loop="1" showNarration="1"><p:present/><p:sldAll/><p:penClr><a:prstClr val="red"/></p:penClr></p:showPr>' : ''}</p:presentationPr>`);
    zip.file('ppt/viewProps.xml', `${head}<p:viewPr ${NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>`);
    zip.file('ppt/tableStyles.xml', `${head}<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`);
    ct.push(['/ppt/presentation.xml', 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml'], ['/ppt/presProps.xml', 'application/vnd.openxmlformats-officedocument.presentationml.presProps+xml'], ['/ppt/viewProps.xml', 'application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml'], ['/ppt/tableStyles.xml', 'application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml']);
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    zip.file('docProps/core.xml', `${head}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(pres.props.title || '')}</dc:title><dc:creator>${X(pres.props.author || FW.settings.userName || '')}</dc:creator><cp:lastModifiedBy>${X(FW.settings.userName || '')}</cp:lastModifiedBy><cp:revision>1</cp:revision><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
    zip.file('docProps/app.xml', `${head}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><TotalTime>0</TotalTime><Application>Noon Slides</Application><PresentationFormat>${pres.size.key === 'standard' ? 'On-screen Show (4:3)' : 'Widescreen'}</PresentationFormat><Slides>${N}</Slides><AppVersion>14.0000</AppVersion></Properties>`);
    ct.push(['/docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml'], ['/docProps/app.xml', 'application/vnd.openxmlformats-officedocument.extended-properties+xml']);
    zip.file('_rels/.rels', rels([['officeDocument', 'ppt/presentation.xml']]).replace('</Relationships>', '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>'));
    zip.file('[Content_Types].xml', `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${Array.from(media).map(e => `<Default Extension="${e}" ContentType="image/${e === 'svg' ? 'svg+xml' : e}"/>`).join('')}${ct.map(([p, c]) => `<Override PartName="${p}" ContentType="${c}"/>`).join('')}</Types>`);
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  };
  function tableXML(o, id, th, pres) {
    const d = document.createElement('div'); d.innerHTML = o.html; const t = d.querySelector('table'); if (!t) return '';
    const rows = Array.from(t.rows); const ncol = Math.max(...rows.map(r => r.cells.length));
    const colW = Math.floor(o.w / ncol), rowH = Math.floor(o.h / rows.length);
    const tc = (td) => {
      const bg = cssColorHex(td.style.backgroundColor || td.getAttribute('bgcolor') || '');
      const fake = { ph: null, align: td.style.textAlign || null };
      const html = td.innerHTML.includes('<p') ? td.innerHTML : `<p${td.getAttribute('dir') ? ` dir="${td.getAttribute('dir')}"` : ''} style="${td.style.cssText.replace(/background[^;]*;?/g, '')}">${td.innerHTML}</p>`;
      const b = cssColorHex(td.style.borderColor) || 'FFFFFF';
      const ln = (n) => `<a:${n} w="12700"><a:solidFill><a:srgbClr val="${b}"/></a:solidFill></a:${n}>`;
      return `<a:tc${td.colSpan > 1 ? ` gridSpan="${td.colSpan}"` : ''}><a:txBody><a:bodyPr/><a:lstStyle/>${IO.parasXML(html, fake, pres)}</a:txBody><a:tcPr anchor="ctr">${ln('lnL')}${ln('lnR')}${ln('lnT')}${ln('lnB')}${bg ? `<a:solidFill><a:srgbClr val="${bg}"/></a:solidFill>` : '<a:noFill/>'}</a:tcPr></a:tc>`;
    };
    return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Table ${id}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>${xfrm(o, 'p:xfrm')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"${pres.rtl || t.getAttribute('dir') === 'rtl' ? ' rtl="1"' : ''}/><a:tblGrid>${Array.from({ length: ncol }, () => `<a:gridCol w="${emu(colW)}"/>`).join('')}</a:tblGrid>${rows.map(r => `<a:tr h="${emu(rowH)}">${Array.from(r.cells).map(tc).join('')}${Array.from({ length: ncol - Array.from(r.cells).reduce((n, c) => n + c.colSpan, 0) }, () => '<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></a:txBody><a:tcPr/></a:tc>').join('')}</a:tr>`).join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  }

  // ================================================================ read .pptx
  IO.readPPTX = async function (data) {
    const zip = await JSZip.loadAsync(data);
    const read = async (p) => { const f = zip.file(p.replace(/^\//, '')); return f ? await f.async('string') : null; };
    const readB64 = async (p) => { const f = zip.file(p.replace(/^\//, '')); return f ? await f.async('base64') : null; };
    const relsOf = async (p) => {
      const dir = p.slice(0, p.lastIndexOf('/') + 1), base = p.slice(p.lastIndexOf('/') + 1);
      const x = await read(dir + '_rels/' + base + '.rels'); const out = {};
      if (!x) return out;
      for (const r of desc(FW.parseXML(x), 'Relationship')) { let t = attr(r, 'Target'); if (attr(r, 'TargetMode') === 'External') continue; if (t.startsWith('/')) t = t.slice(1); else { const st = []; for (const s of (dir + t).split('/')) { if (s === '..') st.pop(); else if (s !== '.') st.push(s); } t = st.join('/'); } out[attr(r, 'Id')] = { target: t, type: attr(r, 'Type').split('/').pop() }; }
      return out;
    };
    const presPath = 'ppt/presentation.xml';
    const px0 = FW.parseXML(await read(presPath)); const pRels = await relsOf(presPath);
    const sz = desc1(px0, 'sldSz'); const W = px(attr(sz, 'cx') || 12192000), H = px(attr(sz, 'cy') || 6858000);
    const pres = Pres.blank(Math.abs(W / H - 4 / 3) < 0.05 ? 'standard' : 'wide');
    pres.size = { w: W, h: H, key: Math.abs(W / H - 4 / 3) < 0.05 ? 'standard' : 'wide', label: '' };
    if (attr(px0.documentElement, 'rtl') === '1') pres.rtl = true;
    // theme
    const themeRel = Object.values(pRels).find(r => r.type === 'theme');
    const scheme = {}; const fonts = { major: ['Calibri Light', 'Arial'], minor: ['Calibri', 'Arial'] };
    if (themeRel) {
      const tx = FW.parseXML(await read(themeRel.target));
      const cs = desc1(tx, 'clrScheme');
      if (cs) for (const c of kids(cs)) { const v = c.firstElementChild; if (v) scheme[c.localName] = (attr(v, 'val') && v.localName === 'srgbClr' ? attr(v, 'val') : attr(v, 'lastClr')) || '000000'; }
      const fs = desc1(tx, 'fontScheme');
      if (fs) for (const k of ['major', 'minor']) { const f = desc1(fs, k + 'Font'); if (!f) continue; const lat = attr(kid(f, 'latin'), 'typeface'); const arab = kids(f, 'font').find(x => attr(x, 'script') === 'Arab'); const csF = attr(kid(f, 'cs'), 'typeface'); fonts[k] = [lat || fonts[k][0], (arab && attr(arab, 'typeface')) || csF || fonts[k][1]]; }
    }
    const clrMap = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
    const resolveColor = (el) => {
      if (!el) return null;
      const c = el.localName === 'solidFill' ? el.firstElementChild : el; if (!c) return null;
      let hex = null;
      if (c.localName === 'srgbClr') hex = attr(c, 'val');
      else if (c.localName === 'schemeClr') { let k = attr(c, 'val'); k = clrMap[k] || k; if (k === 'phClr') return null; hex = scheme[k] || null; }
      else if (c.localName === 'sysClr') hex = attr(c, 'lastClr') || (attr(c, 'val') === 'window' ? 'FFFFFF' : '000000');
      else if (c.localName === 'prstClr') hex = { black: '000000', white: 'FFFFFF', red: 'FF0000', blue: '0000FF', green: '008000' }[attr(c, 'val')] || '000000';
      if (!hex) return null;
      // lumMod / lumOff / tint / shade
      let [r, g, b] = [0, 2, 4].map(i => parseInt(hex.substr(i, 2), 16));
      for (const m of kids(c)) {
        const v = +attr(m, 'val') / 100000;
        if (m.localName === 'lumMod') { r *= v; g *= v; b *= v; }
        else if (m.localName === 'lumOff') { r += 255 * v; g += 255 * v; b += 255 * v; }
        else if (m.localName === 'tint') { r += (255 - r) * (1 - v); g += (255 - g) * (1 - v); b += (255 - b) * (1 - v); }
        else if (m.localName === 'shade') { r *= v; g *= v; b *= v; }
      }
      return '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('').toUpperCase();
    };
    pres.theme = { name: 'Imported', bg: { type: 'solid', color: '#' + (scheme.lt1 || 'FFFFFF') }, title: '#' + (scheme.dk2 || scheme.dk1 || '000000'), text: '#' + (scheme.dk1 || '000000'), accents: [1, 2, 3, 4, 5, 6].map(i => '#' + (scheme['accent' + i] || '4472C4')), major: fonts.major, minor: fonts.minor, decor: [] };
    pres.themeKey = null;
    const fontRef = (tf, isMajor) => { if (!tf) return null; if (tf === '+mj-lt' || tf === '+mj-cs') return fonts.major[0]; if (tf === '+mn-lt' || tf === '+mn-cs') return fonts.minor[0]; return tf; };
    const bgOf = async (cSld, relsMap) => {
      const bg = kid(cSld, 'bg'); if (!bg) return null;
      const pr = kid(bg, 'bgPr'); const ref = kid(bg, 'bgRef');
      if (pr) {
        const sf = kid(pr, 'solidFill'); if (sf) return { type: 'solid', color: resolveColor(sf) || '#FFFFFF' };
        const gf = kid(pr, 'gradFill'); if (gf) { const gs = desc(gf, 'gs'); const lin = desc1(gf, 'lin'); return { type: 'grad', c1: resolveColor(gs[0] && gs[0].firstElementChild) || '#FFFFFF', c2: resolveColor(gs[gs.length - 1] && gs[gs.length - 1].firstElementChild) || '#FFFFFF', angle: lin ? (+attr(lin, 'ang') / 60000 + 90) % 360 : 180 }; }
        const bf = kid(pr, 'blipFill'); if (bf) { const bl = desc1(bf, 'blip'); const r = bl && relsMap[attr(bl, 'embed')]; if (r) { const b64 = await readB64(r.target); if (b64) return { type: 'image', src: `data:image/${mime(r.target)};base64,${b64}` }; } }
      }
      if (ref) { const c = resolveColor(ref.firstElementChild); if (c) return { type: 'solid', color: c }; }
      return null;
    };
    const mime = (p) => { const e = p.split('.').pop().toLowerCase(); return e === 'jpg' ? 'jpeg' : e === 'svg' ? 'svg+xml' : e === 'emf' || e === 'wmf' ? 'png' : e; };
    // masters and layouts are parsed once
    const cache = new Map();
    const loadPart = async (path) => { if (cache.has(path)) return cache.get(path); const x = await read(path); const v = x ? { xml: FW.parseXML(x), rels: await relsOf(path), path } : null; cache.set(path, v); return v; };
    const phKey = (sp) => { const ph = desc1(kid(sp, 'nvSpPr') || kid(sp, 'nvPicPr') || sp, 'ph'); if (!ph) return null; let type = attr(ph, 'type') || 'body'; if (type === 'ctrTitle') type = 'title'; return { type, idx: attr(ph, 'idx') }; };
    const findPh = (part, key) => {
      if (!part || !key) return null;
      const sps = desc(part.xml, 'sp');
      return sps.find(sp => { const k = phKey(sp); return k && key.idx != null && k.idx === key.idx; }) || sps.find(sp => { const k = phKey(sp); return k && k.type === key.type; }) || (key.type === 'subTitle' || key.type === 'obj' ? sps.find(sp => { const k = phKey(sp); return k && k.type === 'body'; }) : null);
    };
    const xfrmOf = (sp) => { const x = desc1(kid(sp, 'spPr') || sp, 'xfrm'); if (!x) return null; const off = kid(x, 'off'), ext = kid(x, 'ext'); if (!off || !ext) return null; return { x: px(attr(off, 'x')), y: px(attr(off, 'y')), w: px(attr(ext, 'cx')), h: px(attr(ext, 'cy')), rot: +(attr(x, 'rot') || 0) / 60000, flipH: attr(x, 'flipH') === '1' }; };
    const lvlStyle = (lst, lvl) => { if (!lst) return null; return kid(lst, `lvl${lvl + 1}pPr`); };
    const masterTx = (master, kind) => { const ts = desc1(master.xml, 'txStyles'); if (!ts) return null; return kid(ts, kind === 'title' ? 'titleStyle' : kind === 'body' ? 'bodyStyle' : 'otherStyle'); };
    function defaults(chain, lvl, kind) {
      // chain: [slideSp, layoutSp, masterSp] lstStyles then master txStyles
      const out = {};
      const apply = (pPr) => { if (!pPr) return; const r = kid(pPr, 'defRPr'); if (r) { if (attr(r, 'sz') && out.sz == null) out.sz = +attr(r, 'sz') / 100; if (attr(r, 'b') != null && out.b == null) out.b = attr(r, 'b') === '1'; const f = kid(r, 'solidFill'); if (f && !out.color) out.color = resolveColor(f); const lat = kid(r, 'latin'); if (lat && !out.font) out.font = fontRef(attr(lat, 'typeface')); } if (attr(pPr, 'algn') && !out.algn) out.algn = attr(pPr, 'algn'); if (attr(pPr, 'rtl') != null && out.rtl == null) out.rtl = attr(pPr, 'rtl') === '1'; if (out.bullet == null) { if (kid(pPr, 'buNone')) out.bullet = 'none'; else if (kid(pPr, 'buChar')) out.bullet = 'char'; else if (kid(pPr, 'buAutoNum')) out.bullet = 'num'; } };
      for (const sp of chain) { if (!sp) continue; const tb = kid(sp, 'txBody'); apply(lvlStyle(tb && kid(tb, 'lstStyle'), lvl)); }
      apply(lvlStyle(chain.master ? masterTx(chain.master, kind) : null, lvl));
      return out;
    }
    const textHTML = (txBody, chain, kind, scale) => {
      if (!txBody) return '';
      const out = [];
      for (const p of kids(txBody, 'p')) {
        const pPr = kid(p, 'pPr'); const lvl = +(attr(pPr, 'lvl') || 0);
        const D = defaults(chain, lvl, kind);
        const algn = attr(pPr, 'algn') || D.algn; const rtl = attr(pPr, 'rtl') != null ? attr(pPr, 'rtl') === '1' : D.rtl;
        let bullet = pPr ? (kid(pPr, 'buNone') ? 'none' : kid(pPr, 'buChar') ? 'char' : kid(pPr, 'buAutoNum') ? 'num' : null) : null; if (!bullet) bullet = D.bullet || 'none';
        const lnPct = pPr && desc1(pPr, 'lnSpc') && desc1(desc1(pPr, 'lnSpc'), 'spcPct');
        const cls = kind === 'body' ? (bullet === 'none' ? 'nb' : bullet === 'num' ? 'nl' : '') : (bullet === 'char' ? 'bl' : bullet === 'num' ? 'nl' : '');
        let inner = '';
        for (const r of kids(p)) {
          if (r.localName === 'br') { inner += '<br>'; continue; }
          if (r.localName !== 'r' && r.localName !== 'fld') continue;
          const rp = kid(r, 'rPr'); const tEl = kid(r, 't'); let text = tEl ? tEl.textContent : '';
          if (r.localName === 'fld' && attr(r, 'type') === 'slidenum') { inner += '<span class="fld-num">#</span>'; continue; }
          const css = [];
          const szv = attr(rp, 'sz'); if (szv) css.push(`font-size:${+szv / 100 * scale}pt`);
          if (attr(rp, 'b') === '1') css.push('font-weight:bold'); else if (attr(rp, 'b') === '0' && D.b) css.push('font-weight:normal');
          if (attr(rp, 'i') === '1') css.push('font-style:italic');
          const deco = []; if (attr(rp, 'u') && attr(rp, 'u') !== 'none') deco.push('underline'); if (attr(rp, 'strike') && attr(rp, 'strike') !== 'noStrike') deco.push('line-through'); if (deco.length) css.push('text-decoration:' + deco.join(' '));
          const f = rp && kid(rp, 'solidFill'); const col = f && resolveColor(f); if (col) css.push('color:' + col);
          const lat = rp && (kid(rp, FW.hasArabic(text) ? 'cs' : 'latin') || kid(rp, 'latin')); const tf = lat && fontRef(attr(lat, 'typeface')); if (tf) css.push(`font-family:'${tf.replace(/'/g, '')}'`);
          const bl = attr(rp, 'baseline'); if (bl) css.push(`vertical-align:${+bl > 0 ? 'super' : 'sub'};font-size:smaller`);
          if (attr(rp, 'cap') === 'all') text = text.toUpperCase();
          inner += css.length ? `<span style="${css.join(';')}">${esc(text)}</span>` : esc(text);
        }
        const pcss = []; if (algn) pcss.push('text-align:' + ({ l: 'left', ctr: 'center', r: 'right', just: 'justify', dist: 'justify' }[algn] || 'left'));
        if (lnPct) pcss.push(`line-height:${+attr(lnPct, 'val') / 100000 * 1.2}`);
        if (D.sz && kind !== 'title' && lvl > 0) pcss.push(`font-size:${D.sz * scale}pt`);
        out.push(`<p${cls ? ` class="${cls}"` : ''}${lvl ? ` data-lvl="${lvl}"` : ''}${rtl ? ' dir="rtl"' : ''}${pcss.length ? ` style="${pcss.join(';')}"` : ''}>${inner || '<br>'}</p>`);
      }
      return out.join('');
    };
    const sldIds = desc(px0, 'sldId');
    for (const sid of sldIds) {
      const rel = pRels[sid.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sid.getAttribute('r:id')]; if (!rel) continue;
      const sPart = await loadPart(rel.target); if (!sPart) continue;
      const layRel = Object.values(sPart.rels).find(r => r.type === 'slideLayout');
      const layout = layRel ? await loadPart(layRel.target) : null;
      const mRel = layout && Object.values(layout.rels).find(r => r.type === 'slideMaster');
      const master = mRel ? await loadPart(mRel.target) : null;
      const layType = layout ? attr(layout.xml.documentElement, 'type') : null;
      const lay = { title: 'title', obj: 'titleContent', tx: 'titleContent', secHead: 'section', twoObj: 'twoContent', twoTxTwoObj: 'comparison', titleOnly: 'titleOnly', blank: 'blank' }[layType] || 'titleContent';
      const s = { id: Pres.uid(), layout: lay, bg: null, hidden: attr(sPart.xml.documentElement, 'show') === '0', transition: { type: 'none', dur: 0.7, advAfter: null }, notes: '', objs: [] };
      const cSld = desc1(sPart.xml, 'cSld');
      s.bg = (await bgOf(cSld, sPart.rels)) || (layout && await bgOf(desc1(layout.xml, 'cSld'), layout.rels)) || null;
      if (!pres._masterBgDone && master) { const mb = await bgOf(desc1(master.xml, 'cSld'), master.rels); if (mb) pres.theme.bg = mb; pres._masterBgDone = true; }
      // decorations drawn on the master and layout (non-placeholder shapes) become part of the theme for the first master
      if (!pres._decorDone && master) { pres._masterObjs = []; for (const part of [master]) for (const el of kids(desc1(part.xml, 'spTree'))) { if (phKey(el)) continue; const o = await shapeToObj(el, part, [], true); if (o) pres._masterObjs.push(...[].concat(o)); } pres._decorDone = true; }
      const tree = desc1(cSld, 'spTree');
      for (const el of kids(tree)) { const o = await shapeToObj(el, sPart, [layout, master]); if (o) s.objs.push(...[].concat(o)); }
      // transitions
      const tr = desc1(sPart.xml.documentElement, 'transition');
      if (tr) { const k = kids(tr)[0]; const name = k ? k.localName : null; const map = { fade: 'fade', push: 'push', wipe: 'wipe', split: 'split', cover: 'cover', pull: 'cover', zoom: 'zoom', dissolve: 'dissolve', circle: 'circle', randomBar: 'randomBar', blinds: 'blinds', cut: 'none' }; s.transition = { type: map[name] || (name ? 'fade' : 'none'), dur: attr(tr, 'spd') === 'fast' ? 0.5 : attr(tr, 'spd') === 'slow' ? 1.2 : 0.8, advAfter: attr(tr, 'advTm') ? +attr(tr, 'advTm') / 1000 : null }; }
      // entrance animations (simplified)
      const timing = desc1(sPart.xml.documentElement, 'timing');
      if (timing) {
        let order = 0;
        for (const ctn of desc(timing, 'cTn').filter(c => attr(c, 'presetClass') === 'entr')) {
          const sp = desc1(ctn, 'spTgt'); if (!sp) continue; const o = s.objs.find(x => x._spid === attr(sp, 'spid')); if (!o || o.anim) continue;
          const pid = +attr(ctn, 'presetID'); const type = { 1: 'appear', 10: 'fade', 2: 'fly', 22: 'wipe', 53: 'zoom', 42: 'float' }[pid] || 'fade';
          const nt = attr(ctn, 'nodeType'); o.anim = { type, start: nt === 'withEffect' ? 'with' : nt === 'afterEffect' ? 'after' : 'click', dur: 0.5, delay: 0, order: order++ };
        }
      }
      // notes
      const nRel = Object.values(sPart.rels).find(r => r.type === 'notesSlide');
      if (nRel) { const nx = await read(nRel.target); if (nx) { const nd = FW.parseXML(nx); const body = desc(nd, 'sp').find(sp => { const k = phKey(sp); return k && k.type === 'body'; }); if (body) s.notes = kids(kid(body, 'txBody'), 'p').map(p => desc(p, 't').map(x => x.textContent).join('')).join('\n').trim(); } }
      s.objs.forEach(o => delete o._spid);
      pres.slides.push(s);
    }
    if (pres._masterObjs && pres._masterObjs.length) {
      // keep master graphics as theme decorations (rectangles / ellipses) or per-slide pictures
      pres.theme.decor = pres._masterObjs.filter(o => o.type === 'shape' && (o.shape === 'rect' || o.shape === 'ellipse') && Pres.isEmptyHTML(o.html)).map(o => ({ shape: o.shape, x: o.x / W, y: o.y / H, w: o.w / W, h: o.h / H, fill: o.fill && o.fill !== 'none' ? o.fill : '#DDDDDD' }));
      const pics = pres._masterObjs.filter(o => o.type === 'image');
      if (pics.length) for (const s of pres.slides) s.objs.unshift(...pics.map(p => ({ ...p, id: Pres.uid(), locked: true })));
    }
    delete pres._masterObjs; delete pres._masterBgDone; delete pres._decorDone;
    const core = await read('docProps/core.xml');
    if (core) { const c = FW.parseXML(core); const t = desc1(c, 'title'), a = desc1(c, 'creator'); pres.props = { title: t ? t.textContent : '', author: a ? a.textContent : '' }; }
    if (!pres.slides.length) pres.slides.push(Pres.newSlide(pres, 'title'));
    return pres;

    async function shapeToObj(el, part, parents, isMaster, groupT) {
      const name = el.localName;
      const T = groupT || ((g) => g);
      if (name === 'grpSp') {
        const gx = desc1(kid(el, 'grpSpPr'), 'xfrm'); let gt = T;
        if (gx) { const off = kid(gx, 'off'), ext = kid(gx, 'ext'), cho = kid(gx, 'chOff'), che = kid(gx, 'chExt'); if (off && ext && cho && che) { const sx = (+attr(ext, 'cx') || 1) / (+attr(che, 'cx') || 1), sy = (+attr(ext, 'cy') || 1) / (+attr(che, 'cy') || 1); const ox = +attr(off, 'x'), oy = +attr(off, 'y'), cx = +attr(cho, 'x'), cy = +attr(cho, 'y'); gt = (g) => T({ ...g, x: px(ox + (g.x * EMU - cx) * sx), y: px(oy + (g.y * EMU - cy) * sy), w: Math.round(g.w * sx), h: Math.round(g.h * sy) }); } }
        const out = []; for (const c of kids(el)) { const o = await shapeToObj(c, part, parents, isMaster, gt); if (o) out.push(...[].concat(o)); } return out;
      }
      const nv = desc1(el, 'cNvPr'); const spid = nv ? attr(nv, 'id') : null;
      if (name === 'pic') {
        const bl = desc1(el, 'blip'); const r = bl && part.rels[attr(bl, 'embed')]; if (!r) return null;
        const b64 = await readB64(r.target); if (!b64) return null;
        const g = xfrmOf(el); if (!g) return null;
        if (/\.(emf|wmf)$/i.test(r.target)) return null;
        return { id: Pres.uid(), _spid: spid, type: 'image', ...T(g), src: `data:image/${mime(r.target)};base64,${b64}`, alt: nv ? attr(nv, 'descr') || '' : '' };
      }
      if (name === 'graphicFrame') {
        const tbl = desc1(el, 'tbl'); if (!tbl) return null;
        const gx = kid(el, 'xfrm'); const off = kid(gx, 'off'), ext = kid(gx, 'ext');
        const g = { x: px(attr(off, 'x')), y: px(attr(off, 'y')), w: px(attr(ext, 'cx')), h: px(attr(ext, 'cy')) };
        const rtlT = attr(kid(tbl, 'tblPr'), 'rtl') === '1';
        let html = `<table${rtlT ? ' dir="rtl"' : ''}>`;
        kids(tbl, 'tr').forEach((tr, ri) => {
          html += '<tr>';
          for (const tc of kids(tr, 'tc')) {
            if (attr(tc, 'hMerge') === '1' || attr(tc, 'vMerge') === '1') continue;
            const pr = kid(tc, 'tcPr'); const f = pr && kid(pr, 'solidFill'); let bg = f ? resolveColor(f) : null;
            const styled = !(pr && kid(pr, 'noFill')); if (!bg && styled) bg = ri === 0 ? pres.theme.accents[0] : ri % 2 ? '#CFD8E6' : '#E9EEF3';
            const txt = textHTML(kid(tc, 'txBody'), Object.assign([], { master: null }), 'other', 1).replace(/^<p([^>]*)>|<\/p>$/g, '');
            html += `<td${attr(tc, 'gridSpan') ? ` colspan="${attr(tc, 'gridSpan')}"` : ''} style="${bg ? 'background:' + bg + ';' : ''}${ri === 0 && !f ? 'color:#fff;font-weight:bold;' : ''}">${txt}</td>`;
          }
          html += '</tr>';
        });
        return { id: Pres.uid(), _spid: spid, type: 'table', ...T(g), html: html + '</table>', defSize: 18 };
      }
      if (name !== 'sp' && name !== 'cxnSp') return null;
      const key = phKey(el);
      if (isMaster && key) return null;
      if (key && ['dt', 'ftr', 'sldNum', 'hdr'].includes(key.type)) { if (key.type === 'sldNum') pres.hf.num = true; if (key.type === 'ftr') { const tx = desc(el, 't').map(x => x.textContent).join(''); if (tx) pres.hf.footer = tx; } if (key.type === 'dt') pres.hf.date = true; return null; }
      const layoutSp = key ? findPh(parents[0], key) : null, masterSp = key ? findPh(parents[1], key) || findPh(parents[1], { type: key.type === 'title' ? 'title' : 'body' }) : null;
      let g = xfrmOf(el) || (layoutSp && xfrmOf(layoutSp)) || (masterSp && xfrmOf(masterSp));
      if (!g) return null;
      g = T(g);
      const spPr = kid(el, 'spPr');
      const geom = spPr && kid(spPr, 'prstGeom'); let prst = geom ? attr(geom, 'prst') : null;
      if (name === 'cxnSp' && !prst) prst = 'line';
      const fillEl = spPr && (kid(spPr, 'solidFill') || kid(spPr, 'noFill') || kid(spPr, 'gradFill'));
      let fill = fillEl ? (fillEl.localName === 'noFill' ? 'none' : fillEl.localName === 'gradFill' ? resolveColor(desc1(fillEl, 'gs') && desc1(fillEl, 'gs').firstElementChild) : resolveColor(fillEl)) : null;
      const styleEl = kid(el, 'style');
      if (fill == null && styleEl && kid(styleEl, 'fillRef') && attr(kid(styleEl, 'fillRef'), 'idx') !== '0') fill = resolveColor(kid(styleEl, 'fillRef').firstElementChild);
      const lnEl = spPr && kid(spPr, 'ln');
      let line = lnEl ? (kid(lnEl, 'noFill') ? 'none' : resolveColor(kid(lnEl, 'solidFill'))) : null;
      if (line == null && styleEl && kid(styleEl, 'lnRef') && attr(kid(styleEl, 'lnRef'), 'idx') !== '0') line = resolveColor(kid(styleEl, 'lnRef').firstElementChild);
      const lineW = lnEl && attr(lnEl, 'w') ? +attr(lnEl, 'w') / 12700 * 1.333 : null;
      const txBody = kid(el, 'txBody');
      const kind = key ? (key.type === 'title' ? 'title' : 'body') : 'other';
      const bodyPr = txBody && kid(txBody, 'bodyPr');
      const nAuto = bodyPr && kid(bodyPr, 'normAutofit'); const scale = nAuto && attr(nAuto, 'fontScale') ? +attr(nAuto, 'fontScale') / 100000 : 1;
      const chain = Object.assign([el, layoutSp, masterSp], { master: parents[1] });
      const D0 = defaults(chain, 0, kind);
      let html = textHTML(txBody, chain, kind, scale);
      const anchor = (bodyPr && attr(bodyPr, 'anchor')) || (layoutSp && attr(desc1(layoutSp, 'bodyPr'), 'anchor')) || (masterSp && attr(desc1(masterSp, 'bodyPr'), 'anchor')) || (key && key.type === 'title' ? 'ctr' : 't');
      const va = { t: 'top', ctr: 'middle', b: 'bottom' }[anchor] || 'top';
      const isShape = !key && prst && !(prst === 'rect' && (fill == null || fill === 'none') && (line == null || line === 'none'));
      const o = { id: Pres.uid(), _spid: spid, type: isShape ? 'shape' : 'text', ...g, html, va, defSize: Math.round((D0.sz || (kind === 'title' ? 44 : kind === 'body' ? 24 : 18)) * scale * 10) / 10 };
      if (key) {
        o.ph = key.type === 'title' ? 'title' : key.type === 'subTitle' ? 'subtitle' : 'body';
        if (o.ph === 'body') { const used = new Set(); o.bullets = D0.bullet !== 'none'; void used; }
        if (D0.color) o.color = D0.color;
        if (D0.algn) o.align = { l: 'left', ctr: 'center', r: 'right', just: 'justify' }[D0.algn];
        if (D0.b) o.bold = true;
        if (D0.font) o.font = D0.font;
      } else {
        if (D0.color) o.color = D0.color;
        if (fill === null && styleEl) { const fr = kid(styleEl, 'fontRef'); const fc = fr && resolveColor(fr.firstElementChild); if (fc && !o.color) o.color = fc; }
      }
      if (isShape) { o.shape = Object.keys(PRESET).find(k => PRESET[k] === prst) || 'rect'; if (prst === 'line' && lnEl && kid(lnEl, 'tailEnd')) o.shape = 'arrowLine'; o.fill = fill == null ? 'accent1' : fill; o.line = line == null ? 'none' : line; if (lineW) o.lineW = lineW; }
      else if (!key && (fill && fill !== 'none')) { o.type = 'shape'; o.shape = 'rect'; o.fill = fill; o.line = line || 'none'; }
      if (o.ph && Pres.isEmptyHTML(html)) o.html = '';
      return o;
    }
  };

  // ================================================================ PowerPoint 97-2003 (.ppt): slide text
  IO.readPPT = function (data) {
    const cfb = CFB.read(data, { type: 'array' });
    const ent = CFB.find(cfb, 'PowerPoint Document');
    if (!ent) throw new Error('This is not a PowerPoint presentation.');
    const b = ent.content instanceof Uint8Array ? ent.content : new Uint8Array(ent.content);
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const pres = Pres.blank('standard');
    let cur = null; let textType = null;
    const slidesText = [];
    // walk all records; SlideListWithText (0x0FF0) holds SlidePersistAtom (0x03F3) + TextHeaderAtom (0x0F9F) + text atoms
    const walk = (start, end, inSLWT) => {
      let p = start;
      while (p + 8 <= end) {
        const verInst = dv.getUint16(p, true), type = dv.getUint16(p + 2, true), len = dv.getUint32(p + 4, true);
        const ver = verInst & 0xF; const inst = verInst >> 4;
        const body = p + 8, next = body + len; if (next > end || len > b.length) break;
        if (ver === 0xF) { walk(body, next, inSLWT || (type === 0x0FF0 && inst === 0)); }
        else if (inSLWT) {
          if (type === 0x03F3) { cur = { title: [], body: [] }; slidesText.push(cur); }
          else if (type === 0x0F9F) textType = dv.getUint32(body, true);
          else if ((type === 0x0FA0 || type === 0x0FA8) && cur) {
            let s = ''; if (type === 0x0FA0) { for (let i = 0; i + 1 < len; i += 2) s += String.fromCharCode(dv.getUint16(body + i, true)); } else { for (let i = 0; i < len; i++) s += String.fromCharCode(b[body + i]); }
            (textType === 0 || textType === 6 ? cur.title : cur.body).push(s.replace(/\r/g, '\n').replace(/\u000b/g, '\n'));
          }
        }
        p = next;
      }
    };
    walk(0, b.length, false);
    // text kept in the slides' drawings (how newer programs write .ppt)
    if (!slidesText.some(x => x.title.length || x.body.length)) {
      slidesText.length = 0; let curS = null; let tt = null;
      const walk2 = (start, end, skip) => {
        let p = start;
        while (p + 8 <= end) {
          const verInst = dv.getUint16(p, true), type = dv.getUint16(p + 2, true), len = dv.getUint32(p + 4, true);
          const body = p + 8, next = body + len; if (next > end || len > b.length) break;
          if ((verInst & 0xF) === 0xF) {
            if (type === 0x03EE) { curS = { title: [], body: [] }; slidesText.push(curS); walk2(body, next, false); curS = null; }
            else walk2(body, next, skip || type === 0x03F8 || type === 0x03F0 || type === 0x0FF0);
          } else if (!skip && curS) {
            if (type === 0x0F9F) tt = dv.getUint32(body, true);
            else if (type === 0x0FA0 || type === 0x0FA8) { let s = ''; if (type === 0x0FA0) { for (let i = 0; i + 1 < len; i += 2) s += String.fromCharCode(dv.getUint16(body + i, true)); } else { for (let i = 0; i < len; i++) s += String.fromCharCode(b[body + i]); } (tt === 0 || tt === 6 ? curS.title : curS.body).push(s.replace(/\r/g, '\n').replace(/\u000b/g, '\n')); }
          }
          p = next;
        }
      };
      walk2(0, b.length, false);
    }
    for (const st of slidesText) {
      const title = st.title.join(' ').trim(); const body = st.body.join('\n').trim();
      const s = Pres.newSlide(pres, body ? 'titleContent' : 'title');
      const t = s.objs.find(o => o.ph === 'title'); if (t) t.html = title ? Pres.htmlFromText(title) : '';
      const bo = s.objs.find(o => o.ph === 'body' || o.ph === 'subtitle'); if (bo && body) bo.html = Pres.htmlFromText(body);
      pres.slides.push(s);
    }
    if (pres.slides.some(s => s.objs.some(o => FW.hasArabic(Pres.textOf(o.html))))) pres.rtl = true;
    if (!pres.slides.length) pres.slides.push(Pres.newSlide(pres, 'title'));
    return pres;
  };
})();
