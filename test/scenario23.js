// Noon Sheets › Data tab, part 2: validation, advanced filter, consolidate, what-if, outline, subtotal, links
const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  await wait(1500);
  await js(`FW.setLanguage('en'); window.dl = () => Array.from(document.querySelectorAll('#modal-layer .dlg')).pop(); window.ok = (v='ok') => dl().finish(v);
    window.B = () => Grid.book; window.S = () => Grid.book.sheet;
    window.put = (a1, v) => { const g = Calc.parseRef(a1); Grid.book.change('t', () => Grid.book.input(Grid.book.sheet, g.r1, g.c1, String(v))); };
    window.val = (a1) => { const g = Calc.parseRef(a1); return Grid.book.value(Grid.book.active, g.r1, g.c1); };
    window.sel = (a) => { const g = Calc.parseRef(a); Grid.select(g.r1, g.c1, g.r2, g.c2); };
    SheetsApp.change('rtl', () => { Grid.book.sheet.rtl = false; }); Grid.loadSheetView(); 0`);
  // ---------- data validation
  await js(`sel('B2:B6'); SheetsData.cmds.dataValidation(); 0`); await wait(500);
  await js(`var d = dl(); d.querySelector('#dv-type').value = 'whole'; d.querySelector('#dv-type').dispatchEvent(new Event('change')); d.querySelector('#dv-f1').value = '1'; d.querySelector('#dv-f2').value = '10';
    d.querySelector('[data-t=in]').click(); d.querySelector('#dv-in-t').value = 'Quantity'; d.querySelector('#dv-in-m').value = 'A whole number from 1 to 10';
    d.querySelector('[data-t=err]').click(); d.querySelector('#dv-er-s').value = 'warning'; d.querySelector('#dv-er-s').dispatchEvent(new Event('change')); d.querySelector('#dv-er-m').value = 'Out of range'; d.querySelector('[data-t=set]').click(); 0`);
  await shot('s23-dv-dialog');
  await js(`ok(); 0`); await wait(300);
  log('dvRule', await js(`S().validations`));
  log('dvCheck', await js(`[5, 11, 2.5, 'x'].map(v => SheetsData.u.isValid(S().validations[0], 1, 1, v))`));
  await js(`sel('B3'); Grid.drawNow(); 0`); await wait(200);
  await shot('s23-dv-tip');
  log('tip', await js(`document.querySelector('.dv-tip').hidden ? null : document.querySelector('.dv-tip').textContent`));
  // typing a bad value shows the warning; Yes keeps it
  await js(`Grid.startEdit('42', 'edit'); Grid.commitEdit(null); 0`); await wait(400);
  log('dvAlert', await js(`({ title: dl().querySelector('.dlg-title').textContent, body: dl().querySelector('.dlg-body').textContent, btns: Array.from(dl().querySelectorAll('.dlg-foot .btn')).map(b => b.textContent) })`));
  await shot('s23-dv-alert');
  await js(`ok('yes'); 0`); await wait(300);
  log('kept', await js(`val('B3')`));
  await js(`put('B4', 7); put('B5', 0); SheetsData.cmds.circleInvalid(); 0`); await wait(200);
  log('circles', await js(`Grid.circles.map(p => Calc.cellName(p.r, p.c))`));
  await shot('s23-circles');
  await js(`SheetsData.cmds.clearCircles(); 0`);
  // list with custom formula and date rules survive saving
  await js(`sel('C2'); SheetsApp.change('dv', () => { S().validations.push({ g: Calc.parseRef('C2'), type: 'list', source: '"نعم,لا"', blank: true, drop: true }, { g: Calc.parseRef('D2'), type: 'date', op: 'greaterThan', source: '46023', blank: true, drop: true, err: { show: true, style: 'stop', title: '', text: '' } }, { g: Calc.parseRef('E2'), type: 'custom', source: 'LEN(E2)<=3', blank: true }); }); 0`);
  log('dvCustom', await js(`[SheetsData.u.isValid(S().validations[3], 1, 4, 'abcd'), SheetsData.u.isValid(S().validations[3], 1, 4, 'ab'), SheetsData.u.isValid(S().validations[2], 1, 3, 46000), SheetsData.u.isValid(S().validations[1], 1, 2, 'لا')]`));
  // ---------- advanced filter
  await js(`[['A10','Region'],['B10','Item'],['C10','Qty'],['A11','North'],['B11','Pen'],['C11',5],['A12','South'],['B12','Pen'],['C12',12],['A13','North'],['B13','Book'],['C13',20],['A14','South'],['B14','Bag'],['C14',3],['A15','North'],['B15','Pen'],['C15',5],
    ['F10','Region'],['G10','Qty'],['F11','North'],['G11','>4']].forEach(([a, v]) => put(a, v)); 0`);
  await js(`sel('A11'); SheetsData.cmds.advancedFilter(); 0`); await wait(400);
  await js(`dl().querySelector('#af-list').value = '$A$10:$C$15'; dl().querySelector('#af-crit').value = '$F$10:$G$11'; ok(); 0`); await wait(400);
  log('afHidden', await js(`[...S().hiddenR].sort((a,b)=>a-b)`));
  await shot('s23-advfilter');
  await js(`SheetsData.cmds.clearFilter(); 0`); await wait(200);
  log('afCleared', await js(`[...S().hiddenR]`));
  await js(`SheetsData.cmds.advancedFilter(); 0`); await wait(400);
  await js(`var d = dl(); d.querySelector('input[name=af-a][value=copy]').checked = true; d.querySelector('input[name=af-a][value=copy]').dispatchEvent(new Event('change')); d.querySelector('#af-list').value = '$A$10:$C$15'; d.querySelector('#af-crit').value = ''; d.querySelector('#af-copy').value = '$I$10'; d.querySelector('#af-uni').checked = true; ok(); 0`); await wait(400);
  log('afCopy', await js(`[10,11,12,13,14,15].map(r => [val('I' + r), val('J' + r), val('K' + r)])`));
  log('crit', await js(`(() => { const T = SheetsData.u.critTest; return [T('>4')(5), T('>4')(3), T('Pe')('Pen'), T('=Pe')('Pen'), T('<>North')('South'), T('B*k')('Book'), T('=')(''), T(5)(5)]; })()`));
  // ---------- consolidate from two sheets with labels
  await js(`SheetsApp.addSheet(); 0`); await wait(300);
  await js(`[['A1','Item'],['B1','Jan'],['A2','Pen'],['B2',10],['A3','Book'],['B3',5]].forEach(([a,v]) => put(a, v)); SheetsApp.addSheet(); 0`); await wait(300);
  await js(`[['A1','Item'],['B1','Jan'],['C1','Feb'],['A2','Book'],['B2',1],['C2',2],['A3','Bag'],['B3',4],['C3',6]].forEach(([a,v]) => put(a, v)); SheetsApp.addSheet(); sel('A1'); 0`); await wait(300);
  log('sheets', await js(`B().sheets.map(s => s.name)`));
  await js(`SheetsData.cmds.consolidate(); 0`); await wait(400);
  await js(`var d = dl(); const n = B().sheets.map(s => s.name); for (const r of [Calc.quoteSheet(n[1]) + '!$A$1:$B$3', Calc.quoteSheet(n[2]) + '!$A$1:$C$3']) { d.querySelector('#co-ref').value = r; d.querySelector('#co-add').click(); } d.querySelector('#co-top').checked = true; d.querySelector('#co-left').checked = true; 0`);
  await shot('s23-consolidate');
  await js(`ok(); 0`); await wait(300);
  log('consol', await js(`[0,1,2,3].map(r => [0,1,2].map(c => B().value(B().active, r, c)))`));
  // ---------- goal seek, data table, scenarios on a fresh sheet
  await js(`SheetsApp.addSheet(); put('A1', 10); put('B1', '=A1*A1+A1'); put('A3', '=A1*2'); 0`); await wait(200);
  await js(`sel('B1'); SheetsData.cmds.goalSeek(); 0`); await wait(400);
  await js(`dl().querySelector('#gs-to').value = '110'; dl().querySelector('#gs-by').value = '$A$1'; ok(); 0`); await wait(800);
  log('goalDlg', await js(`dl().querySelector('.dlg-body').textContent`));
  await js(`ok(); 0`); await wait(200);
  log('goal', await js(`[val('A1'), val('B1')]`));
  await js(`['D2','D3','D4','D5'].forEach((a, i) => put(a, i + 1)); put('E1', '=B1'); put('F1', '=A3'); sel('D1:F5'); SheetsData.cmds.dataTable(); 0`); await wait(400);
  await js(`dl().querySelector('#dt-col').value = '$A$1'; ok(); 0`); await wait(400);
  log('table1', await js(`[2,3,4,5].map(r => [val('E' + r), val('F' + r)])`));
  log('tableF', await js(`S().get(1, 4).f`));
  await js(`['H2','H3'].forEach((a, i) => put(a, i + 2)); ['I1','J1'].forEach((a, i) => put(a, (i + 1) * 10)); put('L1', 5); put('L2', '=A1*L1'); put('H1', '=L2'); sel('H1:J3'); SheetsData.cmds.dataTable(); 0`); await wait(400);
  await js(`dl().querySelector('#dt-row').value = '$L$1'; dl().querySelector('#dt-col').value = '$A$1'; ok(); 0`); await wait(400);
  log('table2', await js(`[2,3].map(r => [val('I' + r), val('J' + r)])`));
  await js(`SheetsApp.change('sc', () => { S().scenarios.push({ name: 'Low', comment: '', cells: [{ ref: '$A$1', val: '2' }] }, { name: 'High', comment: '', cells: [{ ref: '$A$1', val: '20' }] }); }); SheetsData.u.showScenario(S().scenarios[1]); 0`); await wait(200);
  log('scenShow', await js(`[val('A1'), val('B1')]`));
  await js(`sel('B1'); SheetsData.u.scenarioSummary(); 0`); await wait(400);
  await js(`ok(); 0`); await wait(600);
  log('summary', await js(`({ name: S().name, rows: [2,3,4,5,6].map(r => [1,2,3,4].map(c => B().value(B().active, r, c))) })`));
  await shot('s23-scenario-summary');
  // ---------- subtotal and outline
  await js(`SheetsApp.addSheet(); [['A1','Region'],['B1','Item'],['C1','Sales'],['A2','North'],['B2','Pen'],['C2',5],['A3','North'],['B3','Book'],['C3',7],['A4','South'],['B4','Pen'],['C4',3],['A5','South'],['B5','Bag'],['C5',4],['A6','West'],['B6','Pen'],['C6',9]].forEach(([a,v]) => put(a, v)); sel('A2'); SheetsData.cmds.subtotal(); 0`); await wait(400);
  await shot('s23-subtotal-dialog');
  await js(`ok(); 0`); await wait(400);
  log('subtotal', await js(`[1,2,3,4,5,6,7,8,9,10,11].map(r => [B().value(B().active, r - 1, 0), B().value(B().active, r - 1, 2), S().get(r - 1, 2) && S().get(r - 1, 2).f, S().outlineR.get(r - 1) || 0])`));
  await shot('s23-subtotal');
  await js(`Grid.onOutline({ axis: 'row', level: 2 }); 0`); await wait(300);
  log('level2', await js(`[...S().hiddenR].sort((a,b)=>a-b)`));
  await shot('s23-level2');
  await js(`const r = Model.outlineInfo(S()).rows.runs.find(x => x.L === 2); Grid.onOutline({ axis: 'row', run: r, collapsed: true }); 0`); await wait(200);
  log('expandOne', await js(`[...S().hiddenR].sort((a,b)=>a-b)`));
  log('hitTest', await js(`(() => { const R = document.getElementById('grid-area').getBoundingClientRect(); const h = Grid.hit(R.left + 8, R.top + 30); return h.area; })()`));
  // group columns, then save and reopen
  await js(`Grid.select(0, 1, 1048575, 2); SheetsData.cmds.group(); 0`); await wait(300);
  log('colOutline', await js(`[...S().outlineC]`));
  await shot('s23-cols');
  // ---------- text to columns, fixed width and delimited
  await js(`SheetsApp.addSheet(); put('A1', 'Ali;Baghdad;30'); put('A2', 'Sara;;25'); sel('A1:A2'); SheetsData.cmds.textToColumns(); 0`); await wait(500);
  log('ttcGuess', await js(`({ semi: dl().querySelector('[data-d=semi]').checked })`));
  await js(`ok(); 0`); await wait(400);
  log('ttc', await js(`[1,2].map(r => [val('A' + r), val('B' + r), val('C' + r)])`));
  // ---------- links to another workbook
  const other = path.join(out, 'Prices.xlsx');
  await js(`(async () => { const b = Model.Book.blank(1); b.sheets[0].name = 'Rates'; b.input(b.sheets[0], 0, 0, '1450'); b.input(b.sheets[0], 1, 0, '=A1*2'); const data = await SheetIO.writeXLSX(b); await host.writeFile(${JSON.stringify(other)}, data); return 1; })()`);
  await js(`put('E1', '=[Prices.xlsx]Rates!A1+1'); put('E2', '=SUM([Prices.xlsx]Rates!A1:A2)'); 0`);
  log('linkBefore', await js(`[val('E1'), SheetsData.u.linkList().map(l => l.name)]`));
  await js(`SheetsData.u.loadLink({ name: 'Prices.xlsx', path: ${JSON.stringify(other)} }).then(() => 0)`); await wait(300);
  log('linkAfter', await js(`[val('E1'), val('E2')]`));
  await js(`SheetsData.cmds.editLinks(); 0`); await wait(400);
  await shot('s23-links');
  await js(`ok('close'); 0`);
  // ---------- save everything and read it back
  const x = path.join(out, 'tools.xlsx');
  log('save', await js(`Suite.writeTo(${JSON.stringify(x)}, 'xlsx').then(() => 1)`));
  const JSZip = require(path.join(__dirname, '..', 'renderer', 'vendor', 'jszip.min.js'));
  const z = await JSZip.loadAsync(fs.readFileSync(x));
  log('parts', Object.keys(z.files).filter(n => /external|custom|sheet\d/.test(n)));
  const all = await Promise.all(Object.keys(z.files).filter(n => /worksheets\/sheet\d+\.xml$/.test(n)).map(n => z.file(n).async('string')));
  const grab = (re) => all.map(s => (s.match(re) || []).slice(0, 3)).flat();
  log('xml-dv', grab(/<dataValidation [^>]*>/g));
  log('xml-outline', grab(/<row r="\d+"[^>]*outlineLevel[^>]*>/g).slice(0, 4).concat(grab(/<col [^>]*outlineLevel[^>]*>/g)).concat(grab(/<sheetFormatPr[^>]*outline[^>]*>/g)));
  log('xml-dt', grab(/<f t="dataTable"[^>]*>/g));
  log('xml-scen', grab(/<scenarios>.*?<\/scenarios>/g));
  log('xml-ext', [grab(/<f>[^<]*\[1\][^<]*<\/f>/g), (await z.file('xl/externalLinks/externalLink1.xml').async('string')).slice(0, 400), await z.file('xl/externalLinks/_rels/externalLink1.xml.rels').async('string')]);
  log('reopen', await js(`host.readFile(${JSON.stringify(x)}).then(f => SheetIO.readXLSX(f.data)).then(b => { const f = (n) => b.sheets.find(s => s.name === n); const out = {}; b.sheets.forEach((s, i) => { if (s.validations.length) out.dv = s.validations.map(v => [v.type, v.op, v.source, v.f2, v.inMsg && v.inMsg.title, v.err && v.err.style]); if (s.dataTables.length) out.dt = [s.dataTables, b.value(i, 2, 4), b.value(i, 2, 9)]; if (s.scenarios.length) out.sc = s.scenarios.map(x => x.name); if (s.outlineR.size) out.ol = [[...s.outlineR].slice(0, 5), [...s.outlineC], [...s.hiddenR]]; if (s.cells.get(Model.key(0,4)) && s.cells.get(Model.key(0,4)).f) out.link = [s.get(0, 4).f, b.value(i, 0, 4), b.value(i, 1, 4)]; }); out.ext = b.externals.map(x => [x.name, x.path.slice(-12), x.cached]); return out; })`));
};
