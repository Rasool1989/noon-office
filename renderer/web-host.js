/* Noon Writer — browser host. In the desktop app window.host comes from preload.js;
   in a web browser this file provides the same API with web technologies. */
(function () {
  'use strict';
  if (window.host) return;

  const hasFS = typeof window.showOpenFilePicker === 'function' && window.self === window.top;
  const files = new Map();          // key → { handle?, file?, name }
  let seq = 0;
  const keyFor = (name) => `web/${++seq}/${name}`;
  const nameOf = (key) => String(key).split('/').pop();
  const store = {
    get(k, d) { try { const v = localStorage.getItem('folio:' + (KIND !== 'writer' && /^(recent|recover)/.test(k) ? KIND + ':' : '') + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('folio:' + (KIND !== 'writer' && /^(recent|recover)/.test(k) ? KIND + ':' : '') + k, JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem('folio:' + (KIND !== 'writer' && /^(recent|recover)/.test(k) ? KIND + ':' : '') + k); } catch {} },
  };
  // which of the three apps this page is (Noon Writer, Noon Sheets or Noon Slides)
  const KIND = document.documentElement.dataset.app || 'writer';
  const KINDS = {
    writer: { def: 'docx', accept: '.docx,.doc,.html,.htm,.txt', types: [{ description: 'Word Document', accept: { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'application/msword': ['.doc'] } },
      { description: 'Web Page', accept: { 'text/html': ['.html', '.htm'] } }, { description: 'Plain Text', accept: { 'text/plain': ['.txt'] } }], save: { docx: 0, html: 1, txt: 2 } },
    sheets: { def: 'xlsx', accept: '.xlsx,.xlsm,.xls,.csv', types: [{ description: 'Excel Workbook', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx', '.xlsm'], 'application/vnd.ms-excel': ['.xls'] } },
      { description: 'CSV', accept: { 'text/csv': ['.csv'] } }], save: { xlsx: 0, csv: 1 } },
    pdf: { def: 'pdf', accept: '.pdf', types: [{ description: 'PDF Document', accept: { 'application/pdf': ['.pdf'] } }], save: { pdf: 0 } },
    slides: { def: 'pptx', accept: '.pptx,.ppsx,.ppt,.pps', types: [{ description: 'PowerPoint Presentation', accept: { 'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx', '.ppsx'], 'application/vnd.ms-powerpoint': ['.ppt', '.pps'] } }], save: { pptx: 0 } },
  };
  const K = KINDS[KIND] || KINDS.writer;
  const DOC_TYPES = K.types;
  const SAVE_TYPES = Object.fromEntries(Object.entries(K.save).map(([k, i]) => [k, DOC_TYPES[i]]));
  const MIME = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', html: 'text/html', txt: 'text/plain', pdf: 'application/pdf',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };

  const pickWithInput = (accept) => new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept; inp.style.display = 'none';
    document.body.appendChild(inp);
    let done = false;
    inp.addEventListener('change', () => { done = true; const f = inp.files[0]; inp.remove(); resolve(f || null); });
    window.addEventListener('focus', () => setTimeout(() => { if (!done) { inp.remove(); resolve(null); } }, 800), { once: true });
    inp.click();
  });
  // inside a claude.ai hosted page, files are saved through the page's "downloads" capability
  const inArtifact = () => !!(window.claude && typeof window.claude.use === 'function');
  let dlNs = null;
  const downloadsNs = () => (dlNs = dlNs || window.claude.use('downloads').catch(() => null));
  const tr = (x) => (window.FW && FW.t ? FW.t(x) : x);
  const download = async (data, name, mime) => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
    if (inArtifact()) {
      const d = await downloadsNs();
      if (!d) throw new Error(tr('Saving files is not available in this view.'));
      try { await d.save({ filename: name, data: blob }); }
      catch (e) { throw new Error(e && e.code === 'declined' ? tr('The save was cancelled.') : (e && e.message) || tr('Saving files is not available in this view.')); }
      return blob.size;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
    return blob.size;
  };
  const addRecent = (key) => { const r = store.get('recent', []).filter(x => x.key !== key); r.unshift({ key, name: nameOf(key), time: Date.now() }); store.set('recent', r.slice(0, 50)); };
  const handlers = {};

  window.host = {
    platform: 'web',
    isWeb: true,
    registerFile(file) { const key = keyFor(file.name); files.set(key, { file, name: file.name }); return key; },
    async openDialog() {
      if (hasFS) {
        try {
          const [handle] = await window.showOpenFilePicker({ types: DOC_TYPES, multiple: false });
          const key = keyFor(handle.name); files.set(key, { handle, name: handle.name }); return key;
        } catch { return null; }
      }
      const f = await pickWithInput(K.accept);
      return f ? host.registerFile(f) : null;
    },
    async saveDialog(defaultName, format) {
      const base = nameOf(defaultName || 'Document.' + K.def);
      const ext = (format || (base.split('.').pop() || K.def)).toLowerCase();
      const name = base.replace(/\.[^.]+$/, '') + '.' + ext;
      if (ext === 'pdf') return 'pdf/' + name;
      if (hasFS) {
        try {
          const handle = await window.showSaveFilePicker({ suggestedName: name, types: [SAVE_TYPES[ext] || DOC_TYPES[0], ...DOC_TYPES.filter(t => t !== SAVE_TYPES[ext])] });
          const key = keyFor(handle.name); files.set(key, { handle, name: handle.name }); return key;
        } catch { return null; }
      }
      // no file system access (Firefox, embedded pages): ask for a name and download
      const n = FW.prompt ? await FW.prompt(FW.t ? FW.t('File name') + ':' : 'File name:', name, FW.t ? FW.t('Save As') : 'Save As') : name;
      if (!n) return null;
      const final = /\.[a-z0-9]+$/i.test(n) ? n : n + '.' + ext;
      const key = 'download/' + final; files.set(key, { name: final }); return key;
    },
    async imageDialog() {
      let file;
      if (hasFS) { try { const [h] = await window.showOpenFilePicker({ types: [{ description: 'Pictures', accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp'] } }] }); file = await h.getFile(); } catch { return null; } }
      else file = await pickWithInput('image/*');
      if (!file) return null;
      return new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(file); });
    },
    // Noon Sheets › Data: files to import (kept for this tab so connections can refresh) and web addresses
    async dataPick(kind) {
      const accept = { text: '.txt,.csv,.prn,.tsv,.tab', access: '.mdb,.accdb', xml: '.xml', json: '.json', workbook: '.xlsx,.xlsm,.xls,.csv' }[kind] || '.mdb,.accdb,.txt,.csv,.prn,.tsv,.xml,.json,.xlsx,.xlsm,.xls';
      const f = await pickWithInput(accept);
      return f ? host.registerFile(f) : null;
    },
    async dataRead(key) {
      const rec = files.get(key);
      if (!rec) throw new Error(tr('This file is no longer available in this browser tab. Please choose it again.'));
      const f = rec.file || await rec.handle.getFile();
      return { name: f.name, path: key, data: new Uint8Array(await f.arrayBuffer()), size: f.size, modified: f.lastModified };
    },
    async fetchUrl(url) {
      const res = await fetch(url, { mode: 'cors' });
      return { ok: res.ok, status: res.status, type: res.headers.get('content-type') || '', data: new Uint8Array(await res.arrayBuffer()), url: res.url || url };
    },
    async readFile(key) {
      const rec = files.get(key);
      if (!rec) throw new Error('This file is no longer available in this browser tab. Please open it again.');
      const f = rec.file || await rec.handle.getFile();
      const data = new Uint8Array(await f.arrayBuffer());
      addRecent(key);
      return { name: f.name, path: key, data, size: f.size, created: f.lastModified, modified: f.lastModified };
    },
    async writeFile(key, data, isText) {
      const rec = files.get(key) || { name: nameOf(key) };
      const ext = (rec.name.split('.').pop() || '').toLowerCase();
      const blob = new Blob([data], { type: MIME[ext] || (isText ? 'text/plain' : 'application/octet-stream') });
      if (rec.handle && rec.handle.createWritable) {
        if (rec.handle.requestPermission && (await rec.handle.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('Permission to save the file was not granted.');
        const w = await rec.handle.createWritable(); await w.write(blob); await w.close();
      } else await download(blob, rec.name);
      files.set(key, rec);
      addRecent(key);
      return { name: rec.name, path: key, size: blob.size, modified: Date.now() };
    },
    exists: async (key) => files.has(key),
    // the browser print dialog offers "Save as PDF" and every installed printer
    savePDF: () => host.print({ pdf: true }).then(() => true),
    printers: async () => [],
    printerProperties: async () => false,
    printerSettings: async () => false,
    print: () => inArtifact() ? FW.alert(FW.esc(tr('Printing and PDF are not available inside this hosted page. Save the document as .docx and print it from Word, or use the downloadable web version or the desktop app.')))
      .then(() => ({ success: false })) : new Promise((resolve) => {
      let done = false;
      const finish = () => { if (done) return; done = true; window.removeEventListener('afterprint', finish); resolve({ success: true }); };
      window.addEventListener('afterprint', finish);
      window.print();
      setTimeout(finish, 1500);
    }),
    printPreview: async () => null,
    recentList: async () => store.get('recent', []).map(r => r.key).filter(k => files.has(k)),
    recentClear: async () => { store.set('recent', []); return true; },
    appKind: async () => KIND,
    installedApps: async () => ['writer', 'sheets', 'slides', 'pdfreader', 'pdfeditor'],
    getSettings: async () => store.get('settings', {}),
    setSettings: async (s) => store.set('settings', s),
    newWindow: async (p, kind) => {
      if (window.Suite) return Suite.webNewWindow(p, kind);
      if (kind && kind !== 'writer') { location.href = /^pdf/.test(kind) ? 'pdf/index.html?app=' + kind : (kind + '/index.html'); return true; }
      if (inArtifact()) { if (FW.isPristine() || await FW.confirmDiscard()) { FW.doc = { ...FW.doc, path: null, name: FW.newDocName(), dirty: false }; FW.setContent(p && p.startsWith('tpl:') && FW.TEMPLATES[p.slice(4)] ? FW.TEMPLATES[p.slice(4)].html() : FW.defaultParagraphHTML()); FW.updateTitle(); } return true; } const u = new URL(location.href); u.search = ''; u.searchParams.set('doc', String(Date.now() % 1000)); if (p && p.startsWith('tpl:')) u.searchParams.set('open', p); window.open(u.toString(), '_blank'); return true; },
    closeConfirmed: async () => { window.close(); },
    setFullScreen: async (on) => { try { if (on) await document.documentElement.requestFullscreen(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch {} },
    setTitle: async (t) => { document.title = t; },
    setOverlay: async () => {},
    exitApp: async () => { if (FW.confirmDiscard && !(await FW.confirmDiscard())) return; window.close(); },
    async confirmSave(name) {
      const t = FW.t || ((x) => x);
      const r = await FW.dialog({
        title: (window.Suite && Suite.appName) || 'Noon Writer', width: 420,
        body: `<div style="line-height:1.5">${FW.esc(FW.lang && FW.lang() === 'ar' ? `هل تريد حفظ التغييرات في ${name}؟` : `Do you want to save the changes to ${name}?`)}</div>`,
        buttons: [{ label: t('Save'), value: 'save', default: true }, { label: FW.lang && FW.lang() === 'ar' ? 'عدم الحفظ' : "Don't Save", value: 'discard' }, { label: t('Cancel'), value: 'cancel', cancel: true }],
      });
      return r.value;
    },
    message: async (type, message) => FW.alert(FW.esc(message)),
    isMisspelled: null,                       // the browser underlines misspelled words itself
    suggestions: () => [],
    spellReplace: async () => {}, spellAdd: async () => {},
    spellEnabled: async () => {},
    nativeEdit: async (cmd) => { try { document.execCommand(cmd === 'pasteText' ? 'paste' : cmd); } catch {} },
    recoverSave: async (id, name, html) => { const list = store.get('recover', {}); list[id] = { name, time: Date.now() }; if (store.set('recover-' + id, { name, html, time: Date.now() })) store.set('recover', list); },
    recoverClear: async (id) => { const list = store.get('recover', {}); delete list[id]; store.set('recover', list); store.del('recover-' + id); },
    recoverList: async () => Object.entries(store.get('recover', {})).map(([id, v]) => ({ id, name: v.name, time: v.time })),
    recoverLoad: async (id) => store.get('recover-' + id, null),
    setLang: async () => {},
    on: (ch, fn) => { (handlers[ch] = handlers[ch] || []).push(fn); },
  };

  const emit = (ch, ...a) => (handlers[ch] || []).forEach(f => { try { f(...a); } catch (e) { console.error(e); } });
  // Noon Writer's own right-click menu in the document (hold Ctrl for the browser menu with spelling suggestions)
  window.addEventListener('contextmenu', (e) => {
    const ed = document.getElementById('editor');
    if (!ed || !ed.contains(e.target) || e.ctrlKey) return;
    e.preventDefault();
    const sel = window.getSelection();
    emit('editor:context-menu', { x: e.clientX, y: e.clientY, misspelledWord: '', suggestions: [], isEditable: true, hasSelection: !!(sel && sel.toString()) });
  });
  window.addEventListener('beforeunload', (e) => { if (window.FW && FW.doc && FW.doc.dirty) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('fullscreenchange', () => emit('win:fullscreen', !!document.fullscreenElement));
  document.documentElement.classList.add('web');
})();
