module.exports = async ({ js, wait }) => {
  const log = (k, v) => console.log('T ' + k + ' = ' + JSON.stringify(v));
  await js(`FW.setContent('<p dir="rtl">before</p><p dir="rtl"><br></p>'); FW.editor.focus(); FW.placeCaret(FW.lastBlock(), 0, true); 0`);
  log('dbg', await js(`(() => { FW.restoreSelection(); const cb = FW.currentBlock(); const w = cb ? FW.isRTL(cb) : 'nocb'; FW.exec('insertUnorderedList'); const l = FW.closest('ul,ol'); return [cb && cb.outerHTML, w, l && l.outerHTML, l && FW.isRTL(l)]; })()`));
  log('src', await js(`FW.list.toString().slice(0, 400)`));
};
