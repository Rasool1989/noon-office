/* Noon Writer — editing features: formatting, paragraphs, styles, insert, tables, images, find, spelling, comments */
(function () {
  'use strict';
  const { $, $$, esc, editor } = FW;
  const PT = FW.PT, IN = FW.IN;

  // ======================================================== FONTS
  FW.WINDOWS_FONTS = ['Agency FB', 'Aharoni', 'Algerian', 'Arial', 'Arial Black', 'Arial Narrow', 'Arial Rounded MT Bold', 'Bahnschrift', 'Baskerville Old Face', 'Bauhaus 93', 'Bell MT', 'Berlin Sans FB', 'Bernard MT Condensed', 'Book Antiqua', 'Bookman Old Style', 'Britannic Bold', 'Broadway', 'Brush Script MT', 'Calibri', 'Calibri Light', 'Californian FB', 'Cambria', 'Cambria Math', 'Candara', 'Cascadia Code', 'Castellar', 'Centaur', 'Century', 'Century Gothic', 'Century Schoolbook', 'Chiller', 'Colonna MT', 'Comic Sans MS', 'Consolas', 'Constantia', 'Cooper Black', 'Copperplate Gothic Bold', 'Corbel', 'Courier New', 'Curlz MT', 'Ebrima', 'Edwardian Script ITC', 'Elephant', 'Engravers MT', 'Eras Medium ITC', 'Felix Titling', 'Footlight MT Light', 'Forte', 'Franklin Gothic Book', 'Franklin Gothic Medium', 'Freestyle Script', 'French Script MT', 'Gabriola', 'Gadugi', 'Garamond', 'Georgia', 'Gigi', 'Gill Sans MT', 'Gloucester MT Extra Condensed', 'Goudy Old Style', 'Haettenschweiler', 'Harlow Solid Italic', 'Harrington', 'High Tower Text', 'Impact', 'Imprint MT Shadow', 'Informal Roman', 'Ink Free', 'Javanese Text', 'Jokerman', 'Juice ITC', 'Kristen ITC', 'Kunstler Script', 'Leelawadee UI', 'Lucida Bright', 'Lucida Calligraphy', 'Lucida Console', 'Lucida Fax', 'Lucida Handwriting', 'Lucida Sans', 'Lucida Sans Unicode', 'Magneto', 'Maiandra GD', 'Malgun Gothic', 'Matura MT Script Capitals', 'Microsoft Himalaya', 'Microsoft JhengHei', 'Microsoft New Tai Lue', 'Microsoft PhagsPa', 'Microsoft Sans Serif', 'Microsoft Tai Le', 'Microsoft YaHei', 'Microsoft Yi Baiti', 'MingLiU-ExtB', 'Mistral', 'Modern No. 20', 'Mongolian Baiti', 'Monotype Corsiva', 'MS Gothic', 'MS Reference Sans Serif', 'MV Boli', 'Myanmar Text', 'Niagara Solid', 'Nirmala UI', 'OCR A Extended', 'Old English Text MT', 'Onyx', 'Palace Script MT', 'Palatino Linotype', 'Papyrus', 'Parchment', 'Perpetua', 'Playbill', 'Poor Richard', 'Pristina', 'Rage Italic', 'Ravie', 'Rockwell', 'Script MT Bold', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Segoe UI Emoji', 'Segoe UI Historic', 'Segoe UI Symbol', 'Showcard Gothic', 'SimSun', 'Sitka Text', 'Snap ITC', 'Stencil', 'Sylfaen', 'Symbol', 'Tahoma', 'Tempus Sans ITC', 'Times New Roman', 'Trebuchet MS', 'Tw Cen MT', 'Verdana', 'Viner Hand ITC', 'Vivaldi', 'Vladimir Script', 'Webdings', 'Wide Latin', 'Wingdings', 'Yu Gothic'];
  FW.ARABIC_FONTS = ['Arabic Typesetting', 'Simplified Arabic', 'Simplified Arabic Fixed', 'Traditional Arabic', 'Sakkal Majalla', 'Andalus', 'Aldhabi', 'Arial', 'Tahoma', 'Times New Roman', 'Segoe UI', 'Microsoft Uighur', 'Urdu Typesetting', 'Calibri', 'Courier New'];
  for (const f of FW.ARABIC_FONTS) if (!FW.WINDOWS_FONTS.includes(f)) FW.WINDOWS_FONTS.push(f);
  FW.WINDOWS_FONTS.sort((a, b) => a.localeCompare(b));
  FW.fonts = FW.WINDOWS_FONTS.slice();
  FW.recentFonts = [];
  let fontsLoaded = false;
  FW.loadSystemFonts = async () => {
    if (fontsLoaded || !window.queryLocalFonts) return;
    try {
      const list = await window.queryLocalFonts();
      const fams = Array.from(new Set(list.map(f => f.family))).filter(Boolean);
      if (fams.length > 10) { FW.fonts = fams.sort((a, b) => a.localeCompare(b)); fontsLoaded = true; }
    } catch {}
  };
  FW.SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];

  // ======================================================== CHARACTER FORMATTING
  FW.setFontName = (name) => {
    if (!name) return;
    FW.mutate(() => FW.exec('fontName', name, true));
    FW.recentFonts = [name].concat(FW.recentFonts.filter(f => f !== name)).slice(0, 5);
  };
  FW.setFontSize = (pt) => {
    pt = Math.max(1, Math.min(1638, Math.round(pt * 2) / 2));
    FW.setPendingFontSize(pt);
    FW.mutate(() => { FW.exec('fontSize', 7, false); FW.normalize(); });
    const fs = $('#font-size'); if (fs) fs.value = pt;
  };
  FW.currentFontSize = () => {
    const r = FW.range() || FW.lastRange;
    if (!r) return 11;
    let n = r.startContainer; if (n.nodeType === 3) n = n.parentElement;
    if (n === editor) n = FW.currentBlock() || editor;
    return Math.round(parseFloat(getComputedStyle(n).fontSize) * 0.75 * 2) / 2;
  };
  FW.growFont = (dir) => {
    const cur = FW.currentFontSize();
    let next;
    if (dir > 0) next = FW.SIZES.find(s => s > cur) || cur + 10;
    else next = [...FW.SIZES].reverse().find(s => s < cur) || Math.max(1, cur - 1);
    FW.setFontSize(next);
  };
  FW.toggleInline = (cmd) => { FW.mutate(() => FW.exec(cmd, null, false)); };
  FW.setColor = (hex) => { FW.lastFontColor = hex || '000000'; document.documentElement.style.setProperty('--fc', '#' + FW.lastFontColor); FW.mutate(() => FW.exec('foreColor', '#' + (hex || '000000'), true)); };
  FW.setHighlight = (hex) => {
    if (hex) { FW.lastHighlight = hex; document.documentElement.style.setProperty('--hl', '#' + hex); }
    FW.mutate(() => FW.exec('hiliteColor', hex ? '#' + hex : 'transparent', true));
  };
  FW.clearFormatting = () => FW.mutate(() => {
    FW.exec('removeFormat', null, false);
    // also strip span styles inside the selection
    const r = FW.range();
    if (r && !r.collapsed) $$('span[style], font', editor).forEach(s => { if (r.intersectsNode(s) && !s.classList.contains('fw-comment')) { while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s); s.remove(); } });
    FW.selectedBlocks().forEach(b => { FW.setBlockStyle(b, 'Normal'); });
  });

  FW.changeCase = (mode) => FW.mutate(() => {
    const r = FW.range();
    if (!r) return;
    let range = r;
    if (r.collapsed) {
      // expand to word
      const s = window.getSelection();
      s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word');
      range = s.getRangeAt(0);
    }
    const nodes = [];
    const w = document.createTreeWalker(range.commonAncestorContainer.nodeType === 3 ? range.commonAncestorContainer.parentNode : range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (range.intersectsNode(w.currentNode)) nodes.push(w.currentNode);
    const parts = nodes.map(n => {
      const s = n === range.startContainer ? range.startOffset : 0;
      const e = n === range.endContainer ? range.endOffset : n.length;
      return { n, s, e, t: n.data.slice(s, e) };
    });
    let all = parts.map(p => p.t).join('');
    if (mode === 'toggle') {
      mode = all === all.toUpperCase() ? 'lower' : all === all.toLowerCase() ? 'title' : 'upper';
    }
    let out;
    if (mode === 'upper') out = all.toUpperCase();
    else if (mode === 'lower') out = all.toLowerCase();
    else if (mode === 'title') out = all.toLowerCase().replace(/(^|[\s\-("'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    else if (mode === 'sentence') out = all.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    else if (mode === 'swap') out = Array.from(all).map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join('');
    if (!out || out.length !== all.length) return;
    let i = 0;
    for (const p of parts) {
      const rep = out.slice(i, i + p.t.length); i += p.t.length;
      p.n.data = p.n.data.slice(0, p.s) + rep + p.n.data.slice(p.e);
    }
    try { const nr = document.createRange(); nr.setStart(parts[0].n, parts[0].s); const l = parts[parts.length - 1]; nr.setEnd(l.n, l.s + l.t.length); const s = window.getSelection(); s.removeAllRanges(); s.addRange(nr); } catch {}
  });

  // ---- format painter
  FW.painter = null;
  FW.captureFormat = () => {
    const r = FW.range() || FW.lastRange;
    if (!r) return null;
    let n = r.startContainer; if (n.nodeType === 3) n = n.parentElement;
    const cs = getComputedStyle(n);
    let u = false, s = false, bg = null;
    for (let e = n; e && e !== editor; e = e.parentElement) {
      if (e.tagName === 'U' || /underline/.test(e.style.textDecoration || '')) u = true;
      if (/^(S|STRIKE|DEL)$/.test(e.tagName) || /line-through/.test(e.style.textDecoration || '')) s = true;
      if (!bg && e.style.backgroundColor && !FW.isBlock(e)) bg = e.style.backgroundColor;
    }
    return { font: FW.cleanFamily(cs.fontFamily), size: parseFloat(cs.fontSize) * 0.75, bold: parseInt(cs.fontWeight, 10) >= 600, italic: cs.fontStyle === 'italic', u, s, color: cs.color, bg };
  };
  FW.applyFormat = (f) => {
    if (!f) return;
    FW.mutate(() => {
      FW.exec('removeFormat', null, false);
      FW.exec('fontName', f.font.split(',')[0].replace(/["']/g, ''), true);
      FW.setPendingFontSize(Math.round(f.size * 2) / 2); FW.exec('fontSize', 7, false); FW.normalize();
      const st = (c) => document.queryCommandState(c);
      if (f.bold !== st('bold')) FW.exec('bold');
      if (f.italic !== st('italic')) FW.exec('italic');
      if (f.u !== st('underline')) FW.exec('underline');
      if (f.s !== st('strikeThrough')) FW.exec('strikeThrough');
      FW.exec('foreColor', f.color, true);
      if (f.bg) FW.exec('hiliteColor', f.bg, true);
    });
  };
  FW.startPainter = (sticky) => {
    if (FW.painter) { FW.stopPainter(); return; }
    FW.painter = { fmt: FW.captureFormat(), sticky };
    editor.style.cursor = 'copy';
    $('[data-cmd=formatPainter]').classList.add('checked');
    FW.status(sticky ? 'Format Painter is on. Press Esc to stop.' : 'Select text to apply the copied formatting.');
  };
  FW.stopPainter = () => {
    FW.painter = null; editor.style.cursor = '';
    $('[data-cmd=formatPainter]').classList.remove('checked');
  };
  editor.addEventListener('mouseup', () => {
    if (!FW.painter) return;
    setTimeout(() => {
      const r = FW.range();
      if (r && !r.collapsed) { FW.applyFormat(FW.painter.fmt); if (!FW.painter.sticky) FW.stopPainter(); }
    }, 0);
  });

  // ======================================================== PARAGRAPH FORMATTING
  const STYLE_CLASSES = ['Title', 'Subtitle', 'Quote', 'IntenseQuote', 'NoSpacing', 'TextBox'];
  FW.STYLES = [
    { id: 'Normal', name: 'Normal', tag: 'P' },
    { id: 'NoSpacing', name: 'No Spacing', tag: 'P', cls: 'NoSpacing' },
    { id: 'Heading1', name: 'Heading 1', tag: 'H1', key: 'Ctrl+Alt+1' },
    { id: 'Heading2', name: 'Heading 2', tag: 'H2', key: 'Ctrl+Alt+2' },
    { id: 'Title', name: 'Title', tag: 'P', cls: 'Title' },
    { id: 'Subtitle', name: 'Subtitle', tag: 'P', cls: 'Subtitle' },
    { id: 'Heading3', name: 'Heading 3', tag: 'H3', key: 'Ctrl+Alt+3' },
    { id: 'Heading4', name: 'Heading 4', tag: 'H4' },
    { id: 'Quote', name: 'Quote', tag: 'P', cls: 'Quote' },
    { id: 'IntenseQuote', name: 'Intense Quote', tag: 'P', cls: 'IntenseQuote' },
  ];
  FW.styleOfBlock = (b) => {
    if (!b) return 'Normal';
    if (/^H[1-6]$/.test(b.tagName)) return 'Heading' + Math.min(4, +b.tagName[1]);
    for (const c of STYLE_CLASSES) if (b.classList.contains(c)) return c;
    return 'Normal';
  };
  FW.retag = (el, tag) => {
    if (el.tagName === tag) return el;
    const n = document.createElement(tag);
    for (const a of el.attributes) n.setAttribute(a.name, a.value);
    while (el.firstChild) n.appendChild(el.firstChild);
    el.replaceWith(n);
    return n;
  };
  FW.setBlockStyle = (b, styleId) => {
    const st = FW.STYLES.find(s => s.id === styleId) || FW.STYLES[0];
    if (b.tagName === 'TD' || b.tagName === 'TH') {
      const p = document.createElement('p');
      while (b.firstChild) p.appendChild(b.firstChild);
      b.appendChild(p); b = p;
    }
    if (b.tagName === 'LI') {
      // keep list structure; apply character look via class only for heading-ish styles
      STYLE_CLASSES.forEach(c => b.classList.remove(c));
      if (st.cls) b.classList.add(st.cls);
      return b;
    }
    let n = FW.retag(b, st.tag);
    STYLE_CLASSES.forEach(c => n.classList.remove(c));
    if (st.cls) n.classList.add(st.cls);
    if (!n.getAttribute('class')) n.removeAttribute('class');
    return n;
  };
  FW.applyStyle = (styleId) => FW.mutate(() => {
    const r = FW.range();
    const sc = r && r.startContainer, so = r && r.startOffset, ec = r && r.endContainer, eo = r && r.endOffset;
    const map = new Map();
    FW.selectedBlocks().forEach(b => { const n = FW.setBlockStyle(b, styleId); if (n !== b) map.set(b, n); });
    const fix = (n) => map.get(n) || n;
    try { const nr = document.createRange(); nr.setStart(fix(sc), so); nr.setEnd(fix(ec), eo); const s = window.getSelection(); s.removeAllRanges(); s.addRange(nr); } catch {}
  });

  FW.setAlign = (a) => FW.mutate(() => FW.selectedBlocks().forEach(b => {
    const start = FW.isRTL(b) ? 'right' : 'left';
    b.style.textAlign = a === start ? '' : a;
    if (!b.getAttribute('style')) b.removeAttribute('style');
  }));
  FW.startProp = (b) => FW.isRTL(b) ? 'marginRight' : 'marginLeft';
  /** Paragraph direction (Word: Right-to-Left / Left-to-Right Text Direction, Ctrl+Right Shift / Ctrl+Left Shift). */
  FW.setDirection = (dir) => FW.mutate(() => {
    const blocks = FW.selectedBlocks();
    const done = new Set();
    for (let b of blocks) {
      let target = b;
      if (b.tagName === 'LI') target = b.closest('ul,ol') ? (() => { let l = b.closest('ul,ol'); while (l.parentElement && l.parentElement.closest('ul,ol') && FW.inEditor(l.parentElement)) l = l.parentElement.closest('ul,ol'); return l; })() : b;
      if (b.tagName === 'TD' || b.tagName === 'TH') { const p = document.createElement('p'); while (b.firstChild) p.appendChild(b.firstChild); if (!p.firstChild) p.innerHTML = '<br>'; b.appendChild(p); target = p; }
      if (done.has(target)) continue; done.add(target);
      const wasRtl = FW.isRTL(target);
      const toRtl = dir === 'rtl';
      const els = target.tagName === 'UL' || target.tagName === 'OL' ? [target, ...target.querySelectorAll('li,ul,ol')] : [target];
      for (const e of els) {
        if (toRtl) e.setAttribute('dir', 'rtl'); else if (e === target && FW.defaultDir() === 'rtl') e.setAttribute('dir', 'ltr'); else e.removeAttribute('dir');
        if (e !== target) { e.removeAttribute('dir'); continue; }
        delete e.dataset.autodir;
        if (wasRtl !== toRtl) {
          // keep start/end semantics: mirror explicit alignment and indents
          const ta = e.style.textAlign;
          if (ta === 'left' || ta === 'right') e.style.textAlign = ta === 'left' ? 'right' : 'left';
          const ml = e.style.marginLeft, mr = e.style.marginRight;
          e.style.marginLeft = mr; e.style.marginRight = ml;
        }
        if (!e.getAttribute('style')) e.removeAttribute('style');
      }
    }
  });
  FW.defaultDir = () => (FW.settings.newDocDir === 'rtl' || (FW.settings.newDocDir !== 'ltr' && FW.lang && FW.lang() === 'ar')) ? 'rtl' : 'ltr';
  FW.defaultParagraphHTML = () => FW.defaultDir() === 'rtl' ? '<p dir="rtl" data-autodir="1"><br></p>' : '<p><br></p>';
  /** Word-like automatic direction: a new paragraph takes the direction of the first letter typed into it. */
  FW.autoDirection = () => {
    const b = FW.currentBlock();
    if (!b || b.tagName === 'TD' || b.tagName === 'TH') return;
    if (b.hasAttribute('dir') && !b.dataset.autodir) return;
    const text = b.textContent;
    const m = text.match(/[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]|[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/);
    if (!m || text.slice(0, m.index).replace(/[\s\d\p{P}]/gu, '').length) return;
    if (b !== FW._dirCandidate && text.replace(/[\s\d\p{P}]/gu, '').length > 2) return;       // only while starting a paragraph
    const rtl = FW.RTL_RE.test(m[0]);
    const target = b.tagName === 'LI' ? b.closest('ul,ol') : b;
    if (!target || FW.isRTL(target) === rtl) return;
    if (rtl) target.setAttribute('dir', 'rtl'); else target.setAttribute('dir', 'ltr');
    target.dataset.autodir = '1';
  };
  FW.setLineSpacing = (v) => FW.mutate(() => FW.selectedBlocks().forEach(b => { b.style.lineHeight = v; }));
  FW.setSpacing = (which, pt) => FW.mutate(() => FW.selectedBlocks().forEach(b => { b.style[which === 'before' ? 'marginTop' : 'marginBottom'] = pt + 'pt'; }));
  FW.setShading = (hex) => FW.mutate(() => {
    const cell = FW.closest('td,th');
    const blocks = FW.selectedBlocks();
    blocks.forEach(b => { if (FW.Borders && FW.Borders.setShading) FW.Borders.setShading(b, 'clear', 'auto', hex || 'auto'); else b.style.backgroundColor = hex ? '#' + hex : ''; });
    if (hex) { FW.lastShading = hex; document.documentElement.style.setProperty('--sh', '#' + hex); }
    if (cell && !blocks.length) cell.style.backgroundColor = hex ? '#' + hex : '';
  });
  FW.setBorder = (kind) => FW.mutate(() => {
    // like Word's Borders button: the sides toggle with a ½ pt single line, everything else kept exactly
    const pen = () => ({ style: 'single', width: 0.5, color: 'auto' });
    FW.selectedBlocks().forEach(b => {
      if (b.tagName === 'TD' || b.tagName === 'TH') return;
      const spec = FW.Borders.paraSpec(b);
      const S = ['top', 'left', 'bottom', 'right'];
      if (kind === 'none') S.forEach(s => { spec.sides[s] = null; });
      else if (kind === 'all') S.forEach(s => { spec.sides[s] = spec.sides[s] || pen(); });
      else spec.sides[kind] = spec.sides[kind] ? null : pen();
      if (!S.some(s => spec.sides[s])) spec.shadow = false;
      FW.Borders.setParaSpec(b, spec);
    });
  });
  FW.indent = (dir) => {
    const li = FW.closest('li');
    if (li) { FW.mutate(() => FW.exec(dir > 0 ? 'indent' : 'outdent')); return; }
    FW.mutate(() => FW.selectedBlocks().forEach(b => {
      if (b.tagName === 'TD' || b.tagName === 'TH') return;
      const prop = FW.startProp(b);
      const cur = (parseFloat(getComputedStyle(b)[prop]) || 0) * 0.75;
      const step = 36;
      let next = dir > 0 ? (Math.floor(cur / step + 0.01) + 1) * step : Math.max(0, (Math.ceil(cur / step - 0.01) - 1) * step);
      b.style[prop] = next ? next + 'pt' : '';
    }));
  };
  FW.setIndentPt = (which, pt) => FW.mutate(() => FW.selectedBlocks().forEach(b => {
    if (which === 'left') b.style.marginLeft = pt ? pt + 'pt' : '';
    if (which === 'right') b.style.marginRight = pt ? pt + 'pt' : '';
    if (which === 'first') b.style.textIndent = pt ? pt + 'pt' : '';
  }));

  FW.list = (type, styleType) => FW.mutate(() => {
    const tag = type === 'ul' ? 'UL' : 'OL';
    const cb = FW.currentBlock();
    const wasRtl = cb ? FW.isRTL(cb) : false;
    let list = FW.closest('ul,ol');
    if (!list || list.tagName !== tag) {
      FW.exec(type === 'ul' ? 'insertUnorderedList' : 'insertOrderedList');
      list = FW.closest('ul,ol');
    } else if (!styleType) {
      FW.exec(type === 'ul' ? 'insertUnorderedList' : 'insertOrderedList'); // toggle off
      return;
    }
    if (list && styleType) list.style.listStyleType = styleType;
    // Chrome may wrap lists inside <p>; unwrap (keeping the paragraph direction)
    if (list && list.parentElement && /^(P|H[1-6])$/.test(list.parentElement.tagName) && FW.inEditor(list.parentElement)) {
      const p = list.parentElement;
      const pd = p.getAttribute('dir');
      if (Array.from(p.childNodes).every(n => n === list || (n.nodeType === 3 && !n.nodeValue.trim()) || n.nodeName === 'BR')) {
        p.replaceWith(list);
        if (pd && !list.hasAttribute('dir')) list.setAttribute('dir', pd);
        const li = list.querySelector('li'); if (li) FW.placeCaret(li, 0, true);
      }
    }
    if (list && wasRtl && !FW.isRTL(list)) list.setAttribute('dir', 'rtl');
    if (list) list.querySelectorAll('li[dir]').forEach(li => { if (li.getAttribute('dir') === list.getAttribute('dir')) li.removeAttribute('dir'); });
  });

  FW.sortParagraphs = async () => {
    const blocks = FW.selectedBlocks().filter(b => b.tagName !== 'TD');
    if (blocks.length < 2) { FW.alert('Select two or more paragraphs to sort.'); return; }
    const r = await FW.dialog({
      title: 'Sort Text', width: 320,
      body: `<fieldset><legend>Sort by</legend><div class="grid2"><span>Paragraphs</span><select id="st-type"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option></select></div><div class="chkrow"><input type="radio" name="st-dir" id="st-asc" checked><label for="st-asc">Ascending</label><input type="radio" name="st-dir" id="st-desc" style="margin-left:14px"><label for="st-desc">Descending</label></div></fieldset>`,
    });
    if (r.value !== 'ok') return;
    const type = r.el.querySelector('#st-type').value, desc = r.el.querySelector('#st-desc').checked;
    FW.mutate(() => {
      const parent = blocks[0].parentNode;
      if (!blocks.every(b => b.parentNode === parent)) return;
      const key = (b) => { const t = b.textContent.trim(); return type === 'number' ? parseFloat(t.replace(/[^\d.-]/g, '')) || 0 : type === 'date' ? Date.parse(t) || 0 : t.toLowerCase(); };
      const sorted = blocks.slice().sort((a, b) => { const x = key(a), y = key(b); const c = typeof x === 'number' ? x - y : x.localeCompare(y); return desc ? -c : c; });
      const anchor = blocks[blocks.length - 1].nextSibling;
      sorted.forEach(b => parent.insertBefore(b, anchor));
    });
  };

  // ======================================================== INSERT
  FW.insertHTMLAtCaret = (html) => { FW.exec('insertHTML', html, false); };
  // insert block-level node(s) after the current block (or replace it when empty)
  FW.insertBlocks = (html, opts = {}) => FW.mutate(() => {
    const b = FW.currentBlock();
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    const nodes = Array.from(tmp.childNodes);
    let top = b;
    while (top && top.parentElement !== editor && !(top.parentElement && (/^(TD|TH)$/.test(top.parentElement.tagName) || top.parentElement.classList.contains('fw-tb-inner')))) top = top.parentElement;
    if (!top) { nodes.forEach(n => editor.appendChild(n)); }
    else {
      const empty = !top.textContent.trim() && !top.querySelector('img,table,hr') && top.tagName !== 'UL' && top.tagName !== 'OL';
      if (empty && opts.replaceEmpty !== false) { nodes.forEach(n => top.parentNode.insertBefore(n, top)); top.remove(); }
      else {
        // split the paragraph at the caret when the caret is inside it
        const r = FW.range();
        if (r && r.collapsed && top.contains(r.startContainer) && /^(P|H[1-6])$/.test(top.tagName) && opts.split !== false) {
          const tail = document.createRange(); tail.setStart(r.startContainer, r.startOffset); tail.setEndAfter(top.lastChild || top);
          const frag = tail.extractContents();
          const after = top.cloneNode(false); after.appendChild(frag);
          const hasTail = after.textContent.length > 0 || after.querySelector('img');
          let ref = top.nextSibling;
          if (!top.textContent && !top.querySelector('img')) top.innerHTML = '<br>';
          nodes.forEach(n => top.parentNode.insertBefore(n, ref));
          if (hasTail) top.parentNode.insertBefore(after, ref);
        } else { const ref = top.nextSibling; nodes.forEach(n => top.parentNode.insertBefore(n, ref)); }
      }
    }
    // caret: into the next editable block after the inserted nodes
    const last = nodes[nodes.length - 1];
    let next = last && last.nextElementSibling;
    // like Word, always keep an editable paragraph after a table / break
    if (!next || next.tagName === 'TABLE' || next.tagName === 'HR' || next.classList.contains('fw-textbox')) {
      const p = document.createElement('p'); p.innerHTML = '<br>';
      const ref = last.closest && last.closest('td,th') ? null : last;
      const src = (ref && ref.previousElementSibling) || null;
      if (src && src.getAttribute && src.getAttribute('dir')) p.setAttribute('dir', src.getAttribute('dir'));
      else if (last.getAttribute && last.getAttribute('dir')) p.setAttribute('dir', last.getAttribute('dir'));
      last.parentNode.insertBefore(p, last.nextSibling); next = p;
    }
    if (opts.caretInto) { const tgt = nodes[0].querySelector(opts.caretInto) || nodes[0]; FW.placeCaret(tgt, 0); return; }
    FW.placeCaret(next, 0);
  });
  FW.pageBreak = () => {
    if (FW.inTextbox((FW.range() || FW.lastRange || {}).startContainer)) { FW.status('A page break cannot be inserted in a text box.'); return; }
    FW.insertBlocks('<hr class="fw-pagebreak" contenteditable="false">', { replaceEmpty: false });
  };
  FW.blankPage = () => FW.insertBlocks('<hr class="fw-pagebreak" contenteditable="false"><p><br></p><hr class="fw-pagebreak" contenteditable="false">', { replaceEmpty: false });
  FW.coverPage = () => FW.mutate(() => {
    const d = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    const html = `<p class="Title" style="margin-top:180pt">Document Title</p><p class="Subtitle">Document Subtitle</p><p style="margin-top:220pt">${esc(FW.settings.userName || 'Author Name')}</p><p>${esc(d)}</p><hr class="fw-pagebreak" contenteditable="false">`;
    editor.insertAdjacentHTML('afterbegin', html);
    const t = editor.querySelector('.Title');
    const r = document.createRange(); r.selectNodeContents(t); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  });
  FW.horizontalLine = () => FW.insertBlocks('<hr>', { replaceEmpty: false });
  FW.textBox = () => FW.insertTextbox('simple');

  FW.insertTable = (rows, cols) => {
    rows = Math.max(1, Math.min(200, rows | 0)); cols = Math.max(1, Math.min(63, cols | 0));
    const cb = FW.currentBlock();
    let h = `<table${cb && FW.isRTL(cb) ? ' dir="rtl"' : ''}><tbody>`;
    for (let r = 0; r < rows; r++) { h += '<tr>'; for (let c = 0; c < cols; c++) h += '<td><p><br></p></td>'; h += '</tr>'; }
    h += '</tbody></table>';
    FW.insertBlocks(h, { caretInto: 'td p' });
  };

  FW.insertPicture = async () => {
    const url = await host.imageDialog();
    if (!url) return;
    FW.insertImage(url);
  };
  FW.insertImage = (url) => {
    const img = new Image();
    img.onload = () => {
      const maxW = FW.page.width - FW.page.margins.left - FW.page.margins.right;
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w > maxW) { h = Math.round(h * maxW / w); w = Math.round(maxW); }
      FW.restoreSelection();
      FW.mutate(() => FW.insertHTMLAtCaret(`<img src="${url}" width="${w}" height="${h}">`));
    };
    img.src = url;
  };

  FW.insertSymbol = (ch) => { FW.restoreSelection(); FW.mutate(() => FW.exec('insertText', ch)); FW.recentSymbols = [ch].concat((FW.recentSymbols || []).filter(c => c !== ch)).slice(0, 20); };
  FW.recentSymbols = ['€', '£', '¥', '©', '®', '™', '±', '≠', '≤', '≥', '÷', '×', '∞', 'µ', 'α', 'β', 'π', 'Ω', '∑', '☺'];

  FW.insertDateTime = async () => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    // Arabic month names follow Options › Advanced › Month names; digits are stored as 0-9 and shown as set in Numeral
    const LANGS = [['en-US', 'English (U.S.)'], ['ar', 'العربية'], ['ar-hindi', FW.t('Arabic — Hindi digits ١٢٣')], ['ar-SA', FW.t('Arabic (Hijri, Saudi Arabia)')]];
    const locOf = (v) => v === 'ar' ? FW.monthLocale() + '-u-nu-latn' : v === 'ar-hindi' ? FW.monthLocale() + '-u-nu-arab' : v;
    const build = (sel) => {
      const loc = locOf(sel);
      const f = (o) => d.toLocaleString(loc, o);
      const out = [
        f({ month: 'numeric', day: 'numeric', year: 'numeric' }),
        f({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
        f({ month: 'long', day: 'numeric', year: 'numeric' }),
        f({ month: 'numeric', day: 'numeric', year: '2-digit' }),
        f({ day: 'numeric', month: 'long', year: 'numeric' }),
        f({ month: 'long', year: 'numeric' }),
        f({ month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
        f({ month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }),
        f({ hour: 'numeric', minute: '2-digit' }),
        f({ hour: 'numeric', minute: '2-digit', second: '2-digit' }),
      ];
      if (loc === 'en-US') out.splice(4, 0, `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, f({ day: 'numeric', month: 'short', year: '2-digit' }).replace(/ /g, '-'), `${pad(d.getHours())}:${pad(d.getMinutes())}`);
      return Array.from(new Set(out));
    };
    const cb = FW.currentBlock();
    let loc = (cb && FW.isRTL(cb)) || (FW.lang && FW.lang() === 'ar') ? 'ar' : 'en-US';
    let formats = build(loc), sel = 0;
    const r = await FW.dialog({
      title: 'Date and Time', width: 400,
      body: `<div class="grid2" style="margin-bottom:8px"><span>Language:</span><select id="dt-lang">${LANGS.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}</select></div><label style="margin-bottom:4px">Available formats:</label><div class="listbox" id="dt-list" data-notr style="height:220px"></div>`,
      onInit: (el) => {
        const lb = el.querySelector('#dt-list'), ls = el.querySelector('#dt-lang');
        const fill = () => { formats = build(loc); sel = 0; lb.innerHTML = formats.map((t, i) => `<div data-i="${i}" class="${i === 0 ? 'sel' : ''}" dir="auto">${esc(t)}</div>`).join(''); };
        ls.value = loc; ls.onchange = () => { loc = ls.value; fill(); };
        fill();
        lb.addEventListener('click', (e) => { const it = e.target.closest('[data-i]'); if (!it) return; lb.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); it.classList.add('sel'); sel = +it.dataset.i; });
        lb.addEventListener('dblclick', () => el.finish('ok'));
      },
    });
    if (r.value === 'ok') { FW.restoreSelection(); FW.mutate(() => FW.exec('insertText', formats[sel])); }
  };

  // ---- hyperlinks
  FW.hyperlinkDialog = async () => {
    FW.restoreSelection();
    const a = FW.closest('a[href]');
    const r0 = FW.range();
    const text = a ? a.textContent : (r0 ? r0.toString() : '');
    const savedRange = r0 && r0.cloneRange();
    const buttons = [{ label: 'OK', value: 'ok', default: true }, { label: 'Cancel', value: 'cancel', cancel: true }];
    if (a) buttons.unshift({ label: 'Remove Link', value: 'remove', left: true });
    const r = await FW.dialog({
      title: a ? 'Edit Hyperlink' : 'Insert Hyperlink', width: 440, buttons,
      body: `<div class="grid2"><span>Text to display:</span><input type="text" id="hl-text" value="${esc(text)}"><span>Address:</span><input type="text" id="hl-url" autofocus value="${esc(a ? a.getAttribute('href') : '')}" placeholder="https://"><span>ScreenTip:</span><input type="text" id="hl-tip" value="${esc(a ? a.title || '' : '')}"></div><div class="hint" style="margin-top:8px">Tip: use an address such as https://example.com or mailto:name@example.com. Use #Name to link to a bookmark.</div>`,
      restoreFocus: false,
    });
    editor.focus();
    if (savedRange) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(savedRange); }
    if (r.value === 'remove' && a) { FW.mutate(() => { while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a); a.remove(); }); return; }
    if (r.value !== 'ok') return;
    let url = r.el.querySelector('#hl-url').value.trim();
    const t = r.el.querySelector('#hl-text').value || url;
    const tip = r.el.querySelector('#hl-tip').value;
    if (!url) return;
    if (!/^(https?:|mailto:|ftp:|file:|#)/i.test(url)) url = (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(url) ? 'mailto:' : 'http://') + url;
    FW.mutate(() => {
      if (a) { a.setAttribute('href', url); if (a.textContent !== t) a.textContent = t; if (tip) a.title = tip; else a.removeAttribute('title'); return; }
      FW.exec('insertHTML', `<a href="${esc(url)}"${tip ? ` title="${esc(tip)}"` : ''}>${esc(t)}</a>`, false);
    });
  };

  // auto-detect URLs when typing a space/enter after them
  FW.autoLink = () => {
    const r = FW.range();
    if (!r || !r.collapsed || r.startContainer.nodeType !== 3) return;
    const node = r.startContainer;
    if (node.parentElement.closest('a')) return;
    const before = node.data.slice(0, r.startOffset);
    const m = before.match(/((?:https?:\/\/|www\.)[^\s<>"]+[^\s<>".,;:!?)\]])(\s)$/i);
    if (!m) return;
    const start = r.startOffset - m[0].length;
    const lr = document.createRange(); lr.setStart(node, start); lr.setEnd(node, start + m[1].length);
    const a = document.createElement('a'); a.href = /^www\./i.test(m[1]) ? 'http://' + m[1] : m[1];
    lr.surroundContents(a);
    // caret after the space
    const next = a.nextSibling;
    if (next && next.nodeType === 3) FW.placeCaret(next, 1);
  };

  // ======================================================== TABLES
  FW.tableGrid = (table) => {
    const grid = [];
    Array.from(table.rows).forEach((tr, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      for (const td of tr.cells) {
        while (grid[r][c]) c++;
        for (let dr = 0; dr < (td.rowSpan || 1); dr++) for (let dc = 0; dc < (td.colSpan || 1); dc++) {
          grid[r + dr] = grid[r + dr] || [];
          grid[r + dr][c + dc] = { td, r, c, origin: dr === 0 && dc === 0 };
        }
        c += td.colSpan || 1;
      }
    });
    return grid;
  };
  const cellPos = (td) => {
    const table = td.closest('table');
    const grid = FW.tableGrid(table);
    for (let r = 0; r < grid.length; r++) for (let c = 0; c < (grid[r] || []).length; c++) if (grid[r][c] && grid[r][c].td === td) return { table, grid, r, c };
    return null;
  };
  const newCell = () => { const td = document.createElement('td'); td.innerHTML = '<p><br></p>'; return td; };
  FW.tableOp = (op) => {
    const td = FW.closest('td,th');
    if (!td) return;
    FW.mutate(() => {
      const pos = cellPos(td);
      if (!pos) return;
      const { table, grid, r, c } = pos;
      const nCols = Math.max(...grid.map(g => g.length));
      const tr = td.parentElement;
      if (op === 'rowAbove' || op === 'rowBelow') {
        const ref = op === 'rowAbove' ? tr : tr.nextSibling;
        const row = document.createElement('tr');
        const gr = grid[r];
        for (let i = 0; i < nCols; i++) {
          const g = gr[i];
          if (g && g.td.rowSpan > 1 && !(op === 'rowAbove' && g.r === r) && !(op === 'rowBelow' && g.r + g.td.rowSpan - 1 === r)) { if (g.origin || g.c === i) { if (g.c === i) g.td.rowSpan++; } continue; }
          row.appendChild(newCell());
        }
        tr.parentNode.insertBefore(row, ref);
        FW.placeCaret(row.cells[0] ? row.cells[0].querySelector('p') : row, 0);
      } else if (op === 'colLeft' || op === 'colRight') {
        const at = op === 'colLeft' ? c : c + (td.colSpan || 1);
        const rows = Array.from(table.rows);
        rows.forEach((row, ri) => {
          const g = grid[ri] || [];
          // find the cell currently at grid column `at` in this row
          let ref = null;
          for (let i = at; i < g.length; i++) if (g[i] && g[i].r === ri && g[i].c === i) { ref = g[i].td; break; }
          const cell = g[at];
          if (cell && cell.c < at && cell.r === ri) { cell.td.colSpan++; return; }
          if (cell && cell.r !== ri) return; // covered by a rowspan
          row.insertBefore(newCell(), ref);
        });
        const cg = table.querySelector('colgroup'); if (cg) cg.remove();
      } else if (op === 'deleteRow') {
        if (table.rows.length === 1) { table.remove(); return; }
        const next = tr.nextElementSibling || tr.previousElementSibling;
        tr.remove();
        if (next && next.cells[0]) FW.placeCaret(next.cells[0], 0);
      } else if (op === 'deleteCol') {
        Array.from(table.rows).forEach((row, ri) => {
          const g = grid[ri] && grid[ri][c];
          if (!g) return;
          if ((g.td.colSpan || 1) > 1) { if (g.r === ri) g.td.colSpan--; }
          else if (g.r === ri) g.td.remove();
        });
        const cg = table.querySelector('colgroup'); if (cg) cg.remove();
        if (!table.querySelector('td,th')) table.remove();
      } else if (op === 'deleteTable') {
        const p = document.createElement('p'); p.innerHTML = '<br>';
        table.replaceWith(p); FW.placeCaret(p, 0);
      } else if (op === 'deleteCell') {
        const nx = td.nextElementSibling || td.previousElementSibling;
        td.remove();
        if (!tr.cells.length) tr.remove();
        if (nx) FW.placeCaret(nx, 0);
      }
    });
  };
  FW.selectedCells = () => {
    const r = FW.range() || FW.lastRange;
    if (!r) return [];
    const t = (r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement).closest('table');
    if (!t || !FW.inEditor(t)) { const td = FW.closest('td,th'); return td ? [td] : []; }
    return $$('td,th', t).filter(td => td.closest('table') === t && r.intersectsNode(td));
  };
  FW.mergeCells = () => {
    const cells = FW.selectedCells();
    if (cells.length < 2) { FW.alert('Select two or more adjacent cells (drag across them) to merge.'); return; }
    FW.mutate(() => {
      const pos = cells.map(td => cellPos(td));
      const r0 = Math.min(...pos.map(p => p.r)), r1 = Math.max(...pos.map((p, i) => p.r + (cells[i].rowSpan || 1) - 1));
      const c0 = Math.min(...pos.map(p => p.c)), c1 = Math.max(...pos.map((p, i) => p.c + (cells[i].colSpan || 1) - 1));
      const first = cells[0];
      for (const td of cells.slice(1)) {
        const hasText = td.textContent.trim() || td.querySelector('img');
        if (hasText) while (td.firstChild) first.appendChild(td.firstChild);
        td.remove();
      }
      first.colSpan = c1 - c0 + 1; first.rowSpan = r1 - r0 + 1;
      // remove now-empty rows
      Array.from(pos[0].table.rows).forEach(tr => { if (!tr.cells.length) tr.remove(); });
      FW.placeCaret(first, 0);
    });
  };
  FW.splitCell = async () => {
    const td = FW.closest('td,th');
    if (!td) return;
    if ((td.colSpan || 1) > 1 || (td.rowSpan || 1) > 1) {
      FW.mutate(() => {
        const { table, grid, r, c } = cellPos(td);
        const cs = td.colSpan || 1, rs = td.rowSpan || 1;
        td.colSpan = 1; td.rowSpan = 1;
        for (let dr = 0; dr < rs; dr++) {
          const row = table.rows[r + dr];
          if (!row) continue;
          // find insertion reference: first cell whose grid col > c
          const g = grid[r + dr];
          let ref = null;
          for (let i = c + cs; i < g.length; i++) if (g[i] && g[i].r === r + dr && g[i].c === i) { ref = g[i].td; break; }
          if (dr === 0) { const after = td.nextSibling; for (let dc = 1; dc < cs; dc++) row.insertBefore(newCell(), after); }
          else for (let dc = 0; dc < cs; dc++) row.insertBefore(newCell(), ref);
        }
      });
      return;
    }
    const n = parseInt(await FW.prompt('Number of columns to split the cell into:', '2', 'Split Cells'), 10);
    if (!n || n < 2) return;
    FW.mutate(() => {
      const { table, grid, r, c } = cellPos(td);
      // widen every other cell in this grid column
      const seen = new Set();
      grid.forEach((g, ri) => { if (ri === r || !g[c]) return; const o = g[c].td; if (!seen.has(o)) { seen.add(o); o.colSpan = (o.colSpan || 1) + n - 1; } });
      for (let i = 1; i < n; i++) td.parentNode.insertBefore(newCell(), td.nextSibling);
      const cg = table.querySelector('colgroup'); if (cg) cg.remove();
    });
  };
  FW.cellShading = (hex) => FW.mutate(() => { const cells = FW.selectedCells(); cells.forEach(td => td.style.backgroundColor = hex ? '#' + hex : ''); if (hex) FW.lastCellShading = hex; });
  FW.distributeCols = () => FW.mutate(() => { const t = FW.closest('table'); if (!t) return; const cg = t.querySelector('colgroup'); if (cg) cg.remove(); t.style.width = ''; t.style.tableLayout = 'fixed'; });
  FW.autofitWindow = () => FW.mutate(() => { const t = FW.closest('table'); if (!t) return; t.style.width = '100%'; const cg = t.querySelector('colgroup'); if (cg) { const ws = Array.from(cg.children).map(c => parseFloat(c.style.width) || 1); const sum = ws.reduce((a, b) => a + b, 0); Array.from(cg.children).forEach((c, i) => c.style.width = (ws[i] / sum * 100).toFixed(2) + '%'); } });
  FW.toggleTableBorders = (on) => FW.mutate(() => { const t = FW.closest('table'); if (t) t.classList.toggle('fw-noborder', !on); });

  // table navigation with Tab
  FW.tableTab = (shift) => {
    const td = FW.closest('td,th');
    if (!td) return false;
    const cells = $$('td,th', td.closest('table')).filter(c => c.closest('table') === td.closest('table'));
    const i = cells.indexOf(td);
    let target = cells[i + (shift ? -1 : 1)];
    if (!target && !shift) { FW.tableOp('rowBelow'); return true; }
    if (!target) return true;
    const r = document.createRange(); r.selectNodeContents(target);
    if (!target.textContent) r.collapse(true);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    return true;
  };

  // column resizing by dragging cell borders
  (() => {
    let drag = null;
    editor.addEventListener('mousemove', (e) => {
      if (drag) return;
      const td = e.target.closest && e.target.closest('td,th');
      if (!td || !FW.inEditor(td)) { editor.style.cursor = FW.painter ? 'copy' : ''; return; }
      const r = td.getBoundingClientRect();
      const near = Math.abs(e.clientX - r.right) < 4 && td.nextElementSibling;
      editor.style.cursor = near ? 'col-resize' : (FW.painter ? 'copy' : '');
    });
    editor.addEventListener('mousedown', (e) => {
      const td = e.target.closest && e.target.closest('td,th');
      if (!td || !FW.inEditor(td) || editor.style.cursor !== 'col-resize') return;
      e.preventDefault();
      const table = td.closest('table');
      const z = FW.view.zoom;
      const pos = cellPos(td);
      const firstRow = table.rows[0];
      // build a colgroup from current widths
      const grid = FW.tableGrid(table);
      const nCols = Math.max(...grid.map(g => g.length));
      const widths = [];
      for (let c = 0; c < nCols; c++) {
        let w = null;
        for (const g of grid) if (g[c] && g[c].origin && (g[c].td.colSpan || 1) === 1) { w = g[c].td.getBoundingClientRect().width / z; break; }
        widths.push(w || table.getBoundingClientRect().width / z / nCols);
      }
      FW.capture('cmd');
      let cg = table.querySelector('colgroup');
      if (cg) cg.remove();
      cg = document.createElement('colgroup');
      widths.forEach(w => { const col = document.createElement('col'); col.style.width = w + 'px'; cg.appendChild(col); });
      table.insertBefore(cg, table.firstChild);
      table.style.width = widths.reduce((a, b) => a + b, 0) + 'px';
      const ci = pos.c + (td.colSpan || 1) - 1;
      drag = { table, cg, ci, startX: e.clientX, w0: widths[ci], w1: widths[ci + 1], z };
    });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.startX) / drag.z;
      const a = Math.max(16, drag.w0 + dx), b = Math.max(16, drag.w1 - (a - drag.w0));
      drag.cg.children[drag.ci].style.width = a + 'px';
      if (drag.cg.children[drag.ci + 1]) drag.cg.children[drag.ci + 1].style.width = b + 'px';
    });
    window.addEventListener('mouseup', () => { if (drag) { drag = null; FW.afterChange(); } });
  })();

  // ======================================================== IMAGES (select + resize)
  FW.selectedImage = null;
  const handles = $('#img-handles');
  FW.positionImageHandles = () => {
    const img = FW.selectedImage;
    if (!img || !document.contains(img)) { handles.hidden = true; FW.selectedImage = null; return; }
    const z = FW.view.zoom;
    const ir = img.getBoundingClientRect(), zr = $('#zoom-inner').getBoundingClientRect();
    handles.hidden = false;
    handles.style.left = (ir.left - zr.left) / z + 'px';
    handles.style.top = (ir.top - zr.top) / z + 'px';
    handles.style.width = ir.width / z + 'px';
    handles.style.height = ir.height / z + 'px';
  };
  FW.selectImage = (img) => {
    if (FW.selectedImage && FW.selectedImage !== img) FW.selectedImage.classList.remove('img-selected');
    FW.selectedImage = img;
    if (img) {
      img.classList.add('img-selected');
      const r = document.createRange(); r.selectNode(img);
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    }
    FW.positionImageHandles();
  };
  editor.addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'IMG') { e.preventDefault(); FW.selectImage(e.target); }
    else if (FW.selectedImage) { FW.selectedImage.classList.remove('img-selected'); FW.selectedImage = null; FW.positionImageHandles(); }
  });
  (() => {
    let drag = null;
    handles.addEventListener('mousedown', (e) => {
      const h = e.target.dataset.h; if (!h || !FW.selectedImage) return;
      e.preventDefault(); e.stopPropagation();
      const img = FW.selectedImage;
      FW.capture('cmd');
      drag = { h, img, sx: e.clientX, sy: e.clientY, w: img.width, hgt: img.height, ratio: img.width / img.height, z: FW.view.zoom };
    });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.sx) / drag.z, dy = (e.clientY - drag.sy) / drag.z;
      const maxW = FW.page.width - FW.page.margins.left - FW.page.margins.right;
      let w = drag.w, h = drag.hgt;
      if (drag.h === 'e') w = drag.w + dx;
      else if (drag.h === 's') h = drag.hgt + dy;
      else { w = drag.w + dx; h = w / drag.ratio; }
      w = Math.max(10, Math.min(maxW, w)); h = Math.max(10, h);
      if (drag.h === 'se') h = w / drag.ratio;
      drag.img.width = Math.round(w); drag.img.height = Math.round(h);
      FW.positionImageHandles();
    });
    window.addEventListener('mouseup', () => { if (drag) { drag = null; FW.afterChange(); } });
  })();
  FW.imageSizeDialog = async () => {
    const img = FW.selectedImage; if (!img) return;
    const r = await FW.dialog({
      title: 'Picture Size', width: 300,
      body: `<div class="grid2"><span>Width:</span><input type="text" id="is-w" value="${FW.fmtLen(img.width)}"><span>Height:</span><input type="text" id="is-h" value="${FW.fmtLen(img.height)}"></div><div class="chkrow" style="margin-top:8px"><input type="checkbox" id="is-lock" checked><label for="is-lock">Lock aspect ratio</label></div>`,
      buttons: [{ label: 'Reset', value: 'reset', left: true }, { label: 'OK', value: 'ok', default: true }, { label: 'Cancel', value: 'cancel', cancel: true }],
      onInit: (el) => {
        const w = el.querySelector('#is-w'), h = el.querySelector('#is-h'), lock = el.querySelector('#is-lock');
        const ratio = img.width / img.height;
        w.addEventListener('input', () => { const v = FW.parseLen(w.value); if (lock.checked && v > 0) h.value = FW.fmtLen(v / ratio); });
        h.addEventListener('input', () => { const v = FW.parseLen(h.value); if (lock.checked && v > 0) w.value = FW.fmtLen(v * ratio); });
      },
    });
    if (r.value === 'reset') FW.mutate(() => { const maxW = FW.page.width - FW.page.margins.left - FW.page.margins.right; let w = img.naturalWidth, h = img.naturalHeight; if (w > maxW) { h = h * maxW / w; w = maxW; } img.width = Math.round(w); img.height = Math.round(h); });
    if (r.value === 'ok') { const W = FW.parseLen(r.el.querySelector('#is-w').value), Hh = FW.parseLen(r.el.querySelector('#is-h').value); if (W > 0 && Hh > 0) FW.mutate(() => { img.width = Math.round(W); img.height = Math.round(Hh); }); }
    FW.positionImageHandles();
  };

  // ======================================================== FIND & REPLACE
  const textIndex = () => {
    const nodes = []; let text = ''; let lastBlock = null;
    const w = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode;
      const b = FW.blockOf(n);
      if (lastBlock && b !== lastBlock) text += '\n';
      lastBlock = b;
      nodes.push({ n, start: text.length });
      text += n.data;
    }
    return { nodes, text };
  };
  const posToPoint = (idx, pos, preferEnd) => {
    let lo = 0, hi = idx.nodes.length - 1, best = 0;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (idx.nodes[mid].start <= pos) { best = mid; lo = mid + 1; } else hi = mid - 1; }
    let e = idx.nodes[best];
    if (preferEnd && pos === e.start && best > 0) { const p = idx.nodes[best - 1]; if (p.start + p.n.length === pos) e = p; }
    return { node: e.n, offset: Math.min(e.n.length, pos - e.start) };
  };
  const pointToPos = (idx, node, offset) => {
    if (node.nodeType === 3) { const e = idx.nodes.find(x => x.n === node); return e ? e.start + offset : 0; }
    // element boundary: find first text node after it
    const r = document.createRange(); r.setStart(node, offset);
    for (const e of idx.nodes) { if (r.comparePoint(e.n, 0) >= 0) return e.start; }
    return idx.text.length;
  };
  const AR_MARKS = '[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*';
  FW.buildRegex = (q, opts) => {
    if (!q) return null;
    let src;
    const arabic = FW.RTL_RE.test(q);
    if (arabic) {
      // ignore tashkeel / kashida unless asked to match them; optionally treat all alef forms as equal
      if (!opts.matchDiacritics) q = q.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
      if (!opts.matchKashida) q = q.replace(/\u0640/g, '');
    }
    const escChar = (c) => /[.*+?^${}()|[\]\\]/.test(c) ? '\\' + c : c;
    const one = (c) => {
      if (opts.wildcards && c === '*') return '[^\\n]*?';
      if (opts.wildcards && c === '?') return '.';
      if (arabic && !opts.matchAlefHamza && /[اأإآٱ]/.test(c)) return '[اأإآٱ]';
      if (arabic && !opts.matchAlefHamza && /[ىي]/.test(c)) return '[ىي]';
      if (arabic && !opts.matchAlefHamza && /[ةه]/.test(c)) return '[ةه]';
      return escChar(c);
    };
    if (arabic) src = Array.from(q).map(c => one(c) + (/[\u0600-\u06FF]/.test(c) ? AR_MARKS : '')).join('');
    else if (opts.wildcards) src = Array.from(q).map(one).join('');
    else src = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (opts.whole) src = `(?<![\\p{L}\\p{N}_])${src}(?![\\p{L}\\p{N}_])`;
    try { return new RegExp(src, 'gu' + (opts.matchCase ? '' : 'i')); } catch { return null; }
  };
  FW.findAll = (q, opts = {}) => {
    const re = FW.buildRegex(q, opts);
    const idx = textIndex();
    const out = [];
    if (!re) return { idx, matches: out };
    let m;
    while ((m = re.exec(idx.text)) && out.length < 5000) {
      if (!m[0].length) { re.lastIndex++; continue; }
      out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    }
    return { idx, matches: out };
  };
  FW.matchRange = (idx, m) => {
    const a = posToPoint(idx, m.start), b = posToPoint(idx, m.end, true);
    const r = document.createRange(); r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset);
    return r;
  };
  FW.highlightMatches = (q, opts) => {
    if (!window.CSS || !CSS.highlights) return 0;
    CSS.highlights.delete('fw-search'); CSS.highlights.delete('fw-current');
    if (!q) return 0;
    const { idx, matches } = FW.findAll(q, opts);
    const ranges = matches.map(m => FW.matchRange(idx, m));
    if (ranges.length) CSS.highlights.set('fw-search', new Highlight(...ranges));
    return matches.length;
  };
  FW.clearHighlights = () => { if (window.CSS && CSS.highlights) { CSS.highlights.delete('fw-search'); CSS.highlights.delete('fw-current'); } };
  FW.findNext = (q, opts = {}, backwards = false) => {
    const { idx, matches } = FW.findAll(q, opts);
    if (!matches.length) return null;
    const r = FW.range() || FW.lastRange;
    let pos = 0;
    if (r) pos = backwards ? pointToPos(idx, r.startContainer, r.startOffset) : pointToPos(idx, r.endContainer, r.endOffset);
    let m = backwards ? [...matches].reverse().find(x => x.end <= pos) : matches.find(x => x.start >= pos);
    let wrapped = false;
    if (!m) { m = backwards ? matches[matches.length - 1] : matches[0]; wrapped = true; }
    const range = FW.matchRange(idx, m);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(range);
    FW.lastRange = range.cloneRange();
    if (window.CSS && CSS.highlights) CSS.highlights.set('fw-current', new Highlight(range));
    FW.scrollToRange(range);
    return { wrapped, count: matches.length, index: matches.indexOf(m) };
  };
  FW.scrollToRange = (range) => {
    const rect = range.getBoundingClientRect();
    const ws = FW.workspace.getBoundingClientRect();
    if (rect.top < ws.top + 30 || rect.bottom > ws.bottom - 30) FW.workspace.scrollTop += rect.top - ws.top - ws.height / 3;
    if (rect.left < ws.left || rect.right > ws.right) FW.workspace.scrollLeft += rect.left - ws.left - ws.width / 3;
  };
  FW.replaceCurrent = (q, rep, opts) => {
    const r = FW.range();
    const re = FW.buildRegex(q, opts);
    if (r && re && !r.collapsed) {
      const t = r.toString(); re.lastIndex = 0;
      const m = re.exec(t);
      if (m && m.index === 0 && m[0].length === t.length) {
        FW.capture('cmd');
        FW.exec('insertText', rep);
        FW.afterChange();
      }
    }
    return FW.findNext(q, opts);
  };
  FW.replaceAll = (q, rep, opts) => {
    const { idx, matches } = FW.findAll(q, opts);
    if (!matches.length) return 0;
    FW.capture('cmd');
    const ranges = matches.map(m => FW.matchRange(idx, m));
    for (let i = ranges.length - 1; i >= 0; i--) {
      const r = ranges[i];
      const sc = r.startContainer;
      if (sc.nodeType === 3 && r.endContainer === sc) { sc.replaceData(r.startOffset, r.endOffset - r.startOffset, rep); }
      else { r.deleteContents(); r.insertNode(document.createTextNode(rep)); }
    }
    editor.normalize();
    FW.afterChange();
    return matches.length;
  };

  FW.findDialog = async (tab = 'find') => {
    FW.restoreSelection();
    const r0 = FW.range();
    const initial = r0 && !r0.collapsed && r0.toString().length < 80 ? r0.toString() : (FW.lastFind || '');
    let active = tab;
    const body = document.createElement('div');
    body.innerHTML = `
      <div class="tabs"><button data-t="find">Find</button><button data-t="replace">Replace</button><button data-t="goto">Go To</button></div>
      <div data-p="fr">
        <div class="grid2"><span>Find what:</span><input type="text" id="fd-q" style="width:300px" value="${esc(initial)}" autofocus>
        <span class="rep-row">Replace with:</span><input class="rep-row" type="text" id="fd-r" style="width:300px" value="${esc(FW.lastReplace || '')}"></div>
        <div style="display:flex;gap:16px;margin-top:10px"><div><div class="chkrow"><input type="checkbox" id="fd-case"><label for="fd-case">Match case</label></div><div class="chkrow"><input type="checkbox" id="fd-whole"><label for="fd-whole">Find whole words only</label></div><div class="chkrow"><input type="checkbox" id="fd-wild"><label for="fd-wild">Use wildcards (* and ?)</label></div></div><div><div class="chkrow"><input type="checkbox" id="fd-diac"><label for="fd-diac">Match diacritics</label></div><div class="chkrow"><input type="checkbox" id="fd-kash"><label for="fd-kash">Match kashida</label></div><div class="chkrow"><input type="checkbox" id="fd-alef"><label for="fd-alef">Match alef hamza</label></div></div></div>
        <div id="fd-msg" class="hint" style="margin-top:6px;min-height:15px"></div>
      </div>
      <div data-p="goto" hidden><div class="grid2"><span>Enter page number:</span><input type="number" id="fd-page" min="1" value="1" style="width:120px"></div><div class="hint" style="margin-top:6px">The document has <span id="fd-pages"></span> page(s).</div></div>`;
    const opts = () => ({ matchCase: body.querySelector('#fd-case').checked, whole: body.querySelector('#fd-whole').checked, wildcards: body.querySelector('#fd-wild').checked, matchDiacritics: body.querySelector('#fd-diac').checked, matchKashida: body.querySelector('#fd-kash').checked, matchAlefHamza: body.querySelector('#fd-alef').checked });
    const msg = (t) => { body.querySelector('#fd-msg').textContent = t; };
    const setTab = (t, el) => {
      active = t;
      body.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.t === t));
      body.querySelector('[data-p=fr]').hidden = t === 'goto';
      body.querySelector('[data-p=goto]').hidden = t !== 'goto';
      body.querySelectorAll('.rep-row').forEach(e => e.hidden = t !== 'replace');
      if (el) {
        el.querySelector('.dlg-title span').textContent = 'Find and Replace';
        el.querySelector('#fd-replace').hidden = t !== 'replace';
        el.querySelector('#fd-replaceall').hidden = t !== 'replace';
        el.querySelector('#fd-highlight').hidden = t !== 'find';
        el.querySelector('#fd-next').textContent = t === 'goto' ? 'Go To' : 'Find Next';
      }
      body.querySelector('#fd-pages').textContent = FW.pageCount;
    };
    await FW.dialog({
      title: 'Find and Replace', width: 470, body,
      buttons: [
        { label: 'Reading Highlight', value: 'highlight', id: 'fd-highlight', left: true },
        { label: 'Replace', value: 'replace', id: 'fd-replace' },
        { label: 'Replace All', value: 'replaceall', id: 'fd-replaceall' },
        { label: 'Find Next', value: 'next', default: true, id: 'fd-next' },
        { label: 'Cancel', value: 'cancel', cancel: true },
      ],
      onInit: (el) => {
        body.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.t, el)));
        setTab(active, el);
      },
      onButton: (v) => {
        if (v === 'cancel') { FW.clearHighlights(); return true; }
        const q = body.querySelector('#fd-q').value, rep = body.querySelector('#fd-r').value;
        FW.lastFind = q; FW.lastReplace = rep;
        if (v === 'next' && active === 'goto') { FW.gotoPage(parseInt(body.querySelector('#fd-page').value, 10) || 1); return true; }
        if (!q) { msg('Type something to find.'); return false; }
        if (v === 'next') { const res = FW.findNext(q, opts()); msg(!res ? `Noon Writer cannot find "${q}".` : res.wrapped ? 'Reached the end of the document; continued from the beginning.' : `Match ${res.index + 1} of ${res.count}`); }
        else if (v === 'highlight') { const n = FW.highlightMatches(q, opts()); msg(`${n} item(s) highlighted.`); }
        else if (v === 'replace') { const res = FW.replaceCurrent(q, rep, opts()); msg(res ? '' : 'No more matches.'); }
        else if (v === 'replaceall') { const n = FW.replaceAll(q, rep, opts()); msg(n ? `All done. ${n} replacement(s) made.` : `Noon Writer cannot find "${q}".`); }
        return false;
      },
    });
  };

  FW.gotoPage = (n) => {
    n = Math.max(1, Math.min(FW.pageCount, n));
    const stride = FW.page.height + FW.view.gap;
    const z = FW.view.zoom;
    const outer = $('#zoom-outer');
    FW.workspace.scrollTop = outer.offsetTop + (n - 1) * stride * z - 10;
    // place caret on the first block of that page
    const top = (n - 1) * stride + FW.page.margins.top;
    const eRect = editor.getBoundingClientRect();
    const blocks = $$(FW.BLOCK_SEL, editor).filter(b => FW.blockOf(b) === b);
    const b = blocks.find(x => (x.getBoundingClientRect().bottom - eRect.top) / z > top + 1);
    if (b) FW.placeCaret(b, 0);
    editor.focus({ preventScroll: true });
  };

  // ======================================================== SPELLING
  FW.spellingDialog = async () => {
    const AR = FW.ArSpell && FW.ArSpell.available() ? FW.ArSpell : null;
    if (!host.isMisspelled && !AR) { FW.alert(host.isWeb ? FW.t('Your browser checks spelling as you type: misspelled words are underlined in red. Hold Ctrl and right-click a word to see suggestions.') : 'Spell checking is not available.'); return; }
    if (AR) {
      if (AR.state() !== 'ready') FW.status(FW.t('Loading the Arabic dictionary…'), 8000);
      const ok = await AR.prepare(textIndex().text);
      if (!ok && !host.isMisspelled) { FW.alert(FW.t('The Arabic dictionary could not be loaded.')); return; }
    }
    const wrong = (w) => AR && AR.isArabic(w) ? AR.isWrong(w) : !!(host.isMisspelled && !/[\u0600-\u06FF]/.test(w) && host.isMisspelled(w));
    const ignored = FW.spellIgnored = FW.spellIgnored || new Set();
    const wordRe = /[\p{L}][\p{L}\p{M}'’]*[\p{L}]|[\p{L}]/gu;
    let startPos = 0;
    const tokenAt = (t, a, b) => { while (a > 0 && !/\s/.test(t[a - 1])) a--; while (b < t.length && !/\s/.test(t[b])) b++; return t.slice(a, b); };
    const findNextMisspelling = () => {
      const idx = textIndex();
      wordRe.lastIndex = startPos;
      let m, prev = null;
      while ((m = wordRe.exec(idx.text))) {
        const w = m[0].replace(/[’']$/, '');
        // Flag repeated words ("the the")
        if (FW.settings.flagRepeated !== false && prev && prev.word.toLowerCase() === w.toLowerCase() && /^[ \t\u00a0]+$/.test(idx.text.slice(prev.end, m.index)) && !ignored.has('\u0000' + w.toLowerCase()))
          return { idx, start: m.index, end: m.index + w.length, word: w, repeated: true, gapStart: prev.end };
        prev = { word: w, end: m.index + w.length };
        if (w.length < 2 || ignored.has(w) || /\d/.test(w)) continue;
        if (FW.spellSkip && FW.spellSkip(w, tokenAt(idx.text, m.index, m.index + w.length))) continue;
        if (wrong(w)) return { idx, start: m.index, end: m.index + w.length, word: w };
      }
      return null;
    };
    const finish = async () => { await FW.alert(FW.t('The spelling check is complete.'), FW.t('Spelling')); if (FW.settings.readability) FW.readabilityStats(); };
    let cur = findNextMisspelling();
    if (!cur) { await FW.alert('The spelling check is complete. No spelling errors were found.', 'Spelling'); if (FW.settings.readability) FW.readabilityStats(); return; }
    const body = document.createElement('div');
    body.innerHTML = `<label id="sp-what">Not in Dictionary:</label><div id="sp-ctx" dir="auto" style="border:1px solid #abadb3;background:#fff;height:62px;padding:6px;overflow:auto;user-select:text;line-height:1.5"></div>
      <label style="margin-top:8px">Suggestions:</label><div class="listbox" id="sp-sug" style="height:110px"></div>
      <div class="hint" style="margin-top:6px">${esc(FW.t('Dictionary language:'))} <span id="sp-lang" data-notr>${esc(navigator.language)}</span></div>`;
    const show = () => {
      const t = cur.idx.text;
      const a = Math.max(0, t.lastIndexOf('\n', cur.start - 1) + 1), b = t.indexOf('\n', cur.end);
      const line = t.slice(Math.max(a, cur.start - 120), b < 0 ? Math.min(t.length, cur.end + 120) : Math.min(b, cur.end + 120));
      const off = cur.start - Math.max(a, cur.start - 120);
      body.querySelector('#sp-ctx').innerHTML = esc(line.slice(0, off)) + `<span style="color:#c00;font-weight:600">${esc(cur.word)}</span>` + esc(line.slice(off + cur.word.length));
      body.querySelector('#sp-what').textContent = FW.t(cur.repeated ? 'Repeated Word:' : 'Not in Dictionary:');
      const isAr = AR && !cur.repeated && AR.isArabic(cur.word);
      const sb = body.querySelector('#sp-sug');
      const fill = (sugs) => { sb.innerHTML = sugs.length ? sugs.map((s, i) => `<div class="${i === 0 ? 'sel' : ''}"${isAr ? ' dir="rtl"' : ''}>${esc(s)}</div>`).join('') : `<div style="color:#888">${esc(FW.t('(No Suggestions)'))}</div>`; };
      body.querySelector('#sp-lang').textContent = isAr ? FW.t('Arabic language') : navigator.language;
      if (isAr) { sb.innerHTML = `<div style="color:#888">…</div>`; const w = cur.word; AR.suggest(w).then(l => { if (cur && cur.word === w) fill(l); }); }
      else fill(cur.repeated ? [FW.t('(delete repeated word)')] : (host.suggestions ? host.suggestions(cur.word) || [] : []));
      const range = FW.matchRange(cur.idx, cur);
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(range);
      FW.scrollToRange(range);
    };
    const chosen = () => { const s = body.querySelector('#sp-sug .sel'); return s ? s.textContent : null; };
    const advance = (fromEnd) => { startPos = fromEnd; cur = findNextMisspelling(); if (!cur) return false; show(); return true; };
    await FW.dialog({
      title: FW.t('Spelling'), width: 440, body, restoreFocus: false,
      buttons: [{ label: 'Ignore Once', value: 'ignore' }, { label: 'Ignore All', value: 'ignoreall' }, { label: 'Add to Dictionary', value: 'add' }, { label: 'Change', value: 'change', default: true }, { label: 'Change All', value: 'changeall' }, { label: 'Close', value: 'close', cancel: true }],
      onInit: (el) => {
        el.querySelector('.dlg-foot').style.flexWrap = 'wrap';
        body.querySelector('#sp-sug').addEventListener('click', (e) => { const d = e.target.closest('div[class], div'); if (!d || d.parentElement.id !== 'sp-sug') return; body.querySelectorAll('#sp-sug div').forEach(x => x.classList.remove('sel')); d.classList.add('sel'); });
        body.querySelector('#sp-sug').addEventListener('dblclick', () => el.querySelector('.btn.default').click());
        show();
      },
      onButton: (v, el) => {
        if (v === 'close') return true;
        let done;
        if (v === 'ignore') done = !advance(cur.end);
        else if (v === 'ignoreall') { ignored.add(cur.repeated ? '\u0000' + cur.word.toLowerCase() : cur.word); if (AR && !cur.repeated && AR.isArabic(cur.word)) AR.ignoreAll(cur.word); done = !advance(cur.repeated ? cur.end : cur.start); }
        else if (v === 'add') {
          if (!cur.repeated && AR && AR.isArabic(cur.word)) AR.addWord(cur.word);
          else if (!cur.repeated) { host.spellAdd(cur.word); FW.settings.customWords = Array.from(new Set((FW.settings.customWords || []).concat(cur.word))); host.setSettings(FW.settings); }
          ignored.add(cur.word); done = !advance(cur.repeated ? cur.end : cur.start);
        }
        else if (cur.repeated && (v === 'change' || v === 'changeall')) {
          // delete the repeated word together with the space before it
          const range = FW.matchRange(cur.idx, { start: cur.gapStart, end: cur.end });
          FW.capture('cmd'); range.deleteContents(); editor.normalize(); FW.afterChange();
          done = !advance(cur.gapStart);
        }
        else if (v === 'change' || v === 'changeall') {
          const rep = chosen();
          if (!rep) return false;
          if (v === 'changeall') { FW.replaceAll(cur.word, rep, { matchCase: true, whole: true }); done = !advance(cur.start); }
          else {
            const range = FW.matchRange(cur.idx, cur);
            FW.capture('cmd');
            range.deleteContents(); range.insertNode(document.createTextNode(rep));
            editor.normalize(); FW.afterChange();
            done = !advance(cur.start + rep.length);
          }
        }
        if (done) { setTimeout(finish, 0); return true; }
        return false;
      },
    });
  };

  // ======================================================== COMMENTS
  FW.newComment = async () => {
    FW.restoreSelection();
    let r = FW.range();
    if (!r) return;
    if (r.collapsed) { const s = window.getSelection(); s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word'); r = s.getRangeAt(0); }
    if (r.collapsed) { FW.alert('Select some text to comment on.'); return; }
    const saved = r.cloneRange();
    const author = FW.settings.userName || 'Author';
    const res = await FW.dialog({ title: 'New Comment', width: 380, body: `<label style="margin-bottom:4px">Comment by <b>${esc(author)}</b>:</label><textarea id="cm-t" rows="5" style="width:100%" autofocus></textarea>`, restoreFocus: false });
    editor.focus();
    if (res.value !== 'ok') return;
    const text = res.el.querySelector('#cm-t').value.trim();
    if (!text) return;
    FW.capture('cmd');
    const id = 'c' + Date.now().toString(36);
    // wrap each text node segment separately so block structure is preserved
    const nodes = [];
    const w = document.createTreeWalker(saved.commonAncestorContainer.nodeType === 3 ? saved.commonAncestorContainer.parentNode : saved.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (saved.intersectsNode(w.currentNode)) nodes.push(w.currentNode);
    for (let n of nodes) {
      let s = n === saved.startContainer ? saved.startOffset : 0, e = n === saved.endContainer ? saved.endOffset : n.length;
      if (e <= s) continue;
      if (e < n.length) n.splitText(e);
      if (s > 0) n = n.splitText(s);
      const span = document.createElement('span');
      span.className = 'fw-comment'; span.dataset.cid = id; span.dataset.author = author; span.dataset.text = text; span.dataset.date = new Date().toISOString();
      span.title = `${author}: ${text}`;
      n.parentNode.insertBefore(span, n); span.appendChild(n);
    }
    FW.afterChange();
  };
  FW.deleteComment = () => {
    const c = FW.closest('.fw-comment');
    if (!c) { FW.status('Place the cursor in commented text to delete its comment.'); return; }
    FW.mutate(() => $$(`.fw-comment[data-cid="${c.dataset.cid}"]`, editor).forEach(s => { while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s); s.remove(); }));
  };
  FW.nextComment = () => {
    const all = $$('.fw-comment', editor);
    if (!all.length) { FW.status('There are no comments in this document.'); return; }
    const cur = FW.closest('.fw-comment');
    const ids = [...new Set(all.map(s => s.dataset.cid))];
    const i = cur ? ids.indexOf(cur.dataset.cid) : -1;
    const id = ids[(i + 1) % ids.length];
    const first = all.find(s => s.dataset.cid === id);
    $$('.fw-comment.active', editor).forEach(s => s.classList.remove('active'));
    $$(`.fw-comment[data-cid="${id}"]`, editor).forEach(s => s.classList.add('active'));
    FW.placeCaret(first.firstChild || first, 0);
    first.scrollIntoView({ block: 'center' });
    FW.status(`Comment [${first.dataset.author}]: ${first.dataset.text}`, 10000);
  };

  // ======================================================== WORD COUNT
  FW.stats = () => {
    const text = editor.innerText || '';
    const words = (text.match(/[^\s]+/g) || []).length;
    const chars = text.replace(/\n/g, '').length;
    const charsNoSp = text.replace(/\s/g, '').length;
    const blocks = $$(FW.BLOCK_SEL, editor).filter(b => FW.blockOf(b) === b && b.textContent.trim());
    let lines = 0;
    for (const b of blocks) { const lh = parseFloat(getComputedStyle(b).lineHeight) || 15; lines += Math.max(1, Math.round(b.clientHeight / lh)); }
    return { pages: FW.pageCount, words, chars, charsNoSp, paragraphs: blocks.length, lines };
  };
  FW.wordCountDialog = () => {
    const r = FW.range();
    const st = FW.stats();
    let selWords = null;
    if (r && !r.collapsed) selWords = (r.toString().match(/[^\s]+/g) || []).length;
    FW.dialog({
      title: 'Word Count', width: 300,
      body: `<div style="margin-bottom:6px">Statistics:</div><table class="stat-table"><tr><td>Pages</td><td>${st.pages}</td></tr><tr><td>Words</td><td>${st.words.toLocaleString()}</td></tr>${selWords !== null ? `<tr><td>Words in selection</td><td>${selWords.toLocaleString()}</td></tr>` : ''}<tr><td>Characters (no spaces)</td><td>${st.charsNoSp.toLocaleString()}</td></tr><tr><td>Characters (with spaces)</td><td>${st.chars.toLocaleString()}</td></tr><tr><td>Paragraphs</td><td>${st.paragraphs.toLocaleString()}</td></tr><tr><td>Lines</td><td>${st.lines.toLocaleString()}</td></tr></table>`,
      buttons: [{ label: 'Close', value: 'close', default: true, cancel: true }],
    });
  };

  // ======================================================== READ ALOUD
  FW.readAloud = () => {
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); FW.status('Stopped reading.'); return; }
    const r = FW.range();
    const text = r && !r.collapsed ? r.toString() : editor.innerText;
    if (!text.trim()) return;
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => FW.status('');
    speechSynthesis.speak(u);
    FW.status('Reading aloud… click Read Aloud again to stop.', 0);
  };

  // ======================================================== PASTE (sanitise)
  const ALLOWED_CSS = ['font-family', 'font-size', 'font-weight', 'font-style', 'color', 'background-color', 'text-decoration', 'text-decoration-line', 'text-align', 'vertical-align', 'line-height', 'margin-left', 'text-indent'];
  FW.sanitizeHTML = (html, mode = 'keep') => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const root = doc.body;
    root.querySelectorAll('script,style,meta,link,title,iframe,object,embed,form,input,button,select,textarea,svg,canvas,video,audio,noscript').forEach(e => e.remove());
    const walk = (el) => {
      for (const c of Array.from(el.childNodes)) {
        if (c.nodeType === 8) { c.remove(); continue; }
        if (c.nodeType !== 1) continue;
        const tag = c.tagName;
        if (/^O:P$|^W:|^V:|^O:/.test(tag)) { if (tag === 'O:P') c.replaceWith(...c.childNodes); else c.remove(); continue; }
        walk(c);
        // attributes
        for (const a of Array.from(c.attributes)) {
          const n = a.name.toLowerCase();
          if (n === 'href' && tag === 'A') { if (/^\s*javascript:/i.test(a.value)) c.removeAttribute('href'); continue; }
          if ((n === 'src' && tag === 'IMG') || ((n === 'width' || n === 'height') && tag === 'IMG') || ((n === 'colspan' || n === 'rowspan') && /^T[DH]$/.test(tag)) || (n === 'start' && tag === 'OL')) continue;
          if (n === 'class' && /fw-pagebreak|fw-comment|fw-noborder|Title|Subtitle|Quote|IntenseQuote|NoSpacing|TextBox/.test(a.value) && mode === 'internal') continue;
          if (n === 'contenteditable' && mode === 'internal') continue;
          if (n.startsWith('data-') && mode === 'internal') continue;
          if (n === 'style' && mode !== 'merge') {
            const keep = [];
            for (const prop of ALLOWED_CSS) { const v = c.style.getPropertyValue(prop); if (v && !/var\(/.test(v)) keep.push(`${prop}:${v}`); }
            if (keep.length) c.setAttribute('style', keep.join(';')); else c.removeAttribute('style');
            continue;
          }
          c.removeAttribute(a.name);
        }
        if (mode === 'merge' && /^(B|STRONG|I|EM|U|S|STRIKE|SUB|SUP)$/.test(tag) === false && /^(SPAN|FONT)$/.test(tag)) { c.replaceWith(...c.childNodes); continue; }
        if (/^(SPAN|FONT)$/.test(tag) && !c.attributes.length) { c.replaceWith(...c.childNodes); continue; }
        if (tag === 'STRONG') { const b = doc.createElement('b'); b.append(...c.childNodes); c.replaceWith(b); continue; }
        if (tag === 'EM') { const i = doc.createElement('i'); i.append(...c.childNodes); c.replaceWith(i); continue; }
        if (/^(SECTION|ARTICLE|MAIN|HEADER|FOOTER|NAV|ASIDE|FIGURE|FIGCAPTION|CENTER)$/.test(tag)) { const d = doc.createElement('div'); d.append(...c.childNodes); c.replaceWith(d); continue; }
        if (tag === 'H5' || tag === 'H6') { const h = doc.createElement('h4'); h.append(...c.childNodes); c.replaceWith(h); continue; }
        if (tag === 'TH') { const td = doc.createElement('td'); for (const a of c.attributes) td.setAttribute(a.name, a.value); td.append(...c.childNodes); c.replaceWith(td); continue; }
      }
    };
    walk(root);
    // Word-generated empty paragraphs with &nbsp; → <br>
    root.querySelectorAll('p').forEach(p => { if (!p.textContent.replace(/\u00a0/g, '').trim() && !p.querySelector('img,br')) p.innerHTML = '<br>'; });
    return root.innerHTML.replace(/\n(?![^<]*>)/g, ' ');
  };
  FW.textToHTML = (t) => {
    const lines = t.replace(/\r\n?/g, '\n').split('\n');
    if (lines.length === 1) return esc(lines[0]);
    return lines.map(l => `<p>${l ? esc(l) : '<br>'}</p>`).join('');
  };
  FW.paste = async (mode = 'keep', clipboardData = null) => {
    FW.restoreSelection();
    { const b0 = FW.currentBlock(); FW._dirCandidate = b0 && !b0.textContent.trim() ? b0 : null; }
    let html = '', text = '';
    let imageFile = null;
    if (clipboardData) {
      html = clipboardData.getData('text/html'); text = clipboardData.getData('text/plain');
      for (const it of clipboardData.items || []) if (it.kind === 'file' && it.type.startsWith('image/')) imageFile = it.getAsFile();
    } else {
      try {
        const items = await navigator.clipboard.read();
        for (const it of items) {
          if (it.types.includes('text/html')) html = await (await it.getType('text/html')).text();
          if (it.types.includes('text/plain')) text = await (await it.getType('text/plain')).text();
          const imgType = it.types.find(t => t.startsWith('image/'));
          if (imgType && !html) imageFile = await it.getType(imgType);
        }
      } catch {
        try { text = await navigator.clipboard.readText(); } catch { host.nativeEdit(mode === 'text' ? 'pasteText' : 'paste'); return; }
      }
    }
    if (imageFile && !html && mode !== 'text') {
      const fr = new FileReader();
      fr.onload = () => FW.insertImage(fr.result);
      fr.readAsDataURL(imageFile);
      return;
    }
    FW.capture('cmd');
    if (mode === 'text' || !html) {
      FW.exec('insertHTML', FW.textToHTML(text || ''), false);
    } else {
      const internal = /data-fw-internal|fw-pagebreak|class="(?:Title|Subtitle|Quote|IntenseQuote|NoSpacing)"/.test(html);
      const clean = FW.sanitizeHTML(html.replace(/^[\s\S]*<!--StartFragment-->|<!--EndFragment-->[\s\S]*$/g, ''), internal && mode === 'keep' ? 'internal' : mode);
      FW.exec('insertHTML', clean, false);
    }
    FW.autoDirection && FW.autoDirection();
    FW.afterChange();
  };
})();
