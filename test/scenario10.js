const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  const S = process.env.DOCX;
  await js(`FW.openPath(${JSON.stringify(S)}).then(() => 0)`); await wait(1500);
  log('page', await js(`({ hd: FW.page.headerDist, eff: FW.effMargins(), hasHtml: !!FW.page.header.html, footer: FW.page.footer, pn: FW.page.pageNumbers, border: FW.page.pageBorder && FW.page.pageBorder.sides.top, pages: FW.pageCount })`));
  await js(`FW.workspace.scrollTop = 0; 0`); await shot('70-header');
  const b64 = await js(`FW.toDocx().then(u8 => { let s=''; for (let i=0;i<u8.length;i++) s+=String.fromCharCode(u8[i]); return btoa(s); })`);
  fs.writeFileSync(path.join(out, 'resaved.docx'), Buffer.from(b64, 'base64'));
  await js(`setTimeout(() => FW.headerFooterDialog('header')); 0`); await wait(500); await shot('71-header-editor');
};
