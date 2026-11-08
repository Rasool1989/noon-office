const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out }) => {
  const S = process.env.DOCFILE || require('path').join(__dirname, 'files', 'sample.docx');
  await js(`FW.openPath(${JSON.stringify(S)})`);
  await wait(800);
  await shot('20-foreign-docx');
  console.log('FOREIGN', await js(`FW.editor.innerHTML.slice(0, 3000)`));
  // comments + watermark round trip
  await js(`(() => { const p = FW.editor.querySelector('p'); const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()`);
  await js(`setTimeout(() => FW.newComment())`); await wait(300);
  await js(`document.querySelector('#cm-t').value = 'Please double-check this paragraph.'; document.querySelector('.dlg .btn.default').click()`);
  await wait(300);
  await js(`FW.setWatermark('DRAFT')`);
  await wait(300);
  await shot('21-comment-watermark');
  const b64 = await js(`FW.toDocx().then(u8 => { let s=''; for (let i=0;i<u8.length;i++) s+=String.fromCharCode(u8[i]); return btoa(s); })`);
  fs.writeFileSync(path.join(out, 'comment.docx'), Buffer.from(b64, 'base64'));
  const re = await js(`(async () => { const bin = atob(${JSON.stringify(b64)}); const u8 = new Uint8Array(bin.length); for (let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i); const r = await FW.readDocumentBuffer('x.docx', u8); FW.setContent(r.html, r.page, r.props); return { comments: FW.editor.querySelectorAll('.fw-comment').length, wm: r.page.watermark, text: (FW.editor.querySelector('.fw-comment')||{}).dataset?.text }; })()`);
  console.log('RE', JSON.stringify(re));
  await wait(300);
  await shot('22-reloaded');
};
