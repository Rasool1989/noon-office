module.exports = async ({ js, shot, wait, win }) => {
  const wc = win.webContents;
  const key = async (keyCode, modifiers = []) => { wc.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); wc.sendInputEvent({ type: 'char', keyCode, modifiers }); wc.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); await wait(60); };
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  await js(`FW.editor.focus()`);
  await wc.insertText('Hello world'); await wait(1700); await wc.insertText(' again');
  await wait(100);
  log('text', await js(`FW.editor.innerText.trim()`));
  await key('z', ['control']); await wait(100);
  log('afterUndo', await js(`FW.editor.innerText.trim()`));
  await key('y', ['control']); await wait(100);
  log('afterRedo', await js(`FW.editor.innerText.trim()`));
  // bold via keyboard then undo
  await js(`(() => { const p = FW.editor.querySelector('p'); const r = document.createRange(); r.setStart(p.firstChild, 0); r.setEnd(p.firstChild, 5); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
  await key('b', ['control']); await wait(100);
  log('bold', await js(`FW.editor.innerHTML`));
  await key('z', ['control']); await wait(100);
  log('boldUndone', await js(`FW.editor.innerHTML`));
  // font size
  await js(`(() => { const p = FW.editor.querySelector('p'); const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
  await js(`FW.setFontSize(20)`); await wait(100);
  log('size20', await js(`FW.editor.innerHTML`));
  await js(`FW.setFontName('Georgia')`); await wait(100);
  log('georgia', await js(`FW.editor.innerHTML`));
  // replace all
  log('replaced', await js(`FW.replaceAll('again', 'AGAIN!', {})`));
  log('afterReplace', await js(`FW.editor.innerText.trim()`));
  // table ops
  await js(`FW.placeCaret(FW.editor.lastElementChild, 0, true)`);
  await js(`FW.insertTable(2, 2)`); await wait(100);
  await js(`FW.tableOp('rowBelow'); FW.tableOp('colRight')`); await wait(100);
  log('tableDims', await js(`(() => { const t = FW.editor.querySelector('table'); return [t.rows.length, t.rows[0].cells.length]; })()`));
  await js(`(() => { const t = FW.editor.querySelector('table'); const r = document.createRange(); r.setStart(t.rows[0].cells[0], 0); r.setEnd(t.rows[0].cells[2], 0); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
  await js(`FW.mergeCells()`); await wait(100);
  log('merged', await js(`(() => { const t = FW.editor.querySelector('table'); return [t.rows[0].cells.length, t.rows[0].cells[0].colSpan]; })()`));
  await js(`FW.placeCaret(FW.editor.querySelector('table').rows[0].cells[0], 0); FW.splitCell()`); await wait(100);
  log('unmerged', await js(`(() => { const t = FW.editor.querySelector('table'); return [t.rows[0].cells.length, t.rows[0].cells[0].colSpan]; })()`));
  // paste sanitising
  log('sanitize', await js(`FW.sanitizeHTML('<div class="x" style="color:red;position:absolute;font-weight:bold" onclick="evil()"><script>alert(1)</script><o:p></o:p>Hi <strong>there</strong><a href="javascript:alert(1)">x</a></div>')`));
  // views
  await js(`FW.setView('web')`); await wait(200); await shot('30-web');
  await js(`FW.setView('draft')`); await wait(200); await shot('31-draft');
  await js(`FW.setView('print'); FW.setZoom(0.5)`); await wait(300); await shot('32-zoom50');
  await js(`FW.setZoom(1)`);
  // many paragraphs: pagination stable while typing at a page end
  await js(`FW.setContent(Array.from({length:80},(_, i)=>'<p>Line '+(i+1)+'</p>').join(''))`); await wait(400);
  log('pages80', await js(`FW.pageCount`));
  log('firstOnPage2', await js(`(() => { const eR = FW.editor.getBoundingClientRect(); const ps = [...FW.editor.querySelectorAll('p')]; const stride = FW.page.height + FW.view.gap; const p = ps.find(p => (p.getBoundingClientRect().top - eR.top) > stride); const cs = getComputedStyle(p); return [p.textContent, Math.round(p.getBoundingClientRect().top - eR.top + parseFloat(cs.paddingTop)) - stride]; })()`));
  // landscape + A4
  await js(`FW.setOrientation(true)`); await wait(300);
  log('landscape', await js(`[FW.page.width, FW.page.height, FW.pageCount]`));
  await js(`FW.setOrientation(false); FW.setPaperSize(8.27, 11.69)`); await wait(300);
  log('a4', await js(`[FW.page.width, FW.page.height, FW.pageCount]`));
  log('errors', await js(`window.__errs || []`));
};
