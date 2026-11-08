/* Noon Writer — File › Options and the behaviour behind each option:
   measurement units, Mini Toolbar, colour schemes, ScreenTips, AutoCorrect, display/print options,
   Customize Ribbon and quick buttons. */
(function () {
  'use strict';
  const { $, $$, esc, editor } = FW;
  const isWeb = () => !!host.isWeb;

  // ======================================================== DEFAULTS
  const AC_ENTRIES = [
    ['(c)', '©'], ['(r)', '®'], ['(tm)', '™'], ['(e)', '€'], ['...', '…'], ['->', '→'], ['<-', '←'], ['=>', '⇒'], ['<=', '⇐'], ['<=>', '⇔'],
    ['abbout', 'about'], ['accomodate', 'accommodate'], ['acheive', 'achieve'], ['acn', 'can'], ['adn', 'and'], ['alot', 'a lot'], ['beleive', 'believe'],
    ['becuase', 'because'], ['cant', "can't"], ['definately', 'definitely'], ['didnt', "didn't"], ['doesnt', "doesn't"], ['dont', "don't"],
    ['enviroment', 'environment'], ['existance', 'existence'], ['goverment', 'government'], ['i', 'I'], ['im', "I'm"], ['independant', 'independent'],
    ['isnt', "isn't"], ['neccessary', 'necessary'], ['occured', 'occurred'], ['occurence', 'occurrence'], ['recieve', 'receive'], ['reccomend', 'recommend'],
    ['seperate', 'separate'], ['succesful', 'successful'], ['teh', 'the'], ['thier', 'their'], ['tommorow', 'tomorrow'], ['truely', 'truly'],
    ['untill', 'until'], ['wasnt', "wasn't"], ['wich', 'which'], ['wierd', 'weird'], ['wont', "won't"], ['youre', "you're"],
  ];
  const DEFAULTS = {
    // General
    miniToolbar: true, colorScheme: 'teal', screenTips: 'desc',
    // Display
    showHighlight: true, docTooltips: true, marksPara: false, marksAnchors: false, printDrawings: true, printBg: false,
    // Proofing
    ac: { twoCaps: true, capSentence: true, capDays: true, capsLock: true, replace: true, smartQuotes: true, fractions: true, ordinals: true, dashes: true, autoBullets: true, autoNumbers: true, entries: null },
    ignoreUpper: true, ignoreUrls: true, flagRepeated: true, readability: false, customWords: [], arSpell: true, arSpellMode: 'both',
    // Save
    saveFormat: 'docx', keepLastAutosave: true, defaultDir: '', backup: false,
    // Language
    spellLangs: null,
    // Advanced
    typingReplaces: true, dragDrop: true, ctrlClick: true, pasteSame: 'keep', pasteOther: 'keep',
    showBg: true, picPlaceholders: false, showDrawings: true, textBoundaries: false, cropMarks: true, fieldCodes: false, fieldShading: 'selected',
    recentCount: 25, units: '', shortcutsInTips: true, hScroll: true, vScroll: true, disableHwAccel: false,
    draftOnOpen: false, mailingAddress: '',
    numerals: 'arabic', monthNames: 'arabic',
    defaultBorderMode: 'missing', defaultBorderArt: 'basicWideOutline', defaultBorderWidth: 10, defaultBorderNew: false,
    // Trust Center
    removePersonal: false, warnComments: false,
    // Customize Ribbon / quick buttons
    ribbon: { hiddenTabs: [], hiddenGroups: [], custom: [] },
    qatList: null, qatBelow: false,
  };
  const QAT_DEFAULT = ['save', 'undo', 'redo'];
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /** Fill in missing settings (called once the saved settings are loaded). */
  FW.ensureSettings = () => {
    const s = FW.settings;
    for (const [k, v] of Object.entries(DEFAULTS)) {
      if (s[k] === undefined) s[k] = clone(v);
      else if (v && typeof v === 'object' && !Array.isArray(v)) s[k] = Object.assign(clone(v), s[k]);
    }
    // 2.0.1: digits now follow the document like Word (0-9) unless the user picked another mode
    if (!s.numeralsV2) { if (s.numerals === 'context') s.numerals = 'arabic'; s.numeralsV2 = true; }
    if (!s.ac.entries) s.ac.entries = AC_ENTRIES.map(e => e.slice());
    if (!Array.isArray(s.qatList)) {
      // older versions kept on/off flags for three extra buttons
      const old = s.qat || {};
      s.qatList = QAT_DEFAULT.concat(['quickPrint', 'new', 'open'].filter(k => old[k]));
    }
    return s;
  };

  // ======================================================== MEASUREMENT UNITS
  const UNITS = {
    in: { px: 96, suf: '"', arSuf: '"', name: 'Inches', dec: 2, step: 0.1, ruler: [96, 8, 1] },
    cm: { px: 96 / 2.54, suf: ' cm', arSuf: ' سم', name: 'Centimeters', dec: 2, step: 0.25, ruler: [96 / 2.54, 4, 1] },
    mm: { px: 96 / 25.4, suf: ' mm', arSuf: ' مم', name: 'Millimeters', dec: 1, step: 1, ruler: [960 / 25.4, 4, 10] },
    pt: { px: 96 / 72, suf: ' pt', arSuf: ' نقطة', name: 'Points', dec: 1, step: 1, ruler: [96, 8, 72] },
    pi: { px: 16, suf: ' pi', arSuf: ' بيكا', name: 'Picas', dec: 2, step: 0.5, ruler: [96, 6, 6] },
  };
  FW.UNITS = UNITS;
  FW.unitKey = () => (FW.settings.units && UNITS[FW.settings.units] ? FW.settings.units : (FW.lang && FW.lang() === 'ar' ? 'cm' : 'in'));
  FW.unit = () => UNITS[FW.unitKey()];
  FW.unitSuffix = () => (FW.lang && FW.lang() === 'ar' ? FW.unit().arSuf : FW.unit().suf);
  FW.toUnit = (px) => +((px || 0) / FW.unit().px).toFixed(FW.unit().dec);
  FW.fmtLen = (px) => FW.toUnit(px) + FW.unitSuffix();
  const SUFFIX = { '"': 'in', '”': 'in', in: 'in', inch: 'in', inches: 'in', 'بوصة': 'in', cm: 'cm', 'سم': 'cm', mm: 'mm', 'مم': 'mm', pt: 'pt', 'نقطة': 'pt', pi: 'pi', 'بيكا': 'pi', px: 'px' };
  /** Read a length typed by the user ("2.5 cm", "1\"", "36 pt", "3"); returns pixels or NaN. */
  FW.parseLen = (str) => {
    const s = String(str == null ? '' : str).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.');
    const m = s.match(/^(-?\d*\.?\d+)\s*(.*)$/);
    if (!m) return NaN;
    const n = parseFloat(m[1]); const suf = m[2].trim().toLowerCase();
    if (!suf) return n * FW.unit().px;
    const k = SUFFIX[suf];
    if (!k) return NaN;
    return k === 'px' ? n : n * UNITS[k].px;
  };
  FW.unitStep = () => FW.unit().step;

  // ======================================================== APPLY (display, colour scheme, ScreenTips…)
  FW.applyOptions = () => {
    const s = FW.ensureSettings();
    const B = document.body.classList;
    { const mig = { blue: 'teal', silver: 'light', black: 'dark' }; if (mig[s.colorScheme]) s.colorScheme = mig[s.colorScheme]; }
    for (const sc of ['teal', 'light', 'dark']) B.toggle('scheme-' + sc, s.colorScheme === sc);
    try { host.setOverlay && host.setOverlay({ color: s.colorScheme === 'light' ? '#f4f6f5' : s.colorScheme === 'dark' ? '#23292b' : '#0f6b6f', symbolColor: s.colorScheme === 'light' ? '#1f3b39' : '#ffffff', height: 40 }); } catch {}
    editor.classList.toggle('no-hl', !s.showHighlight);
    editor.classList.toggle('marks-para', !!s.marksPara);
    editor.classList.toggle('marks-anchors', !!s.marksAnchors);
    B.toggle('print-no-drawings', !s.printDrawings);
    B.toggle('print-no-bg', !s.printBg);
    B.toggle('no-pagebg', !s.showBg);
    editor.classList.toggle('pic-ph', !!s.picPlaceholders);
    B.toggle('no-drawings', !s.showDrawings);
    B.toggle('show-tbound', !!s.textBoundaries);
    B.toggle('no-crop', !s.cropMarks);
    B.toggle('field-codes', !!s.fieldCodes);
    B.toggle('fs-always', s.fieldShading === 'always');
    B.toggle('fs-never', s.fieldShading === 'never');
    B.toggle('no-hscroll', !s.hScroll);
    B.toggle('no-vscroll', !s.vScroll);
    if (s.numerals === 'system' && !systemNumerals) detectSystemNumerals().then(v => { systemNumerals = v; FW.applyNumerals(); });
    FW.applyNumerals();
    FW.applyQat();
    FW.applyRibbon();
    if (FW.applySpell) FW.applySpell();
    FW.drawRuler && FW.drawRuler();
    FW.updateRibbonState && FW.updateRibbonState();
    if (!s.miniToolbar) hideMini();
  };

  // ======================================================== NUMERAL (Arabic / Hindi / Context / System)
  // Digits are always stored as 0-9 (like Word); Hindi or Context only changes how they are drawn, using the small
  // "FW Hindi Digits" font (٠١٢٣٤٥٦٧٨٩ glyphs mapped onto 0-9) placed first in each font list through var(--fwd).
  let systemNumerals = null;
  const detectSystemNumerals = async () => {
    try { if (host.systemNumerals) { const v = await host.systemNumerals(); if (v) return v; } } catch {}
    try { return new Intl.NumberFormat(navigator.language).resolvedOptions().numberingSystem === 'arab' ? 'hindi' : (/^ar/i.test(navigator.language) ? 'context' : 'arabic'); } catch { return 'arabic'; }
  };
  FW.numeralMode = () => { const m = FW.settings.numerals || 'arabic'; return m === 'system' ? (systemNumerals || 'arabic') : m; };
  const DIGIT_FAMILIES = /^\s*["']?(FW Hindi Digits|FWNone)["']?\s*$/i;
  /** Font list without Noon Writer's internal digit font (for the Font box, dialogs and saved files). */
  FW.cleanFamily = (ff) => String(ff || '').replace(/var\(--fwd[^)]*\)\s*,?\s*/g, '').split(',').filter(x => x.trim() && !DIGIT_FAMILIES.test(x)).join(',').trim();
  const PREFIX = 'var(--fwd, FWNone), ';
  FW.applyDigitFonts = (root) => {
    const on = FW.numeralMode() !== 'arabic';
    const roots = root ? [root] : [editor, $('#sheets')].filter(Boolean);
    for (const r of roots) for (const el of r.querySelectorAll('[style*="font-family"]')) {
      const ff = el.style.fontFamily; if (!ff) continue;
      const has = ff.startsWith('var(--fwd');
      if (on && !has) el.style.fontFamily = PREFIX + FW.cleanFamily(ff);
      else if (!on && has) { const c = FW.cleanFamily(ff); if (c) el.style.fontFamily = c; else el.style.removeProperty('font-family'); }
    }
  };
  FW.applyNumerals = () => {
    const m = FW.numeralMode(), B = document.body.classList;
    B.toggle('num-hindi', m === 'hindi'); B.toggle('num-ctx', m === 'context');
    FW.applyDigitFonts();
  };
  // keep new and pasted text in step (fonts set by commands, the Font box or a paste)
  const wrap = (name) => { const orig = FW[name]; if (typeof orig !== 'function') return; FW[name] = function (...a) { const r = orig.apply(this, a); try { if (FW.numeralMode() !== 'arabic') FW.applyDigitFonts(name === 'renderSheets' ? $('#sheets') : editor); } catch {} return r; }; };
  setTimeout(() => { wrap('normalize'); wrap('renderSheets'); }, 0);
  /** Remove the internal digit font from HTML that leaves Noon Writer (copy, Save as Web Page). */
  FW.stripDigitFonts = (html) => String(html).replace(/var\(--fwd[^)]*\)\s*,\s*/g, '').replace(/(&quot;|["'])?FW Hindi Digits\1?\s*,\s*/g, '');

  // ======================================================== BOLD THAT DOES NOT LOOK BOLD
  // Some fonts (e.g. Sakkal Majalla with Kurdish presentation-form letters) draw "bold" exactly like regular,
  // while Word still thickens the text. Measure the ink of bold vs regular and thicken the letters ourselves when needed.
  const boldCache = new Map();
  let inkCanvas = null;
  const ink = (font, text) => {
    inkCanvas = inkCanvas || document.createElement('canvas');
    const c = inkCanvas; c.width = 420; c.height = 70;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, c.width, c.height); g.font = font; g.fillStyle = '#000'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText(text, c.width - 4, 35);
    const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 3; i < d.length; i += 4) n += d[i];
    return n;
  };
  const boldLooksRegular = (family, text) => {
    const sample = text.replace(/\s+/g, '').slice(0, 10);
    if (!sample || !/[^\x00-\x7F]/.test(sample)) return false;        // Latin fonts are fine
    const key = family + '|' + sample;
    if (!boldCache.has(key)) {
      const reg = ink(`400 40px ${family}`, sample), bold = ink(`700 40px ${family}`, sample);
      boldCache.set(key, reg > 0 && bold < reg * 1.05);
    }
    return boldCache.get(key);
  };
  FW.fixFakeBold = (root) => {
    const roots = root ? [root] : [editor, $('#sheets')].filter(Boolean);
    for (const r of roots) for (const el of r.querySelectorAll('b, strong, [style*="font-weight"]')) {
      const cs = getComputedStyle(el);
      const need = (parseInt(cs.fontWeight, 10) || 400) >= 600 && boldLooksRegular(FW.cleanFamily ? FW.cleanFamily(cs.fontFamily) || cs.fontFamily : cs.fontFamily, el.textContent);
      el.classList.toggle('fw-synbold', need);
      if (!el.getAttribute('class')) el.removeAttribute('class');
    }
  };
  const fbSoon = FW.debounce ? FW.debounce(() => FW.fixFakeBold(), 120) : () => FW.fixFakeBold();
  setTimeout(() => {
    for (const name of ['normalize', 'renderSheets']) { const orig = FW[name]; if (typeof orig !== 'function') continue; FW[name] = function (...a) { const r = orig.apply(this, a); try { fbSoon(); } catch {} return r; }; }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { boldCache.clear(); fbSoon(); });
  }, 0);

  // ScreenTips: none / without feature descriptions / without shortcut keys (applied lazily on hover)
  const SHORTCUT = /\s*\((?:Ctrl|Shift|Alt|F\d|Esc|Del)[^()]*\)|\s*\((?:[^()]*\+[^()]*)\)/g;
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest && e.target.closest('[title], [data-fw-tip]');
    if (!el || (el.closest('#editor') && !el.closest('.fw-textbox'))) return;
    const s = FW.settings;
    if (el.dataset.fwTip == null) { if (!el.getAttribute('title')) return; el.dataset.fwTip = el.getAttribute('title'); }
    const orig = el.getAttribute('title') && el.getAttribute('title') !== el.dataset.fwShown ? (el.dataset.fwTip = el.getAttribute('title')) : el.dataset.fwTip;
    let tip = orig;
    if (s.screenTips === 'none') { el.removeAttribute('title'); el.dataset.fwShown = ''; return; }
    if (s.screenTips === 'nodesc') {
      const lbl = el.querySelector(':scope > .lbl, :scope > span.lbl');
      const keys = (orig.match(SHORTCUT) || []).join('');
      if (lbl && lbl.textContent.trim()) tip = lbl.textContent.replace(/\s+/g, ' ').trim() + keys;
    }
    if (s.shortcutsInTips === false) tip = tip.replace(SHORTCUT, '');
    el.dataset.fwShown = tip;
    if (el.getAttribute('title') !== tip) el.setAttribute('title', tip);
  }, true);

  // ======================================================== MINI TOOLBAR
  const MINI = [['growFont', 'Grow Font'], ['shrinkFont', 'Shrink Font'], ['formatPainter', 'Format Painter'], ['|'], ['bold', 'Bold'], ['italic', 'Italic'], ['underline', 'Underline'],
    ['alignCenter', 'Center'], ['highlight', 'Text Highlight Color'], ['fontColor', 'Font Color'], ['|'], ['outdent', 'Decrease Indent'], ['indent', 'Increase Indent'], ['bullets', 'Bullets']];
  const ICON = { growFont: 'growFont', shrinkFont: 'shrinkFont', formatPainter: 'formatPainter', bold: 'bold', italic: 'italic', underline: 'underline', alignCenter: 'alignCenter', highlight: 'highlight', fontColor: 'fontColor', outdent: 'outdent', indent: 'indent', bullets: 'bullets' };
  let mini = null;
  const buildMini = () => {
    mini = document.createElement('div');
    mini.id = 'mini-tb';
    mini.innerHTML = MINI.map(([c, l]) => c === '|' ? '<span class="mt-sep"></span>' : `<button class="rb icon" data-cmd="${c}" title="${esc(l)}">${FW.icon(ICON[c], 16)}</button>`).join('');
    mini.addEventListener('mousedown', (e) => e.preventDefault());
    mini.addEventListener('click', () => setTimeout(() => { if (mini && !mini.hidden) placeMini(); }, 0));
    ($('#menu-layer') || document.body).appendChild(mini);
  };
  const hideMini = () => { if (mini) mini.hidden = true; };
  const placeMini = () => {
    const r = FW.range();
    if (!r || r.collapsed || !FW.inEditor(r.commonAncestorContainer)) { hideMini(); return; }
    const rects = r.getClientRects(); const rc = rects.length ? rects[0] : r.getBoundingClientRect();
    if (!rc || (!rc.width && !rc.height)) { hideMini(); return; }
    if (!mini) buildMini();
    mini.hidden = false;
    const w = mini.offsetWidth, h = mini.offsetHeight;
    const x = Math.max(4, Math.min(window.innerWidth - w - 4, rc.left - 6));
    const y = rc.top - h - 8 < 4 ? rc.bottom + 8 : rc.top - h - 8;
    mini.style.left = x + 'px'; mini.style.top = y + 'px';
    mini.classList.remove('near');
  };
  editor.addEventListener('mouseup', (e) => {
    if (!FW.settings.miniToolbar || e.button !== 0 || FW.selTB && FW.tbMode === 'frame') return;
    setTimeout(placeMini, 0);
  });
  document.addEventListener('mousedown', (e) => { if (mini && !mini.hidden && !mini.contains(e.target)) hideMini(); }, true);
  editor.addEventListener('keydown', (e) => { if (!e.shiftKey || !/Arrow|Home|End/.test(e.key)) hideMini(); });
  $('#workspace') && $('#workspace').addEventListener('scroll', hideMini);
  document.addEventListener('mousemove', (e) => {
    if (!mini || mini.hidden) return;
    const r = mini.getBoundingClientRect();
    const d = Math.max(r.left - e.clientX, e.clientX - r.right, r.top - e.clientY, e.clientY - r.bottom, 0);
    if (d > 140) { hideMini(); return; }
    mini.style.opacity = d < 8 ? 1 : Math.max(0.25, 1 - d / 120).toFixed(2);
  });

  // ======================================================== AUTOCORRECT (as you type)
  const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const FRACTIONS = { '1/2': '½', '1/4': '¼', '3/4': '¾' };
  const BOUNDARY = /[\s.,;:!?)\]}"'”’،؛؟]/;
  const caretText = () => {
    const sel = window.getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) return null;
    const n = sel.anchorNode;
    if (!n || n.nodeType !== 3 || !FW.inEditor(n) || n.parentElement.closest('.fw-field, a[href]')) return null;
    return { node: n, off: sel.anchorOffset };
  };
  const setCaret = (node, off) => { const r = document.createRange(); r.setStart(node, off); r.collapse(true); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); };
  const textBeforeInBlock = (node, off) => {
    const blk = FW.blockOf(node); if (!blk) return '';
    const r = document.createRange(); r.selectNodeContents(blk); r.setEnd(node, off);
    return r.toString();
  };
  // replace text [a, b) of a text node; the caret keeps its place relative to the text after it
  let caretAt = 0;
  const replaceIn = (node, a, b, text) => {
    FW.capture('cmd');
    node.data = node.data.slice(0, a) + text + node.data.slice(b);
    setCaret(node, Math.max(0, caretAt + text.length - (b - a)));
  };
  editor.addEventListener('beforeinput', (e) => {
    const s = FW.settings, ac = s.ac || {};
    // Typing replaces selected text (off: the typed text goes after the selection)
    if (e.inputType === 'insertText' && s.typingReplaces === false) {
      const sel = window.getSelection();
      if (sel.rangeCount && !sel.isCollapsed && FW.inEditor(sel.anchorNode)) { e.preventDefault(); sel.collapseToEnd(); document.execCommand('insertText', false, e.data); return; }
    }
    // "Straight quotes" with “smart quotes”
    if (ac.smartQuotes && e.inputType === 'insertText' && (e.data === '"' || e.data === "'")) {
      const c = caretText(); if (!c) return;
      const prev = c.node.data.slice(0, c.off).slice(-1);
      const open = !prev || /[\s(\[{<“‘—–-]/.test(prev);
      const ch = e.data === '"' ? (open ? '“' : '”') : (open ? '‘' : '’');
      e.preventDefault();
      document.execCommand('insertText', false, ch);
    }
  });
  editor.addEventListener('input', (e) => {
    const s = FW.settings, ac = s.ac || {};
    if (e.inputType !== 'insertText' || !e.data || !BOUNDARY.test(e.data.slice(-1))) return;
    const c = caretText(); if (!c) return;
    const { node } = c;
    caretAt = c.off;
    const end = c.off - 1;                           // position of the typed delimiter
    if (end < 0 || node.data[end] !== e.data.slice(-1)) return;
    const before = node.data.slice(0, end);
    const wm = before.match(/(\S+)$/); if (!wm) return;
    let word = wm[1]; const start = end - word.length;
    // AutoCorrect entries that start with punctuation, e.g. "(c)" → ©
    if (ac.replace && ac.entries) {
      const whole = ac.entries.find(([k]) => k === word && /^[^\p{L}\p{N}]/u.test(k));
      if (whole) { replaceIn(node, start, end, whole[1]); FW.afterChange(); return; }
    }
    // strip leading opening punctuation from the word
    const lead = word.match(/^[(\["“‘']+/); const wStart = start + (lead ? lead[0].length : 0); word = word.slice(lead ? lead[0].length : 0);
    if (!word) return;
    const blockText = textBeforeInBlock(node, wStart);
    // automatic bulleted / numbered lists: "* " or "1. " typed at the start of a paragraph
    if (e.data === ' ' && !blockText.trim() && start === wStart && !FW.closest('li')) {
      const startList = (cmd) => {
        FW.capture('cmd');
        const blk = FW.blockOf(node);
        node.data = node.data.slice(c.off);
        if (blk && !blk.textContent) { blk.innerHTML = '<br>'; FW.placeCaret(blk, 0); } else setCaret(node, 0);
        FW.run(cmd);
      };
      if (ac.autoBullets && /^[*•-]$/.test(word) && before.length === word.length) { startList('bullets'); return; }
      if (ac.autoNumbers && /^1[.)]$/.test(word) && before.length === word.length) { startList('numbering'); return; }
    }
    // AutoCorrect list (the replacement still goes through the capitalisation rules below)
    let origWord = null;
    if (ac.replace && ac.entries) {
      let rep = null;
      const exact = ac.entries.find(([k]) => k === word);
      if (exact) rep = exact[1];
      else if (/^[A-Z][a-z]+$/.test(word)) {
        // "Teh" → "The": a capitalised word uses the entry for its lower-case form
        const low = ac.entries.find(([k]) => k === word.toLowerCase());
        if (low && /^[a-z]/.test(low[1])) rep = low[1][0].toUpperCase() + low[1].slice(1);
      }
      if (rep != null && rep !== word) { origWord = word; word = rep; }
    }
    // fractions and ordinals
    if (origWord == null && ac.fractions && FRACTIONS[word]) { replaceIn(node, wStart, end, FRACTIONS[word]); FW.afterChange(); return; }
    if (origWord == null && ac.ordinals) {
      const om = word.match(/^(\d+)(st|nd|rd|th)$/i);
      if (om) {
        FW.capture('cmd');
        const after = node.splitText(wStart + om[1].length);
        const rest = after.splitText(om[2].length);
        const sup = document.createElement('sup'); after.parentNode.insertBefore(sup, after); sup.appendChild(after);
        setCaret(rest, 1); FW.afterChange(); return;
      }
    }
    // hyphens → dashes
    if (origWord == null && ac.dashes) {
      const dm = before.match(/(\S)--(\S+)$/);
      if (dm) { const at = end - dm[2].length - 2; replaceIn(node, at, at + 2, '—'); FW.afterChange(); return; }
      const em = before.match(/\S (--?) (\S+)$/);
      if (em) { const at = end - em[2].length - 1 - em[1].length; replaceIn(node, at, at + em[1].length, '–'); FW.afterChange(); return; }
    }
    // capitalisation rules (Latin letters only)
    let fixed = word;
    if (ac.twoCaps && /^[A-Z]{2}[a-z]{2,}$/.test(fixed)) fixed = fixed[0] + fixed.slice(1).toLowerCase();
    if (ac.capsLock && /^[a-z][A-Z]{2,}$/.test(fixed)) fixed = fixed[0].toUpperCase() + fixed.slice(1).toLowerCase();
    if (ac.capDays && DAYS.includes(fixed.toLowerCase()) && /^[a-z]/.test(fixed)) fixed = fixed[0].toUpperCase() + fixed.slice(1);
    if (ac.capSentence && /^[a-z]/.test(fixed) && (!blockText.trim() || /[.!?]["'”’)]*\s+$/.test(blockText)) && !/\.\w/.test(fixed) && !/^(e\.g|i\.e|etc)$/i.test(fixed.replace(/\.$/, ''))) {
      const prevWord = (blockText.match(/(\S+)\s+$/) || [])[1] || '';
      if (!/^(e\.g\.|i\.e\.|etc\.|vs\.|mr\.|mrs\.|dr\.|no\.)$/i.test(prevWord)) fixed = fixed[0].toUpperCase() + fixed.slice(1);
    }
    if (fixed !== (origWord == null ? word : origWord)) { replaceIn(node, wStart, end, fixed); FW.afterChange(); }
  });
  // dragging text (Allow text to be dragged and dropped)
  editor.addEventListener('dragstart', (e) => { if (FW.settings.dragDrop === false) e.preventDefault(); });

  /** Paste mode chosen in Options › Advanced (inside Noon Writer vs from other programs). */
  FW.defaultPasteMode = (cd) => {
    let html = '';
    try { html = cd ? cd.getData('text/html') : ''; } catch {}
    const internal = /data-fw-internal/.test(html);
    return (internal ? FW.settings.pasteSame : FW.settings.pasteOther) || 'keep';
  };

  // ======================================================== QUICK BUTTONS & RIBBON
  /** All commands that can go on the quick buttons or a custom ribbon group. */
  FW.commandCatalog = () => {
    const seen = new Map();
    const add = (cmd, label, icon) => { if (!cmd || seen.has(cmd) || !(FW.commands && FW.commands[cmd])) return; seen.set(cmd, { cmd, label: label.replace(/\s+/g, ' ').trim(), icon }); };
    const base = [['save', 'Save', 'save'], ['saveAs', 'Save As', 'save'], ['open', 'Open', 'open'], ['new', 'New', 'newDoc'], ['undo', 'Undo', 'undo'], ['redo', 'Redo', 'redo'],
      ['quickPrint', 'Quick Print', 'quickPrint'], ['print', 'Print Preview and Print', 'printLayout'], ['spelling', 'Spelling & Grammar', 'spelling'], ['options', 'Configurations', 'options']];
    for (const [c, l, i] of base) add(c, l, i);
    for (const b of $$('#ribbon [data-cmd]')) {
      if (b.closest('.group.custom')) continue;
      const lbl = b.querySelector('.lbl');
      const raw = (lbl ? Array.from(lbl.childNodes).filter(n => n.nodeType === 3 || n.tagName === 'BR').map(n => n.nodeType === 3 ? (n.__fwOrig || n.nodeValue) : ' ').join('') : '') || (b.dataset.fwTip || b.getAttribute('title') || '');
      add(b.dataset.cmd, raw.replace(SHORTCUT, ''), b.dataset.icon || (b.querySelector('[data-icon]') || {}).dataset?.icon);
    }
    return Array.from(seen.values()).filter(c => c.label).sort((a, b) => a.label.localeCompare(b.label));
  };
  const catalogMap = () => new Map(FW.commandCatalog().map(c => [c.cmd, c]));

  FW.applyQat = () => {
    const qat = $('#qat'); if (!qat) return;
    const list = FW.settings.qatList || QAT_DEFAULT;
    const cat = catalogMap();
    qat.querySelectorAll('.qbtn:not(.qat-more)').forEach(b => b.remove());
    const more = qat.querySelector('.qat-more');
    for (const cmd of list) {
      const c = cat.get(cmd); if (!c) continue;
      const b = document.createElement('button');
      b.className = 'qbtn'; b.dataset.cmd = cmd; b.title = c.label;
      b.innerHTML = FW.icon(c.icon || 'blankDoc', 16);
      qat.insertBefore(b, more);
    }
    // below the ribbon?
    let bar = $('#qat-below');
    if (FW.settings.qatBelow) {
      if (!bar) { bar = document.createElement('div'); bar.id = 'qat-below'; $('#ribbon').after(bar); }
      bar.appendChild(qat);
    } else if (bar) { $('#titlebar .tb-left').appendChild(qat); bar.remove(); }
    FW.updateUndoButtons && FW.updateUndoButtons();
  };

  const mainTabs = () => $$('#tabstrip .tab:not(.contextual)').map(t => ({ id: t.dataset.tab, el: t, label: (Array.from(t.childNodes).map(n => n.__fwOrig || n.nodeValue || '').join('') || t.dataset.tab).trim() }));
  const groupsOf = (tab) => $$(`.panel[data-panel="${tab}"] > .group:not(.custom)`).map((g, i) => {
    const gl = g.querySelector('.glabel');
    const label = gl ? Array.from(gl.childNodes).filter(n => n.nodeType === 3).map(n => n.__fwOrig || n.nodeValue).join('').trim() : '';
    return { id: `${tab}:${i}`, el: g, label };
  });
  FW.applyRibbon = () => {
    const R = FW.settings.ribbon || DEFAULTS.ribbon;
    // custom groups
    $$('#ribbon .group.custom').forEach(g => g.remove());
    const cat = catalogMap();
    for (const cg of R.custom || []) {
      const panel = $(`.panel[data-panel="${cg.tab}"]`); if (!panel) continue;
      const g = document.createElement('div');
      g.className = 'group custom'; g.dataset.cg = cg.id;
      const cmds = (cg.cmds || []).map(c => cat.get(c)).filter(Boolean);
      let stacks = '';
      for (let i = 0; i < cmds.length; i += 3) stacks += `<div class="stack">${cmds.slice(i, i + 3).map(c => `<button class="rb small" data-cmd="${c.cmd}" title="${esc(c.label)}">${FW.icon(c.icon || 'blankDoc', 16)}<span class="lbl">${esc(c.label)}</span></button>`).join('')}</div>`;
      g.innerHTML = `<div class="gbody">${stacks || '<div class="stack"></div>'}</div><div class="glabel">${esc(cg.name)}</div>`;
      panel.appendChild(g);
    }
    for (const t of mainTabs()) {
      t.el.hidden = (R.hiddenTabs || []).includes(t.id);
      for (const g of groupsOf(t.id)) g.el.hidden = (R.hiddenGroups || []).includes(g.id);
    }
    const act = $('#tabstrip .tab.active');
    if (act && act.hidden) { const first = mainTabs().find(t => !t.el.hidden); if (first && FW.activateTab) FW.activateTab(first.id); }
  };

  // ======================================================== DEFAULT PAGE BORDER (Options › Advanced)
  /** The page border chosen in Options (art border, width in points), measured from the page edge like Word's art borders. */
  FW.defaultPageBorder = () => {
    const s = FW.settings, art = FW.Borders && FW.Borders.isArt(s.defaultBorderArt) ? s.defaultBorderArt : 'basicWideOutline';
    const w = Math.max(1, Math.min(31, +s.defaultBorderWidth || 10));
    const side = () => ({ style: art, color: 'auto', width: w });
    return { setting: 'box', sides: { top: side(), left: side(), bottom: side(), right: side() }, shadow: false, frame: false, offsetFrom: 'page', space: { top: 24, left: 24, bottom: 24, right: 24 }, display: 'all' };
  };
  /** Give a document the default border: 'open' (a .docx being opened) or 'new' (a new blank document). */
  FW.applyDefaultBorder = (kind) => {
    const s = FW.settings, mode = s.defaultBorderMode || 'off';
    if (kind === 'new' ? !s.defaultBorderNew : (mode === 'off' || (mode === 'missing' && FW.Borders && FW.Borders.normalize(FW.page.pageBorder)))) return false;
    const b = FW.page.pageBorder = FW.defaultPageBorder();
    if (kind === 'open') fitHeaderFooterInBorder(b);
    FW.applyPageSetup();
    return true;
  };
  /** A header/footer that sits closer to the edge than the added border would be drawn under it:
      move it just inside the border when the margin has room, otherwise bring the border closer to the edge. */
  const fitHeaderFooterInBorder = (b) => {
    const pg = FW.page, PX = 4 / 3, gap = 4;
    for (const [kind, side, distKey, marg] of [['header', 'top', 'headerDist', 'top'], ['footer', 'bottom', 'footerDist', 'bottom']]) {
      const hf = pg[kind];
      if (!hf || !(hf.html || hf.text)) continue;
      const dist = FW.hfDist(kind) / PX, w = b.sides[side].width;          // points
      const inner = b.space[side] + w + gap;
      if (dist >= inner) continue;
      let h = 0;
      try { const m = document.createElement('div'); m.className = 'hf-rich'; m.style.cssText = `position:absolute;left:-20000px;visibility:hidden;width:${pg.width - pg.margins.left - pg.margins.right}px`; m.innerHTML = hf.html || ''; document.body.appendChild(m); h = m.offsetHeight / PX; m.remove(); } catch {}
      if (inner + h <= pg.margins[marg] / PX) pg[distKey] = Math.round(inner * PX);
      else b.space[side] = Math.max(4, Math.round(dist - w - gap));
    }
  };

  /** Locale giving the chosen Arabic month names: كانون الثاني (Arabic), يناير (English transliterated), جانفي (French transliterated). */
  FW.monthLocale = (m) => ({ english: 'ar-EG', french: 'ar-DZ' }[m || FW.settings.monthNames] || 'ar-IQ');

  // ======================================================== DIALOG HELPERS
  const getP = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setP = (o, path, v) => { const ks = path.split('.'); const last = ks.pop(); let t = o; for (const k of ks) t = t[k] = t[k] || {}; t[last] = v; };
  const H = {
    head: (icon, text) => `<div class="opt-head">${FW.icon(icon, 32)}<span>${esc(text)}</span></div>`,
    sec: (t) => `<div class="opt-sec">${esc(t)}</div>`,
    chk: (k, label, extra = '') => `<label class="opt-row chk"><input type="checkbox" data-k="${k}"${extra}><span>${esc(label)}</span></label>`,
    sel: (k, label, opts, w = 220) => `<div class="opt-row"><span class="opt-lbl">${esc(label)}</span><select data-k="${k}" style="width:${w}px">${opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select></div>`,
    num: (k, label, min, max, after = '', w = 60) => `<div class="opt-row"><span class="opt-lbl">${esc(label)}</span><input type="number" data-k="${k}" min="${min}" max="${max}" style="width:${w}px">${after ? `<span>${esc(after)}</span>` : ''}</div>`,
    txt: (k, label, w = 220, attrs = '') => `<div class="opt-row"><span class="opt-lbl">${esc(label)}</span><input type="text" data-k="${k}" style="width:${w}px"${attrs}></div>`,
    note: (t) => `<div class="opt-note">${esc(t)}</div>`,
    btn: (id, label) => `<button class="btn" id="${id}">${esc(label)}</button>`,
  };
  const PASTE = [['keep', 'Keep Source Formatting (Default)'], ['merge', 'Merge Formatting'], ['text', 'Keep Text Only']];

  // ======================================================== OPTIONS DIALOG
  const PAGES = [
    ['general', 'General'], ['display', 'Display'], ['proofing', 'Proofing'], ['save', 'Save'], ['language', 'Language'], ['advanced', 'Advanced'],
    ['ribbon', 'Customize Ribbon'], ['qat', 'Quick Buttons'], ['addins', 'Add-Ins'], ['trust', 'Trust Center'],
  ];

  FW.optionsDialog = async (startPage = 'general') => {
    FW.ensureSettings();
    const w = clone(FW.settings);               // working copy, applied on OK
    w.lang = FW.lang();
    if (!w.units || !UNITS[w.units]) w.units = FW.unitKey();
    w.showAllMarks = !!FW.view.marks;
    w.hideSpellDoc = !!FW.doc.hideSpelling;
    w.autosaveOn = w.autosaveMinutes > 0; if (!w.autosaveMinutes) w.autosaveMinutes = 10;
    const docName = FW.doc.name || 'Document1';
    let recoverDir = '';
    try { recoverDir = (host.appPaths ? (await host.appPaths()).recover : '') || ''; } catch {}
    let spellInfo = null;
    try { spellInfo = host.spellLanguages ? await host.spellLanguages() : null; } catch {}

    const pageHTML = {
      general: () => H.head('options', 'General options for working with Noon Writer.') +
        H.sec('User Interface options') + H.chk('miniToolbar', 'Show Mini Toolbar on selection') +
        H.sel('colorScheme', 'Color scheme:', [['teal', 'Teal'], ['light', 'Light'], ['dark', 'Dark']], 140) +
        H.sel('screenTips', 'ScreenTip style:', [['desc', 'Show feature descriptions in ScreenTips'], ['nodesc', "Don't show feature descriptions in ScreenTips"], ['none', "Don't show ScreenTips"]], 300) +
        H.sec('Personalize your copy of Noon Writer') + H.txt('userName', 'User name:', 240) + H.txt('initials', 'Initials:', 80),
      display: () => H.head('printLayout', 'Change how document content is displayed on the screen and when printed.') +
        H.sec('Page display options') + H.chk('showHighlight', 'Show highlighter marks') + H.chk('docTooltips', 'Show document tooltips on hover') +
        H.sec('Always show these formatting marks on the screen') + H.chk('marksPara', 'Paragraph marks') + H.chk('marksAnchors', 'Object anchors') + H.chk('showAllMarks', 'Show all formatting marks') +
        H.sec('Printing options') + H.chk('printDrawings', 'Print drawings created in Noon Writer') + H.chk('printBg', 'Print background colors and images'),
      proofing: () => H.head('spelling', 'Change how Noon Writer corrects and formats your text.') +
        H.sec('AutoCorrect options') + `<div class="opt-row"><span class="opt-lbl">Change how Noon Writer corrects and formats text as you type:</span>${H.btn('op-ac', 'AutoCorrect Options...')}</div>` +
        H.sec('When correcting spelling in Noon Writer') + H.chk('ignoreUpper', 'Ignore words in UPPERCASE') + H.chk('ignoreUrls', 'Ignore Internet and file addresses') + H.chk('flagRepeated', 'Flag repeated words') +
        `<div class="opt-row">${H.btn('op-dict', 'Custom Dictionaries...')}</div>` +
        H.sec('When correcting spelling and grammar in Noon Writer') + H.chk('spellcheck', 'Check spelling as you type') + H.chk('arSpell', 'Check Arabic spelling (Noon Arabic dictionary)') + H.chk('readability', 'Show readability statistics') +
        H.sel('arSpellMode', 'Arabic modes:', [['both', 'Strict initial alef hamza and final yaa'], ['alef', 'Strict initial alef hamza'], ['yaa', 'Strict final yaa'], ['none', 'None']], 300) +
        `<div class="opt-row">${H.btn('op-recheck', 'Recheck Document')}</div>` +
        `<div class="opt-sec">${esc(FW.t('Exceptions for:'))} <span data-notr>${esc(docName)}</span></div>` + H.chk('hideSpellDoc', 'Hide spelling errors in this document only'),
      save: () => H.head('save', 'Customize how documents are saved.') +
        H.sec('Save documents') + H.sel('saveFormat', 'Save files in this format:', [['docx', 'Word Document (*.docx)'], ...(isWeb() ? [] : [['doc', 'Word 97-2003 Document (*.doc)']]), ['html', 'Web Page (*.html)'], ['txt', 'Plain Text (*.txt)']], 240) +
        `<div class="opt-row"><label class="chk"><input type="checkbox" data-k="autosaveOn"><span>${esc(FW.t('Save AutoRecover information every'))}</span></label><input type="number" data-k="autosaveMinutes" min="1" max="120" style="width:56px"><span>${esc(FW.t('minutes'))}</span></div>` +
        H.chk('keepLastAutosave', 'Keep the last autosaved version if I close without saving') +
        (recoverDir ? `<div class="opt-row"><span class="opt-lbl">${esc(FW.t('AutoRecover file location:'))}</span><input type="text" readonly value="${esc(recoverDir)}" style="width:300px" data-notr></div>` : H.note('AutoRecover copies are kept in this browser.')) +
        (isWeb() ? '' : `<div class="opt-row"><span class="opt-lbl">${esc(FW.t('Default file location:'))}</span><input type="text" data-k="defaultDir" style="width:300px" placeholder="${esc(FW.t('Documents'))}"><button class="btn" id="op-browse">${esc(FW.t('Browse...'))}</button></div>`),
      language: () => H.head('language', 'Set the Noon Writer Language Preferences.') +
        H.sec('Choose Editing Languages') + (spellInfo && spellInfo.available && spellInfo.available.length
          ? H.note('Spelling is checked in the languages ticked below (dictionaries installed in Windows).') + `<div class="opt-list" id="op-langs">${spellInfo.available.slice().sort((a, b) => { const sel = w.spellLangs || spellInfo.current || []; return (sel.includes(b) - sel.includes(a)) || a.localeCompare(b); }).map(l => `<label class="chk"><input type="checkbox" value="${esc(l)}"${(w.spellLangs || spellInfo.current || []).includes(l) ? ' checked' : ''}><span data-notr>${esc(langName(l))}</span></label>`).join('')}</div>`
          : H.note(isWeb() ? 'Your browser checks spelling in the languages set in its own settings.' : 'No spelling dictionaries were found. Add a language in Windows Settings › Time & language › Language.')) +
        H.sec('Choose Display Language') + H.sel('lang', 'Display Language:', [['en', 'English'], ['ar', 'العربية (Arabic)']], 200) +
        H.sec('New documents') + H.sel('newDocDir', 'New documents start:', [['', 'Same as display language'], ['ltr', 'Left-to-right (English)'], ['rtl', 'Right-to-left (Arabic)']], 240),
      advanced: () => H.head('options', 'Advanced options for working with Noon Writer.') +
        H.sec('Editing options') + H.chk('typingReplaces', 'Typing replaces selected text') + H.chk('dragDrop', 'Allow text to be dragged and dropped') + H.chk('ctrlClick', 'Use CTRL + Click to follow hyperlink') +
        H.sec('Cut, copy, and paste') + H.sel('pasteSame', 'Pasting within the same document:', PASTE, 230) + H.sel('pasteOther', 'Pasting from other programs:', PASTE, 230) +
        H.sec('Show document content') + H.chk('showBg', 'Show background colors and images in Print Layout view') + H.chk('picPlaceholders', 'Show picture placeholders') +
        H.chk('showDrawings', 'Show drawings and text boxes on screen') + H.chk('textBoundaries', 'Show text boundaries') + H.chk('cropMarks', 'Show crop marks') +
        H.chk('fieldCodes', 'Show field codes instead of their values') + H.sel('fieldShading', 'Field shading:', [['never', 'Never'], ['always', 'Always'], ['selected', 'When selected']], 140) +
        H.sel('numerals', 'Numeral:', [['arabic', 'Arabic'], ['hindi', 'Hindi'], ['context', 'Context'], ['system', 'System']], 140) +
        `<div class="opt-row" style="padding-left:28px"><span class="opt-note" id="op-numdemo" style="padding:0" data-notr></span></div>` +
        H.sel('monthNames', 'Month names:', [['arabic', 'Arabic'], ['english', 'English Transliterated'], ['french', 'French Transliterated']], 200) +
        H.sec('Default page border') +
        H.sel('defaultBorderMode', 'When opening a .docx file:', [['off', "Don't add a page border"], ['missing', 'Add this border when the document has none'], ['always', 'Always use this border (replace the document\'s border)']], 330) +
        `<div class="opt-row"><span class="opt-lbl">${esc(FW.t('Art:'))}</span><select data-k="defaultBorderArt" style="width:200px">${FW.Borders.ART_ORDER.map(k => `<option value="${k}">${esc(FW.t(FW.Borders.ART[k].name))}</option>`).join('')}</select>
          <span class="opt-lbl">${esc(FW.t('Width:'))}</span><input type="number" data-k="defaultBorderWidth" min="1" max="31" style="width:56px"><span>${esc(FW.t('pt'))}</span></div>
        <div class="opt-row" style="padding-left:28px"><span id="op-bdprev" data-notr></span></div>` +
        H.chk('defaultBorderNew', 'Also add it to new blank documents') +
        H.sec('Display') + H.num('recentCount', 'Show this number of Recent Documents:', 0, 50) +
        H.sel('units', 'Show measurements in units of:', Object.entries(UNITS).map(([k, u]) => [k, u.name]), 140) +
        H.chk('shortcutsInTips', 'Show shortcut keys in ScreenTips') + H.chk('hScroll', 'Show horizontal scroll bar') + H.chk('vScroll', 'Show vertical scroll bar') +
        (isWeb() ? '' : H.chk('disableHwAccel', 'Disable hardware graphics acceleration (takes effect when Noon Writer restarts)')) +
        (isWeb() ? '' : H.sec('Save') + H.chk('backup', 'Always create backup copy')) +
        H.sec('General') + H.chk('draftOnOpen', 'Allow opening a document in Draft view') +
        `<div class="opt-row top"><span class="opt-lbl">${esc(FW.t('Mailing address:'))}</span><textarea data-k="mailingAddress" rows="3" style="width:300px"></textarea></div>`,
      ribbon: () => H.head('customize', 'Customize the Ribbon.') + `<div class="opt-two"><div><div class="opt-lbl">${esc(FW.t('Choose commands from:'))}</div><select style="width:100%" disabled><option>${esc(FW.t('All Commands'))}</option></select><div class="opt-listbox" id="rb-cmds"></div></div>
          <div class="opt-mid"><button class="btn" id="rb-add">${esc(FW.t('Add'))} &gt;&gt;</button><button class="btn" id="rb-rem">&lt;&lt; ${esc(FW.t('Remove'))}</button></div>
          <div><div class="opt-lbl">${esc(FW.t('Customize the Ribbon:'))}</div><select style="width:100%" disabled><option>${esc(FW.t('Main Tabs'))}</option></select><div class="opt-listbox" id="rb-tree"></div>
          <div class="opt-btnrow"><button class="btn" id="rb-newgrp">${esc(FW.t('New Group'))}</button><button class="btn" id="rb-rename">${esc(FW.t('Rename...'))}</button><button class="btn" id="rb-up" title="Move Up">▲</button><button class="btn" id="rb-down" title="Move Down">▼</button></div>
          <div class="opt-btnrow"><span class="opt-lbl">${esc(FW.t('Customizations:'))}</span><button class="btn" id="rb-reset">${esc(FW.t('Reset'))}</button></div></div></div>`,
      qat: () => H.head('quickPrint', 'Customize the quick buttons.') + `<div class="opt-two"><div><div class="opt-lbl">${esc(FW.t('Choose commands from:'))}</div><select style="width:100%" disabled><option>${esc(FW.t('All Commands'))}</option></select><div class="opt-listbox" id="qa-cmds"></div></div>
          <div class="opt-mid"><button class="btn" id="qa-add">${esc(FW.t('Add'))} &gt;&gt;</button><button class="btn" id="qa-rem">&lt;&lt; ${esc(FW.t('Remove'))}</button></div>
          <div><div class="opt-lbl">${esc(FW.t('Customize Quick Buttons:'))}</div><select style="width:100%" disabled><option>${esc(FW.t('For all documents (default)'))}</option></select><div class="opt-listbox" id="qa-list"></div>
          <div class="opt-btnrow"><button class="btn" id="qa-up" title="Move Up">▲</button><button class="btn" id="qa-down" title="Move Down">▼</button><span class="opt-lbl">${esc(FW.t('Customizations:'))}</span><button class="btn" id="qa-reset">${esc(FW.t('Reset'))}</button></div></div></div>` +
        H.chk('qatBelow', 'Show the quick buttons below the Ribbon'),
      addins: () => H.head('customize', 'View and manage Noon Writer add-ins.') +
        `<table class="opt-table"><thead><tr><th>${esc(FW.t('Name'))}</th><th>${esc(FW.t('Location'))}</th><th>${esc(FW.t('Type'))}</th></tr></thead><tbody>
          <tr class="grp"><td colspan="3">${esc(FW.t('Active Application Add-ins'))}</td></tr><tr><td colspan="3" class="none">${esc(FW.t('No Active Application Add-ins'))}</td></tr>
          <tr class="grp"><td colspan="3">${esc(FW.t('Inactive Application Add-ins'))}</td></tr><tr><td colspan="3" class="none">${esc(FW.t('No Inactive Application Add-ins'))}</td></tr>
          <tr class="grp"><td colspan="3">${esc(FW.t('Document Related Add-ins'))}</td></tr><tr><td colspan="3" class="none">${esc(FW.t('No Document Related Add-ins'))}</td></tr>
          <tr class="grp"><td colspan="3">${esc(FW.t('Disabled Application Add-ins'))}</td></tr><tr><td colspan="3" class="none">${esc(FW.t('No Disabled Application Add-ins'))}</td></tr></tbody></table>` +
        `<div class="opt-row" style="margin-top:10px"><span class="opt-lbl">${esc(FW.t('Manage:'))}</span><select disabled style="width:160px"><option>${esc(FW.t('COM Add-ins'))}</option></select><button class="btn" disabled>${esc(FW.t('Go...'))}</button></div>` +
        H.note('Noon Writer does not load add-ins or macros, so documents cannot run code on your computer.'),
      trust: () => H.head('trustCenter', 'Help keep your documents safe and your computer secure and healthy.') +
        H.sec('Protecting your privacy') + H.note('Noon Writer keeps your documents on your computer. It does not send your documents or what you type to the internet. Spell checking uses the dictionaries installed in Windows (or in your browser).') +
        H.sec('Security & more') + H.note('Noon Writer does not run macros, ActiveX controls or add-ins, and it opens linked web addresses only when you follow a hyperlink.') +
        H.sec('Noon Writer Trust Center') + `<div class="opt-row"><span class="opt-lbl" style="flex:1">${esc(FW.t('The Trust Center contains security and privacy settings. These settings help keep your computer secure.'))}</span>${H.btn('op-trust', 'Trust Center Settings...')}</div>`,
    };

    const body = document.createElement('div');
    body.className = 'opt';
    body.innerHTML = `<nav class="opt-nav">${PAGES.map(([k, l]) => `<button data-op="${k}">${esc(l)}</button>`).join('')}</nav><div class="opt-page"></div>`;
    const pageEl = body.querySelector('.opt-page');
    let current = null;

    const bindInputs = () => {
      pageEl.querySelectorAll('[data-k]').forEach(inp => {
        const k = inp.dataset.k, v = getP(w, k);
        if (inp.type === 'checkbox') inp.checked = !!v; else inp.value = v == null ? '' : v;
        inp.addEventListener(inp.tagName === 'SELECT' || inp.type === 'checkbox' ? 'change' : 'input', () => {
          let nv = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? (parseInt(inp.value, 10) || 0) : inp.value;
          setP(w, k, nv);
          if (k === 'autosaveOn') pageEl.querySelector('[data-k=autosaveMinutes]').disabled = !nv;
        });
      });
      const am = pageEl.querySelector('[data-k=autosaveMinutes]'); if (am) am.disabled = !w.autosaveOn;
    };
    const showPage = (k) => {
      current = k;
      body.querySelectorAll('.opt-nav button').forEach(b => b.classList.toggle('active', b.dataset.op === k));
      pageEl.innerHTML = pageHTML[k]();
      pageEl.scrollTop = 0;
      bindInputs();
      const on = (id, fn) => { const b = pageEl.querySelector('#' + id); if (b) b.onclick = fn; };
      on('op-ac', () => FW.autoCorrectDialog(w));
      on('op-dict', () => customDictDialog(w));
      on('op-recheck', async () => { if (await FW.confirm(FW.t('This operation resets the spelling checker so that Noon Writer will recheck words and grammar you previously checked and chose to ignore. Do you want to continue?'), 'Noon Writer')) { FW.spellIgnored = new Set(); if (FW.ArSpell) FW.ArSpell.recheck(); } });
      on('op-browse', async () => { const d = host.folderDialog ? await host.folderDialog(w.defaultDir) : null; if (d) { w.defaultDir = d; pageEl.querySelector('[data-k=defaultDir]').value = d; } });
      on('op-trust', () => trustDialog(w));
      const lg = pageEl.querySelector('#op-langs');
      if (lg) lg.addEventListener('change', () => { w.spellLangs = Array.from(lg.querySelectorAll('input:checked')).map(i => i.value); });
      const bdp = pageEl.querySelector('#op-bdprev');
      if (bdp) {
        const upd = () => { bdp.innerHTML = FW.Borders.sample(w.defaultBorderArt, 'auto', 0, 220, 34); };
        pageEl.querySelectorAll('[data-k=defaultBorderArt]').forEach(x => x.addEventListener('change', upd)); upd();
      }
      const demo = pageEl.querySelector('#op-numdemo');
      if (demo) {
        const upd = async () => {
          let m = w.numerals; if (m === 'system') m = systemNumerals || (systemNumerals = await detectSystemNumerals());
          const hd = (t) => t.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
          const mon = new Date(2026, 0, 15).toLocaleDateString(FW.monthLocale(w.monthNames) + '-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
          const ar = 'صفحة 12 من 345', en = 'Page 12 of 345';
          demo.innerHTML = `${esc(FW.t('Example:'))} <span dir="rtl">${esc(m === 'hindi' || m === 'context' ? hd(ar) : ar)}</span> — <span dir="ltr">${esc(m === 'hindi' ? hd(en) : en)}</span> — <span dir="rtl">${esc(m === 'hindi' || m === 'context' ? hd(mon) : mon)}</span>`;
        };
        pageEl.querySelectorAll('[data-k=numerals], [data-k=monthNames]').forEach(x => x.addEventListener('change', upd)); upd();
      }
      if (k === 'ribbon') ribbonPage(pageEl, w);
      if (k === 'qat') qatPage(pageEl, w);
    };
    body.querySelector('.opt-nav').addEventListener('click', (e) => { const b = e.target.closest('[data-op]'); if (b) showPage(b.dataset.op); });

    const r = await FW.dialog({ title: 'Noon Writer Configurations', width: 820, body, onInit: () => showPage(startPage) });
    if (r.value !== 'ok') return;
    applyWorking(w);
  };

  const applyWorking = (w) => {
    const s = FW.settings, prevLang = FW.lang(), prevUnits = FW.unitKey();
    const marks = w.showAllMarks, hideSpell = w.hideSpellDoc, lang = w.lang;
    w.autosaveMinutes = w.autosaveOn ? Math.max(1, Math.min(120, w.autosaveMinutes || 10)) : 0;
    w.userName = (w.userName || '').trim(); w.initials = (w.initials || '').trim();
    w.recentCount = Math.max(0, Math.min(50, w.recentCount | 0));
    for (const k of ['showAllMarks', 'hideSpellDoc', 'autosaveOn', 'lang']) delete w[k];
    const langsChanged = JSON.stringify(w.spellLangs) !== JSON.stringify(s.spellLangs);
    Object.assign(s, w);
    FW.doc.hideSpelling = hideSpell;
    if (marks !== !!FW.view.marks) FW.toggleMarks();
    if (langsChanged && w.spellLangs && host.setSpellLanguages) host.setSpellLanguages(w.spellLangs);
    if (lang !== prevLang) FW.switchLanguage(lang);
    FW.applyOptions();
    if (FW.unitKey() !== prevUnits) { FW.updateRibbonState && FW.updateRibbonState(); FW.updateTextboxTab && FW.updateTextboxTab(); }
    host.setSettings(s);
  };

  const LANG_NAMES = { en: 'English', ar: 'Arabic', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian', tr: 'Turkish', fa: 'Persian', ku: 'Kurdish', ru: 'Russian', pt: 'Portuguese', nl: 'Dutch', ur: 'Urdu', he: 'Hebrew' };
  const langName = (code) => {
    try { const dn = new Intl.DisplayNames([FW.lang() === 'ar' ? 'ar' : 'en'], { type: 'language' }); return `${dn.of(code)} (${code})`; } catch { return `${LANG_NAMES[code.split('-')[0]] || code} (${code})`; }
  };

  // ======================================================== AUTOCORRECT DIALOG
  FW.autoCorrectDialog = async (w) => {
    const ac = clone((w || FW.settings).ac);
    const body = document.createElement('div');
    const C = (k, l) => `<label class="chkrow"><input type="checkbox" data-a="${k}"${ac[k] ? ' checked' : ''}>${esc(l)}</label>`;
    body.innerHTML = `<div class="tabs"><button data-t="ac" class="active">${esc(FW.t('AutoCorrect'))}</button><button data-t="af">${esc(FW.t('AutoFormat As You Type'))}</button></div>
      <div data-p="ac">${C('twoCaps', 'Correct TWo INitial CApitals')}${C('capSentence', 'Capitalize first letter of sentences')}${C('capDays', 'Capitalize names of days')}${C('capsLock', 'Correct accidental usage of cAPS LOCK key')}
        <div style="border-top:1px solid #d5dfe5;margin:6px 0"></div>${C('replace', 'Replace text as you type')}
        <div class="grid2" style="grid-template-columns:150px 1fr;margin-top:4px"><span>${esc(FW.t('Replace:'))}</span><span>${esc(FW.t('With:'))}</span><input type="text" id="ac-k" dir="auto"><input type="text" id="ac-v" dir="auto"></div>
        <div class="listbox" id="ac-list" style="height:150px;margin-top:4px;direction:ltr"></div>
        <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px"><button class="btn" id="ac-add">${esc(FW.t('Add'))}</button><button class="btn" id="ac-del">${esc(FW.t('Delete'))}</button></div></div>
      <div data-p="af" hidden><fieldset><legend>${esc(FW.t('Replace as you type'))}</legend>${C('smartQuotes', '"Straight quotes" with “smart quotes”')}${C('ordinals', 'Ordinals (1st) with superscript')}${C('fractions', 'Fractions (1/2) with fraction character (½)')}${C('dashes', 'Hyphens (--) with dash (—)')}</fieldset>
        <fieldset><legend>${esc(FW.t('Apply as you type'))}</legend>${C('autoBullets', 'Automatic bulleted lists')}${C('autoNumbers', 'Automatic numbered lists')}</fieldset></div>`;
    const fill = (sel) => {
      const lb = body.querySelector('#ac-list');
      lb.innerHTML = ac.entries.map(([k, v], i) => `<div data-i="${i}" class="${k === sel ? 'sel' : ''}" style="display:grid;grid-template-columns:150px 1fr" data-notr><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('');
      const s = lb.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
    };
    const r = await FW.dialog({
      title: 'AutoCorrect', width: 440, body,
      onInit: (el) => {
        el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { el.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('active', x === b)); el.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== b.dataset.t); });
        fill();
        const k = el.querySelector('#ac-k'), v = el.querySelector('#ac-v');
        el.querySelector('#ac-list').addEventListener('click', (e) => { const d = e.target.closest('[data-i]'); if (!d) return; const [kk, vv] = ac.entries[+d.dataset.i]; k.value = kk; v.value = vv; fill(kk); });
        k.addEventListener('input', () => { const hit = ac.entries.find(([kk]) => kk === k.value); if (hit) v.value = hit[1]; fill(hit ? hit[0] : null); el.querySelector('#ac-add').textContent = FW.t(hit ? 'Replace' : 'Add'); });
        el.querySelector('#ac-add').onclick = () => { const kk = k.value.trim(), vv = v.value; if (!kk || !vv) return; const i = ac.entries.findIndex(([x]) => x === kk); if (i >= 0) ac.entries[i][1] = vv; else { ac.entries.push([kk, vv]); ac.entries.sort((a, b) => a[0].localeCompare(b[0])); } fill(kk); };
        el.querySelector('#ac-del').onclick = () => { const i = ac.entries.findIndex(([x]) => x === k.value.trim()); if (i >= 0) { ac.entries.splice(i, 1); k.value = ''; v.value = ''; fill(); } };
      },
    });
    if (r.value !== 'ok') return;
    r.el.querySelectorAll('[data-a]').forEach(c => { ac[c.dataset.a] = c.checked; });
    if (w) w.ac = ac; else { FW.settings.ac = ac; host.setSettings(FW.settings); }
  };

  // ======================================================== CUSTOM DICTIONARY
  const customDictDialog = async (w) => {
    const words = (w.customWords || []).slice();
    const body = document.createElement('div');
    body.innerHTML = `<div class="hint" style="margin-bottom:6px">${esc(FW.t('Words in the custom dictionary are never marked as misspelled by the spelling checker.'))}</div>
      <div class="grid2" style="grid-template-columns:1fr auto"><input type="text" id="cd-w" placeholder="${esc(FW.t('Word:'))}"><button class="btn" id="cd-add">${esc(FW.t('Add'))}</button></div>
      <div class="listbox" id="cd-list" style="height:180px;margin-top:6px" data-notr></div>
      <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px"><button class="btn" id="cd-del">${esc(FW.t('Delete'))}</button><button class="btn" id="cd-clear">${esc(FW.t('Delete all'))}</button></div>`;
    let sel = null;
    const fill = () => { body.querySelector('#cd-list').innerHTML = words.length ? words.map(x => `<div class="${x === sel ? 'sel' : ''}">${esc(x)}</div>`).join('') : `<div style="color:#888">${esc(FW.t('(The dictionary is empty)'))}</div>`; };
    const r = await FW.dialog({
      title: 'Custom Dictionaries', width: 380, body,
      onInit: (el) => {
        fill();
        el.querySelector('#cd-list').addEventListener('click', (e) => { const d = e.target.closest('div'); if (d && words.includes(d.textContent)) { sel = d.textContent; fill(); } });
        el.querySelector('#cd-add').onclick = () => { const x = el.querySelector('#cd-w').value.trim(); if (x && !words.includes(x)) { words.push(x); words.sort((a, b) => a.localeCompare(b)); sel = x; fill(); el.querySelector('#cd-w').value = ''; } };
        el.querySelector('#cd-del').onclick = () => { const i = words.indexOf(sel); if (i >= 0) { words.splice(i, 1); sel = null; fill(); } };
        el.querySelector('#cd-clear').onclick = () => { words.length = 0; sel = null; fill(); };
      },
    });
    if (r.value === 'ok') w.customWords = words;
  };

  // ======================================================== TRUST CENTER
  const trustDialog = async (w) => {
    const r = await FW.dialog({
      title: 'Trust Center', width: 460,
      body: `<fieldset><legend>${esc(FW.t('Privacy Options'))}</legend>
        <label class="chkrow"><input type="checkbox" id="tc-pi"${w.removePersonal ? ' checked' : ''}>${esc(FW.t('Remove personal information from file properties on save'))}</label>
        <label class="chkrow"><input type="checkbox" id="tc-cm"${w.warnComments ? ' checked' : ''}>${esc(FW.t('Warn before printing, saving or sending a file that contains comments'))}</label></fieldset>
        <fieldset><legend>${esc(FW.t('Macro Settings'))}</legend><div class="hint">${esc(FW.t('Noon Writer never runs macros, so there are no macro settings to change.'))}</div></fieldset>`,
    });
    if (r.value !== 'ok') return;
    w.removePersonal = r.el.querySelector('#tc-pi').checked;
    w.warnComments = r.el.querySelector('#tc-cm').checked;
  };
  /** Trust Center: confirm before saving/printing a document with comments. */
  FW.checkCommentsWarning = async (what) => {
    if (!FW.settings.warnComments || !editor.querySelector('.fw-comment')) return true;
    return FW.confirm(FW.t(what === 'print' ? 'This document contains comments. Do you want to print it anyway?' : 'This document contains comments. Do you want to save it anyway?'), 'Noon Writer', FW.t('Yes'), FW.t('No'));
  };

  // ======================================================== CUSTOMIZE RIBBON PAGE
  const ribbonPage = (root, w) => {
    const R = w.ribbon = w.ribbon || clone(DEFAULTS.ribbon);
    R.hiddenTabs = R.hiddenTabs || []; R.hiddenGroups = R.hiddenGroups || []; R.custom = R.custom || [];
    const cmds = FW.commandCatalog();
    let selCmd = null, selNode = null;     // selNode: {type:'tab'|'group'|'cg'|'cmd', tab, id, cmd}
    const cmdBox = root.querySelector('#rb-cmds'), tree = root.querySelector('#rb-tree');
    cmdBox.innerHTML = cmds.map(c => `<div data-c="${c.cmd}">${FW.icon(c.icon || 'blankDoc', 16)}<span>${esc(FW.t(c.label))}</span></div>`).join('');
    cmdBox.addEventListener('click', (e) => { const d = e.target.closest('[data-c]'); if (!d) return; selCmd = d.dataset.c; cmdBox.querySelectorAll('div').forEach(x => x.classList.toggle('sel', x === d)); });
    const nodeKey = (n) => n ? `${n.type}|${n.tab}|${n.id || ''}|${n.cmd || ''}` : '';
    const draw = () => {
      const cat = new Map(cmds.map(c => [c.cmd, c]));
      let h = '';
      for (const t of mainTabs()) {
        h += `<div class="tn tab${nodeKey(selNode) === nodeKey({ type: 'tab', tab: t.id }) ? ' sel' : ''}" data-n='${JSON.stringify({ type: 'tab', tab: t.id })}'><input type="checkbox" data-hidetab="${t.id}"${R.hiddenTabs.includes(t.id) ? '' : ' checked'}><b>${esc(FW.t(t.label))}</b></div>`;
        for (const g of groupsOf(t.id)) {
          const n = { type: 'group', tab: t.id, id: g.id };
          h += `<div class="tn grp${nodeKey(selNode) === nodeKey(n) ? ' sel' : ''}" data-n='${JSON.stringify(n)}'><input type="checkbox" data-hidegrp="${g.id}"${R.hiddenGroups.includes(g.id) ? '' : ' checked'}><span>${esc(FW.t(g.label))}</span></div>`;
        }
        for (const cg of R.custom.filter(c => c.tab === t.id)) {
          const n = { type: 'cg', tab: t.id, id: cg.id };
          h += `<div class="tn grp${nodeKey(selNode) === nodeKey(n) ? ' sel' : ''}" data-n='${JSON.stringify(n)}'><span data-notr>${esc(cg.name)}</span> <i>${esc(FW.t('(Custom)'))}</i></div>`;
          for (const c of cg.cmds) {
            const cn = { type: 'cmd', tab: t.id, id: cg.id, cmd: c }; const info = cat.get(c);
            h += `<div class="tn cmd${nodeKey(selNode) === nodeKey(cn) ? ' sel' : ''}" data-n='${JSON.stringify(cn)}'>${FW.icon((info && info.icon) || 'blankDoc', 16)}<span>${esc(FW.t(info ? info.label : c))}</span></div>`;
          }
        }
      }
      tree.innerHTML = h;
    };
    tree.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.hidetab) { R.hiddenTabs = R.hiddenTabs.filter(x => x !== t.dataset.hidetab); if (!t.checked) R.hiddenTabs.push(t.dataset.hidetab); }
      if (t.dataset.hidegrp) { R.hiddenGroups = R.hiddenGroups.filter(x => x !== t.dataset.hidegrp); if (!t.checked) R.hiddenGroups.push(t.dataset.hidegrp); }
    });
    tree.addEventListener('click', (e) => { if (e.target.tagName === 'INPUT') return; const d = e.target.closest('[data-n]'); if (!d) return; selNode = JSON.parse(d.dataset.n); draw(); });
    const groupFor = (n) => n && (n.type === 'cg' || n.type === 'cmd') ? R.custom.find(c => c.id === n.id) : null;
    root.querySelector('#rb-newgrp').onclick = () => {
      const tab = selNode ? selNode.tab : 'home';
      const id = 'cg' + Date.now().toString(36);
      R.custom.push({ id, tab, name: FW.t('New Group'), cmds: [] });
      selNode = { type: 'cg', tab, id }; draw();
    };
    root.querySelector('#rb-add').onclick = async () => {
      if (!selCmd) return;
      let g = groupFor(selNode);
      if (!g) { await FW.alert(FW.t('Commands can only be added to custom groups. Select a tab, click New Group, and then add commands to it.'), 'Noon Writer'); return; }
      if (!g.cmds.includes(selCmd)) g.cmds.push(selCmd);
      selNode = { type: 'cmd', tab: g.tab, id: g.id, cmd: selCmd }; draw();
    };
    root.querySelector('#rb-rem').onclick = () => {
      if (!selNode) return;
      if (selNode.type === 'cmd') { const g = groupFor(selNode); g.cmds = g.cmds.filter(c => c !== selNode.cmd); selNode = { type: 'cg', tab: g.tab, id: g.id }; }
      else if (selNode.type === 'cg') { R.custom = R.custom.filter(c => c.id !== selNode.id); selNode = null; }
      draw();
    };
    root.querySelector('#rb-rename').onclick = async () => {
      const g = selNode && selNode.type === 'cg' ? groupFor(selNode) : null;
      if (!g) return;
      const name = await FW.prompt(FW.t('Display name:'), g.name, FW.t('Rename'));
      if (name && name.trim()) { g.name = name.trim(); draw(); }
    };
    const move = (d) => {
      if (!selNode) return;
      if (selNode.type === 'cmd') { const g = groupFor(selNode); const i = g.cmds.indexOf(selNode.cmd), j = i + d; if (j >= 0 && j < g.cmds.length) [g.cmds[i], g.cmds[j]] = [g.cmds[j], g.cmds[i]]; }
      else if (selNode.type === 'cg') {
        const same = R.custom.filter(c => c.tab === selNode.tab); const g = groupFor(selNode); const i = same.indexOf(g), j = i + d;
        if (j >= 0 && j < same.length) { const a = R.custom.indexOf(same[i]), b = R.custom.indexOf(same[j]); [R.custom[a], R.custom[b]] = [R.custom[b], R.custom[a]]; }
        else if (j < 0 || j >= same.length) { const tabs = mainTabs().map(t => t.id); const ti = tabs.indexOf(g.tab) + d; if (ti >= 0 && ti < tabs.length) { g.tab = tabs[ti]; selNode.tab = g.tab; } }
      }
      draw();
    };
    root.querySelector('#rb-up').onclick = () => move(-1);
    root.querySelector('#rb-down').onclick = () => move(1);
    root.querySelector('#rb-reset').onclick = async () => { if (await FW.confirm(FW.t('Delete all Ribbon customizations for this program?'), 'Noon Writer')) { w.ribbon = clone(DEFAULTS.ribbon); ribbonPage(root, w); } };
    draw();
  };

  // ======================================================== QUICK BUTTONS PAGE
  const qatPage = (root, w) => {
    const cmds = FW.commandCatalog(); const cat = new Map(cmds.map(c => [c.cmd, c]));
    w.qatList = (w.qatList || QAT_DEFAULT).slice();
    let selCmd = null, selQ = null;
    const left = root.querySelector('#qa-cmds'), right = root.querySelector('#qa-list');
    left.innerHTML = `<div data-c="" class="sepline">&lt;${esc(FW.t('Separator'))}&gt;</div>` + cmds.map(c => `<div data-c="${c.cmd}">${FW.icon(c.icon || 'blankDoc', 16)}<span>${esc(FW.t(c.label))}</span></div>`).join('');
    left.querySelector('.sepline').remove();
    left.addEventListener('click', (e) => { const d = e.target.closest('[data-c]'); if (!d) return; selCmd = d.dataset.c; left.querySelectorAll('div').forEach(x => x.classList.toggle('sel', x === d)); });
    left.addEventListener('dblclick', () => root.querySelector('#qa-add').click());
    const draw = () => { right.innerHTML = w.qatList.map((c, i) => { const info = cat.get(c); return `<div data-i="${i}" class="${i === selQ ? 'sel' : ''}">${FW.icon((info && info.icon) || 'blankDoc', 16)}<span>${esc(FW.t(info ? info.label : c))}</span></div>`; }).join(''); };
    right.addEventListener('click', (e) => { const d = e.target.closest('[data-i]'); if (!d) return; selQ = +d.dataset.i; draw(); });
    right.addEventListener('dblclick', () => root.querySelector('#qa-rem').click());
    root.querySelector('#qa-add').onclick = () => { if (!selCmd || w.qatList.includes(selCmd)) return; w.qatList.push(selCmd); selQ = w.qatList.length - 1; draw(); };
    root.querySelector('#qa-rem').onclick = () => { if (selQ == null || !w.qatList[selQ]) return; w.qatList.splice(selQ, 1); selQ = Math.min(selQ, w.qatList.length - 1); if (selQ < 0) selQ = null; draw(); };
    const mv = (d) => { if (selQ == null) return; const j = selQ + d; if (j < 0 || j >= w.qatList.length) return; [w.qatList[selQ], w.qatList[j]] = [w.qatList[j], w.qatList[selQ]]; selQ = j; draw(); };
    root.querySelector('#qa-up').onclick = () => mv(-1);
    root.querySelector('#qa-down').onclick = () => mv(1);
    root.querySelector('#qa-reset').onclick = () => { w.qatList = QAT_DEFAULT.slice(); w.qatBelow = false; selQ = null; draw(); const cb = root.querySelector('[data-k=qatBelow]'); if (cb) cb.checked = false; };
    draw();
  };

  // ======================================================== READABILITY STATISTICS
  FW.readabilityStats = async () => {
    const text = editor.innerText || '';
    const paras = Array.from(editor.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li')).filter(p => !p.closest('.fw-textbox') && p.textContent.trim()).length;
    const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu) || []);
    const chars = text.replace(/\s/g, '').length;
    const sentences = Math.max(1, (text.match(/[^.!?؟\n]+[.!?؟]+|[^.!?؟\n]+\n/g) || []).filter(s => /[\p{L}\p{N}]/u.test(s)).length);
    const syll = (wd) => { const x = wd.toLowerCase().replace(/[^a-z]/g, ''); if (!x) return 1; const m = x.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g); return Math.max(1, m ? m.length : 1); };
    const W = Math.max(1, words.length), latin = words.filter(x => /^[a-z]/i.test(x));
    const syl = latin.reduce((a, x) => a + syll(x), 0);
    const L = Math.max(1, latin.length);
    const ease = latin.length > 10 ? Math.max(0, Math.min(100, 206.835 - 1.015 * (L / sentences) - 84.6 * (syl / L))) : null;
    const grade = latin.length > 10 ? Math.max(0, 0.39 * (L / sentences) + 11.8 * (syl / L) - 15.59) : null;
    const row = (l, v) => `<tr><td>${esc(FW.t(l))}</td><td style="text-align:right;padding-left:30px" data-notr>${v}</td></tr>`;
    await FW.dialog({
      title: 'Readability Statistics', width: 340,
      body: `<fieldset><legend>${esc(FW.t('Counts'))}</legend><table style="width:100%">${row('Words', words.length)}${row('Characters', chars)}${row('Paragraphs', paras)}${row('Sentences', sentences)}</table></fieldset>
        <fieldset><legend>${esc(FW.t('Averages'))}</legend><table style="width:100%">${row('Sentences per Paragraph', (sentences / Math.max(1, paras)).toFixed(1))}${row('Words per Sentence', (W / sentences).toFixed(1))}${row('Characters per Word', (chars / W).toFixed(1))}</table></fieldset>
        <fieldset><legend>${esc(FW.t('Readability'))}</legend><table style="width:100%">${row('Flesch Reading Ease', ease == null ? '—' : ease.toFixed(1))}${row('Flesch-Kincaid Grade Level', grade == null ? '—' : grade.toFixed(1))}</table></fieldset>`,
      buttons: [{ label: 'OK', value: 'ok', default: true, cancel: true }],
    });
  };

  // spelling helpers used by the Spelling dialog
  FW.spellSkip = (word, token) => {
    const s = FW.settings;
    if ((s.customWords || []).some(x => x.toLowerCase() === word.toLowerCase())) return true;
    if (s.ignoreUpper !== false && word.length > 1 && word === word.toUpperCase() && /\p{Lu}/u.test(word)) return true;
    if (s.ignoreUrls !== false && token && /^(https?:\/\/|ftp:\/\/|www\.|mailto:|[a-z]:\\|\\\\)|\S+@\S+\.\S+|\.(com|org|net|gov|edu|iq|html?|docx?|pdf|txt)$/i.test(token)) return true;
    return false;
  };
})();

// ---------------------------------------------------------------- Arabic strings for the Options window
FW.addTranslations && FW.addTranslations({
  'Noon Writer Configurations': 'إعدادات Noon Writer', 'General': 'عام', 'Display': 'عرض', 'Proofing': 'تدقيق', 'Save': 'حفظ', 'Language': 'اللغة', 'Advanced': 'خيارات متقدمة',
  'Customize Ribbon': 'تخصيص الشريط', 'Quick Buttons': 'الأزرار السريعة', 'Add-Ins': 'الوظائف الإضافية', 'Trust Center': 'مركز التوثيق',
  'General options for working with Noon Writer.': 'خيارات عامة للعمل مع Noon Writer.', 'User Interface options': 'خيارات واجهة المستخدم',
  'Show Mini Toolbar on selection': 'إظهار شريط الأدوات المصغر عند التحديد', 'Color scheme': 'نظام الألوان', 'Blue': 'أزرق', 'Silver': 'فضي', 'Black': 'أسود', 'Other Noon apps': 'تطبيقات نون الأخرى', 'New workbook': 'مصنف جديد', 'New presentation': 'عرض تقديمي جديد', 'Read PDF files': 'قراءة ملفات PDF', 'Contact and support': 'للتواصل والدعم الفني', 'Edit PDF files': 'تحرير ملفات PDF', 'Teal': 'فيروزي', 'Light': 'فاتح', 'Dark': 'داكن',
  'ScreenTip style': 'نمط تلميح الشاشة', 'Show feature descriptions in ScreenTips': 'إظهار أوصاف الميزات في تلميحات الشاشة',
  "Don't show feature descriptions in ScreenTips": 'عدم إظهار أوصاف الميزات في تلميحات الشاشة', "Don't show ScreenTips": 'عدم إظهار تلميحات الشاشة',
  'Personalize your copy of Noon Writer': 'تخصيص نسختك من Noon Writer', 'User name': 'اسم المستخدم', 'Initials': 'الأحرف الأولى',
  'Change how document content is displayed on the screen and when printed.': 'تغيير طريقة عرض محتوى المستند على الشاشة وعند الطباعة.',
  'Page display options': 'خيارات عرض الصفحة', 'Show highlighter marks': 'إظهار علامات التمييز', 'Show document tooltips on hover': 'إظهار تلميحات المستند عند المرور بالماوس',
  'Always show these formatting marks on the screen': 'إظهار علامات التنسيق هذه دائماً على الشاشة', 'Paragraph marks': 'علامات الفقرات', 'Object anchors': 'نقاط ارتساء الكائنات',
  'Show all formatting marks': 'إظهار كافة علامات التنسيق', 'Printing options': 'خيارات الطباعة', 'Print drawings created in Noon Writer': 'طباعة الرسومات المنشأة في Noon Writer',
  'Print background colors and images': 'طباعة ألوان الخلفية وصورها',
  'Change how Noon Writer corrects and formats your text.': 'تغيير طريقة تصحيح Noon Writer للنص وتنسيقه.', 'AutoCorrect options': 'خيارات التصحيح التلقائي',
  'Change how Noon Writer corrects and formats text as you type:': 'تغيير طريقة تصحيح Noon Writer للنص وتنسيقه أثناء الكتابة:', 'AutoCorrect Options': 'خيارات التصحيح التلقائي',
  'When correcting spelling in Noon Writer': 'عند تصحيح الإملاء في Noon Writer', 'Ignore words in UPPERCASE': 'تجاهل الكلمات المكتوبة بأحرف كبيرة',
  'Ignore Internet and file addresses': 'تجاهل عناوين الإنترنت والملفات', 'Flag repeated words': 'تمييز الكلمات المكررة', 'Custom Dictionaries': 'القواميس المخصصة',
  'When correcting spelling and grammar in Noon Writer': 'عند تصحيح الإملاء والنحو في Noon Writer', 'Check spelling as you type': 'التدقيق الإملائي أثناء الكتابة',
  'Show readability statistics': 'إظهار إحصائيات قابلية القراءة', 'Recheck Document': 'إعادة تدقيق المستند', 'Exceptions for': 'استثناءات لـ',
  'Hide spelling errors in this document only': 'إخفاء الأخطاء الإملائية في هذا المستند فقط',
  'Customize how documents are saved.': 'تخصيص كيفية حفظ المستندات.', 'Save documents': 'حفظ المستندات', 'Save files in this format': 'حفظ الملفات بهذا التنسيق',
  'Word Document (*.docx)': 'مستند Word ‏(*.docx)', 'Web Page (*.html)': 'صفحة ويب (*.html)', 'Plain Text (*.txt)': 'نص عادي (*.txt)',
  'Save AutoRecover information every': 'حفظ معلومات الاسترداد التلقائي كل', 'minutes': 'دقيقة',
  'Keep the last autosaved version if I close without saving': 'الاحتفاظ بآخر نسخة محفوظة تلقائياً إذا أغلقت بدون حفظ', 'AutoRecover file location': 'موقع ملف الاسترداد التلقائي',
  'Default file location': 'موقع الملفات الافتراضي', 'Browse': 'استعراض', 'Documents': 'المستندات', 'AutoRecover copies are kept in this browser.': 'يتم الاحتفاظ بنسخ الاسترداد التلقائي في هذا المستعرض.',
  'Set the Noon Writer Language Preferences.': 'تعيين تفضيلات اللغة في Noon Writer.', 'Choose Editing Languages': 'اختيار لغات التحرير',
  'Spelling is checked in the languages ticked below (dictionaries installed in Windows).': 'يتم التدقيق الإملائي باللغات المحددة أدناه (القواميس المثبتة في Windows).',
  'Your browser checks spelling in the languages set in its own settings.': 'يدقق المستعرض الإملاء باللغات المعينة في إعداداته.',
  'No spelling dictionaries were found. Add a language in Windows Settings › Time & language › Language.': 'لم يتم العثور على قواميس إملائية. أضف لغة من إعدادات Windows › الوقت واللغة › اللغة.',
  'Choose Display Language': 'اختيار لغة العرض', 'Display Language': 'لغة العرض', 'New documents': 'المستندات الجديدة', 'New documents start': 'تبدأ المستندات الجديدة',
  'Same as display language': 'مثل لغة العرض', 'Left-to-right (English)': 'من اليسار إلى اليمين (إنجليزي)', 'Right-to-left (Arabic)': 'من اليمين إلى اليسار (عربي)',
  'Advanced options for working with Noon Writer.': 'خيارات متقدمة للعمل مع Noon Writer.', 'Editing options': 'خيارات التحرير', 'Typing replaces selected text': 'الكتابة تستبدل النص المحدد',
  'Allow text to be dragged and dropped': 'السماح بسحب النص وإفلاته', 'Use CTRL + Click to follow hyperlink': 'استخدام CTRL + نقر لتتبع الارتباط التشعبي',
  'Cut, copy, and paste': 'القص والنسخ واللصق', 'Pasting within the same document': 'اللصق داخل المستند نفسه', 'Pasting from other programs': 'اللصق من برامج أخرى',
  'Keep Source Formatting (Default)': 'الاحتفاظ بتنسيق المصدر (افتراضي)', 'Merge Formatting': 'دمج التنسيق', 'Keep Text Only': 'الاحتفاظ بالنص فقط',
  'Show document content': 'إظهار محتوى المستند', 'Show background colors and images in Print Layout view': 'إظهار ألوان الخلفية وصورها في طريقة عرض تخطيط الطباعة',
  'Show picture placeholders': 'إظهار عناصر نائبة للصور', 'Show drawings and text boxes on screen': 'إظهار الرسومات ومربعات النص على الشاشة', 'Show text boundaries': 'إظهار حدود النص',
  'Show crop marks': 'إظهار علامات الاقتصاص', 'Show field codes instead of their values': 'إظهار رموز الحقول بدلاً من قيمها', 'Field shading': 'تظليل الحقول',
  'Never': 'أبداً', 'Always': 'دائماً', 'When selected': 'عند التحديد', 'Show this number of Recent Documents': 'إظهار هذا العدد من المستندات الأخيرة',
  'Show measurements in units of': 'إظهار القياسات بوحدات', 'Inches': 'بوصة', 'Centimeters': 'سنتيمتر', 'Millimeters': 'ملليمتر', 'Points': 'نقطة', 'Picas': 'بيكا',
  'Show shortcut keys in ScreenTips': 'إظهار مفاتيح الاختصار في تلميحات الشاشة', 'Show horizontal scroll bar': 'إظهار شريط التمرير الأفقي', 'Show vertical scroll bar': 'إظهار شريط التمرير العمودي',
  'Disable hardware graphics acceleration (takes effect when Noon Writer restarts)': 'تعطيل تسريع رسومات الأجهزة (يسري عند إعادة تشغيل Noon Writer)', 'Print': 'طباعة',
  'Always create backup copy': 'إنشاء نسخة احتياطية دائماً', 'Allow opening a document in Draft view': 'السماح بفتح المستند في طريقة عرض المسودة', 'Mailing address': 'العنوان البريدي',
  'Customize the Ribbon.': 'تخصيص الشريط.', 'Choose commands from': 'اختيار الأوامر من', 'All Commands': 'كافة الأوامر', 'Add': 'إضافة', 'Remove': 'إزالة',
  'Customize the Ribbon': 'تخصيص الشريط', 'Main Tabs': 'علامات التبويب الرئيسية', 'New Group': 'مجموعة جديدة', 'Rename': 'إعادة تسمية', 'Move Up': 'نقل لأعلى', 'Move Down': 'نقل لأسفل',
  'Customizations': 'التخصيصات', 'Reset': 'إعادة تعيين', '(Custom)': '(مخصص)', 'Display name': 'اسم العرض',
  'Commands can only be added to custom groups. Select a tab, click New Group, and then add commands to it.': 'يمكن إضافة الأوامر إلى المجموعات المخصصة فقط. حدد علامة تبويب، وانقر "مجموعة جديدة"، ثم أضف الأوامر إليها.',
  'Delete all Ribbon customizations for this program?': 'هل تريد حذف كافة تخصيصات الشريط لهذا البرنامج؟',
  'Customize the quick buttons.': 'تخصيص الأزرار السريعة.', 'Customize Quick Buttons': 'تخصيص الأزرار السريعة', 'For all documents (default)': 'لكافة المستندات (افتراضي)',
  'Show the quick buttons below the Ribbon': 'إظهار الأزرار السريعة أسفل الشريط', 'Separator': 'فاصل',
  'View and manage Noon Writer add-ins.': 'عرض الوظائف الإضافية لـ Noon Writer وإدارتها.', 'Name': 'الاسم', 'Location': 'الموقع', 'Type': 'النوع',
  'Active Application Add-ins': 'الوظائف الإضافية النشطة للتطبيق', 'No Active Application Add-ins': 'لا توجد وظائف إضافية نشطة للتطبيق',
  'Inactive Application Add-ins': 'الوظائف الإضافية غير النشطة للتطبيق', 'No Inactive Application Add-ins': 'لا توجد وظائف إضافية غير نشطة للتطبيق',
  'Document Related Add-ins': 'الوظائف الإضافية المرتبطة بالمستند', 'No Document Related Add-ins': 'لا توجد وظائف إضافية مرتبطة بالمستند',
  'Disabled Application Add-ins': 'الوظائف الإضافية المعطلة للتطبيق', 'No Disabled Application Add-ins': 'لا توجد وظائف إضافية معطلة للتطبيق',
  'Manage': 'إدارة', 'COM Add-ins': 'وظائف COM الإضافية', 'Go': 'انتقال',
  'Noon Writer does not load add-ins or macros, so documents cannot run code on your computer.': 'لا يقوم Noon Writer بتحميل وظائف إضافية أو وحدات ماكرو، لذا لا يمكن للمستندات تشغيل تعليمات برمجية على الكمبيوتر.',
  'Help keep your documents safe and your computer secure and healthy.': 'المساعدة في الحفاظ على أمان مستنداتك وعلى أمان الكمبيوتر وسلامته.',
  'Protecting your privacy': 'حماية خصوصيتك', 'Security & more': 'الأمان والمزيد', 'Noon Writer Trust Center': 'مركز التوثيق في Noon Writer',
  'Noon Writer keeps your documents on your computer. It does not send your documents or what you type to the internet. Spell checking uses the dictionaries installed in Windows (or in your browser).': 'يحتفظ Noon Writer بمستنداتك على الكمبيوتر، ولا يرسل مستنداتك أو ما تكتبه إلى الإنترنت. يستخدم التدقيق الإملائي القواميس المثبتة في Windows (أو في المستعرض).',
  'Noon Writer does not run macros, ActiveX controls or add-ins, and it opens linked web addresses only when you follow a hyperlink.': 'لا يشغّل Noon Writer وحدات ماكرو أو عناصر تحكم ActiveX أو وظائف إضافية، ولا يفتح عناوين الويب إلا عند تتبع ارتباط تشعبي.',
  'The Trust Center contains security and privacy settings. These settings help keep your computer secure.': 'يحتوي مركز التوثيق على إعدادات الأمان والخصوصية. تساعد هذه الإعدادات في الحفاظ على أمان الكمبيوتر.',
  'Trust Center Settings': 'إعدادات مركز التوثيق', 'Privacy Options': 'خيارات الخصوصية', 'Remove personal information from file properties on save': 'إزالة المعلومات الشخصية من خصائص الملف عند الحفظ',
  'Warn before printing, saving or sending a file that contains comments': 'التحذير قبل طباعة ملف يحتوي على تعليقات أو حفظه أو إرساله', 'Macro Settings': 'إعدادات الماكرو',
  'Noon Writer never runs macros, so there are no macro settings to change.': 'لا يشغّل Noon Writer وحدات الماكرو أبداً، لذا لا توجد إعدادات ماكرو لتغييرها.',
  'This document contains comments. Do you want to print it anyway?': 'يحتوي هذا المستند على تعليقات. هل تريد طباعته على أي حال؟',
  'This document contains comments. Do you want to save it anyway?': 'يحتوي هذا المستند على تعليقات. هل تريد حفظه على أي حال؟',
  'AutoCorrect': 'تصحيح تلقائي', 'AutoFormat As You Type': 'تنسيق تلقائي أثناء الكتابة', 'Correct TWo INitial CApitals': 'تصحيح الحرفين الأوليين الكبيرين',
  'Capitalize first letter of sentences': 'جعل الحرف الأول من الجمل كبيراً', 'Capitalize names of days': 'جعل الحرف الأول من أسماء الأيام كبيراً',
  'Correct accidental usage of cAPS LOCK key': 'تصحيح الاستخدام غير المقصود لمفتاح CAPS LOCK', 'Replace text as you type': 'استبدال النص أثناء الكتابة', 'With': 'بـ',
  'Replace as you type': 'استبدال أثناء الكتابة', '"Straight quotes" with “smart quotes”': 'علامات "الاقتباس المستقيمة" بعلامات “ذكية”', 'Ordinals (1st) with superscript': 'الأرقام الترتيبية (1st) بأحرف مرتفعة',
  'Fractions (1/2) with fraction character (½)': 'الكسور (1/2) بحرف الكسر (½)', 'Hyphens (--) with dash (—)': 'الواصلات (--) بشرطة (—)', 'Apply as you type': 'تطبيق أثناء الكتابة',
  'Automatic bulleted lists': 'قوائم ذات تعداد نقطي تلقائية', 'Automatic numbered lists': 'قوائم ذات تعداد رقمي تلقائية',
  'Words in the custom dictionary are never marked as misspelled by the spelling checker.': 'لا يعتبر المدقق الإملائي الكلمات الموجودة في القاموس المخصص أخطاء إملائية أبداً.',
  'Word': 'الكلمة', 'Delete all': 'حذف الكل', '(The dictionary is empty)': '(القاموس فارغ)',
  'This operation resets the spelling checker so that Noon Writer will recheck words and grammar you previously checked and chose to ignore. Do you want to continue?': 'تعيد هذه العملية تعيين المدقق الإملائي بحيث يعيد Noon Writer تدقيق الكلمات التي سبق أن اخترت تجاهلها. هل تريد المتابعة؟',
  'Readability Statistics': 'إحصائيات قابلية القراءة', 'Counts': 'الأعداد', 'Words': 'الكلمات', 'Characters': 'الأحرف', 'Paragraphs': 'الفقرات', 'Sentences': 'الجمل',
  'Averages': 'المتوسطات', 'Sentences per Paragraph': 'جمل لكل فقرة', 'Words per Sentence': 'كلمات لكل جملة', 'Characters per Word': 'أحرف لكل كلمة', 'Readability': 'قابلية القراءة',
  'Flesch Reading Ease': 'سهولة القراءة (Flesch)', 'Flesch-Kincaid Grade Level': 'مستوى الصف (Flesch-Kincaid)', 'Repeated Word': 'كلمة مكررة', '(delete repeated word)': '(حذف الكلمة المكررة)',
  'Not in Dictionary': 'غير موجود في القاموس', 'Grow Font': 'تكبير الخط', 'Shrink Font': 'تصغير الخط', 'More Commands': 'أوامر إضافية', 'Show Below the Ribbon': 'إظهار أسفل الشريط',
  'Show Above the Ribbon': 'إظهار أعلى الشريط', 'Print Preview and Print': 'معاينة قبل الطباعة وطباعة', 'Save As': 'حفظ باسم', 'Configurations': 'إعدادات',
  'Click to follow link': 'انقر لتتبع الارتباط', 'Ctrl+Click to follow link': 'Ctrl+نقر لتتبع الارتباط', 'Modify Location': 'تعديل الموقع',
  'Header from Top': 'الرأس من الأعلى', 'Word 97-2003 Document (*.doc)': 'مستند Word 97-2003 ‏(*.doc)', 'Converting the Word 97-2003 document…': 'جارٍ تحويل مستند Word 97-2003…',
  'This Word 97-2003 document was opened with the built-in reader: text, tables and formatting are kept, but pictures, headers, footers and text boxes are not shown. Save it as a Word Document (.docx) to keep working on it.': 'تم فتح مستند Word 97-2003 هذا بالقارئ المدمج: يتم الاحتفاظ بالنص والجداول والتنسيق، لكن الصور والرؤوس والتذييلات ومربعات النص لا تظهر. احفظه كمستند Word ‏(.docx) لمتابعة العمل عليه.',
  'This Word 97-2003 document was opened with the built-in reader because Microsoft Word or LibreOffice was not found: text, tables and formatting are kept, but pictures, headers, footers and text boxes are not shown. Install LibreOffice (free) to open .doc files completely.': 'تم فتح مستند Word 97-2003 هذا بالقارئ المدمج لعدم العثور على Microsoft Word أو LibreOffice: يتم الاحتفاظ بالنص والجداول والتنسيق، لكن الصور والرؤوس والتذييلات ومربعات النص لا تظهر. ثبّت LibreOffice (مجاني) لفتح ملفات ‎.doc بالكامل.',
  'Saving in the Word 97-2003 format (.doc) needs the desktop app with Microsoft Word or LibreOffice installed. Save as Word Document (.docx) instead.': 'يتطلب الحفظ بتنسيق Word 97-2003 ‏(.doc) تطبيق سطح المكتب مع تثبيت Microsoft Word أو LibreOffice. احفظ كمستند Word ‏(.docx) بدلاً من ذلك.',
  'Saving in the Word 97-2003 format (.doc) needs Microsoft Word or LibreOffice installed on this computer. Save as Word Document (.docx) instead.': 'يتطلب الحفظ بتنسيق Word 97-2003 ‏(.doc) تثبيت Microsoft Word أو LibreOffice على هذا الكمبيوتر. احفظ كمستند Word ‏(.docx) بدلاً من ذلك.', 'Default page border': 'حد الصفحة الافتراضي', 'When opening a .docx file': 'عند فتح ملف ‎.docx',
  "Don't add a page border": 'عدم إضافة حد للصفحة', 'Add this border when the document has none': 'إضافة هذا الحد عندما لا يحتوي المستند على حد',
  "Always use this border (replace the document's border)": 'استخدام هذا الحد دائماً (استبدال حد المستند)', 'Art': 'رسم/صورة', 'pt': 'نقطة',
  'Also add it to new blank documents': 'إضافته أيضاً إلى المستندات الفارغة الجديدة', 'Wide outline': 'مخطط عريض', 'Wide inline': 'خط داخلي عريض', 'Wide midline': 'خط أوسط عريض',
  'Thin lines': 'خطوط رفيعة', 'Open dashes': 'شرطات مفرغة', 'Open squares': 'مربعات مفرغة', 'Numeral': 'الأرقام', 'Arabic': 'عربي', 'Hindi': 'هندي', 'Context': 'السياق', 'System': 'النظام',
  'Month names': 'أسماء الأشهر', 'English Transliterated': 'لفظ إنجليزي', 'French Transliterated': 'لفظ فرنسي', 'Example': 'مثال',
  'Arabic — Hindi digits ١٢٣': 'العربية — أرقام هندية ١٢٣', 'Arabic (Hijri, Saudi Arabia)': 'العربية — هجري (السعودية)', 'Footer from Bottom': 'التذييل من الأسفل', 'Width': 'العرض', 'Height': 'الارتفاع', 'Top': 'أعلى', 'Bottom': 'أسفل',
}, [[/^(.+) \(Custom\)$/, '$1 (مخصص)']]);
