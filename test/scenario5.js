const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out, win }) => {
  const wc = win.webContents;
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  const key = async (keyCode, modifiers = []) => { wc.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); wc.sendInputEvent({ type: 'char', keyCode, modifiers }); wc.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); await wait(40); };
  const mouse = async (type, x, y) => { wc.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 }); await wait(30); };
  await js(`window.onerror = (m, s, l) => { (window.__errs = window.__errs || []).push(m + ' @' + l); }; 0`);
  await js(`FW.editor.focus()`);
  // --- English content + Arabic paragraph
  await wc.insertText('Annual Report'); await js(`FW.applyStyle('Heading1')`); await key('Return');
  await wc.insertText('This is an English paragraph with a page border around the page.'); await key('Return');
  await wc.insertText('هذه فقرة عربية مكتوبة من اليمين إلى اليسار، وفيها رقم 2026 وكلمة English في الوسط.'); await key('Return');
  log('autoDir', await js(`[...FW.editor.querySelectorAll('p')].map(p => p.getAttribute('dir'))`));
  await js(`FW.list('ol', 'arabic-indic')`); await wc.insertText('البند الأول'); await key('Return'); await wc.insertText('البند الثاني'); await key('Return'); await key('Return');
  log('listDir', await js(`(() => { const o = FW.editor.querySelector('ol'); return [o && o.getAttribute('dir'), o && getComputedStyle(o).listStyleType]; })()`));
  // --- page border via dialog state (art + lines)
  await js(`setTimeout(() => FW.bordersDialog('page'))`); await wait(400);
  await js(`document.querySelector('[data-p=page] .bd-set[data-set=shadow]').click(); document.querySelector('[data-p=page] [data-style=thickThinSmallGap]').click(); const w = document.querySelector('[data-p=page] .bd-width'); w.value = '3'; w.onchange();`);
  await wait(200); await shot('40-borders-dialog');
  await js(`document.querySelector('.dlg .btn.default').click()`); await wait(400);
  log('pageBorder', await js(`FW.page.pageBorder`));
  // --- text box: insert, then drag it with the mouse
  await js(`FW.placeCaret(FW.lastBlock(), 0); FW.insertTextbox('simple')`); await wait(500);
  await wc.insertText('Text box content — مربع نص');
  await wait(200);
  const before = await js(`(() => { const tb = FW.textboxes()[0]; const r = tb.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, dx: +tb.dataset.x, dy: +tb.dataset.y }; })()`);
  log('tbBefore', before);
  await mouse('mouseDown', before.x + 3, before.y + before.h / 2);
  for (let i = 1; i <= 10; i++) await mouse('mouseMove', before.x + 3 - i * 15, before.y + before.h / 2 + i * 20);
  await mouse('mouseUp', before.x + 3 - 150, before.y + before.h / 2 + 200);
  await wait(300);
  log('tbAfterMove', await js(`(() => { const tb = FW.textboxes()[0]; return { page: tb.dataset.page, x: +tb.dataset.x, y: +tb.dataset.y, sel: !!FW.selTB, mode: FW.tbMode, tabVisible: !document.querySelector('.tab[data-tab=tbformat]').hidden }; })()`));
  // resize from the south-east handle
  const h = await js(`(() => { const r = document.querySelector('.tbh[data-h=se]').getBoundingClientRect(); return { x: r.left + 4, y: r.top + 4 }; })()`);
  await mouse('mouseDown', h.x, h.y); for (let i = 1; i <= 5; i++) await mouse('mouseMove', h.x + i * 10, h.y + i * 8); await mouse('mouseUp', h.x + 50, h.y + 40);
  await wait(200);
  log('tbAfterResize', await js(`(() => { const tb = FW.textboxes()[0]; return [tb.style.width, tb.style.height]; })()`));
  await js(`FW.tbFill('FDE9D9'); FW.tbWrap('topbottom'); document.querySelector('.tab[data-tab=tbformat]').click()`);
  await wait(400); await shot('41-textbox-format');
  // --- DOCX round trip
  const b64 = await js(`FW.toDocx().then(u8 => { let s=''; for (let i=0;i<u8.length;i++) s+=String.fromCharCode(u8[i]); return btoa(s); })`);
  fs.writeFileSync(path.join(out, 'arabic-tb.docx'), Buffer.from(b64, 'base64'));
  const re = await js(`(async () => { const bin = atob(${JSON.stringify(b64)}); const u8 = new Uint8Array(bin.length); for (let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i); const r = await FW.readDocumentBuffer('x.docx', u8); FW.setContent(r.html, r.page, r.props); await new Promise(r => setTimeout(r, 300)); const tb = FW.textboxes()[0]; return { rtlParas: FW.editor.querySelectorAll('p[dir=rtl]').length, ol: (FW.editor.querySelector('ol') || {}).outerHTML?.slice(0, 120), border: r.page.pageBorder && r.page.pageBorder.sides.top, setting: r.page.pageBorder && r.page.pageBorder.setting, tb: tb && { page: tb.dataset.page, x: tb.dataset.x, y: tb.dataset.y, w: tb.style.width, wrap: tb.dataset.wrap, bg: tb.style.backgroundColor, text: tb.innerText.trim() } }; })()`);
  log('roundtrip', re);
  await wait(300); await shot('42-roundtrip');
  // --- Arabic UI
  await js(`FW.switchLanguage('ar')`); await wait(500); await shot('43-arabic-ui');
  await js(`document.querySelector('.tab[data-tab=insert]').click(); document.querySelector('[data-menu=textboxMenu]').click()`); await wait(300); await shot('44-arabic-insert-menu');
  await js(`FW.closeMenus(); setTimeout(() => FW.bordersDialog('page'))`); await wait(400); await shot('45-arabic-borders');
  await js(`document.querySelector('.dlg-x').click(); FW.openBackstage('print')`); await wait(700); await shot('46-arabic-print');
  await js(`FW.closeBackstage(); FW.switchLanguage('en'); FW.openBackstage('print')`); await wait(700); await shot('47-print-en');
  await js(`FW.closeBackstage()`);
  // find with Arabic diacritics ignored
  log('findArabic', await js(`FW.findAll('عَرَبِيَّة', {}).matches.length + FW.findAll('مكتوبه', {}).matches.length`));
  log('errors', await js(`window.__errs || []`));
};
