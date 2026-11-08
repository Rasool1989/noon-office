// Noon Sheets › Data tab, part 1: getting external data, connections, refresh
const fs = require('fs'); const path = require('path'); const http = require('http');
module.exports = async ({ js, shot, wait, out }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  const FX = process.env.FX;
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(fs.readFileSync(path.join(FX, 'page.html'))); }).listen(0);
  const port = srv.address().port;
  await wait(1500);
  await js(`FW.setLanguage('en'); window.dl = () => Array.from(document.querySelectorAll('#modal-layer .dlg')).pop(); window.ok = (v='ok') => dl().finish(v); window.cells = (si, r1, r2, c1, c2) => { const b = Grid.book; const o = []; for (let r = r1; r <= r2; r++) { const row = []; for (let c = c1; c <= c2; c++) row.push(b.value(si, r, c)); o.push(row); } return o; }; 0`);
  // ---- From Text: wizard guesses comma, Arabic text, thousands, date as DMY
  const csv = path.join(out, 'sales.csv'); fs.copyFileSync(path.join(FX, 'sales.csv'), csv);
  await js(`SheetsData.u.fromText(${JSON.stringify(csv)}); 0`); await wait(900);
  log('wiz', await js(`(() => { const d = dl(); return { title: d.querySelector('.dlg-title').textContent, mode: d.querySelector('input[name=tw-m]:checked').value, comma: d.querySelector('[data-d=comma]').checked, cols: d.querySelectorAll('.tw-tab th').length, rows: d.querySelectorAll('.tw-tab tbody tr').length }; })()`));
  // date column (5th) as DMY
  await js(`dl().querySelectorAll('.tw-tab th')[4].click(); dl().querySelector('#tw-dord').value='dmy'; dl().querySelector('#tw-dord').dispatchEvent(new Event('change')); 0`);
  await shot('s22-text-wizard');
  await js(`ok(); 0`); await wait(800);
  log('text', await js(`cells(0, 0, 5, 0, 4)`));
  log('textFmt', await js(`Grid.book.sheets[0].get(1,4).s`));
  log('conns', await js(`Grid.book.connections.map(c => ({ n: c.name, t: c.type, r: c.ranges }))`));
  // the file changes; Refresh All brings the new rows
  fs.appendFileSync(csv, 'الموصل,قلم,3,250,10/01/2026\n');
  await js(`SheetsData.cmds.refreshAll(); 0`); await wait(1200);
  log('refreshed', await js(`cells(0, 6, 6, 0, 4)`));
  // ---- Windows-1256 file
  await js(`SheetsData.u.fromText(${JSON.stringify(path.join(FX, 'sales1256.csv'))}); 0`); await wait(900);
  log('1256', await js(`dl().querySelector('.tw-tab tbody td').textContent`));
  await js(`dl().querySelector('input[name=tw-w][value=new]').checked = true; ok(); 0`); await wait(800);
  log('1256sheet', await js(`({ sheets: Grid.book.sheets.map(s => s.name), a2: Grid.book.value(Grid.book.active, 1, 0) })`));
  // ---- fixed width
  await js(`SheetsData.u.fromText(${JSON.stringify(path.join(FX, 'fixed.txt'))}); 0`); await wait(900);
  log('fixed', await js(`({ mode: dl().querySelector('input[name=tw-m]:checked').value, breaks: dl().querySelector('#tw-breaks').value })`));
  await shot('s22-fixed');
  await js(`dl().querySelector('input[name=tw-w][value=new]').checked = true; ok(); 0`); await wait(800);
  log('fixedData', await js(`cells(Grid.book.active, 0, 3, 0, 2)`));
  // ---- Access
  await js(`SheetsData.u.fromAccess(${JSON.stringify(path.join(FX, 'test.mdb'))}); 0`); await wait(1500);
  log('tables', await js(`Array.from(dl().querySelectorAll('[data-i]')).map(x => x.textContent)`));
  await shot('s22-access-tables');
  await js(`ok(); 0`); await wait(500);
  await js(`dl().querySelector('input[name=iw][value=new]').checked = true; ok(); 0`); await wait(1200);
  log('access', await js(`cells(Grid.book.active, 0, 2, 0, 8)`));
  log('accessFmt', await js(`({ g: Grid.book.sheets[Grid.book.active].get(1, 6).s, h: Grid.book.sheets[Grid.book.active].get(0, 0).s })`));
  await shot('s22-access');
  await js(`SheetsData.u.fromAccess(${JSON.stringify(path.join(FX, 'ASampleDatabase.accdb'))}); 0`); await wait(2000);
  log('accdb', await js(`Array.from(dl().querySelectorAll('[data-i]')).map(x => x.textContent).slice(0, 6)`));
  await js(`ok('cancel'); 0`);
  // ---- Web
  await js(`SheetsData.u.fromWeb(); 0`); await wait(500);
  await js(`dl().querySelector('#wq-url').value = 'http://127.0.0.1:${port}/'; dl().querySelector('#wq-go').click(); 0`); await wait(1500);
  log('web', await js(`({ msg: dl().querySelector('#wq-msg').textContent, list: Array.from(dl().querySelectorAll('#wq-list [data-i]')).map(x => x.textContent) })`));
  await js(`dl().querySelectorAll('#wq-list [data-i]')[1].click(); 0`); await wait(200);
  await shot('s22-web');
  await js(`ok(); 0`); await wait(500);
  await js(`dl().querySelector('input[name=iw][value=new]').checked = true; ok(); 0`); await wait(1000);
  log('webData', await js(`cells(Grid.book.active, 0, 3, 0, 2)`));
  // ---- JSON and XML
  await js(`SheetsData.u.fromFileKind('json', ${JSON.stringify(path.join(FX, 'people.json'))}); 0`); await wait(800);
  await js(`dl().querySelector('input[name=iw][value=new]').checked = true; ok(); 0`); await wait(800);
  log('json', await js(`cells(Grid.book.active, 0, 2, 0, 4)`));
  await js(`SheetsData.u.fromFileKind('xml', ${JSON.stringify(path.join(FX, 'books.xml'))}); 0`); await wait(800);
  await js(`dl().querySelector('input[name=iw][value=new]').checked = true; ok(); 0`); await wait(800);
  log('xml', await js(`cells(Grid.book.active, 0, 3, 0, 3)`));
  // ---- connections dialog and save/reopen keeps them
  await js(`SheetsData.cmds.connections(); 0`); await wait(600);
  await shot('s22-connections');
  await js(`ok('close'); 0`);
  const x = path.join(out, 'conns.xlsx');
  log('save', await js(`Suite.writeTo(${JSON.stringify(x)}, 'xlsx').then(() => 1)`));
  log('reopened', await js(`host.readFile(${JSON.stringify(x)}).then(f => SheetIO.readXLSX(f.data)).then(b => ({ n: b.connections.length, types: b.connections.map(c => c.type), first: b.connections[0], sheets: b.sheets.map(s => s.name) }))`));
  // Arabic interface: the import wizard and the validation dialog
  await js(`FW.setLanguage('ar'); SheetsData.u.fromText(${JSON.stringify(csv)}); 0`); await wait(900);
  await shot('s22-wizard-ar');
  await js(`ok('cancel'); SheetsData.cmds.dataValidation(); 0`); await wait(500);
  await js(`dl().querySelector('#dv-type').value = 'list'; dl().querySelector('#dv-type').dispatchEvent(new Event('change')); 0`);
  await shot('s22-dv-ar');
  await js(`ok('cancel'); SheetsData.cmds.subtotal(); 0`); await wait(500);
  await shot('s22-subtotal-ar');
  await js(`ok('cancel'); FW.setLanguage('en'); 0`);
  srv.close();
};
