/* Noon Writer — UI kit: popup menus, modal dialogs, colour palettes */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const layer = $('#menu-layer');
  const icon = (n, s = 16) => (n && Icons.has(n) ? Icons.svg(n, s) : '');
  FW.icon = icon;

  // ======================================================== MENUS
  const stack = []; // open menus [{el, anchor, level}]
  FW.closeMenus = (level = 0) => {
    while (stack.length > level) {
      const m = stack.pop();
      m.el.remove();
      if (m.anchor && m.anchor.classList) m.anchor.classList.remove('menu-open');
      m.onClose && m.onClose();
    }
  };
  FW.menuOpen = () => stack.length > 0;

  function position(el, anchor, at, level) {
    layer.appendChild(el);
    const vw = window.innerWidth, vh = window.innerHeight;
    const r = el.getBoundingClientRect();
    let x, y;
    const rtl = document.documentElement.dir === 'rtl';
    if (at) { x = rtl ? at.x - r.width : at.x; y = at.y; }
    else if (anchor) {
      const a = anchor.getBoundingClientRect();
      if (level > 0) { x = rtl ? a.left - r.width + 2 : a.right - 2; y = a.top - 3; }
      else { x = rtl ? a.right - r.width : a.left; y = a.bottom + 1; }
    }
    if (x < 4) x = level > 0 && anchor ? anchor.getBoundingClientRect().right - 2 : 4;
    if (x + r.width > vw - 4) x = level > 0 && anchor ? anchor.getBoundingClientRect().left - r.width + 2 : vw - r.width - 4;
    if (y + r.height > vh - 4) y = Math.max(4, (level > 0 ? vh - r.height - 4 : (anchor && !at ? anchor.getBoundingClientRect().top - r.height - 1 : vh - r.height - 4)));
    el.style.left = Math.max(2, x) + 'px';
    el.style.top = Math.max(2, y) + 'px';
  }

  function buildItems(items, level) {
    const el = document.createElement('div');
    el.className = 'menu' + (items.every(it => !it || it.element) ? ' flat' : '');
    for (const it of items) {
      if (!it) continue;
      if (it.sep) { const s = document.createElement('div'); s.className = 'msep'; el.appendChild(s); continue; }
      if (it.element) { el.appendChild(typeof it.element === 'function' ? it.element() : it.element); continue; }
      const d = document.createElement('div');
      d.className = 'mi' + (it.header ? ' header' : '') + (it.checked ? ' checked' : '') + (it.disabled ? ' disabled' : '') + (it.big ? ' big' : '') + (it.className ? ' ' + it.className : '');
      if (it.header) { d.textContent = it.header; el.appendChild(d); continue; }
      const ic = document.createElement('span'); ic.className = 'mi-ico';
      if (it.iconHTML && !it.checked) ic.innerHTML = it.iconHTML;
      else if (it.icon && !it.checked) ic.innerHTML = icon(it.icon, it.big ? 32 : 16);
      d.appendChild(ic);
      const tx = document.createElement('span'); tx.className = 'mi-text';
      if (it.html) tx.innerHTML = it.html; else tx.textContent = it.label;
      if (it.style) tx.setAttribute('style', it.style);
      d.appendChild(tx);
      if (it.key) { const k = document.createElement('span'); k.className = 'mi-key'; k.textContent = it.key; d.appendChild(k); }
      if (it.sub) { const k = document.createElement('span'); k.className = 'mi-key'; k.textContent = '▸'; d.appendChild(k); }
      if (it.title) d.title = it.title;
      d.addEventListener('mousedown', (e) => e.preventDefault());
      let subTimer = null;
      d.addEventListener('mouseenter', () => {
        clearTimeout(subTimer);
        if (stack.length > level + 1) FW.closeMenus(level + 1);
        if (it.sub && !it.disabled) subTimer = setTimeout(() => openMenu(d, typeof it.sub === 'function' ? it.sub() : it.sub, { level: level + 1 }), 180);
      });
      d.addEventListener('click', (e) => {
        if (it.disabled) return;
        if (it.sub) { openMenu(d, typeof it.sub === 'function' ? it.sub() : it.sub, { level: level + 1 }); return; }
        FW.closeMenus();
        if (it.action) it.action(e);
      });
      el.appendChild(d);
    }
    return el;
  }

  function openMenu(anchor, content, opts = {}) {
    const level = opts.level || 0;
    FW.closeMenus(level);
    let el;
    if (Array.isArray(content)) el = buildItems(content, level);
    else { el = document.createElement('div'); el.className = 'menu flat'; el.appendChild(content); }
    if (opts.className) el.classList.add(...opts.className.split(' '));
    position(el, anchor, opts.at, level);
    if (anchor && anchor.classList && !opts.at) anchor.classList.add('menu-open');
    stack.push({ el, anchor, level, onClose: opts.onClose });
    return el;
  }
  FW.openMenu = openMenu;

  document.addEventListener('mousedown', (e) => {
    if (!stack.length) return;
    if (e.target.closest('.menu')) return;
    if (e.target.closest('[data-menu]') && stack.some(m => m.anchor === e.target.closest('[data-menu]'))) { FW.closeMenus(); e.preventDefault(); e.stopPropagation(); return; }
    FW.closeMenus();
  }, true);
  window.addEventListener('blur', () => FW.closeMenus());
  window.addEventListener('resize', () => FW.closeMenus());

  // ======================================================== COLOURS
  const THEME = ['FFFFFF', '000000', 'EEECE1', '1F497D', '4F81BD', 'C0504D', '9BBB59', '8064A2', '4BACC6', 'F79646'];
  const STANDARD = ['C00000', 'FF0000', 'FFC000', 'FFFF00', '92D050', '00B050', '00B0F0', '0070C0', '002060', '7030A0'];
  const hexToRgb = (h) => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16));
  const rgbToHex = (a) => a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const tint = (h, t) => rgbToHex(hexToRgb(h).map(c => c + (255 - c) * t));
  const shade = (h, s) => rgbToHex(hexToRgb(h).map(c => c * (1 - s)));
  const variants = (h, i) => {
    if (i === 0) return [.05, .15, .25, .35, .5].map(s => shade(h, s));
    if (i === 1) return [.5, .35, .25, .15, .05].map(t => tint(h, t));
    if (i === 2) return [.1, .25, .5, .75, .9].map(s => shade(h, s));
    return [tint(h, .8), tint(h, .6), tint(h, .4), shade(h, .25), shade(h, .5)];
  };
  FW.HIGHLIGHT_COLORS = [['FFFF00', 'Yellow'], ['00FF00', 'Bright Green'], ['00FFFF', 'Turquoise'], ['FF00FF', 'Pink'], ['0000FF', 'Blue'], ['FF0000', 'Red'], ['000080', 'Dark Blue'], ['008080', 'Teal'], ['008000', 'Green'], ['800080', 'Violet'], ['800000', 'Dark Red'], ['808000', 'Dark Yellow'], ['808080', 'Gray-50%'], ['C0C0C0', 'Gray-25%'], ['000000', 'Black']];

  FW.palette = (opts) => {
    // opts: { autoLabel, onPick(hex|null), more:true }
    const box = document.createElement('div');
    box.className = 'palette';
    const sw = (hex, title) => `<div class="swatch" data-hex="${hex}" title="${title || '#' + hex}" style="background:#${hex}"></div>`;
    let html = '';
    if (opts.autoLabel) html += `<div class="mi" data-auto="1"><span class="mi-ico"><span style="width:14px;height:14px;display:block;background:${opts.autoColor || '#000'};border:1px solid #888"></span></span><span>${esc(opts.autoLabel)}</span></div>`;
    if (opts.highlight) {
      html += '<div class="prow" style="flex-wrap:wrap;width:110px;gap:4px;margin-top:4px">' + FW.HIGHLIGHT_COLORS.map(([h, n]) => sw(h, n).replace('swatch', 'swatch hl" style="width:18px;height:18px;background:#' + h)).join('') + '</div>';
    } else {
      html += '<div class="ptitle">Theme Colors</div><div class="prow">' + THEME.map(h => sw(h)).join('') + '</div>';
      const cols = THEME.map(variants);
      html += '<div style="display:flex;flex-direction:column;gap:0;margin-bottom:6px">';
      for (let r = 0; r < 5; r++) html += '<div class="prow tight">' + cols.map(c => sw(c[r])).join('') + '</div>';
      html += '</div><div class="ptitle">Standard Colors</div><div class="prow">' + STANDARD.map(h => sw(h)).join('') + '</div>';
    }
    if (opts.none) html += `<div class="mi" data-none="1"><span class="mi-ico"></span><span>${esc(opts.none)}</span></div>`;
    if (opts.more !== false && !opts.highlight) html += `<div class="mi" data-more="1"><span class="mi-ico"></span><span>More Colors...</span></div>`;
    box.innerHTML = html;
    box.addEventListener('mousedown', (e) => e.preventDefault());
    box.addEventListener('click', (e) => {
      const s = e.target.closest('.swatch'); const a = e.target.closest('[data-auto]'); const n = e.target.closest('[data-none]'); const m = e.target.closest('[data-more]');
      if (s) { FW.closeMenus(); opts.onPick(s.dataset.hex); }
      else if (a) { FW.closeMenus(); opts.onPick(opts.autoValue || '000000'); }
      else if (n) { FW.closeMenus(); opts.onPick(null); }
      else if (m) {
        FW.closeMenus();
        const inp = document.createElement('input'); inp.type = 'color'; inp.style.position = 'fixed'; inp.style.opacity = '0'; inp.style.left = '50%'; inp.style.top = '50%';
        document.body.appendChild(inp);
        inp.addEventListener('change', () => { opts.onPick(inp.value.slice(1).toUpperCase()); inp.remove(); });
        inp.addEventListener('blur', () => setTimeout(() => inp.remove(), 500));
        inp.click();
      }
    });
    return box;
  };

  // ======================================================== DIALOGS
  const modal = $('#modal-layer');
  const openDialogs = [];
  FW.dialogOpen = () => openDialogs.length > 0;
  /**
   * FW.dialog({ title, body (html|element), width, buttons:[{label, value, default, cancel, left}], onInit(el), onButton(value, el) → false to keep open })
   * resolves with { value, el }
   */
  FW.dialog = (opts) => new Promise((resolve) => {
    const d = document.createElement('div');
    d.className = 'dlg';
    if (opts.width) d.style.width = opts.width + 'px';
    d.innerHTML = `<div class="dlg-title"><span>${esc(opts.title)}</span><button class="dlg-x" title="Close">✕</button></div><div class="dlg-body"></div><div class="dlg-foot"></div>`;
    const body = d.querySelector('.dlg-body');
    if (typeof opts.body === 'string') body.innerHTML = opts.body; else if (opts.body) body.appendChild(opts.body);
    const foot = d.querySelector('.dlg-foot');
    const buttons = opts.buttons || [{ label: 'OK', value: 'ok', default: true }, { label: 'Cancel', value: 'cancel', cancel: true }];
    let cancelValue = 'cancel';
    const finish = (value) => {
      if (opts.onButton && opts.onButton(value, d) === false) return;
      d.remove();
      openDialogs.splice(openDialogs.indexOf(d), 1);
      if (!openDialogs.length) modal.classList.remove('open');
      document.removeEventListener('keydown', onKey, true);
      resolve({ value, el: d });
      if (opts.restoreFocus !== false) setTimeout(() => FW.restoreSelection(), 0);
    };
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.className = 'btn' + (b.default ? ' default' : '') + (b.left ? ' left' : '');
      btn.textContent = b.label;
      if (b.id) btn.id = b.id;
      btn.addEventListener('click', () => finish(b.value));
      foot.appendChild(btn);
      if (b.cancel) cancelValue = b.value;
    }
    if (!buttons.length) foot.remove();
    d.querySelector('.dlg-x').addEventListener('click', () => finish(cancelValue));
    const onKey = (e) => {
      if (openDialogs[openDialogs.length - 1] !== d) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(cancelValue); }
      else if (e.key === 'Enter' && !e.shiftKey && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') {
        const def = buttons.find(b => b.default);
        if (def) { e.preventDefault(); e.stopPropagation(); finish(def.value); }
      }
    };
    document.addEventListener('keydown', onKey, true);
    modal.appendChild(d);
    modal.classList.add('open');
    openDialogs.push(d);
    // centre
    const r = d.getBoundingClientRect();
    d.style.left = Math.max(10, (window.innerWidth - r.width) / 2) + 'px';
    d.style.top = Math.max(10, (window.innerHeight - r.height) / 2.4) + 'px';
    // drag by title
    const title = d.querySelector('.dlg-title');
    title.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return;
      const sx = e.clientX, sy = e.clientY, ox = d.offsetLeft, oy = d.offsetTop;
      const mv = (ev) => { d.style.left = ox + ev.clientX - sx + 'px'; d.style.top = Math.max(0, oy + ev.clientY - sy) + 'px'; };
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    });
    d.finish = finish;
    if (opts.onInit) opts.onInit(d);
    const f = d.querySelector('[autofocus]') || d.querySelector('input:not([type=checkbox]):not([type=radio]),select,textarea') || d.querySelector('.btn.default');
    if (f) setTimeout(() => { f.focus(); if (f.select) f.select(); }, 0);
  });

  FW.alert = (message, title = 'Noon Writer') => FW.dialog({ title, body: `<div style="display:flex;gap:12px;align-items:flex-start;max-width:420px;line-height:1.5">${icon('info', 32)}<div>${message}</div></div>`, buttons: [{ label: 'OK', value: 'ok', default: true, cancel: true }] });
  FW.confirm = async (message, title = 'Noon Writer', yes = 'Yes', no = 'No') => {
    const r = await FW.dialog({ title, body: `<div style="max-width:420px;line-height:1.5">${message}</div>`, buttons: [{ label: yes, value: 'yes', default: true }, { label: no, value: 'no', cancel: true }] });
    return r.value === 'yes';
  };
  FW.prompt = async (message, value = '', title = 'Noon Writer') => {
    const r = await FW.dialog({ title, width: 380, body: `<label style="margin-bottom:6px">${message}</label><input type="text" id="pr-in" style="width:100%" value="${esc(value)}">` });
    return r.value === 'ok' ? r.el.querySelector('#pr-in').value : null;
  };

  // status-bar message
  let msgTimer;
  FW.status = (text, ms = 4000) => {
    const el = $('#sb-msg');
    el.textContent = FW.t ? FW.t(text) : text;
    clearTimeout(msgTimer);
    if (ms) msgTimer = setTimeout(() => { el.textContent = ''; }, ms);
  };
})();
