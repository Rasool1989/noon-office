// Floating picture: drag it with the mouse, text re-wraps; PDF export keeps the wrapping
const path = require('path'), fs = require('fs');
module.exports = async ({ js, shot, wait, out, win }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  win.setSize(1366, 900); await wait(300);
  await js(`(() => { const t = 'Text flows beside the picture and moves when the picture is dragged to a new place on the page. '; FW.editor.innerHTML = Array.from({ length: 8 }, () => '<p>' + t.repeat(4) + '</p>').join('');
    const c = document.createElement('canvas'); c.width = 200; c.height = 140; const g = c.getContext('2d'); g.fillStyle = '#e8862a'; g.fillRect(0, 0, 200, 140);
    const img = document.createElement('img'); img.src = c.toDataURL(); img.width = 200; img.height = 140; FW.editor.children[2].prepend(img); FW.afterChange(); FW.setZoom(1); FW.selectImage(img); FW.setWrap('square'); })(); 0`);
  await wait(900);
  const g0 = await js(`(() => { const tb = FW.textboxes()[0]; const r = tb.getBoundingClientRect(); return { x: +tb.dataset.x, y: +tb.dataset.y, cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), css: document.getElementById('wrap-style').textContent }; })()`);
  win.webContents.sendInputEvent({ type: 'mouseDown', x: g0.cx, y: g0.cy, button: 'left', clickCount: 1 }); await wait(100);
  for (let i = 1; i <= 10; i++) { win.webContents.sendInputEvent({ type: 'mouseMove', x: g0.cx + i * 30, y: g0.cy + i * 12, button: 'left' }); await wait(30); }
  win.webContents.sendInputEvent({ type: 'mouseUp', x: g0.cx + 300, y: g0.cy + 120, button: 'left', clickCount: 1 }); await wait(800);
  const g1 = await js(`(() => { const tb = FW.textboxes()[0]; return { x: +tb.dataset.x, y: +tb.dataset.y, css: document.getElementById('wrap-style').textContent }; })()`);
  log('dragged', { dx: g1.x - g0.x, dy: g1.y - g0.y, rewrapped: g1.css !== g0.css && g1.css.length > 0 });
  await shot('20-dragged');
  const pdf = path.join(out, 'wrap.pdf');
  log('pdf', await js(`FW.writeAs(${JSON.stringify(pdf)}, 'pdf').then(r => r.size, e => 'ERR ' + e.message)`));
  log('pdfExists', fs.existsSync(pdf) && fs.statSync(pdf).size);
};
