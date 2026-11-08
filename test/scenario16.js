// Noon Slides on the desktop: open .pptx and .ppt (via LibreOffice), save .pptx and .ppt, PDF export
const fs = require('fs'); const path = require('path');
module.exports = async ({ js, shot, wait, out }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  const D = process.env.FILES;
  log('kind', await js(`host.appKind()`));
  await js(`Suite.openPath(${JSON.stringify(path.join(D, 'test.pptx'))}).then(() => 0)`); await wait(1500);
  log('pptx', await js(`({ n: Editor.pres.slides.length, t: Pres.textOf(Editor.pres.slides[0].objs[0].html) })`));
  await shot('s16-pptx');
  for (const [f, fmt] of [['out.pptx', 'pptx'], ['out.ppt', 'ppt']]) {
    const target = path.join(out, f);
    log('save-' + fmt, await js(`Suite.writeTo(${JSON.stringify(target)}, '${fmt}').then(r => r)`));
    log('exists-' + fmt, fs.existsSync(target) ? fs.readFileSync(target).slice(0, 4).toString('hex') : null);
  }
  const pdf = path.join(out, 'out.pdf');
  log('pdf', await js(`Suite.exportPDF(${JSON.stringify(pdf)})`)); await wait(1000);
  log('pdfExists', fs.existsSync(pdf) ? fs.statSync(pdf).size : null);
  await js(`Suite.openPath(${JSON.stringify(path.join(D, 'test.ppt'))}).then(() => 0)`); await wait(5000);
  log('ppt', await js(`({ n: Editor.pres.slides.length, s: Editor.pres.slides.map(s => s.objs.length), fmt: Suite.doc.format })`));
  await shot('s16-ppt');
};
