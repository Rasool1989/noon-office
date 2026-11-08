// Help page trademark line, Third-party notices dialog, renamed margin preset (Writer or suite app via NOON_APP)
module.exports = async ({ js, shot, wait }) => {
  const suite = await js(`typeof Suite !== 'undefined'`);
  const open = suite ? `Suite.openBackstage('help')` : `FW.openBackstage('help')`;
  const close = suite ? `Suite.closeBackstage()` : `FW.closeBackstage()`;
  const tag = process.env.NOON_APP || 'writer';
  await js(open); await wait(500);
  console.log('legal:', await js(`(document.querySelector('.bs-legal')||{}).innerText`));
  await shot(tag + '-1-help');
  await js(`document.querySelector('[data-notices]').click()`); await wait(400);
  console.log('rows:', await js(`document.querySelectorAll('.noon-notices tbody tr').length`), 'pre:', await js(`document.querySelector('.dlg pre').textContent.length`));
  await shot(tag + '-2-notices');
  await js(`document.querySelector('.dlg details').open = true`); await wait(200); await shot(tag + '-3-full');
  await js(`document.querySelector('.dlg .btn.default').click()`); await wait(200);
  if (!suite) {
    console.log('presets:', await js(`FW.MARGIN_PRESETS.map(p=>p.name).join('|')`));
    await js(close + `; FW.switchLanguage('ar')`); await wait(600);
    await js(open); await wait(500); await shot(tag + '-4-help-ar');
    await js(`document.querySelector('[data-notices]').click()`); await wait(400); await shot(tag + '-5-notices-ar');
    await js(`document.querySelector('.dlg .btn.default').click()`);
    console.log('preset ar:', await js(`FW.t('Wide Sides')`));
    await js(close + `; FW.switchLanguage('en')`);
  } else {
    await js(close);
  }
};
