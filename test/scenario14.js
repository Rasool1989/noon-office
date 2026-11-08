// .doc on the desktop: converted with Word / LibreOffice (full fidelity), and Save As .doc
const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  const S = process.env.DOCFILE;
  await js(`FW.openPath(${JSON.stringify(S)}).then(() => 0)`); await wait(2500);
  await js(`(() => { const d = document.querySelector('.dlg .btn.default'); if (d) d.click(); })(); 0`);
  log('opened', await js(`({ format: FW.doc.format, pages: FW.pageCount, header: !!(FW.page.header && FW.page.header.html), textboxes: FW.textboxes().length, imgs: document.querySelectorAll('#sheets img').length, border: FW.page.pageBorder && FW.page.pageBorder.sides.top.style })`));
  await js(`FW.setZoom(0.6); 0`); await wait(400); await shot('95-doc-open');
  const target = path.join(out, 'saved-as.doc');
  log('saveDoc', await js(`FW.writeAs(${JSON.stringify(target)}, 'doc').then(r => r.size, e => 'ERR ' + e.message)`));
  log('docExists', fs.existsSync(target) && fs.readFileSync(target).slice(0, 4).toString('hex'));
};
