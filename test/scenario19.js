// Wrap Text for pictures: right-click menu, every wrapping style, text beside Square pictures, Layout dialog, .docx round trip
const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out, win }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  win.setSize(1366, 900); await wait(300);
  const lang = process.env.WLANG || 'en';
  await js(`FW.settings.spellcheck = false; FW.settings.arSpell = false; FW.switchLanguage('${lang}'); 0`); await wait(400);
  await js(`(() => {
    const ar = ${lang === 'ar'};
    const en = 'Noon Writer lets text flow around pictures the way Word does. This sentence repeats so that every paragraph is long enough to show the wrapping clearly on the page. ';
    const arT = 'يلتف النص حول الصورة كما في برنامج وورد تماماً، وتتكرر هذه الجملة حتى تصبح الفقرة طويلة بما يكفي لإظهار الالتفاف بوضوح على الصفحة. ';
    const P = (t) => '<p' + (ar ? ' dir="rtl"' : '') + '>' + t.repeat(3) + '</p>';
    FW.editor.innerHTML = Array.from({ length: 9 }, () => P(ar ? arT : en)).join('');
    const c = document.createElement('canvas'); c.width = 240; c.height = 160; const g = c.getContext('2d');
    g.fillStyle = '#cfe6f7'; g.fillRect(0, 0, 240, 160); g.fillStyle = '#3e9b3e'; g.beginPath(); g.moveTo(0, 160); g.lineTo(80, 70); g.lineTo(130, 120); g.lineTo(170, 90); g.lineTo(240, 160); g.fill();
    g.fillStyle = '#f2b52b'; g.beginPath(); g.arc(185, 45, 22, 0, 7); g.fill(); g.strokeStyle = '#2b6cc4'; g.lineWidth = 4; g.strokeRect(2, 2, 236, 156);
    const img = document.createElement('img'); img.src = c.toDataURL('image/png'); img.width = 240; img.height = 160; img.id = 'tpic';
    const p = FW.editor.children[1]; p.insertBefore(img, p.firstChild);
    FW.afterChange(); FW.setZoom(0.8);
  })(); 0`); await wait(800);
  // right-click the picture
  await js(`(() => { const img = document.getElementById('tpic'); FW.selectImage(img); const r = img.getBoundingClientRect(); img.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: r.left + 40, clientY: r.top + 40 })); window.__ctx = { x: Math.round(r.left + 40), y: Math.round(r.top + 40) }; })(); 0`);
  const at = await js(`window.__ctx`);
  win.webContents.send('editor:context-menu', { x: at.x, y: at.y, misspelledWord: '', suggestions: [], isEditable: true, hasSelection: true });
  await wait(500);
  log('menu', await js(`Array.from(document.querySelectorAll('#menu-layer .mi')).map(m => m.textContent.trim()).filter(Boolean)`));
  await js(`(() => { const mi = Array.from(document.querySelectorAll('#menu-layer .mi')).find(m => /Wrap|التفاف/.test(m.textContent)); mi.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })); mi.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); })(); 0`);
  await wait(600);
  log('submenu', await js(`Array.from(document.querySelectorAll('#menu-layer .menu')).slice(1).map(m => Array.from(m.querySelectorAll('.mi')).map(x => (x.classList.contains('checked') ? '[x] ' : '') + x.textContent.trim()))`));
  await shot(lang + '-1-context-menu');
  // choose Square from the submenu
  await js(`(() => { const sub = Array.from(document.querySelectorAll('#menu-layer .menu')).slice(-1)[0]; const mi = Array.from(sub.querySelectorAll('.mi')).find(x => /Square|مربع/.test(x.textContent)); mi.click(); })(); 0`);
  await wait(900);
  const state = () => js(`(() => { const tb = FW.textboxes()[0]; const p = FW.editor.querySelector('p:nth-of-type(2)'); return { boxes: FW.textboxes().length, wrap: tb && tb.dataset.wrap, pic: tb && tb.dataset.pic, inlineImgs: FW.editor.querySelectorAll(':scope > p img').length, floats: (document.getElementById('wrap-style') || {}).textContent ? document.getElementById('wrap-style').textContent.split('\\n').length : 0, pages: FW.pageCount }; })()`);
  log('square', await state());
  // a line beside the picture is shorter than a full line
  log('besideLines', await js(`(() => { const tb = FW.textboxes()[0]; const tr = tb.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(FW.editor); const rects = Array.from(rg.getClientRects()).filter(r => r.width > 30); const beside = rects.filter(r => r.top > tr.top + 4 && r.bottom < tr.bottom - 4 && (r.left >= tr.right - 2 || r.right <= tr.left + 2)); return { beside: beside.length, overlapping: rects.filter(r => r.top > tr.top + 4 && r.bottom < tr.bottom - 4 && r.left < tr.right - 4 && r.right > tr.left + 4).length }; })()`));
  await js(`FW.selectTextbox(null)`); await wait(200); await shot(lang + '-2-square-left');
  // move it to the other side of the page: the text moves to the free side
  await js(`(() => { const tb = FW.textboxes()[0]; tb.dataset.x = String(Math.round(FW.page.width - FW.page.margins.right - tb.offsetWidth)); tb.dataset.y = String(+tb.dataset.y + 140); FW.afterChange(); })(); 0`); await wait(800);
  log('besideRight', await js(`(() => { const tb = FW.textboxes()[0]; const tr = tb.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(FW.editor); const rects = Array.from(rg.getClientRects()).filter(r => r.width > 30); return rects.filter(r => r.top > tr.top + 4 && r.bottom < tr.bottom - 4 && r.left < tr.right - 4 && r.right > tr.left + 4).length; })()`));
  await shot(lang + '-3-square-right');
  for (const m of ['tight', 'through', 'topbottom', 'behind', 'front']) {
    await js(`FW.selectTextbox(FW.textboxes()[0], 'frame'); FW.setWrap('${m}')`); await wait(600);
    log(m, await state());
    if (m === 'topbottom' || m === 'behind') { await js(`FW.selectTextbox(null)`); await wait(200); await shot(lang + '-4-' + m); }
  }
  // Layout dialog
  setTimeout(() => {}, 0);
  js(`FW.selectTextbox(FW.textboxes()[0], 'frame'); FW.layoutDialog()`); await wait(700);
  await shot(lang + '-5-layout-dialog');
  await js(`(() => { const d = document.querySelector('.dlg'); d.querySelector('.ly-mode[data-mode=square]').click(); d.querySelector('input[name=ly-side][value=largest]').checked = true; d.querySelector('.btn.default').click(); })(); 0`); await wait(800);
  log('afterDialog', await js(`(() => { const tb = FW.textboxes()[0]; return [tb.dataset.wrap, tb.dataset.side, tb.dataset.dist]; })()`));
  // save and open again
  const target = path.join(out, 'wrap.docx');
  log('save', await js(`FW.writeAs(${JSON.stringify(target)}, 'docx').then(r => r.size, e => 'ERR ' + e.message)`));
  await js(`FW.openPath(${JSON.stringify(target)}).then(() => 0)`); await wait(2500);
  log('reopened', await js(`FW.textboxes().map(t => [t.dataset.wrap, t.dataset.pic, t.dataset.side, t.dataset.dist])`));
  log('reopenFloats', await js(`((document.getElementById('wrap-style') || {}).textContent || '').length > 0`));
  await js(`FW.setZoom(0.8)`); await wait(500); await shot(lang + '-6-reopened');
  // back to In Line with Text
  await js(`FW.selectTextbox(FW.textboxes()[0], 'frame'); FW.setWrap('inline')`); await wait(800);
  log('inline', await state());
};
