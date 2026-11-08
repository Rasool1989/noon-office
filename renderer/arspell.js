/* Noon Writer — Arabic spelling checker (مدقق إملائي عربي).
   Hunspell compiled to WebAssembly runs in a worker with the Ayaspell Arabic dictionary (spell/).
   Misspelled Arabic words get a red wavy underline (CSS Custom Highlight API, so the document is untouched);
   right-click shows suggestions, and the Spelling & Grammar dialog (F7) walks through them. */
(function () {
  'use strict';
  const LET = 'ء-غف-يٮٯٱ-ۓەۺ-ۿ';
  const MARK = 'ً-ٰٟـۖ-ۭ';
  const WORD_RE = new RegExp(`[${LET}][${LET}${MARK}]*`, 'g');
  const IS_AR = new RegExp(`^[${LET}${MARK}]+$`);
  const norm = (w) => w.replace(/[ً-ٰٟـۖ-ۭ]/g, '');

  const S = { state: 'off', worker: null, seq: 0, pending: new Map(), cache: new Map(), sugCache: new Map(), ignored: new Set(), custom: new Set(), ready: null };
  const editor = () => FW.editor;
  const settings = () => FW.settings || {};
  const mode = () => settings().arSpellMode || 'both';   // which Arabic spellings are strict (Word: "Arabic modes")
  const enabled = () => settings().spellcheck !== false && settings().arSpell !== false && !(FW.doc && FW.doc.hideSpelling);

  // ---------------------------------------------------------------- loading
  const b64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const getBytes = async (name) => {
    if (window.NOON_ASSETS && window.NOON_ASSETS[name]) return b64(window.NOON_ASSETS[name]);
    const url = 'spell/' + name;
    try { const r = await fetch(url); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } catch {}
    // hosts that only serve text: the same file as base64 in a .txt
    try { const r = await fetch(url + '.b64.txt'); if (r.ok) return b64((await r.text()).trim()); } catch {}
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer';
      x.onload = () => (x.status === 200 || x.status === 0) && x.response && x.response.byteLength ? res(new Uint8Array(x.response)) : rej(new Error('missing ' + name));
      x.onerror = () => rej(new Error('missing ' + name)); x.send();
    });
  };
  const call = (op, data = {}, transfer) => new Promise((resolve, reject) => {
    const id = ++S.seq;
    S.pending.set(id, { resolve, reject });
    S.worker.postMessage({ id, op, ...data }, transfer || []);
  });
  // the engine runs in a worker made from the files' text; where a host forbids that, in a worker
  // loaded from spell/worker-all.js, and as a last resort on the page itself
  const onMsg = (e) => { const p = S.pending.get(e.data.id); if (!p) return; S.pending.delete(e.data.id); e.data.error ? p.reject(new Error(e.data.error)) : p.resolve(e.data.result); };
  const failAll = (msg) => { for (const p of S.pending.values()) p.reject(new Error(msg)); S.pending.clear(); };
  const makeEngines = (src) => [
    () => new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))),
    () => { if (window.NOON_ASSETS || location.protocol === 'file:' && !window.host) throw new Error('no worker file'); return new Worker('spell/worker-all.js'); },
    () => new Promise((resolve, reject) => {
      // in-page: the same code, talking through a stand-in for the worker's message port
      const fake = { onmessage: null, onerror: null, terminate() {}, postMessage: (d) => setTimeout(() => port.handle && port.handle({ data: d }), 0) };
      const port = window.__noonSpellPort = { handle: null, deliver: (m) => fake.onmessage && fake.onmessage({ data: m }) };
      const sc = document.createElement('script');
      if (window.NOON_ASSETS) sc.textContent = src; else sc.src = 'spell/worker-all.js';
      sc.onload = () => resolve(fake); sc.onerror = () => reject(new Error('could not load the spelling engine'));
      document.head.appendChild(sc);
      if (window.NOON_ASSETS) setTimeout(() => port.handle ? resolve(fake) : reject(new Error('the page blocked the spelling engine')), 0);
    }),
  ];
  const start = () => {
    if (S.ready) return S.ready;
    S.state = 'loading';
    S.ready = (async () => {
      const [glue, main, wasm, aff, dicGz] = await Promise.all(['hunspell-glue.js', 'worker-main.js', 'hunspell.wasm', 'ar.aff', 'ar.dic.gz'].map(getBytes));
      const dec = new TextDecoder();
      const src = dec.decode(glue) + '\n;\n' + dec.decode(main);
      const custom = (settings().customWords || []).filter(w => IS_AR.test(w)).map(norm);
      custom.forEach(w => S.custom.add(w));
      let lastErr = null;
      for (const make of makeEngines(src)) {
        try {
          S.worker = await make();
          S.worker.onmessage = onMsg;
          S.worker.onerror = (e) => { failAll(e.message || 'worker error'); if (e.preventDefault) e.preventDefault(); };
          // copies, so a failed attempt leaves the bytes for the next one
          await call('init', { wasm: wasm.slice().buffer, aff, dicGz: dicGz.slice().buffer, custom });
          S.state = 'ready';
          return true;
        } catch (err) { lastErr = err; try { S.worker && S.worker.terminate(); } catch {} S.worker = null; failAll('restart'); }
      }
      throw lastErr || new Error('no engine');
    })().catch((err) => { S.state = 'failed'; S.error = String(err && err.message || err); console.warn('Arabic spelling checker unavailable:', S.error); return false; });
    return S.ready;
  };

  // ---------------------------------------------------------------- checking
  // looser modes accept the word when only the initial alef-hamza (ا أ إ آ) or the final yaa (ى ي) differs
  const variants = (w) => {
    const m = mode(), out = [];
    if (m === 'none' || m === 'yaa') {
      const x = w.match(/^((?:[وف])?(?:[بكل])?(?:ال|لل)?)([اأإآ])(.*)$/);
      if (x) for (const a of 'اأإآ') if (a !== x[2]) out.push(x[1] + a + x[3]);
    }
    if ((m === 'none' || m === 'alef') && /[ىي]$/.test(w)) out.push(w.slice(0, -1) + (w.endsWith('ى') ? 'ي' : 'ى'));
    return out;
  };
  const key = (w) => mode() + ':' + w;
  /** Make sure every word in the list has a cached verdict. */
  const checkWords = async (words) => {
    if (!(await start())) return;
    const todo = Array.from(new Set(words.map(norm))).filter(w => w.length > 1 && !S.cache.has(key(w)));
    for (let i = 0; i < todo.length; i += 3000) {
      const part = todo.slice(i, i + 3000);
      const res = await call('check', { words: part });
      const retry = [];
      part.forEach((w, j) => { if (res[j]) S.cache.set(key(w), true); else { const v = variants(w); if (v.length) retry.push([w, v]); else S.cache.set(key(w), false); } });
      if (retry.length) {
        const flat = retry.flatMap(([, v]) => v);
        const r2 = await call('check', { words: flat });
        let k = 0;
        for (const [w, v] of retry) { let ok = false; for (let n = 0; n < v.length; n++) ok = ok || r2[k + n]; k += v.length; S.cache.set(key(w), ok); }
      }
    }
  };
  const isWrong = (w) => { const n = norm(w); if (n.length < 2 || S.ignored.has(n) || S.custom.has(n)) return false; return S.cache.get(key(n)) === false; };
  const suggest = async (w) => {
    const n = norm(w);
    if (S.sugCache.has(n)) return S.sugCache.get(n);
    if (!(await start())) return [];
    const list = (await call('suggest', { word: n })).filter(s => s !== n).slice(0, 8);
    S.sugCache.set(n, list);
    return list;
  };

  // ---------------------------------------------------------------- underlining
  const HL = typeof Highlight === 'function' && window.CSS && CSS.highlights ? new Highlight() : null;
  if (HL) CSS.highlights.set('fw-spell-ar', HL);
  let lastInput = 0, timer = 0, scanning = false, again = false;
  const caretWord = () => {
    const sel = window.getSelection();
    if (!sel.rangeCount || !sel.isCollapsed || Date.now() - lastInput > 1500) return null;
    return { node: sel.anchorNode, offset: sel.anchorOffset };
  };
  const textNodes = (root) => {
    const out = [], tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.parentElement && n.parentElement.closest('.fw-field,[contenteditable=false]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n; while ((n = tw.nextNode())) if (/[؀-ۿ]/.test(n.data)) out.push(n);
    return out;
  };
  const scan = async () => {
    if (!HL) return;
    if (scanning) { again = true; return; }
    if (!enabled()) { HL.clear(); return; }
    scanning = true;
    try {
      const nodes = textNodes(editor());
      const found = [];
      for (const node of nodes) { WORD_RE.lastIndex = 0; let m; while ((m = WORD_RE.exec(node.data))) found.push([node, m.index, m.index + m[0].length, m[0]]); }
      await checkWords(found.map(f => f[3]));
      const cw = caretWord();
      HL.clear();
      for (const [node, a, b, w] of found) {
        if (!isWrong(w)) continue;
        if (cw && cw.node === node && cw.offset >= a && cw.offset <= b) { schedule(1600); continue; }   // the word being typed
        if (!node.isConnected || node.data.slice(a, b) !== w) continue;
        HL.add(new StaticRange({ startContainer: node, startOffset: a, endContainer: node, endOffset: b }));
      }
    } catch (e) { console.warn(e); }
    scanning = false;
    if (again) { again = false; schedule(200); }
  };
  const schedule = (ms = 500) => { clearTimeout(timer); timer = setTimeout(() => (window.requestIdleCallback || setTimeout)(scan), ms); };

  // ---------------------------------------------------------------- word under the mouse / actions
  const wordAt = (x, y) => {
    const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
    if (!r || r.startContainer.nodeType !== 3 || !editor().contains(r.startContainer)) return null;
    const node = r.startContainer, t = node.data, o = r.startOffset;
    WORD_RE.lastIndex = 0; let m;
    while ((m = WORD_RE.exec(t))) { if (o >= m.index && o <= m.index + m[0].length) return { node, start: m.index, end: m.index + m[0].length, word: m[0] }; if (m.index > o) break; }
    return null;
  };
  const replace = (at, text) => {
    if (!at.node.isConnected || at.node.data.slice(at.start, at.end) !== at.word) return false;
    FW.capture('cmd');
    at.node.replaceData(at.start, at.end - at.start, text);
    const sel = window.getSelection(), r = document.createRange(); r.setStart(at.node, at.start + text.length); r.collapse(true); sel.removeAllRanges(); sel.addRange(r);
    FW.afterChange();
    schedule(50);
    return true;
  };
  const ignoreAll = (w) => { S.ignored.add(norm(w)); schedule(10); };
  const addWord = async (w) => {
    const n = norm(w);
    S.custom.add(n);
    FW.settings.customWords = Array.from(new Set((FW.settings.customWords || []).concat(n)));
    if (window.host && host.setSettings) host.setSettings(FW.settings);
    if (S.state === 'ready') await call('add', { word: n }).catch(() => {});
    schedule(10);
  };

  FW.ArSpell = {
    isArabic: (w) => IS_AR.test(w),
    available: () => S.state !== 'failed',
    state: () => S.state,
    error: () => S.error || '',
    start, checkWords, isWrong, suggest, wordAt, replace, ignoreAll, addWord, schedule, norm,
    /** before the Spelling dialog walks the text: check every Arabic word in it */
    prepare: async (text) => { const words = String(text).match(WORD_RE) || []; await checkWords(words); return S.state === 'ready'; },
    atPoint: async (x, y) => {
      if (!enabled()) return null;
      const at = wordAt(x, y);
      if (!at) return null;
      await checkWords([at.word]);
      if (!isWrong(at.word)) return null;
      return { ...at, suggestions: await suggest(at.word) };
    },
    recheck: () => { S.ignored.clear(); S.cache.clear(); schedule(10); },
    refresh: () => schedule(10),
  };

  // watch the document: re-check a moment after it changes
  const boot = () => {
    const ed = editor();
    if (!ed) return setTimeout(boot, 300);
    new MutationObserver(() => schedule(600)).observe(ed, { characterData: true, childList: true, subtree: true });
    ed.addEventListener('keydown', () => { lastInput = Date.now(); }, true);
    // load the dictionary shortly after start-up so the first check is quick
    setTimeout(() => { if (enabled()) start().then(() => schedule(50)); }, 1500);
  };
  boot();
})();
FW.addTranslations && FW.addTranslations({
  'Check Arabic spelling (Noon Arabic dictionary)': 'تدقيق الإملاء العربي (قاموس نون العربي)', 'Arabic modes:': 'الأوضاع العربية:',
  'Strict initial alef hamza and final yaa': 'همزة الألف الأولى والياء النهائية الصارمة', 'Strict initial alef hamza': 'همزة الألف الأولى الصارمة', 'Strict final yaa': 'الياء النهائية الصارمة', 'None': 'بلا',
  'Loading the Arabic dictionary…': 'جارٍ تحميل القاموس العربي…', 'The Arabic dictionary could not be loaded.': 'تعذر تحميل القاموس العربي.', 'Dictionary language:': 'لغة القاموس:', 'Arabic language': 'العربية',
  '(No Suggestions)': '(لا توجد اقتراحات)', '(No Spelling Suggestions)': '(لا توجد اقتراحات إملائية)', 'Spelling': 'التدقيق الإملائي', 'Ignore All': 'تجاهل الكل', 'Add to Dictionary': 'إضافة إلى القاموس',
});
