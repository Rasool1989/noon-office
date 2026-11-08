// Headless smoke test: node_modules/.bin/electron test/smoke.js <outdir>
const { app, BrowserWindow } = require('electron');
const fs = require('fs'); const path = require('path');
const out = process.argv[process.argv.length - 1];
fs.mkdirSync(out, { recursive: true });
require('../main.js');
const wait = (ms) => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  await wait(2500);
  const win = BrowserWindow.getAllWindows()[0];
  win.setSize(1366, 900);
  const wc = win.webContents;
  const logs = [];
  wc.on('console-message', (_e, level, msg, line, src) => logs.push(`[${level}] ${msg} (${src}:${line})`));
  const js = (code) => wc.executeJavaScript(code);
  const shot = async (name) => { await wait(400); const img = await wc.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), img.toPNG()); };
  try {
    const scenario = require(process.env.SCEN || './scenario.js');
    await scenario({ js, shot, wait, out, win });
  } catch (e) { logs.push('SCENARIO ERROR: ' + e.stack); }
  fs.writeFileSync(path.join(out, 'console.log'), logs.join('\n'));
  win.forceClose = true;
  app.exit(0);
});
