module.exports = async ({ js, shot, wait }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  await js(`FW.editor.focus(); FW.setContent('<p>Printer test page — صفحة اختبار الطابعة</p>'); 0`);
  log('printers', await js(`host.printers()`));
  await js(`FW.openBackstage('print')`); await wait(900);
  await js(`document.querySelector('#ps-printer-slot .ps-drop').click()`); await wait(300);
  await shot('50-printer-menu');
  await js(`FW.closeMenus(); 0`);
  await js(`FW.printState.printer = 'Office_Laser'; FW.printState.copies = 1; 0`);
  log('print', await js(`(async () => { await FW.print(); return document.querySelector('#sb-msg').textContent; })()`));
  await wait(2500);
};
