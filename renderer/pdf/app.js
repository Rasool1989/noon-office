/* Noon PDF Reader & Noon PDF Editor — the application (ribbon commands, files, printing, pages). */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const V = window.PdfView, E = window.PdfEdit;
  const ar = () => FW.lang && FW.lang() === 'ar';

  FW.addTranslations && FW.addTranslations({
    'Noon PDF Reader': 'Noon PDF Reader', 'Noon PDF Editor': 'Noon PDF Editor', 'Edit': 'تحرير', 'Comment': 'تعليق', 'Pages': 'الصفحات', 'View': 'عرض', 'Home': 'الصفحة الرئيسية', 'File': 'ملف',
    'Open': 'فتح', 'Print': 'طباعة', 'Tools': 'أدوات', 'Select': 'تحديد', 'Hand': 'يد', 'Fit Page': 'احتواء الصفحة', 'Fit Width': 'احتواء العرض', 'Fit\nPage': 'احتواء\nالصفحة',
    'Navigate & Zoom': 'التنقل والتكبير', 'Rotate Left': 'تدوير لليسار', 'Rotate Right': 'تدوير لليمين', 'Find': 'بحث', 'Edit PDF': 'تحرير PDF', 'Highlight': 'تمييز',
    'Edit Text': 'تحرير النص', 'Add Text': 'إضافة نص', 'Picture': 'صورة', 'Sign': 'توقيع', 'Whiteout': 'تغطية بالأبيض', 'Date': 'التاريخ', 'Delete': 'حذف', 'Content': 'المحتوى',
    'Font': 'الخط', 'Forms': 'النماذج', 'Fill Forms': 'تعبئة النماذج', 'Text Markup': 'تمييز النص', 'Underline': 'تسطير', 'Strikethrough': 'يتوسطه خط', 'Note': 'ملاحظة', 'Pen': 'قلم',
    'Rectangle': 'مستطيل', 'Oval': 'شكل بيضاوي', 'Line': 'خط', 'Arrow': 'سهم', 'Drawing': 'رسم', 'Colour': 'اللون', 'Fill': 'تعبئة', 'Thickness': 'السُمك', 'Style': 'النمط',
    'Blank Page': 'صفحة فارغة', 'Insert from File': 'إدراج من ملف', 'Move Up': 'نقل لأعلى', 'Move Down': 'نقل لأسفل', 'Insert & Arrange': 'إدراج وترتيب', 'Extract': 'استخراج', 'Split': 'تقسيم',
    'Show': 'إظهار', 'Bookmarks': 'الإشارات المرجعية', 'One Page': 'صفحة واحدة', 'Two Pages': 'صفحتان', 'Night Mode': 'الوضع الليلي', 'Full Screen': 'ملء الشاشة', 'Page Display': 'عرض الصفحات',
    'Page': 'الصفحة', 'of': 'من', 'Find in document': 'البحث في المستند', 'Match case': 'مطابقة حالة الأحرف', 'Drop a PDF file here': 'أفلت ملف PDF هنا',
    'This document has no bookmarks.': 'لا يحتوي هذا المستند على إشارات مرجعية.', 'Go to': 'انتقال إلى', 'No matches': 'لا توجد نتائج',
    'Open a PDF to start': 'افتح ملف PDF للبدء', 'Drag a PDF here, or open one.': 'اسحب ملف PDF إلى هنا، أو افتح ملفاً.', 'Open PDF…': 'فتح PDF…', 'New blank PDF': 'PDF فارغ جديد',
    'This PDF is protected with a password.': 'ملف PDF هذا محمي بكلمة مرور.', 'Password:': 'كلمة المرور:', 'The password is wrong. Try again.': 'كلمة المرور غير صحيحة. حاول مرة أخرى.',
    'Draw': 'رسم', 'Type': 'كتابة', 'Clear': 'مسح', 'Use': 'استخدام', 'Signature': 'التوقيع', 'Remember this signature': 'تذكر هذا التوقيع', 'Use my saved signature': 'استخدام توقيعي المحفوظ', 'New signature…': 'توقيع جديد…',
    'Draw your signature with the mouse or a pen.': 'ارسم توقيعك بالفأرة أو بالقلم.', 'Type your name': 'اكتب اسمك', 'Choose a picture of your signature.': 'اختر صورة لتوقيعك.', 'Choose Picture…': 'اختيار صورة…',
    'Pages to print': 'الصفحات المطلوب طباعتها', 'All pages': 'كل الصفحات', 'Current page': 'الصفحة الحالية', 'Pages:': 'الصفحات:', 'Copies:': 'النسخ:', 'Printer:': 'الطابعة:', 'Preparing pages…': 'جارٍ تجهيز الصفحات…',
    'Delete the selected pages?': 'هل تريد حذف الصفحات المحددة؟', 'A PDF must keep at least one page.': 'يجب أن يحتفظ ملف PDF بصفحة واحدة على الأقل.',
    'Split the document': 'تقسيم المستند', 'Every': 'كل', 'pages': 'صفحات', 'Into separate files at pages:': 'إلى ملفات منفصلة عند الصفحات:', 'Saved %n files.': 'تم حفظ %n ملفات.',
    'The edited text is drawn over the original: the old words are covered, so the page looks right everywhere, but a search tool may still find them underneath.': 'يُرسم النص المعدّل فوق الأصلي: تُغطّى الكلمات القديمة فتظهر الصفحة صحيحة في كل مكان، لكن أدوات البحث قد تجدها تحتها.',
    'Click a line of text to change it.': 'انقر على سطر نصي لتغييره.', 'Click where the text should go.': 'انقر حيث تريد وضع النص.', 'Select text to mark it, or drag a box.': 'حدد نصاً لتمييزه، أو اسحب مربعاً.',
    'Drag on the page to draw.': 'اسحب على الصفحة للرسم.', 'Click to place a note.': 'انقر لوضع ملاحظة.', 'Drag to scroll.': 'اسحب للتمرير.',
    'This PDF has form fields: fill them in on the page.': 'يحتوي ملف PDF هذا على حقول نموذج: املأها على الصفحة.', 'Highlight colour': 'لون التمييز',
    'A PDF reader with full Arabic support': 'قارئ PDF بدعم كامل للعربية', 'A PDF editor with full Arabic support': 'محرر PDF بدعم كامل للعربية', 'Document': 'مستند',
    'Save a copy': 'حفظ نسخة', 'This PDF is encrypted; Noon can show it but cannot save changes to it.': 'ملف PDF هذا مشفّر؛ يستطيع نون عرضه لكنه لا يستطيع حفظ التغييرات عليه.',
    'Blue': 'أزرق', 'Black': 'أسود', 'No Fill': 'بلا تعبئة', 'Producer': 'المنتج', 'PDF version': 'إصدار PDF', 'Undo': 'تراجع', 'Redo': 'إعادة', 'Save': 'حفظ',
    'Zoom In / Zoom Out': 'تكبير / تصغير', 'Previous Page / Next Page': 'الصفحة السابقة / التالية', 'Space (hold)': 'مسافة (مع الضغط)', 'Undo / Redo': 'تراجع / إعادة',
    'Previous Page': 'الصفحة السابقة', 'Next Page': 'الصفحة التالية', 'Zoom In': 'تكبير', 'Zoom Out': 'تصغير', 'Actual Size': 'الحجم الفعلي', 'Blank PDF (A4)': 'PDF فارغ (A4)',
  });

  // ---------------------------------------------------------------- which app
  const urlKind = new URLSearchParams(location.search).get('app');
  const NAMES = { pdfreader: 'Noon PDF Reader', pdfeditor: 'Noon PDF Editor' };
  const App = {
    kind: 'pdfreader', name: NAMES.pdfreader, docWord: 'Document', nativeFormats: ['pdf'], defaultFormat: 'pdf', allExts: ['pdf'],
    tagline: 'A PDF reader with full Arabic support', templates: {},
    shortcuts: [['Ctrl+O', 'Open'], ['Ctrl+S', 'Save'], ['Ctrl+P', 'Print'], ['Ctrl+F', 'Find'], ['Ctrl+= / Ctrl+-', 'Zoom In / Zoom Out'], ['Ctrl+0', 'Fit Page'], ['Page Up / Page Down', 'Previous Page / Next Page'], ['Space (hold)', 'Hand'], ['F5', 'Full Screen'], ['Ctrl+Z / Ctrl+Y', 'Undo / Redo'], ['Delete', 'Delete']],
    cmds: {}, menus: {},
  };
  const setKind = (kind) => {
    App.kind = kind; App.name = NAMES[kind];
    App.tagline = kind === 'pdfeditor' ? 'A PDF editor with full Arabic support' : 'A PDF reader with full Arabic support';
    App.templates = kind === 'pdfeditor' ? { blank: { title: 'Blank PDF (A4)', icon: 'pdfFile' } } : {};
    document.body.classList.remove('app-pdfreader', 'app-pdfeditor'); document.body.classList.add('app-' + kind);
    $('#app-ico').innerHTML = FW.icon(kind === 'pdfeditor' ? 'pdfEditorIcon' : 'pdfReaderIcon', 16);
    V.canEdit = kind === 'pdfeditor';
    Suite.updateTitle && Suite.updateTitle();
    Suite.applyLook && Suite.App && Suite.applyLook();
  };
  /** Reader ↔ Editor in the same window, keeping the open document */
  App.switchKind = (kind) => {
    if (!NAMES[kind]) return false;
    setKind(kind);
    if (kind !== 'pdfeditor' && !['select', 'hand', 'highlight'].includes(V.tool)) setTool('select');
    V.buildThumbs();
    Suite.showTab('home');
    return true;
  };

  // ---------------------------------------------------------------- tools
  const DRAW = ['ink', 'rect', 'ellipse', 'line', 'arrow', 'whiteout'];
  const HINT = { editText: 'Click a line of text to change it.', text: 'Click where the text should go.', highlight: 'Select text to mark it, or drag a box.', underline: 'Select text to mark it, or drag a box.', strike: 'Select text to mark it, or drag a box.', note: 'Click to place a note.', hand: 'Drag to scroll.' };
  function setTool(tool) {
    E.endEdit && E.endEdit();
    V.tool = tool;
    const B = document.body.classList;
    [...B].filter(c => c.startsWith('tool-')).forEach(c => B.remove(c));
    B.add('tool-' + tool);
    if (DRAW.includes(tool) || ['highlight', 'underline', 'strike'].includes(tool)) B.add('tool-draw');
    $$('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
    $('#sb-tool').textContent = HINT[tool] ? t(HINT[tool]) : '';
    if (tool === 'editText' && !FW.settings.pdfEditNoticeSeen) {
      FW.settings.pdfEditNoticeSeen = true; Suite.saveSettings();
      FW.alert(esc(t('The edited text is drawn over the original: the old words are covered, so the page looks right everywhere, but a search tool may still find them underneath.')), t(App.name));
    }
  }
  V.setTool = setTool;
  // the text layer must win over the drawing layer for text-markup tools when over text
  // (decided while the mouse moves, so a press over text starts a text selection, elsewhere a box)
  let mmPending = false;
  document.addEventListener('mousemove', (e) => {
    if (!['highlight', 'underline', 'strike'].includes(V.tool) || e.buttons || mmPending) return;
    mmPending = true;
    requestAnimationFrame(() => {
      mmPending = false;
      const under = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.matches && n.matches('.textLayer span'));
      document.body.classList.toggle('tool-draw', !under);
    });
  });

  // ---------------------------------------------------------------- start screen / loading
  function startScreen() {
    $('#pages').innerHTML = `<div class="pdf-start">${FW.icon(App.kind === 'pdfeditor' ? 'pdfEditorIcon' : 'pdfReaderIcon', 64)}<h2>${esc(t('Open a PDF to start'))}</h2><p>${esc(t('Drag a PDF here, or open one.'))}</p>
      <button class="btn default" data-cmd="open">${esc(t('Open PDF…'))}</button>${App.kind === 'pdfeditor' ? `<button class="btn" id="st-blank">${esc(t('New blank PDF'))}</button>` : ''}</div>`;
    const b = $('#st-blank'); if (b) b.onclick = () => App.newDoc('blank');
  }
  App.newDoc = async (tpl) => {
    V.reset(); E.objs = {}; E.forms = {}; E.formsTouched = false; E.history = []; E.future = []; E.sel = null;
    if (tpl === 'blank') {
      V.pages = [V.newBlank()];
      V.build(); V.fit('width'); Suite.markDirty();
    } else startScreen();
    V.updateStatus();
  };
  App.isPristine = () => !V.pages.length;
  async function askPassword(wrong) {
    const r = await FW.dialog({ title: t(App.name), width: 360, body: `<p>${esc(t(wrong ? 'The password is wrong. Try again.' : 'This PDF is protected with a password.'))}</p><label>${esc(t('Password:'))} <input type="password" id="pw" style="width:200px"></label>`, onInit: (el) => setTimeout(() => el.querySelector('#pw').focus(), 0) });
    return r.value === 'ok' ? r.el.querySelector('#pw').value : null;
  }
  // ---------------------------------------------------------------- last reading place of each book
  const place = { key: null, ready: false, timer: 0 };
  async function savePlace() {
    if (!place.key || !place.ready || !V.pages.length) return;
    const p = V.pages[V.cur], el = p && V.pageEl(p), vw = $('#viewer');
    const off = el ? Math.max(0, Math.min(0.99, (vw.scrollTop + 8 - el.offsetTop) / Math.max(1, el.offsetHeight))) : 0;
    try {
      // merge with what other windows saved, keep the 200 most recent books
      const cur = (await host.getSettings()) || {};
      const all = Object.assign({}, cur.pdfPlaces, { [place.key]: { page: V.cur, off: Math.round(off * 1000) / 1000, t: Date.now() } });
      const keys = Object.keys(all).sort((a, b) => (all[b].t || 0) - (all[a].t || 0));
      for (const k of keys.slice(200)) delete all[k];
      FW.settings.pdfPlaces = all;
      await host.setSettings({ ...cur, pdfPlaces: all });
    } catch {}
  }
  App.savePlace = savePlace;
  const placeSoon = () => { clearTimeout(place.timer); place.timer = setTimeout(savePlace, 800); };
  App.load = async ({ data, name, path }) => {
    clearTimeout(place.timer); place.ready = false; place.key = null;
    V.reset(); E.objs = {}; E.forms = {}; E.formsTouched = false; E.history = []; E.future = []; E.sel = null;
    let res, pw, wrong = false;
    for (;;) {
      try { res = await V.openBytes(data, name, pw); break; }
      catch (err) {
        if (err && err.name === 'PasswordException') { pw = await askPassword(wrong); wrong = true; if (pw == null) { startScreen(); throw new Error(t('This PDF is protected with a password.')); } continue; }
        startScreen(); throw err;
      }
    }
    V.pages = res.pages;
    App.encrypted = false;
    try { const meta = await res.pdf.getMetadata(); App.meta = meta; App.encrypted = !!(meta && meta.info && meta.info.IsEncrypted) || !!pw; } catch {}
    V.build();
    const z = FW.settings.pdfZoom || 'width';
    if (z === 'page' || z === 'width') V.fit(z); else V.setZoom(+z || 1);
    // open the book where the reader stopped last time
    place.key = path || (name + ':' + (data.byteLength || data.length || 0));
    const was = (FW.settings.pdfPlaces || {})[place.key];
    if (was && was.page > 0 && was.page < V.pages.length) {
      await V.ensure(V.pages[was.page]);
      const el = V.pageEl(V.pages[was.page]);
      V.goTo(was.page, { y: el ? (was.off || 0) * el.offsetHeight : 0 });
      const msg = ar() ? `فُتح الكتاب عند الصفحة ${Suite.digits(String(was.page + 1), true)}، حيث توقفت آخر مرة.` : `Opened at page ${was.page + 1}, where you stopped last time.`;
      setTimeout(() => FW.status(msg, 5000), 700);   // after the window has finished setting itself up
    } else V.goTo(0);
    place.ready = true;
    const hasOl = await V.buildOutline();
    if (hasOl && FW.settings.pdfShowOutline !== false) showPane('outline');
    else showPane('thumbs');
    setTimeout(() => { if (E.hasForms()) FW.status(t('This PDF has form fields: fill them in on the page.'), 6000); }, 1500);
    return {};
  };
  App.properties = () => {
    const i = (App.meta && App.meta.info) || {};
    return [['Pages', String(V.pages.length)], ['Title', i.Title || ''], ['Author', i.Author || ''], ['Producer', i.Producer || ''], ['PDF version', i.PDFFormatVersion || '']].filter(r => r[1]);
  };

  // ---------------------------------------------------------------- saving
  App.serialize = async () => {
    if (App.encrypted) throw new Error(t('This PDF is encrypted; Noon can show it but cannot save changes to it.'));
    E.endEdit();
    const unchanged = V.sources.length === 1 && !E.hasChanges() && V.pages.length === V.sources[0].pdf.numPages && V.pages.every((p, i) => p.src === 0 && p.index === i && !p.rot);
    const bytes = unchanged ? V.sources[0].bytes : await PdfSave.build();
    if (!unchanged) setTimeout(() => reloadFrom(bytes), 0);
    return { data: bytes };
  };
  /** after saving, show the saved file (the added items are now part of the pages) */
  async function reloadFrom(bytes) {
    const vw = $('#viewer'), top = vw.scrollTop, cur = V.cur, zoom = V.zoom, mode = V.zoomMode;
    const tool = V.tool;
    const res = await V.openBytes(bytes, Suite.doc.name);
    for (const s of V.sources.slice(0, -1)) try { s.pdf.destroy(); } catch {}
    V.sources = [V.sources[V.sources.length - 1]];
    res.pages.forEach(p => { p.src = 0; });
    V.pages = res.pages; E.objs = {}; E.forms = {}; E.formsTouched = false; E.history = []; E.future = []; E.sel = null;
    V.zoom = zoom; V.zoomMode = mode;
    V.build(); vw.scrollTop = top; V.cur = cur; V.updateStatus();
    setTool(tool || 'select');
  }
  App.snapshot = null;

  // ---------------------------------------------------------------- printing
  App.printDialog = async () => {
    if (!V.pages.length) return;
    let printers = []; try { printers = await host.printers(); } catch {}
    const def = (printers.find(p => p.isDefault) || printers[0] || {}).name || '';
    const r = await FW.dialog({
      title: t('Print'), width: 400,
      body: `${printers.length ? `<div class="grid2" style="margin-bottom:10px"><span>${esc(t('Printer:'))}</span><select id="pr-dev" data-notr>${printers.map(p => `<option value="${esc(p.name)}"${p.name === def ? ' selected' : ''}>${esc(p.displayName)}</option>`).join('')}</select></div>` : ''}
        <fieldset><legend>${esc(t('Pages to print'))}</legend>
        <label class="chk"><input type="radio" name="pr" value="all" checked> ${esc(t('All pages'))}</label><br>
        <label class="chk"><input type="radio" name="pr" value="cur"> ${esc(t('Current page'))}</label><br>
        <label class="chk"><input type="radio" name="pr" value="range"> ${esc(t('Pages:'))}</label> <input id="pr-range" placeholder="1-3, 5" style="width:150px" data-notr></fieldset>
        <div class="grid2" style="margin-top:10px"><span>${esc(t('Copies:'))}</span><input type="number" id="pr-copies" value="1" min="1" max="99" style="width:60px"></div>`,
      onInit: (el) => { el.querySelector('#pr-range').onfocus = () => { el.querySelector('input[value=range]').checked = true; }; },
    });
    if (r.value !== 'ok') return;
    const mode = r.el.querySelector('input[name=pr]:checked').value;
    let idx = V.pages.map((_, i) => i);
    if (mode === 'cur') idx = [V.cur];
    if (mode === 'range') idx = parseRange(r.el.querySelector('#pr-range').value, V.pages.length);
    const copies = +r.el.querySelector('#pr-copies').value || 1, dev = r.el.querySelector('#pr-dev');
    await printPages(idx, { copies, deviceName: dev ? dev.value : undefined });
  };
  const parseRange = (s, n) => {
    const out = [];
    for (const part of String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).split(/[,،;]/)) {
      const m = part.trim().match(/^(\d+)\s*(?:-\s*(\d+))?$/); if (!m) continue;
      const a = +m[1], b = m[2] ? +m[2] : a;
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= n) out.push(i - 1);
    }
    return [...new Set(out)];
  };
  async function printPages(idx, opts) {
    if (!idx.length) return;
    FW.status(t('Preparing pages…'), 0);
    try {
      // with added items, print the edited PDF
      let pdf = null, pages = idx.map(i => V.pages[i]);
      if (E.hasChanges() || pages.some(p => p.rot || p.blank || p.src > 0)) {
        const bytes = await PdfSave.build(pages);
        pdf = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
      }
      const imgs = [];
      for (let k = 0; k < pages.length; k++) {
        const p = pages[k];
        const proxy = pdf ? await pdf.getPage(k + 1) : (await V.ensure(p), p.proxy);
        const rot = pdf ? proxy.rotate : V.docRot(p);
        const vp1 = proxy ? proxy.getViewport({ scale: 1, rotation: rot }) : null;
        const w = vp1 ? vp1.width : p.blank.w, h = vp1 ? vp1.height : p.blank.h, sc = 200 / 72;
        const c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        if (proxy) await proxy.render({ canvasContext: g, viewport: proxy.getViewport({ scale: sc, rotation: rot }), intent: 'print', annotationMode: pdfjsLib.AnnotationMode.ENABLE_STORAGE }).promise;
        imgs.push({ src: c.toDataURL('image/jpeg', 0.92), w: w / 72, h: h / 72 });
      }
      if (pdf) pdf.destroy();
      const W = imgs[0].w, H = imgs[0].h;
      $('#print-root').innerHTML = imgs.map(im => `<div class="print-page" style="width:${W}in;height:${H}in"><img src="${im.src}"></div>`).join('');
      let st = $('#print-page-style'); if (!st) { st = document.createElement('style'); st.id = 'print-page-style'; document.head.appendChild(st); }
      st.textContent = `@page { size: ${W}in ${H}in; margin: 0 }`;
      FW.status('');
      await host.print({ copies: opts.copies || 1, ...(opts.deviceName ? { deviceName: opts.deviceName } : {}), landscape: W > H });
    } catch (err) { FW.status(''); FW.alert(esc(err.message || err), t(App.name)); }
    finally { setTimeout(() => { $('#print-root').innerHTML = ''; }, 800); }
  }
  App.printPages = () => ({ html: '', css: '', width: 8.27, height: 11.69 });

  // ---------------------------------------------------------------- panes, layout, full screen
  function showPane(which) {
    document.body.classList.remove('no-pane');
    $$('.pane-tab').forEach(b => b.classList.toggle('active', b.dataset.pane === which));
    $('#thumbs').hidden = which !== 'thumbs'; $('#outline').hidden = which !== 'outline';
    if (which === 'thumbs') V.markThumb();
  }
  let present = null;
  async function presentShow(i) {
    const p = V.pages[i]; if (!p) return;
    present.i = i;
    await V.ensure(p);
    const c = $('#present-canvas'), W = window.innerWidth, H = window.innerHeight;
    const e = V.sizeAt(p, V.docRot(p)), sc = Math.min(W / e.w, H / e.h), dpr = window.devicePixelRatio || 1;
    c.width = Math.round(e.w * sc * dpr); c.height = Math.round(e.h * sc * dpr); c.style.width = e.w * sc + 'px'; c.style.height = e.h * sc + 'px';
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (p.proxy) await p.proxy.render({ canvasContext: g, viewport: p.proxy.getViewport({ scale: sc * dpr, rotation: V.docRot(p) }) }).promise;
    $('#present-no').textContent = `${i + 1} / ${V.pages.length}`;
  }
  function presentStart() {
    if (!V.pages.length) return;
    present = { i: V.cur };
    $('#present').hidden = false;
    try { host.setFullScreen && host.setFullScreen(true); } catch {}
    setTimeout(() => presentShow(V.cur), 150);
  }
  function presentEnd() { if (!present) return; const i = present.i; present = null; $('#present').hidden = true; try { host.setFullScreen && host.setFullScreen(false); } catch {} V.goTo(i); }

  // ---------------------------------------------------------------- pages (editor)
  const afterPagesChange = () => { E.register(); V.build(); };
  function rotatePages(dir) {
    const sel = V.selectedPages(); if (!sel.length) return;
    E.capture();
    for (const p of sel) { const old = V.docSize(p); p.rot = (p.rot + dir * 90 + 360) % 360; E.rotateObjs(p, dir, old); }
    const keep = V.cur; afterPagesChange(); V.goTo(keep);
  }
  async function deletePages() {
    const sel = V.selectedPages(); if (!sel.length) return;
    if (sel.length >= V.pages.length) { FW.alert(esc(t('A PDF must keep at least one page.')), t(App.name)); return; }
    if (!(await FW.confirm(t('Delete the selected pages?'), t(App.name)))) return;
    E.capture();
    const ids = new Set(sel.map(p => p.id));
    V.pages = V.pages.filter(p => !ids.has(p.id)); V.sel.clear();
    V.cur = Math.min(V.cur, V.pages.length - 1);
    const keep = V.cur; afterPagesChange(); V.goTo(keep);
  }
  function insertBlank() {
    const cur = V.pages[V.cur], s = cur ? V.docSize(cur) : { w: 595.28, h: 841.89 };
    E.capture();
    const p = V.newBlank(s.w, s.h);
    V.pages.splice(V.cur + 1, 0, p);
    afterPagesChange(); V.goTo(V.cur + 1);
  }
  async function insertFromFile() {
    const path = await host.openDialog(); if (!path) return;
    const f = await host.readFile(path);
    const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
    const res = await V.openBytes(data, f.name);
    E.capture();
    V.pages.splice(V.cur + 1, 0, ...res.pages);
    afterPagesChange(); V.goTo(V.cur + 1);
    FW.status(`${f.name}: ${res.pages.length} ${t('pages')}`);
  }
  function movePages(dir) {
    const sel = V.selectedPages(); if (!sel.length) return;
    const idx = sel.map(p => V.indexOf(p)).sort((a, b) => a - b);
    if ((dir < 0 && idx[0] === 0) || (dir > 0 && idx[idx.length - 1] === V.pages.length - 1)) return;
    E.capture();
    const order = dir < 0 ? idx : idx.slice().reverse();
    for (const i of order) { const j = i + dir; [V.pages[i], V.pages[j]] = [V.pages[j], V.pages[i]]; }
    sel.forEach(p => V.sel.add(p.id));
    const cur = V.indexOf(sel[0]); afterPagesChange(); V.goTo(cur);
  }
  async function writeNew(bytes, name) {
    const p = await host.saveDialog(name, 'pdf'); if (!p) return null;
    return host.writeFile(p, bytes, false);
  }
  async function extractPages() {
    const sel = V.selectedPages(); if (!sel.length) return;
    const bytes = await PdfSave.build(sel);
    const base = Suite.baseName(Suite.doc.name) || 'Document';
    const r = await writeNew(bytes, `${base} (${sel.map(p => V.indexOf(p) + 1).join(',')}).pdf`);
    if (r) FW.status(`Saved ${r.name}`);
  }
  async function splitDoc() {
    const n = V.pages.length;
    const r = await FW.dialog({
      title: t('Split the document'), width: 420,
      body: `<label class="chk"><input type="radio" name="sp" value="every" checked> ${esc(t('Every'))} <input type="number" id="sp-n" value="1" min="1" max="${n}" style="width:56px"> ${esc(t('pages'))}</label><br><br>
        <label class="chk"><input type="radio" name="sp" value="at"> ${esc(t('Into separate files at pages:'))}</label> <input id="sp-at" placeholder="3, 7" style="width:120px" data-notr>`,
    });
    if (r.value !== 'ok') return;
    let groups = [];
    if (r.el.querySelector('input[name=sp]:checked').value === 'every') { const k = Math.max(1, +r.el.querySelector('#sp-n').value || 1); for (let i = 0; i < n; i += k) groups.push(V.pages.slice(i, i + k)); }
    else {
      const cuts = parseRange(r.el.querySelector('#sp-at').value, n).map(i => i).sort((a, b) => a - b).filter(i => i > 0);
      let a = 0; for (const c of cuts) { groups.push(V.pages.slice(a, c)); a = c; } groups.push(V.pages.slice(a));
      groups = groups.filter(g => g.length);
    }
    if (groups.length < 2) return;
    const base = Suite.baseName(Suite.doc.name) || 'Document';
    const first = await host.saveDialog(`${base}-1.pdf`, 'pdf'); if (!first) return;
    const sep = first.includes('\\') ? '\\' : '/', dir = first.includes(sep) ? first.slice(0, first.lastIndexOf(sep) + 1) : '';
    const stem = first.slice(dir.length).replace(/-1\.pdf$/i, '').replace(/\.pdf$/i, '');
    let saved = 0;
    for (let i = 0; i < groups.length; i++) {
      const bytes = await PdfSave.build(groups[i]);
      const path = i === 0 ? first : (host.isWeb ? await host.saveDialog(`${stem}-${i + 1}.pdf`, 'pdf') : `${dir}${stem}-${i + 1}.pdf`);
      if (!path) break;
      await host.writeFile(path, bytes, false); saved++;
    }
    FW.status(t('Saved %n files.').replace('%n', saved));
  }
  // drag pages in the thumbnail list
  function wireThumbDrag() {
    const box = $('#thumbs');
    let from = null;
    box.addEventListener('dragstart', (e) => { const d = e.target.closest('.th'); if (!d || !V.canEdit) { e.preventDefault(); return; } from = d.dataset.id; e.dataTransfer.effectAllowed = 'move'; });
    box.addEventListener('dragover', (e) => {
      if (!from) return; e.preventDefault();
      const d = e.target.closest('.th'); $$('.th', box).forEach(x => x.classList.remove('drop-before', 'drop-after'));
      if (d) { const r = d.getBoundingClientRect(); d.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after'); }
    });
    box.addEventListener('drop', (e) => {
      if (!from) return; e.preventDefault();
      const d = e.target.closest('.th'); const before = d && d.classList.contains('drop-before');
      $$('.th', box).forEach(x => x.classList.remove('drop-before', 'drop-after'));
      if (!d || d.dataset.id === from) { from = null; return; }
      E.capture();
      const p = V.pageById(from); V.pages.splice(V.indexOf(p), 1);
      let at = V.indexOf(V.pageById(d.dataset.id)); if (!before) at++;
      V.pages.splice(at, 0, p); from = null;
      afterPagesChange(); V.goTo(at);
    });
    box.addEventListener('dragend', () => { from = null; });
  }

  // ---------------------------------------------------------------- pictures and signatures
  const imgSize = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([200, 100]); im.src = src; });
  async function addImage() {
    const p = V.pages[V.cur]; if (!p) return;
    const src = await host.imageDialog(); if (!src) return;
    const [w, h] = await imgSize(src);
    E.addImageObj(p, src, w, h, 'image');
    setTool('select');
  }
  function trimCanvas(c) {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const o = document.createElement('canvas'), pad = 6; o.width = x1 - x0 + 1 + pad * 2; o.height = y1 - y0 + 1 + pad * 2;
    o.getContext('2d').drawImage(c, x0 - pad, y0 - pad, o.width, o.height, 0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }
  async function signatureDialog() {
    let mode = 'draw', pic = null;
    const fonts = host.isWeb ? ["'Segoe Script', 'Brush Script MT', cursive", "'Noto Naskh Arabic', serif"] : ["'Segoe Script', 'Brush Script MT', cursive", "'Lucida Handwriting', cursive", "'Arabic Typesetting', 'Diwani Letter', serif", "'Noto Naskh Arabic', serif"];
    const r = await FW.dialog({
      title: t('Signature'), width: 500,
      body: `<div class="sig-tabs"><button class="btn sel" data-m="draw">${esc(t('Draw'))}</button><button class="btn" data-m="type">${esc(t('Type'))}</button><button class="btn" data-m="pic">${esc(t('Picture'))}</button>
        <span style="flex:1"></span><select id="sg-color"><option value="#10237a">${esc(t('Blue'))}</option><option value="#000000">${esc(t('Black'))}</option></select></div>
        <div data-p="draw"><div class="hint">${esc(t('Draw your signature with the mouse or a pen.'))}</div><canvas class="sig-pad" width="460" height="170"></canvas><button class="btn" id="sg-clear" style="margin-top:6px">${esc(t('Clear'))}</button></div>
        <div data-p="type" hidden><input class="sig-type" id="sg-name" dir="auto" placeholder="${esc(t('Type your name'))}" value="${esc(FW.settings.userName || '')}"><div style="margin:8px 0"><select id="sg-font" style="width:100%">${fonts.map((f, i) => `<option value="${i}">${esc(f.split(',')[0].replace(/'/g, ''))}</option>`).join('')}</select></div><div class="sig-prev" id="sg-tprev"></div></div>
        <div data-p="pic" hidden><div class="hint">${esc(t('Choose a picture of your signature.'))}</div><button class="btn" id="sg-pick">${esc(t('Choose Picture…'))}</button><div class="sig-prev" id="sg-pprev" style="margin-top:8px"></div></div>
        <label class="chk" style="margin-top:10px;display:block"><input type="checkbox" id="sg-keep" checked> ${esc(t('Remember this signature'))}</label>`,
      onInit: (el) => {
        el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; el.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('sel', x === b)); el.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== mode); prevType(); });
        const c = el.querySelector('.sig-pad'), g = c.getContext('2d');
        let drawing = false, last = null;
        const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
        c.onpointerdown = (e) => { drawing = true; last = pos(e); c.setPointerCapture(e.pointerId); };
        c.onpointermove = (e) => { if (!drawing) return; const p = pos(e); g.strokeStyle = el.querySelector('#sg-color').value; g.lineWidth = 2.6 * (e.pressure && e.pointerType === 'pen' ? 0.5 + e.pressure : 1); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; };
        c.onpointerup = () => { drawing = false; };
        el.querySelector('#sg-clear').onclick = () => g.clearRect(0, 0, c.width, c.height);
        const prevType = () => { const box = el.querySelector('#sg-tprev'), f = fonts[+el.querySelector('#sg-font').value]; box.innerHTML = `<span style="font:46px ${f};color:${el.querySelector('#sg-color').value}" dir="auto">${esc(el.querySelector('#sg-name').value)}</span>`; };
        el.querySelector('#sg-name').oninput = prevType; el.querySelector('#sg-font').onchange = prevType; el.querySelector('#sg-color').onchange = prevType; prevType();
        el.querySelector('#sg-pick').onclick = async () => { const src = await host.imageDialog(); if (!src) return; pic = src; el.querySelector('#sg-pprev').innerHTML = `<img src="${src}" style="max-height:110px;max-width:100%">`; };
        el.__pad = c;
      },
    });
    if (r.value !== 'ok') return null;
    let src = null;
    if (mode === 'draw') src = trimCanvas(r.el.__pad);
    else if (mode === 'type') {
      const name = r.el.querySelector('#sg-name').value.trim(); if (!name) return null;
      const f = fonts[+r.el.querySelector('#sg-font').value], c = document.createElement('canvas'); c.width = 1200; c.height = 260;
      const g = c.getContext('2d'); g.font = `120px ${f}`; g.fillStyle = r.el.querySelector('#sg-color').value; g.textBaseline = 'middle'; g.direction = /[؀-ۿ]/.test(name) ? 'rtl' : 'ltr'; g.textAlign = 'center';
      g.fillText(name, 600, 130); src = trimCanvas(c);
    } else src = pic;
    if (src && r.el.querySelector('#sg-keep').checked) { FW.settings.pdfSignature = src; Suite.saveSettings(); }
    return src;
  }
  async function placeSignature(src) {
    const p = V.pages[V.cur]; if (!p || !src) return;
    const [w, h] = await imgSize(src);
    E.addImageObj(p, src, w, h, 'signature');
    setTool('select');
  }

  // ---------------------------------------------------------------- commands
  const C = App.cmds;
  for (const tl of ['select', 'hand', 'editText', 'text', 'highlight', 'underline', 'strike', 'note', 'ink', 'rect', 'ellipse', 'line', 'arrow', 'whiteout']) C['tool:' + tl] = () => setTool(V.tool === tl && tl !== 'select' ? 'select' : tl);
  Object.assign(C, {
    undo: () => E.undo(), redo: () => E.redo(),
    prevPage: () => V.goTo(V.cur - (V.layout === 'two' ? 2 : 1)), nextPage: () => V.goTo(V.cur + (V.layout === 'two' ? 2 : 1)),
    zoomIn: () => V.setZoom(nextZoom(1)), zoomOut: () => V.setZoom(nextZoom(-1)), fitPage: () => V.fit('page'), fitWidth: () => V.fit('width'),
    rotateViewLeft: () => { V.viewRot = (V.viewRot + 270) % 360; V.relayout(); V.buildThumbs(); }, rotateViewRight: () => { V.viewRot = (V.viewRot + 90) % 360; V.relayout(); V.buildThumbs(); },
    find: () => openFind(),
    openInEditor: () => { App.switchKind('pdfeditor'); },
    addImage, signature: () => {
      if (FW.settings.pdfSignature) {
        const b = $('[data-cmd=signature]:not([hidden])');
        FW.openMenu(document.querySelector('.panel.active [data-cmd=signature]') || b, [{ html: `<img src="${FW.settings.pdfSignature}" style="max-height:40px;max-width:180px;vertical-align:middle">`, title: t('Use my saved signature'), action: () => placeSignature(FW.settings.pdfSignature) }, { sep: true }, { label: 'New signature…', action: async () => placeSignature(await signatureDialog()) }]);
      } else signatureDialog().then(placeSignature);
    },
    dateStamp: () => { const p = V.pages[V.cur]; if (!p) return; const d = new Date(); const s = ar() ? d.toLocaleDateString('ar-IQ-u-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' }) : d.toLocaleDateString('en-GB'); const o = E.newText(p, V.docSize(p).w / 2 - 50, 60, s); E.endEdit(); E.select(o.id); },
    deleteObj: () => E.deleteSel(),
    fillForms: () => { document.body.classList.toggle('hide-fields'); if (!E.hasForms()) FW.alert(esc(ar() ? 'لا يحتوي هذا الملف على حقول نموذج.' : 'This PDF has no form fields.'), t(App.name)); },
    pageRotateLeft: () => rotatePages(-1), pageRotateRight: () => rotatePages(1), pageDelete: deletePages, pageInsertBlank: insertBlank, pageInsertFile: insertFromFile,
    pageMoveUp: () => movePages(-1), pageMoveDown: () => movePages(1), pageExtract: extractPages, pageSplit: splitDoc,
    paneThumbs: () => { if (!document.body.classList.contains('no-pane') && !$('#thumbs').hidden) document.body.classList.add('no-pane'); else showPane('thumbs'); },
    paneOutline: () => { if (!document.body.classList.contains('no-pane') && !$('#outline').hidden) document.body.classList.add('no-pane'); else showPane('outline'); },
    layoutSingle: () => { V.layout = 'single'; V.build(); if (V.zoomMode !== 'custom') V.fit(V.zoomMode); },
    layoutTwo: () => { V.layout = 'two'; V.build(); V.fit(V.zoomMode === 'custom' ? 'page' : V.zoomMode); },
    nightMode: () => { V.night = !V.night; document.body.classList.toggle('night', V.night); },
    presentMode: presentStart,
    print: () => App.printDialog(), quickPrint: () => printPages(V.pages.map((_, i) => i), {}),
  });
  ['bold', 'italic', 'underline'].forEach(k => { C['fmt:' + k] = () => E.applyStyle({ [k]: !E.style[k] }); });
  C['fmt:alignLeft'] = () => E.applyStyle({ align: 'left' }); C['fmt:alignCenter'] = () => E.applyStyle({ align: 'center' }); C['fmt:alignRight'] = () => E.applyStyle({ align: 'right' });
  C['fmt:rtl'] = () => E.applyStyle({ rtl: true, align: 'right' }); C['fmt:ltr'] = () => E.applyStyle({ rtl: false, align: 'left' });
  const ZOOMS = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 6];
  const nextZoom = (d) => { const z = V.zoom; if (d > 0) return ZOOMS.find(v => v > z + 0.001) || 6; return [...ZOOMS].reverse().find(v => v < z - 0.001) || 0.1; };

  // ---------------------------------------------------------------- menus
  const FONTS = ['Arial', 'Times New Roman', 'Tahoma', 'Calibri', 'Segoe UI', 'Simplified Arabic', 'Traditional Arabic', 'Arabic Typesetting', 'Sakkal Majalla', 'Noto Naskh Arabic', 'Courier New'];
  const COLORS = ['#000000', '#404040', '#7f7f7f', '#ffffff', '#c00000', '#d9262e', '#e8862a', '#ffc000', '#ffe54c', '#92d050', '#00b050', '#00b0f0', '#2f6fc0', '#1f3864', '#7030a0', '#e83a8c'];
  const swatches = (pick, none) => [{ element: () => {
    const d = document.createElement('div'); d.className = 'swatches'; d.style.cssText = 'display:grid;grid-template-columns:repeat(8,20px);gap:4px;padding:6px';
    for (const c of COLORS) { const b = document.createElement('button'); b.style.cssText = `width:20px;height:20px;border:1px solid #999;background:${c};padding:0`; b.title = c; b.onclick = () => { FW.closeMenus(); pick(c); }; d.appendChild(b); }
    if (none) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = t('No Fill'); b.style.gridColumn = 'span 8'; b.onclick = () => { FW.closeMenus(); pick(''); }; d.appendChild(b); }
    return d;
  } }];
  Object.assign(App.menus, {
    zoomMenu: () => [...[0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map(z => ({ label: Math.round(z * 100) + '%', action: () => V.setZoom(z) })), { sep: true }, { label: 'Fit Page', action: () => V.fit('page') }, { label: 'Fit Width', action: () => V.fit('width') }],
    fontMenu: () => FONTS.map(f => ({ html: `<span style="font-family:${E.fontCss(f)}">${esc(f)}</span>`, action: () => { E.applyStyle({ family: f }); syncFormat(); } })),
    sizeMenu: () => [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72].map(n => ({ label: String(n), action: () => { E.applyStyle({ size: n }); syncFormat(); } })),
    textColorMenu: () => swatches(c => E.applyStyle({ color: c })),
    strokeColorMenu: () => [{ header: t('Colour') }, ...swatches(c => E.applyStyle({ stroke: c, hl: V.tool === 'highlight' ? c : E.style.hl })), { header: t('Highlight colour') }, ...['#ffe54c', '#9be15d', '#7fd3ff', '#ff9ec7', '#ffb347'].map(c => ({ html: `<span style="display:inline-block;width:60px;height:12px;background:${c};vertical-align:middle"></span>`, action: () => { E.style.hl = c; } }))],
    fillColorMenu: () => swatches(c => E.applyStyle({ fill: c }), true),
    widthMenu: () => [0.5, 1, 1.5, 2, 3, 4, 6, 8].map(w => ({ html: `<span style="display:inline-block;width:60px;height:${Math.max(1, w)}px;background:#333;vertical-align:middle"></span> ${w} pt`, action: () => E.applyStyle({ width: w }) })),
  });
  function syncFormat() { const s = E.style; const f = $('#f-family'); if (f && document.activeElement !== f) f.value = s.family; const z = $('#f-size'); if (z && document.activeElement !== z) z.value = s.size; }
  E.onStyle = syncFormat;

  // ---------------------------------------------------------------- find bar
  function openFind() {
    const fb = $('#findbar'); fb.hidden = false;
    const inp = $('#find-input'); inp.focus(); inp.select();
  }
  async function doFind(dir) {
    const q = $('#find-input').value;
    const r = await V.find(q, dir, $('#find-case').checked);
    $('#find-count').textContent = !q ? '' : r.total ? `${r.index + 1} / ${r.total}` : t('No matches');
  }

  // ---------------------------------------------------------------- keyboard
  App.keydown = (e) => {
    if (present) {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); presentShow(Math.min(V.pages.length - 1, present.i + 1)); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); presentShow(Math.max(0, present.i - 1)); }
      else if (e.key === 'Escape') { e.preventDefault(); presentEnd(); }
      return;
    }
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    const typing = E.isEditing() || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) || (document.activeElement && document.activeElement.isContentEditable);
    if (ctrl && k === 'f') { e.preventDefault(); openFind(); return; }
    if (ctrl && (k === '=' || k === '+')) { e.preventDefault(); C.zoomIn(); return; }
    if (ctrl && k === '-') { e.preventDefault(); C.zoomOut(); return; }
    if (ctrl && k === '0') { e.preventDefault(); V.fit('page'); return; }
    if (typing) { if (ctrl && E.isEditing() && ['b', 'i', 'u'].includes(k)) { e.preventDefault(); C['fmt:' + { b: 'bold', i: 'italic', u: 'underline' }[k]](); } return; }
    if (ctrl && k === 'z' && V.canEdit) { e.preventDefault(); E.undo(); return; }
    if (ctrl && k === 'y' && V.canEdit) { e.preventDefault(); E.redo(); return; }
    if (e.key === 'F5') { e.preventDefault(); presentStart(); return; }
    if (e.key === 'PageDown') { e.preventDefault(); C.nextPage(); return; }
    if (e.key === 'PageUp') { e.preventDefault(); C.prevPage(); return; }
    if (e.key === 'Home' && ctrl) { e.preventDefault(); V.goTo(0); return; }
    if (e.key === 'End' && ctrl) { e.preventDefault(); V.goTo(V.pages.length - 1); return; }
    if (e.key === ' ' && !V.spaceDown) { V.spaceDown = true; document.body.classList.add('tool-hand-tmp'); e.preventDefault(); return; }
    if (!ctrl && !e.altKey) {
      if (k === 'h') setTool('hand'); else if (k === 'v') setTool('select');
      else if (V.canEdit && k === 't') setTool('text'); else if (V.canEdit && k === 'e') setTool('editText');
    }
    if (e.key === 'Escape' && V.tool !== 'select') setTool('select');
  };
  window.addEventListener('keyup', (e) => { if (e.key === ' ') { V.spaceDown = false; document.body.classList.remove('tool-hand-tmp'); } });

  // ---------------------------------------------------------------- start-up
  App.init = async () => {
    let kind = urlKind || window.NOON_DEFAULT_KIND;
    if (!NAMES[kind]) { try { kind = await host.appKind(); } catch {} }
    setKind(NAMES[kind] ? kind : 'pdfreader');
    // the Arabic font of added text, on screen
    try {
      const A = window.NOON_PDF_ASSETS;
      for (const [file, weight] of [['NotoNaskhArabic-Regular.ttf', 400], ['NotoNaskhArabic-Bold.ttf', 700]]) {
        const src = A && A[file] ? `url(data:font/ttf;base64,${A[file]})` : `url(fonts/${file})`;
        const ff = new FontFace('Noto Naskh Arabic', src, { weight: String(weight) });
        document.fonts.add(ff); ff.load().catch(() => {});
      }
    } catch {}
    V.init(); E.init(); wireThumbDrag();
    $('#viewer').addEventListener('scroll', placeSoon, { passive: true });
    window.addEventListener('beforeunload', () => { if (place.ready) savePlace(); });
    V.onRendered = (p, el) => { E.renderPageObjs(p); E.renderForms(p, el); };
    V.onRelayout = () => { E.renderAll(); };
    // page number box, zoom box and slider
    const pi = $('#pg-input');
    pi.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const n = parseInt(FW.fromHindi ? FW.fromHindi(pi.value) : pi.value, 10); if (n) V.goTo(n - 1); pi.blur(); } });
    pi.addEventListener('blur', () => V.updateStatus());
    const zi = $('#zoom-input');
    zi.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const n = parseFloat(zi.value); if (n) V.setZoom(n / 100); zi.blur(); } });
    $('#zoom-slider').addEventListener('input', (e) => V.setZoom(+e.target.value / 100));
    // format boxes
    const ff = $('#f-family'); ff.addEventListener('keydown', (e) => { if (e.key === 'Enter') { E.applyStyle({ family: ff.value.trim() || 'Arial' }); ff.blur(); } });
    const fz = $('#f-size'); fz.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const n = parseFloat(fz.value); if (n) E.applyStyle({ size: n }); fz.blur(); } });
    // pane tabs
    $$('.pane-tab').forEach(b => b.onclick = () => showPane(b.dataset.pane));
    // find bar
    $('#find-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doFind(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') { $('#findbar').hidden = true; V.clearFind(); } });
    $('#find-input').addEventListener('input', () => { V.clearFind(); $('#find-count').textContent = ''; });
    $('#find-next').onclick = () => doFind(1); $('#find-prev').onclick = () => doFind(-1);
    $('#find-close').onclick = () => { $('#findbar').hidden = true; V.clearFind(); };
    $('#find-case').onchange = () => V.clearFind();
    // full screen bar
    $('#present').addEventListener('click', (e) => { const b = e.target.closest('[data-pr]'); if (!b) { presentShow(Math.min(V.pages.length - 1, present.i + 1)); return; } if (b.dataset.pr === 'next') presentShow(Math.min(V.pages.length - 1, present.i + 1)); else if (b.dataset.pr === 'prev') presentShow(Math.max(0, present.i - 1)); else presentEnd(); });
    // drag a PDF onto the window
    const vw = $('#viewer');
    vw.addEventListener('dragenter', (e) => { if ([...(e.dataTransfer.types || [])].includes('Files')) $('#dropzone').hidden = false; });
    $('#dropzone').addEventListener('dragleave', () => { $('#dropzone').hidden = true; });
    $('#dropzone').addEventListener('drop', () => { $('#dropzone').hidden = true; });
    App.dropFile = async (f) => {
      $('#dropzone').hidden = true;
      if (/\.(png|jpe?g|gif|webp|bmp)$/i.test(f.name) && V.canEdit && V.pages.length) {
        const src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
        const [w, h] = await imgSize(src); E.addImageObj(V.pages[V.cur], src, w, h, 'image'); return true;
      }
      return false;
    };
    window.addEventListener('beforeunload', () => {});
    setTool('select');
    E.onSelect = () => {};
    V.onPagesChanged = () => { $('#sb-msg').textContent = ''; };
  };

  Suite.version = '2.1';
  Suite.start(App);
})();
