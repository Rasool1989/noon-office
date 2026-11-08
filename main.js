// Noon Office — main process for Noon Writer, Sheets, Slides, PDF Reader and PDF Editor (one installation, five apps)
const { app, BrowserWindow, ipcMain, dialog, Menu, shell, session, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

const isMac = process.platform === 'darwin';
const RECENT_FILE = () => path.join(app.getPath('userData'), 'recent.json');
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');
const RECOVERY_DIR = (kind) => path.join(app.getPath('userData'), 'AutoRecover', ...(kind && kind !== 'writer' ? [kind] : []));

// ---------- the three apps ----------
const APPS = {
  writer: { title: 'Noon Writer', page: ['renderer', 'index.html'], icon: 'icon.png', bg: '#0f6b6f',
    exts: ['docx', 'doc', 'txt', 'html', 'htm', 'fwd'] },
  sheets: { title: 'Noon Sheets', page: ['renderer', 'sheets', 'index.html'], icon: 'sheets.png', bg: '#17663f',
    exts: ['xlsx', 'xls', 'csv', 'xlsm'] },
  slides: { title: 'Noon Slides', page: ['renderer', 'slides', 'index.html'], icon: 'slides.png', bg: '#a8462a',
    exts: ['pptx', 'ppt', 'ppsx', 'pps'] },
  pdfreader: { title: 'Noon PDF Reader', page: ['renderer', 'pdf', 'index.html'], icon: 'pdfreader.png', bg: '#a8322a',
    exts: ['pdf'] },
  pdfeditor: { title: 'Noon PDF Editor', page: ['renderer', 'pdf', 'index.html'], icon: 'pdfeditor.png', bg: '#5b3a9e',
    exts: [] },
};
// the apps chosen in Setup (resources/noon-apps.txt); every app when running from source
const ALL_KINDS = ['writer', 'sheets', 'slides', 'pdfreader', 'pdfeditor'];
const installedApps = () => {
  try {
    if (!app.isPackaged) return ALL_KINDS;
    const t = fs.readFileSync(path.join(process.resourcesPath, 'noon-apps.txt'), 'utf8');
    const l = ALL_KINDS.filter(k => t.split(/[,\s]+/).includes(k));
    return l.length ? l : ALL_KINDS;
  } catch { return ALL_KINDS; }
};
const kindOfFile = (f) => { const x = path.extname(f || '').slice(1).toLowerCase(); return Object.keys(APPS).find(k => APPS[k].exts.includes(x)); };
const kindArg = (argv) => { const a = argv.find(x => /^--app=/.test(x)); const k = a && a.slice(6).toLowerCase(); return APPS[k] ? k : null; };
const fileArgOf = (argv) => argv.slice(1).find(a => !a.startsWith('-') && kindOfFile(a) && fs.existsSync(a));

const windows = new Set();
let uiLang = 'en';
const L = (en, ar) => (uiLang === 'ar' ? ar : en);
let docCounter = 0;

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJSON(file, data) {
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2)); } catch {}
}

// first start after the rename: bring over settings, recent files and AutoRecover copies from earlier names
try {
  const appData = app.getPath('appData');
  if (!fs.existsSync(SETTINGS_FILE())) {
    for (const old of ['Noon Writer', 'RahWord', 'Folio Writer']) {
      const dir = path.join(appData, old);
      if (!fs.existsSync(path.join(dir, 'settings.json'))) continue;
      fs.mkdirSync(app.getPath('userData'), { recursive: true });
      for (const f of ['settings.json', 'recent.json']) { try { fs.copyFileSync(path.join(dir, f), path.join(app.getPath('userData'), f)); } catch {} }
      try { fs.cpSync(path.join(dir, 'AutoRecover'), RECOVERY_DIR(), { recursive: true }); } catch {}
      break;
    }
  }
} catch {}
const userSettings = () => readJSON(SETTINGS_FILE(), {});
// Options › Advanced › Disable hardware graphics acceleration (applies at start-up)
try { if (userSettings().disableHwAccel) app.disableHardwareAcceleration(); } catch {}
const defaultDir = () => { const d = userSettings().defaultDir; try { return d && fs.statSync(d).isDirectory() ? d : app.getPath('documents'); } catch { return app.getPath('documents'); } };

function addRecent(filePath) {
  if (/^(Backup of |~)/.test(path.basename(filePath))) return;
  let list = readJSON(RECENT_FILE(), []);
  list = list.filter(p => p.toLowerCase() !== filePath.toLowerCase());
  list.unshift(filePath);
  list = list.slice(0, 50);
  writeJSON(RECENT_FILE(), list);
  if (process.platform === 'win32') app.addRecentDocument(filePath);
}

function createWindow(openPath, kind) {
  // a PDF asked to open in the editor stays in the editor
  const ext = path.extname(openPath || '').slice(1).toLowerCase();
  if (!(kind === 'pdfeditor' && ext === 'pdf')) kind = (openPath && kindOfFile(openPath)) || kind || installedApps()[0];
  // a PDF when only the editor was installed
  if (kind === 'pdfreader' && !installedApps().includes('pdfreader') && installedApps().includes('pdfeditor')) kind = 'pdfeditor';
  const A = APPS[kind];
  docCounter++;
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 720,
    minHeight: 480,
    title: A.title,
    backgroundColor: A.bg,
    icon: path.join(__dirname, 'build', A.icon),
    // Windows: Noon draws the title bar (window buttons overlaid on it); Linux: the desktop's own title bar
    ...(process.platform === 'linux' ? {} : { titleBarStyle: 'hidden', titleBarOverlay: { color: A.bg, symbolColor: '#ffffff', height: 40 } }),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  win.docNumber = docCounter;
  win.appKind = kind;
  if (process.platform === 'win32') { try { win.setAppDetails({ appId: 'com.noonoffice.' + kind, appIconPath: app.isPackaged ? path.join(process.resourcesPath, 'icons', kind + '.ico') : path.join(__dirname, 'build', A.icon.replace('.png', '.ico')), relaunchCommand: `"${process.execPath}" --app=${kind}`, relaunchDisplayName: A.title }); } catch {} }
  win.forceClose = false;
  windows.add(win);

  win.loadFile(path.join(__dirname, ...A.page), {
    query: { doc: String(docCounter), open: openPath || '' },
  });
  win.once('ready-to-show', () => { win.show(); });

  // Ask the renderer whether it is safe to close (unsaved changes prompt lives there)
  win.on('close', (e) => {
    if (win.forceClose) return;
    e.preventDefault();
    win.webContents.send('app:request-close');
  });
  win.on('closed', () => windows.delete(win));
  win.on('maximize', () => win.webContents.send('win:state', 'max'));
  win.on('unmaximize', () => win.webContents.send('win:state', 'normal'));
  win.on('enter-full-screen', () => win.webContents.send('win:fullscreen', true));
  win.on('leave-full-screen', () => win.webContents.send('win:fullscreen', false));

  // Spell-check aware context menu: forward details to renderer, which draws a Word-style menu
  win.webContents.on('context-menu', (_e, params) => {
    win.webContents.send('editor:context-menu', {
      x: params.x, y: params.y,
      misspelledWord: params.misspelledWord,
      suggestions: params.dictionarySuggestions || [],
      isEditable: params.isEditable,
      linkURL: params.linkURL,
      hasSelection: !!params.selectionText,
    });
  });

  // Open external links in the default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:|^mailto:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) { e.preventDefault(); shell.openExternal(url); }
  });
  return win;
}

// ---------- single instance: open files passed to a second launch ----------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    createWindow(fileArgOf(argv), kindArg(argv));
  });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  nativeTheme.themeSource = 'light';
  try { uiLang = (readJSON(SETTINGS_FILE(), {}).lang) || (/^ar/i.test(app.getLocale()) ? 'ar' : 'en'); } catch {}
  // spell checking: the system language plus English and Arabic when the dictionaries are installed
  try {
    const available = session.defaultSession.availableSpellCheckerLanguages || [];
    const wanted = [app.getLocale(), 'en-US', 'en-GB', 'ar', 'ar-SA', 'ar-IQ', 'ar-EG'];
    const use = Array.from(new Set(wanted.filter(l => l && available.includes(l)).concat(available.filter(l => /^ar/i.test(l)).slice(0, 1))));
    const chosen = (userSettings().spellLangs || []).filter(l => available.includes(l));
    if (chosen.length) session.defaultSession.setSpellCheckerLanguages(chosen);
    else if (use.length) session.defaultSession.setSpellCheckerLanguages(use);
  } catch {}
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(permission === 'local-fonts' || permission === 'clipboard-read' || permission === 'clipboard-sanitized-write');
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission) =>
    permission === 'local-fonts' || permission === 'clipboard-read' || permission === 'clipboard-sanitized-write');

  createWindow(fileArgOf(process.argv), kindArg(process.argv) || process.env.NOON_APP);

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (!isMac) app.quit(); });

// ---------- IPC ----------
const winOf = (e) => BrowserWindow.fromWebContents(e.sender);

const PDF_FILTERS = {
  open: () => [{ name: L('PDF Files', 'ملفات PDF'), extensions: ['pdf'] }, { name: L('All Files', 'كافة الملفات'), extensions: ['*'] }],
  save: () => [{ name: L('PDF (*.pdf)', 'PDF ‏(*.pdf)'), extensions: ['pdf'] }],
};
const KIND_FILTERS = {
  pdfreader: PDF_FILTERS,
  pdfeditor: PDF_FILTERS,
  sheets: {
    open: () => [
      { name: L('All Supported Workbooks', 'كافة المصنفات المدعومة'), extensions: ['xlsx', 'xlsm', 'xls', 'csv'] },
      { name: L('Excel Workbook', 'مصنف Excel'), extensions: ['xlsx', 'xlsm'] },
      { name: L('Excel 97-2003 Workbook', 'مصنف Excel 97-2003'), extensions: ['xls'] },
      { name: L('CSV (Comma delimited)', 'CSV (محدد بفواصل)'), extensions: ['csv'] },
      { name: L('All Files', 'كافة الملفات'), extensions: ['*'] }],
    save: () => [
      { name: L('Excel Workbook (*.xlsx)', 'مصنف Excel ‏(*.xlsx)'), extensions: ['xlsx'] },
      { name: L('Excel 97-2003 Workbook (*.xls)', 'مصنف Excel 97-2003 ‏(*.xls)'), extensions: ['xls'] },
      { name: L('CSV UTF-8 (Comma delimited) (*.csv)', 'CSV UTF-8 (محدد بفواصل) (*.csv)'), extensions: ['csv'] },
      { name: 'PDF (*.pdf)', extensions: ['pdf'] }],
  },
  slides: {
    open: () => [
      { name: L('All Supported Presentations', 'كافة العروض التقديمية المدعومة'), extensions: ['pptx', 'ppsx', 'ppt', 'pps'] },
      { name: L('PowerPoint Presentation', 'عرض PowerPoint تقديمي'), extensions: ['pptx', 'ppsx'] },
      { name: L('PowerPoint 97-2003 Presentation', 'عرض PowerPoint 97-2003 تقديمي'), extensions: ['ppt', 'pps'] },
      { name: L('All Files', 'كافة الملفات'), extensions: ['*'] }],
    save: () => [
      { name: L('PowerPoint Presentation (*.pptx)', 'عرض PowerPoint تقديمي ‏(*.pptx)'), extensions: ['pptx'] },
      { name: L('PowerPoint 97-2003 Presentation (*.ppt)', 'عرض PowerPoint 97-2003 تقديمي ‏(*.ppt)'), extensions: ['ppt'] },
      { name: 'PDF (*.pdf)', extensions: ['pdf'] }],
  },
};
const filtersOpen = () => [
  { name: L('All Supported Documents', 'كافة المستندات المدعومة'), extensions: ['docx', 'doc', 'html', 'htm', 'txt'] },
  { name: L('Word Document', 'مستند Word'), extensions: ['docx'] },
  { name: L('Word 97-2003 Document', 'مستند Word 97-2003'), extensions: ['doc'] },
  { name: L('Web Page', 'صفحة ويب'), extensions: ['html', 'htm'] },
  { name: L('Plain Text', 'نص عادي'), extensions: ['txt'] },
  { name: L('All Files', 'كافة الملفات'), extensions: ['*'] },
];
const filtersSave = () => [
  { name: L('Word Document (*.docx)', 'مستند Word ‏(*.docx)'), extensions: ['docx'] },
  { name: L('Word 97-2003 Document (*.doc)', 'مستند Word 97-2003 ‏(*.doc)'), extensions: ['doc'] },
  { name: 'PDF (*.pdf)', extensions: ['pdf'] },
  { name: L('Web Page (*.html)', 'صفحة ويب (*.html)'), extensions: ['html'] },
  { name: L('Plain Text (*.txt)', 'نص عادي (*.txt)'), extensions: ['txt'] },
];
const FILTERS_OPEN = [
  { name: 'All Supported Documents', extensions: ['docx', 'html', 'htm', 'txt'] },
  { name: 'Word Document', extensions: ['docx'] },
  { name: 'Web Page', extensions: ['html', 'htm'] },
  { name: 'Plain Text', extensions: ['txt'] },
  { name: 'All Files', extensions: ['*'] },
];
const FILTERS_SAVE = [
  { name: 'Word Document (*.docx)', extensions: ['docx'] },
  { name: 'PDF (*.pdf)', extensions: ['pdf'] },
  { name: 'Web Page (*.html)', extensions: ['html'] },
  { name: 'Plain Text (*.txt)', extensions: ['txt'] },
];

const kindOf = (e) => { const w = winOf(e); return (w && w.appKind) || 'writer'; };
ipcMain.handle('dialog:open', async (e) => {
  const K = KIND_FILTERS[kindOf(e)];
  const r = await dialog.showOpenDialog(winOf(e), { title: L('Open', 'فتح'), defaultPath: defaultDir(), properties: ['openFile'], filters: K ? K.open() : filtersOpen() });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('dialog:save', async (e, { defaultName, format }) => {
  const K = KIND_FILTERS[kindOf(e)];
  const FS = K ? K.save() : filtersSave();
  const filters = format ? FS.filter(f => f.extensions[0] === format).concat(FS.filter(f => f.extensions[0] !== format)) : FS;
  const r = await dialog.showSaveDialog(winOf(e), { title: format === 'pdf' ? L('Publish as PDF', 'نشر بتنسيق PDF') : L('Save As', 'حفظ باسم'), defaultPath: path.isAbsolute(defaultName || '') ? defaultName : path.join(defaultDir(), defaultName || ''), filters });
  return r.canceled ? null : r.filePath;
});

ipcMain.handle('dialog:image', async (e) => {
  const r = await dialog.showOpenDialog(winOf(e), {
    title: L('Insert Picture', 'إدراج صورة'), properties: ['openFile'],
    filters: [{ name: L('All Pictures', 'كافة الصور'), extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'] }],
  });
  if (r.canceled) return null;
  const p = r.filePaths[0];
  const ext = path.extname(p).slice(1).toLowerCase().replace('jpg', 'jpeg');
  const data = fs.readFileSync(p).toString('base64');
  return `data:image/${ext};base64,${data}`;
});

ipcMain.handle('file:read', async (_e, filePath) => {
  const buf = fs.readFileSync(filePath);
  addRecent(filePath);
  const stat = fs.statSync(filePath);
  return { name: path.basename(filePath), path: filePath, data: buf, size: stat.size, created: stat.birthtime, modified: stat.mtime };
});

ipcMain.handle('file:write', async (_e, { filePath, data, isText }) => {
  // Options › Advanced › Always create backup copy: keep the previous version as "Backup of <name>.wbk"
  try { if (userSettings().backup && fs.existsSync(filePath)) fs.copyFileSync(filePath, path.join(path.dirname(filePath), 'Backup of ' + path.basename(filePath, path.extname(filePath)) + '.wbk')); } catch {}
  fs.writeFileSync(filePath, isText ? data : Buffer.from(data));
  addRecent(filePath);
  const stat = fs.statSync(filePath);
  return { name: path.basename(filePath), path: filePath, size: stat.size, modified: stat.mtime };
});

ipcMain.handle('file:exists', (_e, p) => fs.existsSync(p));
// ---- Noon Sheets › Data: files and web pages to import (not added to the recent files list)
const DATA_FILTERS = {
  text: () => [{ name: L('Text Files', 'ملفات نصية') + ' (*.txt, *.csv, *.prn, *.tsv)', extensions: ['txt', 'csv', 'prn', 'tsv', 'tab'] }],
  access: () => [{ name: L('Access Databases', 'قواعد بيانات Access') + ' (*.mdb, *.accdb)', extensions: ['mdb', 'accdb'] }],
  xml: () => [{ name: L('XML Files', 'ملفات XML') + ' (*.xml)', extensions: ['xml'] }],
  json: () => [{ name: L('JSON Files', 'ملفات JSON') + ' (*.json)', extensions: ['json'] }],
  workbook: () => [{ name: L('Workbooks', 'المصنفات') + ' (*.xlsx, *.xlsm, *.xls, *.csv)', extensions: ['xlsx', 'xlsm', 'xls', 'csv'] }],
  any: () => [{ name: L('All Data Sources', 'كل مصادر البيانات'), extensions: ['mdb', 'accdb', 'txt', 'csv', 'prn', 'tsv', 'xml', 'json', 'xlsx', 'xlsm', 'xls'] }],
};
ipcMain.handle('data:pick', async (e, kind) => {
  const f = (DATA_FILTERS[kind] || DATA_FILTERS.any)();
  const r = await dialog.showOpenDialog(winOf(e), { title: L('Select Data Source', 'اختيار مصدر البيانات'), defaultPath: defaultDir(), properties: ['openFile'], filters: f.concat([{ name: L('All Files', 'كافة الملفات'), extensions: ['*'] }]) });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('data:read', async (_e, filePath) => {
  const stat = fs.statSync(filePath);
  if (stat.size > 300 * 1024 * 1024) throw new Error('The file is too large to import.');
  return { name: path.basename(filePath), path: filePath, data: fs.readFileSync(filePath), size: stat.size, modified: stat.mtime };
});
ipcMain.handle('data:fetch', async (_e, url) => {
  if (!/^https?:\/\//i.test(String(url))) throw new Error('Only http and https addresses can be read.');
  const { net } = require('electron');
  const res = await net.fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) NoonSheets/2.0 Safari/537.36', 'Accept-Language': uiLang === 'ar' ? 'ar,en;q=0.8' : 'en,ar;q=0.6' } });
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 50 * 1024 * 1024) throw new Error('The page is too large.');
  return { ok: res.ok, status: res.status, type: res.headers.get('content-type') || '', data: buf, url: res.url };
});
// ---- .doc (Word 97-2003): converted with Microsoft Word when installed, otherwise LibreOffice
const os = require('os');
const { execFile } = require('child_process');
const run = (cmd, args, opts = {}) => new Promise((resolve) => execFile(cmd, args, { windowsHide: true, timeout: 180000, ...opts }, (err, stdout, stderr) => resolve({ ok: !err, err, stdout, stderr })));
const findSoffice = () => {
  const c = process.platform === 'win32'
    ? [path.join(process.env.ProgramFiles || 'C:\\Program Files', 'LibreOffice', 'program', 'soffice.exe'), path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'LibreOffice', 'program', 'soffice.exe')]
    : ['/usr/bin/soffice', '/usr/bin/libreoffice', '/usr/local/bin/soffice', '/usr/lib/libreoffice/program/soffice', '/snap/bin/libreoffice',
      ...(() => { try { return fs.readdirSync('/opt').filter(d => /^libreoffice/i.test(d)).map(d => path.join('/opt', d, 'program', 'soffice')); } catch { return []; } })(),
      ...String(process.env.PATH || '').split(path.delimiter).filter(Boolean).flatMap(d => [path.join(d, 'soffice'), path.join(d, 'libreoffice')]),
      '/Applications/LibreOffice.app/Contents/MacOS/soffice'];
  return c.find(p => { try { return fs.existsSync(p); } catch { return false; } });
};
// Office formats: target extension → [Office program, SaveAs format number, LibreOffice filter]
const CONV = {
  docx: ['word', 12, 'docx:MS Word 2007 XML'], doc: ['word', 0, 'doc:MS Word 97'],
  xlsx: ['excel', 51, 'xlsx:Calc MS Excel 2007 XML'], xls: ['excel', 56, 'xls:MS Excel 97'],
  pptx: ['powerpoint', 24, 'pptx:Impress MS PowerPoint 2007 XML'], ppt: ['powerpoint', 1, 'ppt:MS PowerPoint 97'],
};
async function convertWithOffice(input, output, to) {
  if (process.platform !== 'win32') return false;
  const [prog, fmt] = CONV[to];
  const scripts = {
    word: "$ErrorActionPreference='Stop'; $w=New-Object -ComObject Word.Application; $w.Visible=$false; $w.DisplayAlerts=0; try { $d=$w.Documents.Open($env:NW_IN,$false,$true,$false); $d.SaveAs2($env:NW_OUT,[int]$env:NW_FMT); $d.Close($false) } finally { $w.Quit() }",
    excel: "$ErrorActionPreference='Stop'; $x=New-Object -ComObject Excel.Application; $x.Visible=$false; $x.DisplayAlerts=$false; try { $b=$x.Workbooks.Open($env:NW_IN,0,$true); $b.SaveAs($env:NW_OUT,[int]$env:NW_FMT); $b.Close($false) } finally { $x.Quit() }",
    powerpoint: "$ErrorActionPreference='Stop'; $p=New-Object -ComObject PowerPoint.Application; try { $d=$p.Presentations.Open($env:NW_IN,-1,0,0); $d.SaveAs($env:NW_OUT,[int]$env:NW_FMT); $d.Close() } finally { $p.Quit() }",
  };
  const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', scripts[prog]], { env: { ...process.env, NW_IN: input, NW_OUT: output, NW_FMT: String(fmt) } });
  return r.ok && fs.existsSync(output);
}
async function convertWithWord(input, output, to) {
  if (process.platform !== 'win32') return false;
  const script = "$ErrorActionPreference='Stop'; $w=New-Object -ComObject Word.Application; $w.Visible=$false; $w.DisplayAlerts=0; try { $d=$w.Documents.Open($env:NW_IN,$false,$true,$false); $d.SaveAs2($env:NW_OUT,[int]$env:NW_FMT); $d.Close($false) } finally { $w.Quit() }";
  const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { env: { ...process.env, NW_IN: input, NW_OUT: output, NW_FMT: to === 'doc' ? '0' : '12' } });
  return r.ok && fs.existsSync(output);
}
async function convertWithLibreOffice(input, output, to) {
  const so = findSoffice(); if (!so) return false;
  const dir = path.dirname(output);
  const profile = require('url').pathToFileURL(path.join(os.tmpdir(), 'noonwriter-lo-profile')).href;
  const r = await run(so, ['-env:UserInstallation=' + profile, '--headless', '--convert-to', CONV[to][2], '--outdir', dir, input]);
  const produced = path.join(dir, path.basename(input, path.extname(input)) + '.' + to);
  if (r.ok && fs.existsSync(produced)) { if (produced !== output) fs.renameSync(produced, output); return true; }
  return false;
}
/** { input?: path, data?: bytes, from?: ext, to: 'docx'|'doc'|'xlsx'|'xls'|'pptx'|'ppt', output?: path } → { ok, data?, via } */
ipcMain.handle('doc:convert', async (_e, { input, data, to, output, from }) => {
  if (!CONV[to]) return { ok: false, reason: 'unsupported format' };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'noonwriter-'));
  try {
    let src = input;
    const OTHER = { doc: 'docx', docx: 'doc', xls: 'xlsx', xlsx: 'xls', ppt: 'pptx', pptx: 'ppt' };
    if (data) { src = path.join(tmp, 'document.' + (from || OTHER[to])); fs.writeFileSync(src, Buffer.from(data)); }
    else { const copy = path.join(tmp, 'document' + path.extname(input)); fs.copyFileSync(input, copy); src = copy; }
    const out = path.join(tmp, 'converted.' + to);
    let via = null;
    if (await convertWithOffice(src, out, to)) via = CONV[to][0];
    else if (await convertWithLibreOffice(src, out, to)) via = 'libreoffice';
    if (!via) return { ok: false };
    if (output) {
      try { if (userSettings().backup && fs.existsSync(output)) fs.copyFileSync(output, path.join(path.dirname(output), 'Backup of ' + path.basename(output, path.extname(output)) + '.wbk')); } catch {}
      fs.copyFileSync(out, output); addRecent(output);
      return { ok: true, via, size: fs.statSync(output).size };
    }
    return { ok: true, via, data: fs.readFileSync(out) };
  } catch (err) { return { ok: false, reason: String(err && err.message || err) }; }
  finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} }
});

ipcMain.handle('dialog:folder', async (e, current) => {
  const r = await dialog.showOpenDialog(winOf(e), { title: L('Modify Location', 'تعديل الموقع'), defaultPath: current || app.getPath('documents'), properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
// Options › Advanced › Numeral = System: Windows "Use native digits" (Region › Additional settings › Numbers)
ipcMain.handle('sys:numerals', () => new Promise((resolve) => {
  if (process.platform !== 'win32') return resolve(null);
  require('child_process').execFile('reg', ['query', 'HKCU\\Control Panel\\International', '/v', 'NumShape'], { windowsHide: true }, (err, out) => {
    const m = !err && /NumShape\s+REG_SZ\s+(\d)/i.exec(out || '');
    resolve(m ? ({ 0: 'context', 1: 'arabic', 2: 'hindi' }[m[1]] || null) : null);
  });
}));
ipcMain.handle('app:paths', (e) => ({ recover: RECOVERY_DIR(kindOf(e)), documents: app.getPath('documents') }));
ipcMain.handle('spell:languages', () => ({ available: session.defaultSession.availableSpellCheckerLanguages || [], current: session.defaultSession.getSpellCheckerLanguages() }));
ipcMain.handle('spell:set-languages', (_e, langs) => { try { const av = session.defaultSession.availableSpellCheckerLanguages || []; const use = (langs || []).filter(l => av.includes(l)); session.defaultSession.setSpellCheckerLanguages(use); return true; } catch { return false; } });

ipcMain.handle('file:pdf', async (e, { filePath, pageSize, landscape }) => {
  const data = await e.sender.printToPDF({ pageSize, landscape, printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } });
  fs.writeFileSync(filePath, data);
  return true;
});

ipcMain.handle('print:printers', async (e) => {
  try {
    const list = await e.sender.getPrintersAsync();
    return list.map(p => ({ name: p.name, displayName: p.displayName || p.name, description: p.description || '', status: p.status || 0, isDefault: !!p.isDefault, options: p.options || {} }));
  } catch { return []; }
});
// Windows "Printing Preferences" dialog for one printer
ipcMain.handle('print:properties', async (_e, name) => {
  if (process.platform !== 'win32') return false;
  const { spawn } = require('child_process');
  try { spawn('rundll32.exe', ['printui.dll,PrintUIEntry', '/e', '/n', name], { detached: true, stdio: 'ignore' }).unref(); return true; } catch { return false; }
});
ipcMain.handle('print:settings', () => {
  if (process.platform === 'win32') { shell.openExternal('ms-settings:printers'); return true; }
  if (process.platform === 'linux') {
    // the desktop's printer settings, or the CUPS page every Linux printing setup has
    const tools = [['system-config-printer', []], ['gnome-control-center', ['printers']], ['kcmshell6', ['kcm_printer_manager']], ['kcmshell5', ['kcm_printer_manager']]];
    const dirs = String(process.env.PATH || '/usr/bin').split(path.delimiter);
    const t = tools.find(([c]) => dirs.some(d => fs.existsSync(path.join(d, c))));
    if (t) { try { require('child_process').spawn(t[0], t[1], { detached: true, stdio: 'ignore' }).unref(); return true; } catch {} }
    shell.openExternal('http://localhost:631/printers/');
    return true;
  }
  return false;
});
ipcMain.handle('app:lang', (_e, l) => { uiLang = l === 'ar' ? 'ar' : 'en'; return true; });

ipcMain.handle('print:run', async (e, opts) => {
  return new Promise((resolve) => {
    e.sender.print({ silent: false, printBackground: true, margins: { marginType: 'none' }, ...opts }, (success, reason) => resolve({ success, reason }));
  });
});

ipcMain.handle('print:preview', async (e, { pageSize, landscape }) => {
  const data = await e.sender.printToPDF({ pageSize, landscape, printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } });
  return data;
});

const recentKind = (e) => { const k = kindOf(e); return k === 'pdfeditor' ? 'pdfreader' : k; };   // both PDF apps share the PDF list
ipcMain.handle('recent:list', (e) => { const k = recentKind(e); return readJSON(RECENT_FILE(), []).filter(p => kindOfFile(p) === k && fs.existsSync(p)); });
ipcMain.handle('recent:clear', (e) => { const k = recentKind(e); writeJSON(RECENT_FILE(), readJSON(RECENT_FILE(), []).filter(p => kindOfFile(p) !== k)); return true; });
ipcMain.handle('settings:get', () => readJSON(SETTINGS_FILE(), {}));
// the three apps share one settings file: merge so that one app never drops another app's keys
ipcMain.handle('settings:set', (_e, s) => { writeJSON(SETTINGS_FILE(), { ...readJSON(SETTINGS_FILE(), {}), ...s }); return true; });

ipcMain.handle('window:new', (e, openPath, kind) => { createWindow(openPath, kind || kindOf(e)); return true; });
ipcMain.handle('app:kind', (e) => kindOf(e));
ipcMain.handle('app:installed', () => installedApps());

// ---------- Windows font files (Noon PDF Editor embeds the font of the text it writes) ----------
const FONT_FILES = {
  'arial': ['arial.ttf', 'arialbd.ttf', 'ariali.ttf', 'arialbi.ttf'],
  'times new roman': ['times.ttf', 'timesbd.ttf', 'timesi.ttf', 'timesbi.ttf'],
  'tahoma': ['tahoma.ttf', 'tahomabd.ttf', 'tahoma.ttf', 'tahomabd.ttf'],
  'calibri': ['calibri.ttf', 'calibrib.ttf', 'calibrii.ttf', 'calibriz.ttf'],
  'cambria': ['cambria.ttc', 'cambriab.ttf', 'cambriai.ttf', 'cambriaz.ttf'],
  'segoe ui': ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'segoeuiz.ttf'],
  'simplified arabic': ['simpo.ttf', 'simpbdo.ttf', 'simpo.ttf', 'simpbdo.ttf'],
  'traditional arabic': ['trado.ttf', 'tradbdo.ttf', 'trado.ttf', 'tradbdo.ttf'],
  'arabic typesetting': ['arabtype.ttf', 'arabtype.ttf', 'arabtype.ttf', 'arabtype.ttf'],
  'sakkal majalla': ['majalla.ttf', 'majallab.ttf', 'majalla.ttf', 'majallab.ttf'],
  'andalus': ['andlso.ttf', 'andlso.ttf', 'andlso.ttf', 'andlso.ttf'],
  'courier new': ['cour.ttf', 'courbd.ttf', 'couri.ttf', 'courbi.ttf'],
  'georgia': ['georgia.ttf', 'georgiab.ttf', 'georgiai.ttf', 'georgiaz.ttf'],
  'verdana': ['verdana.ttf', 'verdanab.ttf', 'verdanai.ttf', 'verdanaz.ttf'],
};
// Linux: the installed font or its metric-compatible twin (same widths, so pages break the same way)
const LINUX_TWINS = { 'calibri': 'Carlito', 'cambria': 'Caladea', 'arial': 'Liberation Sans', 'times new roman': 'Liberation Serif', 'courier new': 'Liberation Mono', 'segoe ui': 'Noto Sans', 'simplified arabic': 'Noto Naskh Arabic', 'traditional arabic': 'Noto Naskh Arabic', 'arabic typesetting': 'Noto Naskh Arabic', 'sakkal majalla': 'Noto Naskh Arabic' };
const linuxFontFile = (family, bold, italic) => {
  const fam = String(family || '').trim();
  if (!fam) return null;
  for (const name of [fam, LINUX_TWINS[fam.toLowerCase()]].filter(Boolean)) {
    try {
      const out = require('child_process').execFileSync('fc-match', ['-f', '%{file}\n%{family}', `${name}:weight=${bold ? 200 : 80}:slant=${italic ? 100 : 0}`], { encoding: 'utf8', timeout: 5000 });
      const [file, families] = out.split('\n');
      if (file && /\.(ttf|otf)$/i.test(file) && families.toLowerCase().split(',').includes(name.toLowerCase()) && fs.existsSync(file)) return fs.readFileSync(file);
    } catch {}
  }
  return null;
};
ipcMain.handle('font:file', (_e, family, bold, italic) => {
  if (process.platform === 'linux') return linuxFontFile(family, bold, italic);
  const list = FONT_FILES[String(family || '').toLowerCase()];
  if (!list) return null;
  const name = list[(bold ? 1 : 0) + (italic ? 2 : 0)];
  const dirs = [path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts'), path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Windows', 'Fonts')];
  for (const d of dirs) {
    const f = path.join(d, name);
    try { if (fs.existsSync(f) && !/\.ttc$/i.test(f)) return fs.readFileSync(f); } catch {}
  }
  return null;
});
ipcMain.handle('window:close-confirmed', (e) => { const w = winOf(e); if (w) { w.forceClose = true; w.close(); } });
ipcMain.handle('window:fullscreen', (e, on) => { const w = winOf(e); if (w) w.setFullScreen(!!on); });
ipcMain.handle('window:title', (e, t) => { const w = winOf(e); if (w) w.setTitle(t); });
ipcMain.handle('window:overlay', (e, opts) => { const w = winOf(e); try { w.setTitleBarOverlay(opts); } catch {} });
ipcMain.handle('app:exit', () => { for (const w of BrowserWindow.getAllWindows()) w.close(); });

ipcMain.handle('confirm:save', async (e, docName) => {
  const r = await dialog.showMessageBox(winOf(e), {
    type: 'warning', title: APPS[kindOf(e)].title, noLink: true,
    message: L(`Do you want to save the changes to ${docName}?`, `هل تريد حفظ التغييرات في ${docName}؟`),
    buttons: [L('Save', 'حفظ'), L("Don't Save", 'عدم الحفظ'), L('Cancel', 'إلغاء الأمر')], defaultId: 0, cancelId: 2,
  });
  return ['save', 'discard', 'cancel'][r.response];
});

ipcMain.handle('message', async (e, { type, message, detail }) => {
  await dialog.showMessageBox(winOf(e), { type: type || 'info', title: APPS[kindOf(e)].title, message, detail: detail || '' });
});

ipcMain.handle('spell:replace', (e, word) => { e.sender.replaceMisspelling(word); });
ipcMain.handle('spell:add', (e, word) => { e.sender.session.addWordToSpellCheckerDictionary(word); });
ipcMain.handle('spell:enabled', (e, on) => { e.sender.session.setSpellCheckerEnabled(!!on); });

ipcMain.handle('edit:native', (e, cmd) => {
  const wc = e.sender;
  if (cmd === 'paste') wc.paste();
  else if (cmd === 'pasteText') wc.pasteAndMatchStyle();
  else if (cmd === 'copy') wc.copy();
  else if (cmd === 'cut') wc.cut();
});

// ---------- AutoRecover ----------
ipcMain.handle('recover:save', (e, { id, name, html }) => {
  try {
    const D = RECOVERY_DIR(kindOf(e));
    fs.mkdirSync(D, { recursive: true });
    fs.writeFileSync(path.join(D, `${id}.json`), JSON.stringify({ name, html, time: Date.now() }));
  } catch {}
});
ipcMain.handle('recover:clear', (e, id) => {
  try { fs.unlinkSync(path.join(RECOVERY_DIR(kindOf(e)), `${id}.json`)); } catch {}
});
ipcMain.handle('recover:list', (e) => {
  try {
    const D = RECOVERY_DIR(kindOf(e));
    return fs.readdirSync(D).filter(f => f.endsWith('.json')).map(f => {
      const d = readJSON(path.join(D, f), null);
      return d ? { id: f.replace(/\.json$/, ''), name: d.name, time: d.time } : null;
    }).filter(Boolean);
  } catch { return []; }
});
ipcMain.handle('recover:load', (e, id) => readJSON(path.join(RECOVERY_DIR(kindOf(e)), `${id}.json`), null));
