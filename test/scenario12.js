// Numeral option: Hindi digits are drawn with the embedded digit font in the desktop app
module.exports = async ({ js, shot, wait }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  await js(`FW.setContent('<p dir="rtl">العدد 2026 والصفحة 15</p><p>Page 15 of 2026</p>'); FW.settings.numerals = 'context'; FW.applyOptions(); 0`);
  await wait(800);
  log('fontLoaded', await js(`document.fonts.load("16px 'FW Hindi Digits'", '1').then(f => f.length)`));
  log('numShape', await js(`host.systemNumerals ? host.systemNumerals() : 'n/a'`));
  await shot('90-numerals-context');
  await js(`FW.settings.numerals = 'arabic'; FW.applyOptions(); 0`);
};
