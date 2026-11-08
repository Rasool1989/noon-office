// Options dialog in the desktop app: language list, AutoRecover folder, settings saved to disk, backup copy, units
const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  await js(`setTimeout(() => FW.optionsDialog('language')); 0`); await wait(600); await shot('80-options-language');
  log('langs', await js(`Array.from(document.querySelectorAll('#op-langs input')).map(i => i.value + ':' + i.checked)`));
  await js(`document.querySelector('.opt-nav [data-op=save]').click(); 0`); await wait(200); await shot('81-options-save');
  log('recoverDir', await js(`(document.querySelector('.opt-page input[readonly]') || {}).value || null`));
  await js(`document.querySelector('.opt-nav [data-op=advanced]').click(); 0`); await wait(200);
  await js(`{ const u = document.querySelector('[data-k=units]'); u.value = 'mm'; u.dispatchEvent(new Event('change')); const bk = document.querySelector('[data-k=backup]'); bk.checked = true; bk.dispatchEvent(new Event('change')); } 0`);
  await js(`document.querySelector('.dlg .btn.default').click(); 0`); await wait(500);
  log('saved', await js(`host.getSettings().then(s => ({ units: s.units, backup: s.backup, qat: s.qatList }))`));
  // backup copy on save
  const f = path.join(out, 'backup-test.docx');
  await js(`FW.writeAs(${JSON.stringify(f)}, 'docx').then(() => 0)`); await js(`FW.writeAs(${JSON.stringify(f)}, 'docx').then(() => 0)`);
  log('backupExists', fs.existsSync(path.join(out, 'Backup of backup-test.wbk')));
  await js(`FW.activateTab('layout'); 0`); await wait(300); await shot('82-mm-ruler');
  log('spin', await js(`document.querySelector('#ind-left').value`));
  await js(`setTimeout(() => FW.optionsDialog('advanced')); 0`); await wait(400);
  await js(`{ const u = document.querySelector('[data-k=units]'); u.value = 'in'; u.dispatchEvent(new Event('change')); const bk = document.querySelector('[data-k=backup]'); bk.checked = false; bk.dispatchEvent(new Event('change')); document.querySelector('.dlg .btn.default').click(); } 0`); await wait(300);
};
