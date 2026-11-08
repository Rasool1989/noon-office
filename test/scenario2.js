module.exports = async ({ js, wait, win }) => {
  const wc = win.webContents;
  const key = async (keyCode) => { wc.sendInputEvent({ type: 'keyDown', keyCode }); wc.sendInputEvent({ type: 'char', keyCode }); wc.sendInputEvent({ type: 'keyUp', keyCode }); await wait(40); };
  await js(`FW.editor.focus()`);
  await js(`FW.list('ol')`); await wc.insertText('one'); await key('Return'); await wc.insertText('two'); await key('Return'); await key('Return');
  await wait(100);
  console.log('A', await js(`FW.editor.innerHTML`));
  console.log('blk', await js(`(FW.currentBlock()||{}).outerHTML`));
  await js(`FW.applyStyle('Heading2')`); await wc.insertText('Data table');
  await wait(100);
  console.log('B', await js(`FW.editor.innerHTML`));
};
