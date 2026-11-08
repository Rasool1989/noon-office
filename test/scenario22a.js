// Noon Sheets › Data tab: loads, ribbon looks right in English and Arabic at several widths
module.exports = async ({ js, shot, wait, win }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  await wait(1500);
  await js(`FW.setLanguage('en'); 0`);
  await js(`Array.from(document.querySelectorAll('#tabstrip .tab')).find(x => x.dataset.tab === 'data').click(); 0`);
  for (const w of [1600, 1366, 1100]) {
    win.setSize(w, 700); await wait(600);
    log('w' + w, await js(`(() => { const p = document.querySelector('.panel[data-panel=data]'); return { cls: p.className, sw: p.scrollWidth, cw: p.clientWidth }; })()`));
    await shot('data-en-' + w);
  }
  await js(`FW.setLanguage('ar'); 0`); await wait(500);
  for (const w of [1600, 1366, 1100]) {
    win.setSize(w, 700); await wait(600);
    log('ar' + w, await js(`(() => { const p = document.querySelector('.panel[data-panel=data]'); return { cls: p.className, sw: p.scrollWidth, cw: p.clientWidth }; })()`));
    await shot('data-ar-' + w);
  }
  await js(`FW.setLanguage('en'); 0`);
};
