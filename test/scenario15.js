// Noon Sheets on the desktop: open .xlsx and .xls (converted by LibreOffice), save .xlsx, .csv and .xls, recent files per app
const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  const D = process.env.FILES;
  log('kind', await js(`host.appKind()`));
  await js(`Suite.openPath(${JSON.stringify(path.join(D, 'test.xlsx'))}).then(() => 0)`); await wait(1500);
  log('xlsx', await js(`(() => { const b = Grid.book; return { name: Suite.doc.name, sheets: b.sheets.map(s => s.name), rtl: b.sheets[0].rtl, d6: b.value(0,5,3), charts: b.sheets[0].charts.length }; })()`));
  await shot('s15-xlsx');
  for (const [f, fmt] of [['out.xlsx', 'xlsx'], ['out.csv', 'csv'], ['out.xls', 'xls']]) {
    const target = path.join(out, f);
    await js(`setTimeout(() => { const d = document.querySelector('.dlg .btn.default'); if (d) d.click(); }, 800); 0`);
    log('save-' + fmt, await js(`Suite.writeTo(${JSON.stringify(target)}, '${fmt}').then(r => r)`));
    log('exists-' + fmt, fs.existsSync(target) ? fs.readFileSync(target).slice(0, 4).toString('hex') : null);
  }
  // .xls opens through LibreOffice with full formatting
  await js(`Suite.openPath(${JSON.stringify(path.join(D, 'test.xls'))}).then(() => 0)`); await wait(4000);
  log('recent', await js(`host.recentList()`));
  log('newWindow', await js(`host.newWindow('', 'slides').then(() => 1)`));
};
