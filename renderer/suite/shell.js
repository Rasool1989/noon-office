/* Noon Office — the window shell shared by Noon Sheets and Noon Slides:
   title bar, tabs, File menu (Info, Recent, New, Print, Share & Export, Help), Options, files, AutoRecover, language and colour scheme */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const Suite = window.Suite = window.Suite || {};
  let App = null;

  const APPS = {
    writer: { name: 'Noon Writer', icon: 'appIcon', web: '../index.html' },
    sheets: { name: 'Noon Sheets', icon: 'sheetsIcon', web: '../sheets/index.html' },
    slides: { name: 'Noon Slides', icon: 'slidesIcon', web: '../slides/index.html' },
    pdfreader: { name: 'Noon PDF Reader', icon: 'pdfReaderIcon', web: '../pdf/index.html?app=pdfreader' },
    pdfeditor: { name: 'Noon PDF Editor', icon: 'pdfEditorIcon', web: '../pdf/index.html?app=pdfeditor' },
  };
  const BRAND = { writer: '#0f6b6f', sheets: '#17663f', slides: '#a8462a', pdfreader: '#a8322a', pdfeditor: '#5b3a9e' };
  Suite.APPS = APPS;

  FW.addTranslations && FW.addTranslations({
    'Info': 'معلومات', 'Recent': 'الأخيرة', 'Print': 'طباعة', 'Share & Export': 'مشاركة وتصدير', 'Configurations': 'إعدادات', 'Exit': 'خروج', 'Close': 'إغلاق', 'Save As': 'حفظ باسم',
    'Properties': 'خصائص', 'Size': 'الحجم', 'Title': 'العنوان', 'Author': 'الكاتب', 'Last Modified': 'آخر تعديل', 'Created': 'تاريخ الإنشاء', 'Not saved yet': 'لم يُحفظ بعد',
    'Related Dates': 'التواريخ ذات الصلة', 'Location': 'الموقع', 'This file has not been saved yet.': 'لم يتم حفظ هذا الملف بعد.',
    'Save a copy in another format or location.': 'حفظ نسخة بتنسيق أو موقع آخر.', 'Publish as PDF': 'نشر بتنسيق PDF', 'Create a PDF copy that preserves the layout.': 'إنشاء نسخة PDF تحافظ على التخطيط.',
    'Recover Unsaved Files': 'استرداد الملفات غير المحفوظة', 'Versions': 'الإصدارات', 'There are no previous versions of this file.': 'لا توجد إصدارات سابقة لهذا الملف.',
    'Recent Files': 'الملفات الأخيرة', 'No recent files.': 'لا توجد ملفات حديثة.', 'Clear list': 'مسح القائمة', 'Available Templates': 'القوالب المتوفرة', 'Create': 'إنشاء',
    'Other Noon apps': 'تطبيقات نون الأخرى', 'File Types': 'أنواع الملفات', 'Change File Type': 'تغيير نوع الملف', 'Copies': 'النسخ', 'Printer': 'الطابعة',
    'Print Preview': 'معاينة قبل الطباعة', 'Settings': 'الإعدادات', 'Keyboard shortcuts': 'اختصارات لوحة المفاتيح', 'About': 'حول',
    'General': 'عام', 'Advanced': 'خيارات متقدمة', 'Display language:': 'لغة العرض:', 'Color scheme:': 'نظام الألوان:', 'User name:': 'اسم المستخدم:',
    'Teal': 'فيروزي', 'Light': 'فاتح', 'Dark': 'داكن', 'Numeral:': 'الأرقام:', 'Arabic': 'عربية', 'Hindi': 'هندية', 'Context': 'السياق', 'English': 'الإنجليزية',
    'Save AutoRecover information every': 'حفظ معلومات الاسترداد التلقائي كل', 'minutes': 'دقائق', 'User Interface options': 'خيارات واجهة المستخدم', 'Personalize your copy of Noon Office': 'تخصيص نسختك من Noon Office',
    'Save files in this format:': 'حفظ الملفات بهذا التنسيق:', 'Numbers and digits': 'الأرقام', 'OK': 'موافق', 'Cancel': 'إلغاء الأمر', 'Yes': 'نعم', 'No': 'لا',
    'Minimize the Ribbon': 'تصغير الشريط', 'Help': 'تعليمات', 'Customize Quick Buttons': 'تخصيص الأزرار السريعة',
    'The file could not be opened.': 'تعذر فتح الملف.', 'The file could not be saved.': 'تعذر حفظ الملف.', 'Ready': 'جاهز', 'Opening…': 'جارٍ الفتح…', 'Saving…': 'جارٍ الحفظ…',
    
    'A spreadsheet program for Windows with full Arabic support': 'برنامج جداول بيانات لنظام Windows بدعم كامل للعربية',
    'A presentation program for Windows with full Arabic support': 'برنامج عروض تقديمية لنظام Windows بدعم كامل للعربية',
    'Part of Noon Office': 'جزء من حزمة Noon Office', 'Contact and support': 'للتواصل والدعم الفني', 'Blank': 'فارغ',
  }, [[/^Saved (.+)$/, 'تم حفظ $1'], [/^Opening (.+)…$/, 'جارٍ فتح $1…']]);

  // ------------------------------------------------------------------ settings
  const DEFAULTS = { lang: '', colorScheme: 'teal', numerals: 'context', userName: '', autosaveMinutes: 2 };
  Suite.settings = FW.settings;
  Suite.loadSettings = async () => {
    let s = {};
    try { s = (await host.getSettings()) || {}; } catch {}
    const mig = { blue: 'teal', silver: 'light', black: 'dark' };
    if (mig[s.colorScheme]) s.colorScheme = mig[s.colorScheme];
    for (const [k, v] of Object.entries(DEFAULTS)) if (s[k] == null) s[k] = v;
    Object.keys(FW.settings).forEach(k => delete FW.settings[k]);
    Object.assign(FW.settings, s);
    return FW.settings;
  };
  Suite.saveSettings = async () => {
    try { const cur = (await host.getSettings()) || {}; await host.setSettings({ ...cur, ...FW.settings }); } catch {}
  };
  Suite.numeralMode = () => { const m = FW.settings.numerals || 'arabic'; return m === 'system' ? 'context' : m; };
  /** digits for display: Hindi always, never, or (Context) when the surrounding text or sheet is right-to-left */
  Suite.digits = (str, rtlContext) => {
    const m = Suite.numeralMode();
    return m === 'hindi' || (m === 'context' && rtlContext) ? FW.toHindi(str) : String(str);
  };

  Suite.applyLook = () => {
    const s = FW.settings, B = document.body.classList;
    for (const sc of ['teal', 'light', 'dark']) B.toggle('scheme-' + sc, s.colorScheme === sc);
    const color = s.colorScheme === 'light' ? '#f4f6f5' : s.colorScheme === 'dark' ? '#23292b' : BRAND[App.kind];
    try { host.setOverlay && host.setOverlay({ color, symbolColor: s.colorScheme === 'light' ? '#1f3b39' : '#ffffff', height: 40 }); } catch {}
    B.toggle('num-hindi', Suite.numeralMode() === 'hindi');
    B.toggle('num-ctx', Suite.numeralMode() === 'context');
    const lang = s.lang || (/^ar/i.test(navigator.language) ? 'ar' : 'en');
    if (FW.setLanguage && (FW.lang ? FW.lang() : 'en') !== lang) FW.setLanguage(lang);
    App.onLook && App.onLook();
  };

  // ------------------------------------------------------------------ document state and title
  const params = new URLSearchParams(location.search);
  const docNo = +params.get('doc') || 1;
  Suite.doc = { name: '', path: null, dirty: false, format: null, size: 0, created: new Date(), modified: null, id: 'r' + Date.now().toString(36) + docNo };
  FW.doc = Suite.doc;
  Suite.newName = () => t(App.docWord) + docNo;
  Suite.updateTitle = () => {
    const name = Suite.doc.name || Suite.newName();
    const title = `${name}${Suite.doc.dirty && host.isWeb ? ' •' : ''} - ${t(App.name)}`;
    const el = $('#doc-title'); if (el) el.textContent = title;
    try { host.setTitle(title); } catch {}
  };
  FW.updateTitle = Suite.updateTitle;
  Suite.markDirty = () => { if (!Suite.doc.dirty) { Suite.doc.dirty = true; Suite.updateTitle(); } };
  Suite.markClean = () => { Suite.doc.dirty = false; Suite.updateTitle(); try { host.recoverClear(Suite.doc.id); } catch {} };
  FW.isPristine = () => !Suite.doc.dirty && !Suite.doc.path && (!App.isPristine || App.isPristine());
  FW.newDocName = Suite.newName;
  FW.confirmDiscard = async () => {
    if (!Suite.doc.dirty) return true;
    const r = await host.confirmSave(Suite.doc.name || Suite.newName());
    if (r === 'cancel') return false;
    if (r === 'save') return await Suite.save();
    return true;
  };

  // ------------------------------------------------------------------ ribbon
  function renderIcons(root = document) {
    $$('[data-icon]', root).forEach(el => {
      if (el.__ico) return; el.__ico = 1;
      el.insertAdjacentHTML('afterbegin', FW.icon(el.dataset.icon, +el.dataset.size || 16));
    });
  }
  Suite.renderIcons = renderIcons;
  Suite.showTab = (name) => {
    $$('.tab').forEach(x => x.classList.toggle('active', x.dataset.tab === name));
    $$('.panel').forEach(p => p.classList.toggle('active', p.dataset.panel === name));
    document.body.classList.remove('ribbon-peek');
    App.onTab && App.onTab(name);
  };
  Suite.toggleRibbon = () => { document.body.classList.toggle('ribbon-collapsed'); App.onResize && App.onResize(); };

  // ------------------------------------------------------------------ commands
  const CORE = {
    backstage: () => (Suite.backstageOpen() ? Suite.closeBackstage() : Suite.openBackstage('info')),
    save: () => Suite.save(), saveAs: () => Suite.saveAs(), open: () => Suite.open(), new: () => Suite.newWindow(),
    closeDoc: () => Suite.closeDoc(), exit: () => host.exitApp(), options: () => Suite.optionsDialog(),
    toggleRibbon: () => Suite.toggleRibbon(), help: () => Suite.openBackstage('help'),
    quickPrint: () => Suite.print(), print: () => Suite.openBackstage('print'), pdf: () => Suite.saveAs('pdf'),
  };
  Suite.run = (cmd, el, ev) => {
    const f = (App.cmds && App.cmds[cmd]) || CORE[cmd];
    if (!f) { console.warn('no command', cmd); return; }
    try { const r = f(el, ev); if (r && r.catch) r.catch(err => { console.error(err); FW.alert(esc(err.message || String(err)), t(App.name)); }); }
    catch (err) { console.error(err); FW.alert(esc(err.message || String(err)), t(App.name)); }
  };
  document.addEventListener('mousedown', (e) => {
    const b = e.target.closest('#ribbon button, #ribbon .rb, #titlebar button, #tabstrip button, #statusbar button');
    if (b && !e.target.closest('input, select, textarea')) e.preventDefault(); // keep the editing focus
  });
  document.addEventListener('click', (e) => {
    const m = e.target.closest('[data-menu]');
    if (m && !m.disabled && App.menus && App.menus[m.dataset.menu]) {
      if (m.classList.contains('menu-open')) { FW.closeMenus(); return; }
      const items = App.menus[m.dataset.menu](m);
      if (items) FW.openMenu(m, items, { className: m.dataset.menuClass || '' });
      return;
    }
    const c = e.target.closest('[data-cmd]');
    if (c && !c.disabled && !c.closest('.menu') && !c.closest('#modal-layer')) { Suite.run(c.dataset.cmd, c, e); return; }
    const tab = e.target.closest('.tab');
    if (tab) {
      if (document.body.classList.contains('ribbon-collapsed')) {
        const was = tab.classList.contains('active') && document.body.classList.contains('ribbon-peek');
        Suite.showTab(tab.dataset.tab); document.body.classList.toggle('ribbon-peek', !was);
      } else Suite.showTab(tab.dataset.tab);
    }
  });
  document.addEventListener('dblclick', (e) => { if (e.target.closest('.tab')) Suite.toggleRibbon(); });
  document.addEventListener('click', (e) => { const a = e.target.closest('a[data-mail]'); if (!a) return; e.preventDefault(); window.open('mailto:' + a.dataset.mail, '_blank'); });
  document.addEventListener('mousedown', (e) => { if (document.body.classList.contains('ribbon-peek') && !e.target.closest('#ribbon, #tabstrip, .menu')) document.body.classList.remove('ribbon-peek'); }, true);

  // ------------------------------------------------------------------ files
  const extOf = (n) => (String(n || '').match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
  Suite.extOf = extOf;
  Suite.baseName = (n) => String(n || '').split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
  Suite.open = async () => { const p = await host.openDialog(); if (p) await Suite.openPath(p); };
  Suite.openPath = async (p) => {
    const k = Suite.kindOfFile(p);
    if (k && k !== App.kind) { await host.newWindow(p, k); return; }
    if (!FW.isPristine()) { if (host.isWeb) { if (!(await FW.confirmDiscard())) return; } else { await host.newWindow(p, App.kind); return; } }
    Suite.closeBackstage();
    FW.status(`Opening ${String(p).split(/[\\/]/).pop()}…`, 0);
    try {
      const f = await host.readFile(p);
      const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
      const info = await App.load({ data, name: f.name, path: f.path, ext: extOf(f.name) });
      Object.assign(Suite.doc, { name: f.name, path: (info && info.readOnly) ? null : f.path, dirty: false, format: extOf(f.name), size: f.size, created: f.created ? new Date(f.created) : new Date(), modified: f.modified ? new Date(f.modified) : null });
      if (info && info.saveAsFormat) { Suite.doc.format = info.saveAsFormat; }
      Suite.updateTitle();
      FW.status('');
      if (info && info.message) FW.alert(esc(t(info.message)), t(App.name));
    } catch (err) {
      console.error(err); FW.status('');
      FW.alert(esc(t('The file could not be opened.')) + '<br><br><small>' + esc(err.message || err) + '</small>', t(App.name));
    }
  };
  Suite.kindOfFile = (p) => {
    const x = extOf(p);
    if (App && App.allExts && App.allExts.includes(x)) return App.kind;
    const E = { writer: ['docx', 'doc', 'txt', 'html', 'htm'], sheets: ['xlsx', 'xlsm', 'xls', 'csv'], slides: ['pptx', 'ppsx', 'ppt', 'pps'], pdfreader: ['pdf'], pdfeditor: [] };
    return Object.keys(APPS).find(k => (E[k] || []).includes(x));
  };
  Suite.newWindow = (tpl, kind) => host.newWindow(tpl || '', kind || App.kind);
  Suite.webNewWindow = async (p, kind) => {
    if (kind && kind !== App.kind) { if (App.switchKind && App.switchKind(kind)) return true; location.href = APPS[kind].web; return true; }
    if (FW.isPristine() || await FW.confirmDiscard()) {
      Object.assign(Suite.doc, { path: null, name: '', dirty: false, format: null });
      await App.newDoc(p && p.startsWith('tpl:') ? p.slice(4) : null);
      Suite.markClean();
    }
    return true;
  };
  Suite.save = async () => {
    const d = Suite.doc;
    if (!d.path || !App.nativeFormats.includes(d.format)) return Suite.saveAs(App.nativeFormats.includes(d.format) ? d.format : null);
    return writeTo(d.path, d.format);
  };
  Suite.saveAs = async (format) => {
    const fmt = format || App.defaultFormat;
    const base = Suite.baseName(Suite.doc.name) || Suite.newName();
    const p = await host.saveDialog(base + '.' + fmt, fmt);
    if (!p) return false;
    const real = extOf(p) || fmt;
    if (real === 'pdf' && !(App.nativeFormats || []).includes('pdf')) return Suite.exportPDF(p);
    return writeTo(p, real);
  };
  async function writeTo(p, fmt) {
    FW.status('Saving…', 0);
    try {
      if (App.beforeSave && (await App.beforeSave(fmt)) === false) { FW.status(''); return false; }
      let res;
      const legacy = App.legacy && App.legacy[fmt];
      if (legacy) {
        if (!host.convertDoc) throw new Error(t(legacy.webMessage));
        const ser = await App.serialize(legacy.via);
        const r = await host.convertDoc({ data: ser.data || ser, from: legacy.via, to: fmt, output: p });
        if (!r || !r.ok) throw new Error(t(legacy.failMessage));
        res = { name: String(p).split(/[\\/]/).pop(), path: p, size: r.size };
      } else {
        const out = await App.serialize(fmt);
        res = await host.writeFile(p, out.data || out, !!out.isText);
      }
      Object.assign(Suite.doc, { name: res.name, path: res.path, format: fmt, size: res.size, modified: new Date() });
      Suite.markClean();
      FW.status(`Saved ${res.name}`);
      return true;
    } catch (err) {
      console.error(err); FW.status('');
      await FW.alert(esc(t('The file could not be saved.')) + '<br><br><small>' + esc(err.message || err) + '</small>', t(App.name));
      return false;
    }
  }
  Suite.writeTo = (p, fmt) => writeTo(p, fmt);
  Suite.closeDoc = async () => { if (await FW.confirmDiscard()) { Suite.markClean(); host.closeConfirmed(); } };
  host.on && host.on('app:request-close', async () => { if (await FW.confirmDiscard()) { try { await host.recoverClear(Suite.doc.id); } catch {} host.closeConfirmed(); } });

  // ------------------------------------------------------------------ printing / PDF
  // App.printPages(opts) → { html, css, width, height } (CSS inches); each page is a .print-page element
  function preparePrint(opts) {
    const P = App.printPages(opts || {});
    const root = $('#print-root');
    root.innerHTML = P.html;
    let st = $('#print-page-style'); if (!st) { st = document.createElement('style'); st.id = 'print-page-style'; document.head.appendChild(st); }
    st.textContent = `@page { size: ${P.width}in ${P.height}in; margin: 0 } ${P.css || ''}`;
    return P;
  }
  Suite.preparePrint = preparePrint;
  Suite.print = async (opts) => {
    const P = preparePrint(opts);
    try { await host.print({ copies: (opts && opts.copies) || 1, ...(opts && opts.deviceName ? { deviceName: opts.deviceName } : {}), landscape: P.width > P.height }); }
    finally { setTimeout(() => { $('#print-root').innerHTML = ''; }, 500); }
  };
  Suite.exportPDF = async (p) => {
    const P = preparePrint({});
    try {
      if (host.isWeb) { await host.savePDF(); return true; }
      await host.savePDF(p, { width: P.width, height: P.height }, false);
      FW.status(`Saved ${String(p).split(/[\\/]/).pop()}`);
      return true;
    } catch (err) { FW.alert(esc(err.message || err), t(App.name)); return false; }
    finally { setTimeout(() => { $('#print-root').innerHTML = ''; }, 500); }
  };

  // ------------------------------------------------------------------ File menu (backstage)
  Suite.backstageOpen = () => !$('#backstage').hidden;
  Suite.closeBackstage = () => { if (!Suite.backstageOpen()) return; $('#backstage').hidden = true; document.body.classList.remove('bs-open'); App.onBackstageClose && App.onBackstageClose(); };
  Suite.openBackstage = (page) => {
    FW.closeMenus && FW.closeMenus();
    $('#backstage').hidden = false; document.body.classList.add('bs-open');
    $$('.bs-page').forEach(b => b.classList.toggle('active', b.dataset.bs === page));
    renderPage(page);
  };
  $('#backstage').addEventListener('click', (e) => {
    const p = e.target.closest('.bs-page'); if (p) { Suite.openBackstage(p.dataset.bs); return; }
    const c = e.target.closest('.bs-cmd'); if (c) { const cmd = c.dataset.cmd; if (cmd !== 'options' && cmd !== 'exit') Suite.closeBackstage(); Suite.run(cmd, c, e); }
  });
  const fmtDate = (d) => { try { return d ? new Date(d).toLocaleString(FW.lang && FW.lang() === 'ar' ? 'ar-IQ' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }) : t('Not saved yet'); } catch { return String(d); } };
  const fmtSize = (n) => (!n ? '—' : n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
  const fileIcon = (p) => { const k = Suite.kindOfFile(p) || App.kind; return FW.icon(APPS[k].icon, 32); };

  async function renderPage(page) {
    const content = $('#bs-content'); const d = Suite.doc;
    if (page === 'print' && App.printDialog) { Suite.closeBackstage(); App.printDialog(); return; }
    if (page === 'info') {
      const props = App.properties ? App.properties() : [];
      let rec = [];
      try { rec = (await host.recoverList()).filter(r => r.id !== d.id).sort((a, b) => b.time - a.time); } catch {}
      content.innerHTML = `<div class="bs-col" style="flex:1;max-width:560px">
        <h2 class="bs-h">${esc(t('Info'))} — ${esc(d.name || Suite.newName())}</h2>
        <div style="color:#555;margin-bottom:14px">${d.path ? esc(d.path) : esc(t('This file has not been saved yet.'))}</div>
        <button class="bs-bigbtn" data-act="saveAs">${FW.icon('save', 32)}<span><b>${esc(t('Save As'))}</b><small>${esc(t('Save a copy in another format or location.'))}</small></span></button>
        <button class="bs-bigbtn" data-act="pdf">${FW.icon('pdf', 32) || FW.icon('save', 32)}<span><b>${esc(t('Publish as PDF'))}</b><small>${esc(t('Create a PDF copy that preserves the layout.'))}</small></span></button>
        ${rec.length ? `<h3 class="bs-h2">${esc(t('Recover Unsaved Files'))}</h3>${rec.map(r => `<div class="recent-item" data-rec="${esc(r.id)}">${FW.icon(APPS[App.kind].icon, 32)}<div><div>${esc(r.name)}</div><div class="rp" data-notr>${esc(fmtDate(r.time))}</div></div></div>`).join('')}` : ''}
      </div>
      <div class="bs-col" style="width:340px"><h3 class="bs-h2">${esc(t('Properties'))}</h3><table class="bs-props">
        <tr><td>${esc(t('Size'))}</td><td>${esc(fmtSize(d.size))}</td></tr>
        ${props.map(([k, v]) => `<tr><td>${esc(t(k))}</td><td data-notr>${esc(v)}</td></tr>`).join('')}
        <tr><td>${esc(t('Author'))}</td><td data-notr>${esc(FW.settings.userName || '')}</td></tr></table>
        <h3 class="bs-h2">${esc(t('Related Dates'))}</h3><table class="bs-props"><tr><td>${esc(t('Last Modified'))}</td><td data-notr>${esc(fmtDate(d.modified))}</td></tr><tr><td>${esc(t('Created'))}</td><td data-notr>${esc(fmtDate(d.created))}</td></tr></table></div>`;
      content.querySelector('[data-act=saveAs]').onclick = () => { Suite.closeBackstage(); Suite.saveAs(); };
      content.querySelector('[data-act=pdf]').onclick = () => { Suite.closeBackstage(); Suite.saveAs('pdf'); };
      content.querySelectorAll('[data-rec]').forEach(el => el.onclick = async () => {
        const r = await host.recoverLoad(el.dataset.rec); if (!r) return;
        if (!FW.isPristine()) { await FW.alert(esc(t('Close the current file first, or open a new window to recover this one.')), t(App.name)); return; }
        Suite.closeBackstage(); await App.restore(r.html); Object.assign(Suite.doc, { name: r.name, path: null }); Suite.markDirty(); host.recoverClear(el.dataset.rec);
      });
    } else if (page === 'recent') {
      let list = []; try { list = await host.recentList(); } catch {}
      content.innerHTML = `<div class="bs-col" style="flex:1"><h2 class="bs-h">${esc(t('Recent Files'))}</h2>${list.length ? list.map(p => `<div class="recent-item" data-path="${esc(p)}">${fileIcon(p)}<div><div>${esc(String(p).split(/[\\/]/).pop())}</div><div class="rp" data-notr>${esc(host.isWeb ? '' : p)}</div></div></div>`).join('') + `<p><button class="btn" id="bs-clear">${esc(t('Clear list'))}</button></p>` : `<p>${esc(t('No recent files.'))}</p>`}</div>`;
      content.querySelectorAll('[data-path]').forEach(el => el.onclick = () => Suite.openPath(el.dataset.path));
      const cl = content.querySelector('#bs-clear'); if (cl) cl.onclick = async () => { await host.recentClear(); renderPage('recent'); };
    } else if (page === 'new') {
      const T = App.templates || {};
      content.innerHTML = `<div class="bs-col" style="flex:1"><h2 class="bs-h">${esc(t('Available Templates'))}</h2><div class="tpl-grid">${Object.entries(T).map(([k, v]) => `<button class="tpl${k === 'blank' ? ' sel' : ''}" data-tpl="${k}">${v.preview ? v.preview() : FW.icon(v.icon || APPS[App.kind].icon, 48)}<span>${esc(t(v.title))}</span></button>`).join('')}</div>
        <p style="margin-top:14px"><button class="btn default" id="bs-create">${esc(t('Create'))}</button></p>
        <h3 class="bs-h2">${esc(t('Other Noon apps'))}</h3><div style="display:flex;gap:10px">${Object.entries(APPS).filter(([k]) => k !== App.kind).map(([k, a]) => `<button class="bs-bigbtn" data-app="${k}">${FW.icon(a.icon, 32)}<span><b>${esc(t(a.name))}</b></span></button>`).join('')}</div></div>`;
      let sel = 'blank';
      content.querySelectorAll('.tpl').forEach(b => { b.onclick = () => { sel = b.dataset.tpl; content.querySelectorAll('.tpl').forEach(x => x.classList.toggle('sel', x === b)); }; b.ondblclick = () => create(); });
      const create = async () => { Suite.closeBackstage(); if (FW.isPristine()) { await App.newDoc(sel === 'blank' ? null : sel); Suite.markClean(); } else host.newWindow('tpl:' + sel, App.kind); };
      content.querySelector('#bs-create').onclick = create;
      content.querySelectorAll('[data-app]').forEach(b => b.onclick = () => { Suite.closeBackstage(); host.newWindow('', b.dataset.app); });
      try { const list = host.installedApps ? await host.installedApps() : null; if (list) content.querySelectorAll('[data-app]').forEach(b => { if (!list.includes(b.dataset.app)) b.remove(); }); } catch {}
    } else if (page === 'print') {
      let printers = []; try { printers = await host.printers(); } catch {}
      const def = (printers.find(p => p.isDefault) || printers[0] || {}).name || '';
      content.innerHTML = `<div class="print-wrap" style="display:flex;flex:1;min-width:0"><div class="bs-col" style="width:300px;flex:none"><h2 class="bs-h">${esc(t('Print'))}</h2>
        <div style="display:flex;gap:10px;align-items:center;margin-bottom:14px"><button class="bs-bigbtn" id="pp-print" style="margin:0">${FW.icon('print', 32)}<span><b>${esc(t('Print'))}</b></span></button>
        <label>${esc(t('Copies'))}: <input type="number" id="pp-copies" value="1" min="1" max="99" style="width:54px"></label></div>
        ${printers.length ? `<h3 class="bs-h2">${esc(t('Printer'))}</h3><select id="pp-printer" style="width:100%" data-notr>${printers.map(p => `<option value="${esc(p.name)}"${p.name === def ? ' selected' : ''}>${esc(p.displayName)}</option>`).join('')}</select>` : ''}
        <h3 class="bs-h2">${esc(t('Settings'))}</h3><div id="pp-settings">${App.printSettingsHTML ? App.printSettingsHTML() : ''}</div></div>
        <div class="bs-col" style="flex:1;background:#e9eceb;display:flex;flex-direction:column;align-items:center;overflow:auto" id="pp-preview"></div></div>`;
      const prev = () => {
        const opts = App.readPrintSettings ? App.readPrintSettings(content) : {};
        const P = App.printPages(Object.assign({ preview: true }, opts));
        const box = content.querySelector('#pp-preview');
        const scale = Math.min(1, 520 / (P.width * 96));
        box.innerHTML = `<style>${P.css || ''}</style><div style="color:#555;margin:4px 0 8px" data-notr>${P.count || ''}</div>` + P.html;
        box.querySelectorAll('.print-page').forEach(pg => { pg.style.zoom = scale; pg.style.boxShadow = '0 1px 6px rgba(0,0,0,.25)'; pg.style.marginBottom = '14px'; pg.style.background = '#fff'; });
      };
      content.querySelector('#pp-settings').addEventListener('change', prev);
      prev();
      content.querySelector('#pp-print').onclick = async () => {
        const opts = App.readPrintSettings ? App.readPrintSettings(content) : {};
        const sel2 = content.querySelector('#pp-printer');
        Suite.closeBackstage();
        await Suite.print({ ...opts, copies: +content.querySelector('#pp-copies').value || 1, deviceName: sel2 ? sel2.value : undefined });
      };
    } else if (page === 'send') {
      const F = App.saveFormats || [];
      content.innerHTML = `<div class="bs-col" style="width:420px"><h2 class="bs-h">${esc(t('Share & Export'))}</h2><h3 class="bs-h2">${esc(t('Change File Type'))}</h3>${F.map(f => `<button class="bs-bigbtn" style="width:100%" data-fmt="${f.fmt}">${FW.icon(f.icon || APPS[App.kind].icon, 32)}<span><b>${esc(t(f.label))}</b><small>${esc(t(f.desc || ''))}</small></span></button>`).join('')}</div>`;
      content.querySelectorAll('[data-fmt]').forEach(b => b.onclick = () => { Suite.closeBackstage(); Suite.saveAs(b.dataset.fmt); });
    } else if (page === 'help') {
      const sc = App.shortcuts || [];
      content.innerHTML = `<div class="bs-col" style="width:380px"><h2 class="bs-h">${esc(t(App.name))}</h2><div style="display:flex;gap:14px;align-items:center;margin-bottom:12px">${FW.icon(APPS[App.kind].icon, 56)}<div><div style="font-size:15px" data-notr>${esc(t(App.name))} ${esc(Suite.version || '')}</div><div style="color:#555">${esc(t(App.tagline))}</div><div style="color:#555">${esc(t('Part of Noon Office'))}</div></div></div><div class="bs-contact" style="margin-top:16px;padding:10px 12px;border:1px solid #cfd8d6;border-radius:6px;background:#f6f8f7"><div style="font-weight:600;margin-bottom:4px">${esc(t('Contact and support'))}</div><a href="mailto:eng.rasool1989@gmail.com" data-mail="eng.rasool1989@gmail.com" data-notr style="color:#0f6b6f;font-size:14px" dir="ltr">eng.rasool1989@gmail.com</a></div>${FW.legalHTML ? FW.legalHTML() : ''}</div>
        <div class="bs-col" style="flex:1"><h3 class="bs-h2">${esc(t('Keyboard shortcuts'))}</h3><table class="bs-props">${sc.map(([k, v]) => `<tr><td data-notr>${esc(k)}</td><td>${esc(t(v))}</td></tr>`).join('')}</table></div>`;
    }
    renderIcons(content);
  }

  // ------------------------------------------------------------------ Options
  Suite.optionsDialog = async (startPage) => {
    const s = FW.settings;
    const pages = [{ id: 'general', label: 'General' }, { id: 'advanced', label: 'Advanced' }].concat((App.optionPages || []).map(p => ({ id: p.id, label: p.label })));
    const sel = (k, opts) => `<select data-k="${k}">${opts.map(([v, l]) => `<option value="${v}"${String(s[k]) === String(v) ? ' selected' : ''}>${esc(t(l))}</option>`).join('')}</select>`;
    const bodies = {
      general: `<div class="opt-sec">${esc(t('User Interface options'))}</div>
        <div class="opt-row"><label>${esc(t('Display language:'))}</label>${sel('lang', [['en', 'English'], ['ar', 'العربية']])}</div>
        <div class="opt-row"><label>${esc(t('Color scheme:'))}</label>${sel('colorScheme', [['teal', 'Teal'], ['light', 'Light'], ['dark', 'Dark']])}</div>
        <div class="opt-sec">${esc(t('Personalize your copy of Noon Office'))}</div>
        <div class="opt-row"><label>${esc(t('User name:'))}</label><input data-k="userName" value="${esc(s.userName || '')}" style="width:220px"></div>`,
      advanced: `<div class="opt-sec">${esc(t('Numbers and digits'))}</div>
        <div class="opt-row"><label>${esc(t('Numeral:'))}</label>${sel('numerals', [['arabic', 'Arabic'], ['hindi', 'Hindi'], ['context', 'Context']])}</div>
        <div class="opt-row"><label>${esc(t('Save AutoRecover information every'))}</label><input type="number" data-k="autosaveMinutes" min="1" max="120" value="${+s.autosaveMinutes || 2}" style="width:56px"> ${esc(t('minutes'))}</div>`,
    };
    for (const p of App.optionPages || []) bodies[p.id] = p.html(s);
    const body = `<div class="opt-wrap" style="display:flex;height:400px"><div class="opt-nav" style="width:170px;flex:none;border-inline-end:1px solid #cfd8d6;display:flex;flex-direction:column;padding:4px">${pages.map(p => `<button data-op="${p.id}">${esc(t(p.label))}</button>`).join('')}</div>
      <div class="opt-pages" style="flex:1;overflow:auto;padding:10px 16px">${pages.map(p => `<div class="opt-page" data-page="${p.id}" hidden>${bodies[p.id]}</div>`).join('')}</div></div>`;
    const r = await FW.dialog({
      title: t(App.name) + ' — ' + t('Configurations'), width: 720, body,
      onInit: (el) => {
        const show = (id) => { el.querySelectorAll('.opt-nav button').forEach(b => b.classList.toggle('active', b.dataset.op === id)); el.querySelectorAll('.opt-page').forEach(p => p.hidden = p.dataset.page !== id); };
        el.querySelectorAll('.opt-nav button').forEach(b => b.onclick = () => show(b.dataset.op));
        show(startPage || 'general');
        for (const p of App.optionPages || []) p.init && p.init(el, s);
      },
    });
    if (r.value !== 'ok') return;
    r.el.querySelectorAll('[data-k]').forEach(i => { s[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value; });
    for (const p of App.optionPages || []) p.apply && p.apply(r.el, s);
    await Suite.saveSettings();
    Suite.applyLook();
    setupAutosave();
  };

  // ------------------------------------------------------------------ AutoRecover
  let autoTimer = null;
  function setupAutosave() {
    clearInterval(autoTimer);
    const min = Math.max(1, +FW.settings.autosaveMinutes || 2);
    autoTimer = setInterval(() => {
      if (!Suite.doc.dirty || !App.snapshot) return;
      try { host.recoverSave(Suite.doc.id, Suite.doc.name || Suite.newName(), App.snapshot()); } catch {}
    }, min * 60000);
  }

  // ------------------------------------------------------------------ keyboard, drag and drop
  document.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (FW.dialogOpen && FW.dialogOpen()) return;
    if (e.key === 'Escape' && Suite.backstageOpen()) { Suite.closeBackstage(); e.preventDefault(); return; }
    if (ctrl && !e.shiftKey && !e.altKey) {
      if (k === 's') { e.preventDefault(); Suite.save(); return; }
      if (k === 'o') { e.preventDefault(); Suite.open(); return; }
      if (k === 'n') { e.preventDefault(); Suite.newWindow(); return; }
      if (k === 'p') { e.preventDefault(); if (App.printDialog) App.printDialog(); else Suite.openBackstage('print'); return; }
      if (k === 'w' && !host.isWeb) { e.preventDefault(); Suite.closeDoc(); return; }
      if (e.key === 'F1') { e.preventDefault(); Suite.toggleRibbon(); return; }
    }
    if (e.key === 'F12' && !ctrl) { e.preventDefault(); Suite.saveAs(); return; }
    if (e.key === 'F1' && !ctrl) { e.preventDefault(); Suite.openBackstage('help'); return; }
    if (Suite.backstageOpen()) return;
    App.keydown && App.keydown(e);
  });
  window.addEventListener('dragover', (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', async (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    if (App.dropFile && (await App.dropFile(f, e))) { e.preventDefault(); return; }
    if (!Suite.kindOfFile(f.name)) return;
    e.preventDefault();
    const p = f.path || (host.registerFile ? host.registerFile(f) : null);
    if (p) Suite.openPath(p);
  });

  // ------------------------------------------------------------------ start-up
  Suite.start = async (app) => {
    App = app; Suite.App = app; Suite.appName = app.name;
    document.body.classList.add('app-' + app.kind);
    if (host.isWeb) document.documentElement.classList.add('web');
    await Suite.loadSettings();
    renderIcons();
    $$('.bs-nav [data-icon]').forEach(el => {});
    Suite.applyLook();
    Suite.updateTitle();
    await app.init();
    const open = params.get('open');
    if (open && open.startsWith('tpl:')) { await app.newDoc(open.slice(4) === 'blank' ? null : open.slice(4)); }
    else if (open) await Suite.openPath(open);
    else await app.newDoc(null);
    Suite.markClean();
    setupAutosave();
    FW.loadSystemFonts();
    window.addEventListener('resize', () => App.onResize && App.onResize());
  };
})();
