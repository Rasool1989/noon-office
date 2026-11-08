/* Noon interface: puts the tabs in the title bar row and moves the Help / ribbon buttons to its end.
   The look itself is in noon-ui.css (body.ui-noon). */
(function () {
  const tb = document.getElementById('titlebar'), ts = document.getElementById('tabstrip');
  if (!tb || !ts || document.body.classList.contains('ui-noon')) return;
  document.body.classList.add('ui-noon');
  // Linux: the desktop draws the window's title bar and buttons, so no room is kept for them
  if (window.host && host.platform === 'linux') document.documentElement.classList.add('native-frame');
  tb.appendChild(ts);
  const end = document.createElement('div');
  end.className = 'tb-end';
  ts.querySelectorAll(':scope > .mini-btn').forEach((b) => end.appendChild(b));
  tb.appendChild(end);
  // document name as its own left-to-right piece, so "نموذج.docx - Noon Writer" reads cleanly in the Arabic interface
  const dt = document.getElementById('doc-title');
  if (dt) {
    const fix = () => {
      if (dt.querySelector('bdi')) return;
      const m = dt.textContent.match(/^(.*) - (Noon [^-]*)$/);
      if (!m) return;
      const b = document.createElement('bdi'); b.dir = 'ltr'; b.textContent = m[1];
      dt.textContent = ''; dt.append(b, ' - ' + m[2]);
    };
    fix();
    new MutationObserver(fix).observe(dt, { childList: true, characterData: true, subtree: true });
  }
  // keep the selected tab in view when the window is narrow
  new MutationObserver(() => { const a = ts.querySelector('.tab.active'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); })
    .observe(ts, { attributes: true, subtree: true, attributeFilter: ['class'] });
})();
