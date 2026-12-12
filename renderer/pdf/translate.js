/* Noon PDF — offline English → Arabic translation of the selected text, and the right-click menu on the pages.
   Engine: Bergamot translator (Mozilla, MPL-2.0) running as WebAssembly in a worker;
   model: Mozilla Firefox Translations en→ar (MPL-2.0). Nothing leaves the computer. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ar = () => window.FW && FW.lang && FW.lang() === 'ar';
  const L = (en, a) => (ar() ? a : en);
  const settings = () => (window.FW && FW.settings) || {};
  const saveSettings = () => { try { window.Suite && Suite.saveSettings && Suite.saveSettings(); } catch {} };

  const FILES = ['bergamot-worker.js', 'bergamot.wasm', 'model.enar.bin', 'lex.enar.bin', 'vocab.enar.spm'];

  // ---------------------------------------------------------------- engine
  const getBytes = async (name) => {
    const url = 'translate/' + name;
    try { const r = await fetch(url); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } catch {}
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer';
      x.onload = () => (x.status === 200 || x.status === 0) && x.response && x.response.byteLength ? res(new Uint8Array(x.response)) : rej(new Error('missing ' + name));
      x.onerror = () => rej(new Error('missing ' + name)); x.send();
    });
  };
  const S = { worker: null, ready: null, seq: 0, pending: new Map(), cache: new Map() };
  const call = (name, ...args) => new Promise((resolve, reject) => {
    const id = ++S.seq;
    S.pending.set(id, { resolve, reject });
    S.worker.postMessage({ id, name, args });
  });
  function start() {
    if (S.ready) return S.ready;
    S.ready = (async () => {
      const [src, wasm, model, lex, vocab] = await Promise.all(FILES.map(getBytes));
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      S.worker = new Worker(url);
      S.worker.onmessage = (e) => {
        const { id, result, error } = e.data || {};
        const p = S.pending.get(id); if (!p) return;
        S.pending.delete(id);
        error !== undefined ? p.reject(new Error(error && error.message || 'translation failed')) : p.resolve(result);
      };
      S.worker.onerror = (e) => { S.pending.forEach((p) => p.reject(new Error(e.message || 'worker error'))); S.pending.clear(); };
      await call('initialize', { cacheSize: 0, useNativeIntGemm: false, wasm: wasm.buffer });
      await call('loadTranslationModel', { from: 'en', to: 'ar' }, { model: model.buffer, shortlist: lex.buffer, vocabs: [vocab.buffer] });
    })();
    S.ready.catch(() => { S.ready = null; if (S.worker) { S.worker.terminate(); S.worker = null; } });
    return S.ready;
  }
  // PDF text comes in lines: join them back into sentences ("inter-\nnational" → "international")
  const clean = (s) => s.replace(/­/g, '').replace(/(\w)-\s*\n\s*(\w)/g, '$1$2').replace(/[ \t]*\n[ \t]*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  async function translate(text) {
    text = clean(text);
    if (S.cache.has(text)) return S.cache.get(text);
    await start();
    const [r] = await call('translate', { models: [{ from: 'en', to: 'ar' }], texts: [{ text, html: false, qualityScores: false }] });
    const out = r.target.text;
    S.cache.set(text, out); if (S.cache.size > 200) S.cache.delete(S.cache.keys().next().value);
    return out;
  }

  // ---------------------------------------------------------------- pop-up
  let pop = null, chip = null, seq = 0, lastText = '', dismissed = '';
  const auto = () => settings().pdfTranslateAuto !== false;
  const topLimit = () => { const tb = document.getElementById('titlebar'); return tb ? tb.getBoundingClientRect().bottom : 0; };
  function hide() { if (pop) pop.remove(); if (chip) chip.remove(); pop = chip = null; seq++; }
  function place(el, rect) {
    document.body.appendChild(el);
    const w = el.offsetWidth, h = el.offsetHeight, vw = innerWidth, vh = innerHeight;
    const x = Math.min(Math.max(8, rect.left + rect.width / 2 - w / 2), vw - w - 8);
    // never over the title bar: it is a window-drag area where clicks do not reach the page
    const minY = topLimit() + 6;
    let y = rect.bottom + 10;
    if (y + h > vh - 8) y = rect.top - h - 10;
    y = Math.max(minY, Math.min(y, vh - h - 8));
    el.style.left = x + 'px'; el.style.top = y + 'px';
  }
  function showChip(text, rect) {
    hide();
    chip = document.createElement('button');
    chip.className = 'tr-chip'; chip.type = 'button';
    chip.innerHTML = `<span class="tr-glyph">ع</span>${esc(L('Translate', 'ترجمة'))}`;
    chip.title = L('Translate the selection into Arabic', 'ترجمة النص المحدد إلى العربية');
    chip.addEventListener('mousedown', (e) => e.preventDefault());   // keep the selection
    chip.onclick = () => showPop(text, rect);
    place(chip, rect);
  }
  async function showPop(text, rect) {
    hide();
    const my = ++seq;
    const src = clean(text);
    pop = document.createElement('div');
    pop.className = 'tr-pop'; pop.setAttribute('role', 'dialog');
    pop.innerHTML = `
      <div class="tr-head"><span class="tr-dir">English → العربية</span><span class="tr-off">${esc(L('Offline', 'دون إنترنت'))}</span><button class="tr-x" type="button" title="${esc(L('Close', 'إغلاق'))}">✕</button></div>
      <div class="tr-src" dir="ltr">${esc(src.slice(0, 400))}${src.length > 400 ? '…' : ''}</div>
      <div class="tr-out" dir="rtl" lang="ar"><span class="tr-wait">${esc(S.worker ? L('Translating…', 'جارٍ الترجمة…') : L('Loading the translator…', 'جارٍ تحميل المترجم…'))}</span></div>
      <div class="tr-foot">
        <label class="tr-auto"><input type="checkbox" ${auto() ? 'checked' : ''}> ${esc(L('Translate when I select text', 'الترجمة عند تحديد النص'))}</label>
        <button class="tr-copy btn" type="button" disabled>${esc(L('Copy', 'نسخ'))}</button>
      </div>`;
    pop.addEventListener('mousedown', (e) => { if (!e.target.closest('input,.tr-out')) e.preventDefault(); });
    const x = $('.tr-x', pop);
    x.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); dismissed = lastText; hide(); });
    x.onclick = () => { dismissed = lastText; hide(); };
    // drag by the header
    $('.tr-head', pop).addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('.tr-x')) return;
      e.preventDefault();
      const el = pop, r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, minY = topLimit();
      el.classList.add('dragging');
      const mv = (m) => {
        el.style.left = Math.min(Math.max(0, m.clientX - dx), innerWidth - r.width) + 'px';
        el.style.top = Math.min(Math.max(minY, m.clientY - dy), innerHeight - 40) + 'px';
      };
      const up = () => { el.classList.remove('dragging'); removeEventListener('mousemove', mv, true); removeEventListener('mouseup', up, true); };
      addEventListener('mousemove', mv, true); addEventListener('mouseup', up, true);
    });
    $('.tr-auto input', pop).onchange = (e) => { settings().pdfTranslateAuto = e.target.checked; saveSettings(); };
    place(pop, rect);
    try {
      const out = await translate(text);
      if (my !== seq || !pop) return;
      $('.tr-out', pop).textContent = out;
      const c = $('.tr-copy', pop); c.disabled = false;
      c.onclick = async () => {
        await copyText(out);
        c.textContent = L('Copied', 'تم النسخ'); setTimeout(() => { if (c.isConnected) c.textContent = L('Copy', 'نسخ'); }, 1200);
      };
      if (!pop.classList.contains('moved')) place(pop, rect);   // re-fit now that the text is in
    } catch (err) {
      if (my !== seq || !pop) return;
      console.error('translate:', err);
      $('.tr-out', pop).innerHTML = `<span class="tr-err">${esc(L('The translator could not start. The translation files may be missing from this copy of Noon.', 'تعذّر تشغيل المترجم. قد تكون ملفات الترجمة غير موجودة في هذه النسخة من نون.'))}</span>`;
    }
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return; } catch {}
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }

  // ---------------------------------------------------------------- selection watching
  const hasLatin = (s) => /[A-Za-z]{2,}/.test(s);
  function selRect(range) {
    const rects = [...range.getClientRects()].filter((r) => r.width && r.height);
    if (!rects.length) return null;
    const first = rects[0], last = rects[rects.length - 1], left = Math.min(first.left, last.left);
    return { left, width: Math.abs(last.right - left), top: first.top, bottom: last.bottom };
  }
  function check() {
    const tool = window.PdfView && PdfView.tool;
    if (tool && tool !== 'select' && tool !== 'hand') return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const c = range.commonAncestorContainer, node = c.nodeType === 1 ? c : c.parentElement;
    if (!node || !(node.closest('.textLayer') || (node.closest('#pages') && node.querySelector('.textLayer')))) return;
    const text = sel.toString();
    if (!text.trim() || !hasLatin(text) || text.length > 5000) return;
    const rect = selRect(range); if (!rect) return;
    if (text === dismissed || (text === lastText && (pop || chip))) return;
    lastText = text;
    auto() ? showPop(text, rect) : showChip(text, rect);
  }
  document.addEventListener('mouseup', (e) => {
    if (e.button !== 0 || (pop && pop.contains(e.target)) || (chip && chip.contains(e.target))) return;
    setTimeout(check, 10);
  });
  document.addEventListener('mousedown', (e) => {
    if (e.button === 2 || (pop && pop.contains(e.target)) || (chip && chip.contains(e.target)) || e.target.closest('.menu')) return;
    lastText = ''; dismissed = ''; hide();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (pop || chip)) { dismissed = lastText; hide(); } });
  document.addEventListener('scroll', () => { if (chip) hide(); }, true);

  // ---------------------------------------------------------------- right-click menu on the pages
  let saved = null;   // a right-click must not drop the selection it is meant to act on
  const inPages = (t) => { const p = document.getElementById('pages'); return p && p.contains(t) && !t.closest('input, textarea, [contenteditable="true"]'); };
  document.addEventListener('mousedown', (e) => {
    if (e.button !== 2 || !inPages(e.target)) return;
    const sel = window.getSelection();
    saved = sel && !sel.isCollapsed && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    e.preventDefault();
  }, true);
  document.addEventListener('contextmenu', (e) => {
    if (!inPages(e.target) || !window.FW || !FW.openMenu) return;
    e.preventDefault();
    const sel = window.getSelection();
    if (saved && sel.isCollapsed) { sel.removeAllRanges(); sel.addRange(saved); }
    saved = null;
    const text = sel && !sel.isCollapsed ? sel.toString() : '';
    const range = text && sel.rangeCount ? sel.getRangeAt(0) : null;
    const page = e.target.closest('.pg');
    const layer = (page && page.querySelector('.textLayer')) || e.target.closest('.textLayer');
    const items = [
      { label: L('Copy', 'نسخ'), icon: 'copy', key: 'Ctrl+C', disabled: !text, action: () => copyText(text) },
      { label: L('Translate to Arabic', 'ترجمة إلى العربية'), iconHTML: '<span class="tr-glyph sm">ع</span>', disabled: !text || !hasLatin(text),
        action: () => { lastText = text; dismissed = ''; showPop(text, (range && selRect(range)) || { left: e.clientX - 10, width: 20, top: e.clientY, bottom: e.clientY + 4 }); } },
      { sep: true },
      { label: L('Select All on This Page', 'تحديد كل نص الصفحة'), disabled: !layer || !layer.textContent.trim(),
        action: () => { const r = document.createRange(); r.selectNodeContents(layer); sel.removeAllRanges(); sel.addRange(r); } },
      { label: L('Find…', 'بحث…'), icon: 'find', key: 'Ctrl+F',
        action: () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', ctrlKey: true, bubbles: true })) },
      { sep: true },
      { label: L('Translate when I select text', 'الترجمة عند تحديد النص'), checked: auto(),
        action: () => { settings().pdfTranslateAuto = !auto(); saveSettings(); } },
    ];
    hide();
    FW.openMenu(null, items, { at: { x: e.clientX, y: e.clientY }, className: 'tr-menu' });
  });

  window.NoonTranslate = { translate, start, show: (text) => showPop(text, { left: innerWidth / 2 - 150, width: 300, top: 120, bottom: 140 }) };
})();
