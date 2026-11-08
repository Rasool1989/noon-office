// Vertical ruler: drawn beside the cursor's page, follows scrolling, top margin drag
module.exports = async ({ js, shot, wait, win }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  win.setSize(1366, 820); await wait(300);
  await js(`FW.editor.innerHTML = Array.from({ length: 40 }, (_, i) => '<p>Paragraph ' + (i + 1) + ' — some text to fill the pages so there is more than one page to scroll through.</p>').join(''); FW.afterChange(); FW.setZoom(0.8); 0`); await wait(800);
  log('shown', await js(`[getComputedStyle(document.getElementById('vruler-wrap')).display, document.getElementById('vruler-wrap').offsetWidth, !!FW.vrulerGeom]`));
  await shot('vr-1-page1');
  // caret on page 2
  await js(`(() => { const p = FW.editor.children[34]; FW.placeCaret ? FW.placeCaret(p, 0) : null; const r = document.createRange(); r.setStart(p.firstChild, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); p.scrollIntoView({ block: 'center' }); })(); 0`); await wait(500);
  log('page2', await js(`[document.getElementById('sb-page').dataset.page, Math.round(FW.vrulerGeom.y0), Math.round(FW.vrulerGeom.mt)]`));
  await shot('vr-2-page2');
  // drag the top margin down by 48 screen px (= 0.625in at 80%)
  const g = await js(`(() => { const r = document.getElementById('vruler').getBoundingClientRect(); return { x: Math.round(r.left + 8), y: Math.round(r.top + FW.vrulerGeom.mt), m: FW.page.margins.top }; })()`);
  win.webContents.sendInputEvent({ type: 'mouseMove', x: g.x, y: g.y });
  await wait(100);
  log('cursor', await js(`document.getElementById('vruler').style.cursor`));
  win.webContents.sendInputEvent({ type: 'mouseDown', x: g.x, y: g.y, button: 'left', clickCount: 1 }); await wait(50);
  for (let i = 1; i <= 6; i++) { win.webContents.sendInputEvent({ type: 'mouseMove', x: g.x, y: g.y + i * 8, button: 'left' }); await wait(40); }
  win.webContents.sendInputEvent({ type: 'mouseUp', x: g.x, y: g.y + 48, button: 'left', clickCount: 1 }); await wait(500);
  log('marginTop', [g.m, await js(`FW.page.margins.top`)]);
  await shot('vr-3-dragged');
  await js(`FW.switchLanguage('ar')`); await wait(500); await shot('vr-4-ar');
  await js(`FW.toggleRuler(false)`); await wait(200);
  log('hidden', await js(`getComputedStyle(document.getElementById('vruler-wrap')).display`));
  await js(`FW.toggleRuler(true); FW.switchLanguage('en')`);
};
