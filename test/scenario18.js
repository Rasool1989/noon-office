// New Noon header and card ribbon: special states (collapsed ribbon + peek, QAT below, table tab, reading mode, Customize Ribbon)
module.exports = async ({ js, shot, wait, win }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  win.setSize(1366, 820); await wait(300);
  log('ui', await js(`[document.body.classList.contains('ui-noon'), !!document.querySelector('#titlebar > #tabstrip'), document.querySelectorAll('.tb-end .mini-btn').length, Math.round(document.getElementById('titlebar').getBoundingClientRect().height), Math.round(document.getElementById('ribbon').getBoundingClientRect().top)]`));
  await js(`FW.editor.focus(); FW.insertTable(3, 3)`); await wait(400);
  log('tableTab', await js(`!document.querySelector('.tab[data-tab="tabletools"]').hidden`));
  await js(`document.querySelector('.tab[data-tab="tabletools"]').click()`); await wait(300); await shot('18-1-table-tab');
  await js(`document.querySelector('.tab[data-tab="home"]').click(); FW.toggleRibbon()`); await wait(300);
  log('collapsed', await js(`[document.body.classList.contains('ribbon-collapsed'), getComputedStyle(document.getElementById('ribbon')).display]`));
  await js(`document.querySelector('.tab[data-tab="insert"]').click()`); await wait(300);
  log('peek', await js(`[document.body.classList.contains('ribbon-peek'), Math.round(document.getElementById('ribbon').getBoundingClientRect().top)]`));
  await shot('18-2-peek');
  await js(`document.body.classList.remove('ribbon-peek'); FW.toggleRibbon(); FW.settings.qatBelow = true; FW.applyQat()`); await wait(300);
  log('qatBelow', await js(`[!!document.querySelector('#qat-below #qat'), !!document.querySelector('#titlebar #qat')]`));
  await shot('18-3-qat-below');
  await js(`FW.settings.qatBelow = false; FW.applyQat()`); await wait(200);
  log('qatBack', await js(`[!!document.querySelector('#titlebar #qat'), getComputedStyle(document.getElementById('qat')).order]`));
  await js(`FW.fullScreenReading(true)`); await wait(500);
  log('fullscreen', await js(`getComputedStyle(document.getElementById('titlebar')).display`));
  await js(`FW.fullScreenReading(false)`); await wait(500);
  log('fullscreenOff', await js(`getComputedStyle(document.getElementById('titlebar')).display`));
  setTimeout(() => {}, 0);
  js(`FW.optionsDialog('ribbon')`); await wait(900); await shot('18-4-customize');
  await js(`document.querySelector('.dlg .dlg-x').click()`); await wait(300);
  await js(`document.querySelector('.tb-end .mini-btn[data-cmd="help"]').click()`); await wait(600);
  log('helpOpens', await js(`!document.getElementById('backstage').hidden`));
  await shot('18-5-help');
};
