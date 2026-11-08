const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out, win }) => {
  const wc = win.webContents;
  const key = async (keyCode, modifiers = []) => { wc.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); wc.sendInputEvent({ type: 'char', keyCode, modifiers }); wc.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); await wait(30); };
  const type = async (t) => { await wc.insertText(t); await wait(30); };
  const enter = () => key('Return');
  const report = {};
  await shot('01-start');
  await js(`FW.editor.focus()`);
  await js(`FW.applyStyle('Title')`); await type('Quarterly Project Report'); await enter();
  await js(`FW.applyStyle('Subtitle')`); await type('Prepared with Noon Writer'); await enter();
  report.afterTitle = await js(`FW.styleOfBlock(FW.currentBlock())`);
  await js(`FW.applyStyle('Heading1')`); await type('Introduction'); await enter();
  report.afterHeadingStyle = await js(`FW.styleOfBlock(FW.currentBlock())`);
  await type('This document was typed into the editor by the automated smoke test. ');
  await js(`FW.toggleInline('bold')`); await type('Bold words'); await js(`FW.toggleInline('bold')`);
  await type(' and ');
  await js(`FW.toggleInline('italic')`); await type('italic words'); await js(`FW.toggleInline('italic')`);
  await type(' and ');
  await js(`FW.setColor('C00000')`); await type('red text'); await js(`FW.setColor('000000')`);
  await type(' and a link https://example.com '); await enter();
  await js(`FW.list('ul')`); await type('First bullet'); await enter(); await type('Second bullet'); await key('Tab'); await enter(); await type('Third bullet'); await enter(); await enter();
  await js(`FW.list('ol')`); await type('Numbered one'); await enter(); await type('Numbered two'); await enter(); await enter();
  await js(`FW.applyStyle('Heading2')`); await type('Data table'); await enter();
  await js(`FW.insertTable(3, 3)`);
  await type('Item'); await key('Tab'); await type('Qty'); await key('Tab'); await type('Price'); await key('Tab'); await type('Apples'); await key('Tab'); await type('3'); await key('Tab'); await type('$1.20');
  // image
  await js(`(() => { const c = document.createElement('canvas'); c.width = 240; c.height = 120; const x = c.getContext('2d'); const g = x.createLinearGradient(0,0,240,0); g.addColorStop(0,'#4F81BD'); g.addColorStop(1,'#9BBB59'); x.fillStyle = g; x.fillRect(0,0,240,120); x.fillStyle='#fff'; x.font='bold 28px sans-serif'; x.fillText('Chart', 70, 70); const last = FW.editor.lastElementChild; FW.placeCaret(last, 0, true); FW.insertImage(c.toDataURL('image/png')); })()`);
  await wait(400);
  await js(`FW.placeCaret(FW.editor.lastElementChild, 0, true)`);
  await enter();
  for (let i = 0; i < 14; i++) { await type(`Paragraph ${i + 1}. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.`); await enter(); }
  await js(`FW.pageBreak()`);
  await js(`FW.applyStyle('Heading1')`); await type('After the page break'); await enter();
  await type('Mispelled wrod here.');
  await js(`FW.setPageNumbers('footer','center','xofy'); FW.page.header = {text:'Noon Writer smoke test', align:'right'}; FW.applyPageSetup();`);
  await wait(500);
  report.pages = await js(`FW.pageCount`);
  report.html = await js(`FW.editor.innerHTML.length`);
  await js(`FW.workspace.scrollTop = 0`);
  await shot('02-document-top');
  await js(`FW.workspace.scrollTop = 1000`);
  await shot('03-document-pagebreak');
  // select some text and open the font colour menu
  await js(`FW.workspace.scrollTop = 0; (() => { const h = FW.editor.querySelector('h1'); const r = document.createRange(); r.selectNodeContents(h); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
  await js(`document.querySelector('[data-menu=fontColorMenu]').click()`);
  await shot('04-font-color-menu');
  await js(`FW.closeMenus(); document.querySelector('.tab[data-tab=insert]').click()`);
  await js(`document.querySelector('[data-menu=tableMenu]').click()`);
  await shot('05-insert-table-menu');
  await js(`FW.closeMenus(); document.querySelector('.tab[data-tab=layout]').click()`);
  await js(`document.querySelector('[data-menu=marginsMenu]').click()`);
  await shot('06-margins-menu');
  await js(`FW.closeMenus(); document.querySelector('.tab[data-tab=view]').click(); FW.toggleNav(true)`);
  await shot('07-view-nav');
  await js(`FW.toggleNav(false); document.querySelector('.tab[data-tab=home]').click(); setTimeout(() => FW.fontDialog())`);
  await wait(300); await shot('08-font-dialog');
  await js(`document.querySelector('.dlg-x').click(); setTimeout(() => FW.findDialog('replace'))`);
  await wait(300); await shot('09-replace-dialog');
  await js(`document.querySelector('.dlg-x').click()`);

  // ---- DOCX round trip
  const b64 = await js(`FW.toDocx().then(u8 => { let s=''; for (let i=0;i<u8.length;i++) s+=String.fromCharCode(u8[i]); return btoa(s); })`);
  fs.writeFileSync(path.join(out, 'roundtrip.docx'), Buffer.from(b64, 'base64'));
  report.docxBytes = Buffer.from(b64, 'base64').length;
  const reread = await js(`(async () => { const bin = atob(${JSON.stringify(b64)}); const u8 = new Uint8Array(bin.length); for (let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i); const r = await FW.readDocumentBuffer('x.docx', u8); FW.setContent(r.html, r.page, r.props); return { len: r.html.length, page: r.page, h1: FW.editor.querySelectorAll('h1').length, lists: FW.editor.querySelectorAll('ul,ol').length, tables: FW.editor.querySelectorAll('table').length, imgs: FW.editor.querySelectorAll('img').length, links: FW.editor.querySelectorAll('a[href]').length, breaks: FW.editor.querySelectorAll('hr.fw-pagebreak').length, title: !!FW.editor.querySelector('.Title'), pages: FW.pageCount }; })()`);
  report.reread = reread;
  await wait(500);
  await js(`FW.workspace.scrollTop = 0`);
  await shot('10-after-docx-roundtrip');
  // ---- PDF
  const pdfPath = path.join(out, 'export.pdf');
  report.pdf = await js(`FW.exportPDF(${JSON.stringify(pdfPath)})`);
  // ---- backstage
  await js(`FW.openBackstage('info')`); await shot('11-backstage-info');
  await js(`FW.showBackstagePage('new')`); await shot('12-backstage-new');
  await js(`FW.showBackstagePage('print')`); await wait(600); await shot('13-backstage-print');
  await js(`FW.closeBackstage()`);
  // ---- html & txt
  report.htmlLen = await js(`FW.toHTML().length`);
  fs.writeFileSync(path.join(out, 'export.html'), await js(`FW.toHTML()`));
  fs.writeFileSync(path.join(out, 'export.txt'), await js(`FW.toText()`));
  // undo test
  report.undoCount = await js(`FW.history.undo.length`);
  report.misspelled = await js(`host.isMisspelled('wrod')`);
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
};
