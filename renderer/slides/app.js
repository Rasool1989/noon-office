/* Noon Slides — application: ribbon commands, galleries, dialogs, slide show, printing, templates, Arabic interface */
(function () {
  'use strict';
  const { $, $$, esc } = FW;
  const P = Pres, Ed = Editor, IO = SlideIO;
  const t = (s) => (FW.t ? FW.t(s) : s);
  const AR = () => FW.lang && FW.lang() === 'ar';
  const pres = () => Ed.pres;

  // ================================================================ ribbon state
  function updateRibbon() {
    if (!pres()) return;
    const objs = Ed.selObjs(); const o = objs[0]; const s = Ed.slide();
    const textObj = o && o.type !== 'image';
    const fmt = $('.tab[data-tab=format]'), tbl = $('.tab[data-tab=table]');
    const wasCtx = $('.tab.active') && ($('.tab.active').dataset.tab === 'format' || $('.tab.active').dataset.tab === 'table');
    fmt.hidden = !(o && (o.type === 'shape' || o.type === 'image' || o.type === 'text'));
    tbl.hidden = !(o && o.type === 'table');
    if (wasCtx && fmt.hidden && tbl.hidden) Suite.showTab('home');
    // character state from the caret while typing, otherwise from the object's first paragraph
    let st = {}; const ed = Ed.editEl();
    if (ed) { ['bold', 'italic', 'underline', 'strikeThrough'].forEach(k => { try { st[k] = document.queryCommandState(k); } catch {} }); const sel = getSelection(); let n = sel.anchorNode; if (n && n.nodeType === 3) n = n.parentElement; if (n && ed.contains(n)) { const cs = getComputedStyle(n); st.size = Math.round(parseFloat(cs.fontSize) * 72 / 96 * 2) / 2; st.font = cs.fontFamily.split(',')[0].replace(/["']/g, ''); let p = n; while (p && p.nodeName !== 'P' && p !== ed) p = p.parentElement; if (p && p.nodeName === 'P') { st.align = p.style.textAlign || getComputedStyle(p).textAlign; st.dir = getComputedStyle(p).direction; } } }
    else if (textObj) { const d = document.createElement('div'); d.innerHTML = o.html || ''; const p = d.querySelector('p, td'); const ps = p ? p.style : {}; st.bold = /bold|[6-9]00/.test(ps.fontWeight || '') || !!o.bold; st.italic = ps.fontStyle === 'italic'; st.size = parseFloat(ps.fontSize) || (o.autoShrink ? Math.round(o.defSize * o.autoShrink) : o.defSize) || 18; st.font = (ps.fontFamily || '').split(',')[0].replace(/["']/g, '') || (o.ph === 'title' ? pres().theme.major[0] : pres().theme.minor[0]); st.align = ps.textAlign || o.align || (pres().rtl ? 'right' : 'left'); st.dir = (p && p.getAttribute('dir')) || (pres().rtl ? 'rtl' : 'ltr'); }
    $$('#ribbon [data-state]').forEach(b => { const k = b.dataset.state; const on = k === 'presRTL' ? !!pres().rtl : k === 'hiddenSlide' ? !!s.hidden : !!st[k]; b.classList.toggle('checked', on); });
    $$('#ribbon [data-align]').forEach(b => b.classList.toggle('checked', !!textObj && st.align === b.dataset.align));
    $$('#ribbon [data-dir]').forEach(b => b.classList.toggle('checked', !!textObj && st.dir === b.dataset.dir));
    if (document.activeElement !== $('#font-name')) $('#font-name').value = st.font || (pres().theme.minor[0]);
    if (document.activeElement !== $('#font-size')) $('#font-size').value = st.size ? Suite.digits(st.size, false) : '';
    if (o && document.activeElement !== $('#obj-w')) { $('#obj-w').value = Math.round(o.w); $('#obj-h').value = Math.round(o.h); }
    // transitions / animations controls
    $('#tr-dur').value = s.transition.dur || 0.7; $('#tr-after').checked = s.transition.advAfter != null; $('#tr-after-s').value = s.transition.advAfter != null ? s.transition.advAfter : 5;
    $$('#trans-gallery .gtile').forEach(b => b.classList.toggle('current', b.dataset.tr === (s.transition.type || 'none')));
    const an = o && o.anim; $$('#anim-gallery .gtile').forEach(b => b.classList.toggle('current', b.dataset.an === ((an && an.type) || 'none')));
    $('#an-start').value = (an && an.start) || 'click'; $('#an-dur').value = (an && an.dur) || 0.5; $('#an-delay').value = (an && an.delay) || 0;
    $$('#theme-gallery .gtile').forEach(b => b.classList.toggle('current', b.dataset.th === pres().themeKey));
    $('#hide-decor').checked = !!s.hideDecor;
    // status bar
    const n = pres().slides.length;
    $('#sb-slide').textContent = AR() ? `الشريحة ${Suite.digits(Ed.cur() + 1, true)} من ${Suite.digits(n, true)}` : `Slide ${Ed.cur() + 1} of ${n}`;
    $('#sb-theme').textContent = '"' + (pres().theme.name || '') + '"';
    const z = Math.round(Ed.scale * 100); $('#sb-zoom').textContent = Suite.digits(z + '%', AR()); $('#zoom-slider').value = z;
  }
  Ed.onSelect = updateRibbon; Ed.onChange = updateRibbon; Ed.onZoom = updateRibbon;
  Ed.onEditState = updateRibbon;
  document.addEventListener('selectionchange', () => { if (Ed.editing) { clearTimeout(updateRibbon._t); updateRibbon._t = setTimeout(updateRibbon, 60); } });

  // ================================================================ galleries
  function themePreview(th, w = 76, h = 43) {
    const bg = P.bgCSS(th.bg);
    return `<div class="th-prev" style="width:${w}px;height:${h}px;background:${bg}">${(th.decor || []).map(d => `<div style="position:absolute;left:${d.x * 100}%;top:${d.y * 100}%;width:${d.w * 100}%;height:${d.h * 100}%;background:${P.themeColor(th, d.fill)};${d.shape === 'ellipse' ? 'border-radius:50%' : ''}"></div>`).join('')}<div style="position:absolute;left:8%;top:22%;font:600 ${h * 0.28}px ${P.fontStack(th.major)};color:${th.title}">Aa أب</div><div style="position:absolute;left:8%;bottom:14%;display:flex;gap:2px">${th.accents.slice(0, 4).map(c => `<span style="width:${w * 0.1}px;height:${h * 0.1}px;background:${c};display:block"></span>`).join('')}</div></div>`;
  }
  function renderGalleries() {
    if (!pres()) return;
    $('#theme-gallery').innerHTML = Object.entries(P.THEMES).map(([k, th]) => `<button class="gtile" data-th="${k}" title="${esc(t(th.name))}">${themePreview(th)}</button>`).join('');
    $('#trans-gallery').innerHTML = TRANSITIONS.map(([k, l, ic]) => `<button class="gtile" data-tr="${k}" title="${esc(t(l))}">${FW.icon(ic, 24)}<span>${esc(t(l))}</span></button>`).join('');
    $('#anim-gallery').innerHTML = ANIMS.map(([k, l, ic]) => `<button class="gtile" data-an="${k}" title="${esc(t(l))}">${FW.icon(ic, 24)}<span>${esc(t(l))}</span></button>`).join('');
    $('#qs-gallery').innerHTML = QUICK_STYLES().map((q, i) => `<button class="gtile" data-qs="${i}" style="width:50px;height:38px"><span class="qs-tile" style="background:${q.fill === 'none' ? '#fff' : P.themeColor(pres().theme, q.fill)};border:2px solid ${q.line === 'none' ? 'transparent' : P.themeColor(pres().theme, q.line)};color:${q.color ? P.themeColor(pres().theme, q.color) : '#fff'}">Abc</span></button>`).join('');
    $('#tstyle-gallery').innerHTML = pres().theme.accents.map((c, i) => `<button class="gtile" data-ts="${i}" style="width:54px;height:40px"><svg width="46" height="32">${[0, 1, 2, 3].map(r => `<rect x="1" y="${1 + r * 7.5}" width="44" height="7.5" fill="${r === 0 ? c : r % 2 ? tint(c, 0.8) : tint(c, 0.92)}" stroke="#fff" stroke-width=".6"/>`).join('')}</svg></button>`).join('');
  }
  const tint = (hex, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.substr(i, 2), 16) + (255 - parseInt(hex.substr(i, 2), 16)) * f).toString(16).padStart(2, '0')).join('');
  const TRANSITIONS = [['none', 'None', 'deleteSlide'], ['fade', 'Fade', 'transition'], ['push', 'Push', 'upArrow'], ['wipe', 'Wipe', 'transition'], ['split', 'Split', 'merge'], ['cover', 'Cover', 'duplicate'], ['zoom', 'Zoom', 'zoom'], ['circle', 'Shape', 'chPie'], ['blinds', 'Blinds', 'gridlines'], ['dissolve', 'Dissolve', 'shapeEffects']];
  const ANIMS = [['none', 'None', 'deleteSlide'], ['appear', 'Appear', 'animation'], ['fade', 'Fade', 'transition'], ['fly', 'Fly In', 'upArrow'], ['float', 'Float In', 'animPane'], ['wipe', 'Wipe', 'fillDown'], ['zoom', 'Zoom', 'zoom']];
  const QUICK_STYLES = () => [{ fill: 'accent1', line: 'none' }, { fill: 'accent2', line: 'none' }, { fill: 'accent3', line: 'none' }, { fill: 'accent4', line: 'none' }, { fill: 'none', line: 'accent1', color: 'accent1' }, { fill: 'none', line: 'accent2', color: 'accent2' }, { fill: '#FFFFFF', line: 'accent1', color: 'accent1' }, { fill: 'text', line: 'none' }];
  $('#theme-gallery').addEventListener('click', (e) => { const b = e.target.closest('[data-th]'); if (b) applyTheme(b.dataset.th); });
  $('#trans-gallery').addEventListener('click', (e) => { const b = e.target.closest('[data-tr]'); if (!b) return; Ed.change('Transition', () => { Ed.slide().transition.type = b.dataset.tr; }); previewTransition(); });
  $('#anim-gallery').addEventListener('click', (e) => { const b = e.target.closest('[data-an]'); if (!b) return; setAnim(b.dataset.an); });
  $('#qs-gallery').addEventListener('click', (e) => { const b = e.target.closest('[data-qs]'); if (!b) return; const q = QUICK_STYLES()[+b.dataset.qs]; Ed.change('Shape Style', () => Ed.selObjs().forEach(o => { if (o.type === 'text') { o.type = 'shape'; o.shape = 'rect'; } if (o.type !== 'shape') return; o.fill = q.fill; o.line = q.line; o.lineW = q.line === 'none' ? 0 : 2; o.color = q.color || null; })); });
  $('#tstyle-gallery').addEventListener('click', (e) => { const b = e.target.closest('[data-ts]'); if (!b) return; styleTable(+b.dataset.ts); });
  function applyTheme(k) {
    const keepBg = false; void keepBg;
    Ed.change('Theme', () => { pres().themeKey = k; pres().theme = JSON.parse(JSON.stringify(P.THEMES[k])); });
    renderGalleries(); updateRibbon();
  }

  // ================================================================ animations
  function setAnim(type) {
    const objs = Ed.selObjs(); if (!objs.length) { FW.status(t('Select an object on the slide first.')); return; }
    const s = Ed.slide(); let max = Math.max(-1, ...s.objs.filter(o => o.anim).map(o => o.anim.order || 0));
    Ed.change('Animation', () => objs.forEach(o => { if (type === 'none') { delete o.anim; return; } o.anim = { type, start: (o.anim && o.anim.start) || 'click', dur: (o.anim && o.anim.dur) || 0.5, delay: (o.anim && o.anim.delay) || 0, order: o.anim ? o.anim.order : ++max }; }));
    if (type !== 'none') previewAnim();
  }
  ['#an-start', '#an-dur', '#an-delay'].forEach(id => $(id).addEventListener('change', () => { const objs = Ed.selObjs().filter(o => o.anim); if (!objs.length) return; Ed.change('Animation Timing', () => objs.forEach(o => { o.anim.start = $('#an-start').value; o.anim.dur = Math.max(0.05, +$('#an-dur').value || 0.5); o.anim.delay = Math.max(0, +$('#an-delay').value || 0); })); }));
  $('#tr-dur').addEventListener('change', () => Ed.change('Duration', () => { Ed.slide().transition.dur = Math.max(0.1, +$('#tr-dur').value || 0.7); }));
  $('#tr-after').addEventListener('change', () => Ed.change('Advance Slide', () => { Ed.slide().transition.advAfter = $('#tr-after').checked ? Math.max(0, +$('#tr-after-s').value || 0) : null; }));
  $('#tr-after-s').addEventListener('change', () => { if ($('#tr-after').checked) Ed.change('Advance Slide', () => { Ed.slide().transition.advAfter = Math.max(0, +$('#tr-after-s').value || 0); }); });
  function moveAnim(d) {
    const s = Ed.slide(); const o = Ed.selObjs()[0]; if (!o || !o.anim) return;
    const list = s.objs.filter(x => x.anim).sort((a, b) => a.anim.order - b.anim.order); const i = list.indexOf(o); const j = i + d; if (j < 0 || j >= list.length) return;
    Ed.change('Reorder Animation', () => { const tmp = list[i].anim.order; list[i].anim.order = list[j].anim.order; list[j].anim.order = tmp; });
  }
  function animPane() {
    const s = Ed.slide(); const list = s.objs.filter(x => x.anim).sort((a, b) => a.anim.order - b.anim.order);
    const el = document.createElement('div'); el.className = 'anim-pane';
    el.innerHTML = list.length ? list.map((o, i) => `<div class="ap-row" data-id="${o.id}"><b>${Suite.digits(i + 1, AR())}</b>${FW.icon('animation', 16)}<span style="flex:1">${esc(t(ANIMS.find(a => a[0] === o.anim.type)[1]))} — ${esc((P.textOf(o.html) || t(o.type === 'image' ? 'Picture' : o.type === 'shape' ? 'Shape' : 'Text')).slice(0, 26))}</span><small>${esc(t({ click: 'On Click', with: 'With Previous', after: 'After Previous' }[o.anim.start || 'click']))}</small></div>`).join('') : `<div style="padding:10px;color:#666">${esc(t('No animations on this slide.'))}</div>`;
    el.addEventListener('click', (e) => { const r = e.target.closest('[data-id]'); if (r) { FW.closeMenus(); Ed.select([r.dataset.id]); } });
    return [{ element: el }];
  }

  // ================================================================ slide show
  const showEl = $('#show'), showStage = $('#show-stage');
  let show = null;
  function startShow(from) {
    if (Ed.editing) Ed.endEdit();
    const p = pres();
    const order = p.slides.map((s, i) => i).filter(i => !p.slides[i].hidden || i === from);
    if (!order.length) return;
    show = { order, pos: Math.max(0, order.indexOf(from)), step: 0, steps: [], timer: null, loop: $('#show-loop').checked, timings: $('#show-timings').checked };
    showEl.hidden = false; showEl.className = '';
    try { host.setFullScreen(true); } catch {}
    if (host.isWeb && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    renderShowSlide(true);
    showEl.focus();
  }
  function fitShow() {
    if (!show) return; const p = pres();
    const s = Math.min(window.innerWidth / p.size.w, window.innerHeight / p.size.h);
    showStage.style.width = p.size.w * s + 'px'; showStage.style.height = p.size.h * s + 'px';
    showStage.querySelectorAll('.slide').forEach(sl => { sl.style.transform = `scale(${s})`; });
  }
  window.addEventListener('resize', fitShow);
  function renderShowSlide(first, back) {
    const p = pres(); const idx = show.order[show.pos]; const s = p.slides[idx];
    const sl = P.renderSlide(p, s, idx, { show: true });
    const old = showStage.querySelector('.slide:last-child');
    showStage.appendChild(sl); fitShow();
    // animation steps for this slide
    const anims = s.objs.filter(o => o.anim && o.anim.type !== 'none').sort((a, b) => a.anim.order - b.anim.order);
    show.steps = []; for (const o of anims) { if (!show.steps.length || (o.anim.start || 'click') === 'click') show.steps.push([]); show.steps[show.steps.length - 1].push(o); }
    show.step = 0;
    if (back) { sl.querySelectorAll('[data-anim]').forEach(x => x.classList.add('shown')); show.step = show.steps.length; }
    const tr = s.transition || {}; const dur = (tr.dur || 0.7);
    const done = () => { showStage.querySelectorAll('.slide').forEach(x => { if (x !== sl) x.remove(); }); };
    if (!first && tr.type && tr.type !== 'none' && !back) {
      const anim = { fade: 'nfade', push: 'tpush-in', wipe: p.rtl ? 'twipe-rtl' : 'twipe', split: 'tsplit', cover: 'tcover', zoom: 'tzoom', circle: 'tcircle', blinds: 'tblinds', dissolve: 'tdissolve' }[tr.type] || 'nfade';
      if (tr.type === 'cover') sl.style.setProperty('--from', p.rtl ? '-100%' : '100%');
      sl.style.animation = `${anim} ${dur}s ease both`;
      // keep the scale while animating transforms
      if (/push|cover|zoom/.test(tr.type)) { const sc = sl.style.transform; const wrap = document.createElement('div'); wrap.style.cssText = `position:absolute;inset:0;animation:${anim} ${dur}s ease both`; sl.style.animation = ''; sl.replaceWith(wrap); wrap.appendChild(sl); sl.style.transform = sc; if (tr.type === 'push' && old) old.style.animation = `tpush-out ${dur}s ease both`; }
      setTimeout(done, dur * 1000 + 30);
    } else done();
    // steps that start without a click play at once
    if (!back) { while (show.steps[show.step] && (show.steps[show.step][0].anim.start || 'click') !== 'click') playStep(); }
    scheduleAuto();
  }
  function playStep() {
    const grp = show.steps[show.step]; if (!grp) return false;
    const root = showStage.querySelector('.slide:last-of-type') || showStage.lastElementChild;
    let t0 = 0;
    for (const o of grp) {
      const el = showStage.querySelector(`.obj[data-id="${o.id}"]`); if (!el) continue;
      const delay = (o.anim.start === 'after' ? t0 : 0) + (o.anim.delay || 0);
      const name = { appear: '', fade: 'nfade', fly: 'nfly', float: 'nfloat', wipe: 'nwipe', zoom: 'nzoom' }[o.anim.type];
      setTimeout(() => { el.classList.add('shown'); if (name) el.style.animation = `${name} ${o.anim.dur || 0.5}s ease both`; if (o.rot && name) { /* rotation kept by the wrapper */ } }, delay * 1000);
      t0 = delay + (o.anim.dur || 0.5);
    }
    void root;
    show.step++;
    return true;
  }
  function scheduleAuto() {
    clearTimeout(show.timer);
    const s = pres().slides[show.order[show.pos]];
    if (show.timings && s.transition && s.transition.advAfter != null) show.timer = setTimeout(() => showNext(), (s.transition.advAfter + (s.transition.dur || 0)) * 1000);
  }
  function showNext() {
    if (!show) return;
    if (show.step < show.steps.length) { playStep(); while (show.steps[show.step] && (show.steps[show.step][0].anim.start || 'click') !== 'click') playStep(); return; }
    if (show.pos < show.order.length - 1) { show.pos++; renderShowSlide(false); }
    else if (show.loop) { show.pos = 0; renderShowSlide(false); }
    else if (!show.ended) { show.ended = true; showStage.innerHTML = `<div style="position:absolute;inset:0;background:#000;color:#ddd;display:grid;place-items:center;font:20px 'Segoe UI',Tahoma">${esc(t('End of slide show, click to exit.'))}</div>`; }
    else endShow();
  }
  function showPrev() { if (!show) return; if (show.ended) { show.ended = false; renderShowSlide(true, true); return; } if (show.pos > 0) { show.pos--; renderShowSlide(false, true); } }
  function endShow() {
    if (!show) return; clearTimeout(show.timer);
    const idx = show.order[Math.min(show.pos, show.order.length - 1)];
    show = null; showEl.hidden = true; showStage.innerHTML = '';
    try { host.setFullScreen(false); } catch {}
    if (host.isWeb && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    Ed.go(idx); Ed.layoutStage();
  }
  let typed = '';
  window.addEventListener('keydown', (e) => {
    if (!show) return;
    e.preventDefault(); e.stopPropagation();
    const k = e.key;
    if (/^[0-9٠-٩]$/.test(k)) { typed += FW.fromHindi(k); return; }
    if (k === 'Enter' && typed) { const n = +typed - 1; typed = ''; const i = show.order.indexOf(n); if (i >= 0) { show.pos = i; show.ended = false; renderShowSlide(false); } return; }
    typed = '';
    if (showEl.classList.contains('black') || showEl.classList.contains('white')) { showEl.classList.remove('black', 'white'); return; }
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N'].includes(k)) showNext();
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(k)) showPrev();
    else if (k === 'Home') { show.pos = 0; show.ended = false; renderShowSlide(false); }
    else if (k === 'End') { show.pos = show.order.length - 1; show.ended = false; renderShowSlide(false); }
    else if (k === 'Escape' || k === '-') endShow();
    else if (k === 'b' || k === 'B' || k === '.') showEl.classList.add('black');
    else if (k === 'w' || k === 'W' || k === ',') showEl.classList.add('white');
  }, true);
  showEl.addEventListener('mousedown', (e) => {
    if (e.target.closest('#show-bar')) { const b = e.target.closest('[data-sc]'); if (!b) return; if (b.dataset.sc === 'prev') showPrev(); else if (b.dataset.sc === 'next') showNext(); else showMenu(e); return; }
    if (e.button === 0) { if (showEl.classList.contains('black') || showEl.classList.contains('white')) showEl.classList.remove('black', 'white'); else showNext(); }
  });
  showEl.addEventListener('contextmenu', (e) => { e.preventDefault(); showMenu(e); });
  function showMenu(e) { FW.openMenu(null, [{ label: t('Next'), action: showNext }, { label: t('Previous'), action: showPrev }, { label: t('Go to Slide'), sub: pres().slides.map((s, i) => ({ label: `${Suite.digits(i + 1, AR())}. ${P.textOf((s.objs.find(o => o.ph === 'title') || {}).html).slice(0, 40) || t('Slide')}`, action: () => { const j = show.order.indexOf(i); if (j >= 0) { show.pos = j; show.ended = false; renderShowSlide(false); } } })) }, { sep: true }, { label: t('Black Screen'), action: () => showEl.classList.add('black') }, { label: t('White Screen'), action: () => showEl.classList.add('white') }, { sep: true }, { label: t('End Show'), action: endShow }], { at: { x: e.clientX, y: e.clientY } }); }
  let curTimer; showEl.addEventListener('mousemove', () => { showEl.classList.add('cursor'); clearTimeout(curTimer); curTimer = setTimeout(() => showEl.classList.remove('cursor'), 2000); });
  host.on && host.on('win:fullscreen', (on) => { if (!on && show) endShow(); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && show && host.isWeb) endShow(); });
  function previewTransition() { const el = $('#stage .slide'); if (!el) return; const tr = Ed.slide().transition; if (!tr.type || tr.type === 'none') return; const anim = { fade: 'nfade', push: 'tpush-in', wipe: pres().rtl ? 'twipe-rtl' : 'twipe', split: 'tsplit', cover: 'tcover', zoom: 'tzoom', circle: 'tcircle', blinds: 'tblinds', dissolve: 'tdissolve' }[tr.type]; const sc = el.style.transform; const wrap = $('#stage'); wrap.style.animation = 'none'; void wrap.offsetWidth; wrap.style.animation = `${anim} ${tr.dur || 0.7}s ease both`; setTimeout(() => { wrap.style.animation = ''; el.style.transform = sc; }, (tr.dur || 0.7) * 1000 + 50); }
  function previewAnim() {
    const s = Ed.slide(); const list = s.objs.filter(o => o.anim).sort((a, b) => a.anim.order - b.anim.order); let t0 = 0;
    for (const o of list) { const el = $(`#stage .obj[data-id="${o.id}"]`); if (!el) continue; const name = { appear: '', fade: 'nfade', fly: 'nfly', float: 'nfloat', wipe: 'nwipe', zoom: 'nzoom' }[o.anim.type]; el.style.visibility = 'hidden'; setTimeout(() => { el.style.visibility = ''; if (name) { el.style.animation = `${name} ${o.anim.dur || 0.5}s ease both`; setTimeout(() => { el.style.animation = ''; }, (o.anim.dur || 0.5) * 1000 + 50); } }, t0 * 1000 + 200); t0 += (o.anim.start === 'with' ? 0 : (o.anim.dur || 0.5)) + (o.anim.delay || 0); }
  }

  // ================================================================ views and zoom
  function setView(v) {
    document.body.classList.toggle('view-sorter', v === 'sorter');
    if (v === 'sorter') {
      const sorter = $('#sorter'); sorter.hidden = false; sorter.innerHTML = '';
      const W = 220, sc = W / pres().size.w;
      pres().slides.forEach((s, i) => { const item = document.createElement('div'); item.className = 'thumb' + (i === Ed.cur() ? ' active' : '') + (s.hidden ? ' hidden-slide' : ''); item.dataset.i = i; const box = document.createElement('div'); box.className = 'tbox'; box.style.width = W + 'px'; box.style.height = pres().size.h * sc + 'px'; const sl = P.renderSlide(pres(), s, i, {}); sl.style.transform = `scale(${sc})`; sl.style.transformOrigin = '0 0'; sl.classList.add('mini'); box.appendChild(sl); const n = document.createElement('div'); n.className = 'tnum'; n.textContent = Suite.digits(i + 1, pres().rtl); item.append(box, n); sorter.appendChild(item); });
      sorter.onclick = (e) => { const th = e.target.closest('.thumb'); if (th) { sorter.querySelectorAll('.thumb').forEach(x => x.classList.toggle('active', x === th)); Ed.go(+th.dataset.i); } };
      sorter.ondblclick = (e) => { const th = e.target.closest('.thumb'); if (th) { Ed.go(+th.dataset.i); setView('normal'); } };
    } else { $('#sorter').hidden = true; Ed.renderAll(); }
  }
  async function zoomDialog() {
    const z = Math.round(Ed.scale * 100);
    const r = await FW.dialog({ title: t('Zoom'), width: 240, body: ['fit', 400, 200, 100, 66, 50, 33].map(v => `<label class="chk" style="display:block"><input type="radio" name="zm" value="${v}"${(v === 'fit' && !Ed.zoom()) || v === z ? ' checked' : ''}> ${v === 'fit' ? esc(t('Fit')) : Suite.digits(v + '%', AR())}</label>`).join('') });
    if (r.value !== 'ok') return; const v = r.el.querySelector('input[name=zm]:checked').value; Ed.setZoom(v === 'fit' ? null : +v / 100);
  }
  $('#zoom-slider').addEventListener('input', (e) => Ed.setZoom(+e.target.value / 100));

  // ================================================================ clipboard
  let clip = null;
  const stageWrap = $('#stage-wrap');
  function copyObjs(cut) {
    const objs = Ed.selObjs(); if (!objs.length) return false;
    clip = { objs: JSON.parse(JSON.stringify(objs)), slides: null, text: objs.map(o => P.textOf(o.html)).join('\n') };
    if (cut) Ed.deleteSelection();
    return true;
  }
  document.addEventListener('copy', (e) => { if (Ed.editing || !inEditor()) return; if (document.activeElement === $('#thumbs')) { clip = { slides: [JSON.parse(JSON.stringify(Ed.slide()))] }; e.preventDefault(); e.clipboardData.setData('text/plain', P.textOf((Ed.slide().objs.find(o => o.ph === 'title') || {}).html)); return; } if (copyObjs(false)) { e.preventDefault(); e.clipboardData.setData('text/plain', clip.text || ' '); e.clipboardData.setData('text/html', '<meta name="generator" content="noon-slides">' + esc(clip.text)); } });
  document.addEventListener('cut', (e) => { if (Ed.editing || !inEditor()) return; if (copyObjs(true)) { e.preventDefault(); e.clipboardData.setData('text/plain', clip.text || ' '); } });
  document.addEventListener('paste', (e) => {
    if (Ed.editing || !inEditor()) return;
    e.preventDefault();
    const files = Array.from(e.clipboardData.files || []).filter(f => /^image\//.test(f.type));
    if (files.length) { const fr = new FileReader(); fr.onload = () => addPicture(fr.result); fr.readAsDataURL(files[0]); return; }
    const text = e.clipboardData.getData('text/plain'); const html = e.clipboardData.getData('text/html');
    pasteClip(text, html);
  });
  const inEditor = () => !document.activeElement || document.activeElement === document.body || document.activeElement === stageWrap || document.activeElement === $('#thumbs') || stageWrap.contains(document.activeElement);
  function pasteClip(text, html) {
    if (clip && clip.slides && (!text || document.activeElement === $('#thumbs'))) { Ed.change('Paste', () => { for (const s of clip.slides) { const c = JSON.parse(JSON.stringify(s)); c.id = P.uid(); c.objs.forEach(o => { o.id = P.uid(); }); pres().slides.splice(Ed.cur() + 1, 0, c); } }); Ed.go(Ed.cur() + 1); return; }
    if (clip && clip.objs && (!text || text === clip.text || (html && /noon-slides/.test(html)))) { const objs = clip.objs.map(o => ({ ...JSON.parse(JSON.stringify(o)), id: P.uid(), x: o.x + 16, y: o.y + 16, ph: Ed.slide().objs.some(x => x.ph === o.ph) ? null : o.ph })); Ed.change('Paste', () => Ed.slide().objs.push(...objs)); Ed.select(objs.map(o => o.id)); clip.objs = objs; return; }
    if (text) { const o = { id: P.uid(), type: 'text', x: 120, y: 160, w: pres().size.w - 240, h: 120, rot: 0, html: P.htmlFromText(text), va: 'top', defSize: 18 }; Ed.change('Paste', () => Ed.slide().objs.push(o)); Ed.select([o.id]); }
  }
  async function pasteCmd() {
    if (Ed.editing) { if (!host.isWeb && host.nativeEdit) host.nativeEdit('paste'); else { try { const tx = await navigator.clipboard.readText(); document.execCommand('insertText', false, tx); } catch {} } return; }
    if (!host.isWeb && host.nativeEdit) { stageWrap.focus(); host.nativeEdit('paste'); return; }
    let text = ''; try { text = await navigator.clipboard.readText(); } catch {} pasteClip(text, '');
  }

  // ================================================================ inserting
  function addPicture(src) {
    const img = new Image();
    img.onload = () => { const p = pres(); let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, p.size.w * 0.6 / w, p.size.h * 0.6 / h); w = Math.round(w * k); h = Math.round(h * k); const o = { id: P.uid(), type: 'image', src, x: Math.round((p.size.w - w) / 2), y: Math.round((p.size.h - h) / 2), w, h, rot: 0 }; Ed.change('Insert Picture', () => Ed.slide().objs.push(o)); Ed.select([o.id]); };
    img.src = src;
  }
  function insertTable(rows, cols) {
    const p = pres(); const c = p.theme.accents[0];
    let html = `<table${p.rtl ? ' dir="rtl"' : ''}>`;
    for (let r = 0; r < rows; r++) { html += '<tr>'; for (let k = 0; k < cols; k++) html += `<td style="background:${r === 0 ? c : r % 2 ? tint(c, 0.8) : tint(c, 0.92)};${r === 0 ? 'color:#fff;font-weight:bold;' : ''}"><br></td>`; html += '</tr>'; }
    html += '</table>';
    const w = Math.min(p.size.w * 0.8, cols * 180), h = rows * 44;
    const o = { id: P.uid(), type: 'table', x: Math.round((p.size.w - w) / 2), y: Math.round(p.size.h * 0.3), w: Math.round(w), h, rot: 0, html, defSize: 18 };
    Ed.change('Insert Table', () => Ed.slide().objs.push(o)); Ed.select([o.id]);
  }
  function styleTable(i) {
    const o = Ed.selObjs().find(x => x.type === 'table'); if (!o) return; const c = pres().theme.accents[i];
    Ed.change('Table Style', () => { const d = document.createElement('div'); d.innerHTML = o.html; Array.from(d.querySelector('table').rows).forEach((tr, r) => Array.from(tr.cells).forEach(td => { td.style.background = r === 0 ? c : r % 2 ? tint(c, 0.8) : tint(c, 0.92); td.style.color = r === 0 ? '#fff' : ''; td.style.fontWeight = r === 0 ? 'bold' : ''; })); o.html = d.innerHTML; });
  }
  function tableEdit(kind) {
    const o = Ed.selObjs().find(x => x.type === 'table'); if (!o) return;
    // the cell with the caret (while typing) or the last cell
    let ri = -1, ci = -1; const ed = Ed.editEl();
    if (ed) { let n = getSelection().anchorNode; while (n && n.nodeName !== 'TD' && n !== ed) n = n.parentNode; if (n && n.nodeName === 'TD') { ci = n.cellIndex; ri = n.parentNode.rowIndex; } Ed.saveText(); }
    Ed.change('Table', () => {
      const d = document.createElement('div'); d.innerHTML = o.html; const tb = d.querySelector('table'); const rows = Array.from(tb.rows);
      if (ri < 0) { ri = rows.length - 1; ci = rows[0].cells.length - 1; }
      const rowH = o.h / rows.length;
      if (kind === 'rowAbove' || kind === 'rowBelow') { const src = rows[ri]; const nr = src.cloneNode(true); nr.querySelectorAll('td').forEach(td => { td.innerHTML = '<br>'; }); if (ri === 0) nr.querySelectorAll('td').forEach(td => { td.style.background = rows[Math.min(1, rows.length - 1)].cells[0].style.background; td.style.color = ''; td.style.fontWeight = ''; }); src.parentNode.insertBefore(nr, kind === 'rowAbove' ? src : src.nextSibling); o.h += rowH; }
      if (kind === 'delRow' && rows.length > 1) { rows[ri].remove(); o.h -= rowH; }
      if (kind === 'colLeft' || kind === 'colRight') rows.forEach(r => { const c = r.cells[Math.min(ci, r.cells.length - 1)]; const n = c.cloneNode(false); n.innerHTML = '<br>'; r.insertBefore(n, kind === 'colLeft' ? c : c.nextSibling); });
      if (kind === 'delCol' && rows[0].cells.length > 1) rows.forEach(r => { if (r.cells[ci]) r.cells[ci].remove(); });
      o.html = tb.outerHTML;
    });
  }
  async function insertChartDialog() {
    const ar = AR() || pres().rtl;
    const rows = ar ? [['', 'المبيعات'], ['الربع الأول', 120], ['الربع الثاني', 150], ['الربع الثالث', 90], ['الربع الرابع', 180]] : [['', 'Sales'], ['Q1', 120], ['Q2', 150], ['Q3', 90], ['Q4', 180]];
    const r = await FW.dialog({ title: t('Insert Chart'), width: 460, body: `<div class="fld-row"><label>${esc(t('Chart type:'))}</label><select id="ic-type"><option value="column">${esc(t('Column'))}</option><option value="bar">${esc(t('Bar'))}</option><option value="line">${esc(t('Line'))}</option><option value="pie">${esc(t('Pie'))}</option></select></div><label>${esc(t('Data (one category per line: name, value):'))}</label><textarea id="ic-data" rows="8" style="width:100%" dir="auto">${esc(rows.slice(1).map(x => x.join(', ')).join('\n'))}</textarea><div class="fld-row"><label>${esc(t('Title:'))}</label><input id="ic-title" value="${esc(rows[0][1])}" style="flex:1" dir="auto"></div>` });
    if (r.value !== 'ok') return;
    const data = r.el.querySelector('#ic-data').value.split('\n').map(l => l.split(/[,،\t;]/)).filter(x => x.length >= 2).map(([n, v]) => [n.trim(), +FW.fromHindi(v.trim()) || 0]);
    if (!data.length) return;
    const svg = chartSVG(r.el.querySelector('#ic-type').value, data, r.el.querySelector('#ic-title').value, ar);
    // pictures in .pptx are PNG for the widest compatibility
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 1600; c.height = 1000; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1600, 1000); g.drawImage(img, 0, 0, 1600, 1000); addPicture(c.toDataURL('image/png')); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function chartSVG(type, data, title, rtl) {
    const W = 800, H = 500; const th = pres().theme; const cols = th.accents;
    const font = `font-family="Segoe UI, Tahoma, Arial" font-size="18"`;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${font}><rect width="${W}" height="${H}" fill="#fff"/>`;
    if (title) s += `<text x="${W / 2}" y="40" text-anchor="middle" font-size="26" font-weight="bold" fill="${th.title}">${esc(title)}</text>`;
    const D = (v) => Suite.digits(v, rtl);
    if (type === 'pie') {
      const sum = data.reduce((a, d) => a + Math.max(0, d[1]), 0) || 1; let a0 = -Math.PI / 2; const cx = W * 0.4, cy = H * 0.56, R = 180;
      data.forEach((d, i) => { const a1 = a0 + Math.max(0, d[1]) / sum * Math.PI * 2 * (rtl ? -1 : 1); const p = (a) => [cx + R * Math.cos(a), cy + R * Math.sin(a)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); s += `<path d="M${cx},${cy}L${x0},${y0}A${R},${R} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0},${rtl ? 0 : 1} ${x1},${y1}Z" fill="${cols[i % 6]}" stroke="#fff" stroke-width="2"/>`; a0 = a1; s += `<rect x="${W * 0.75}" y="${130 + i * 34}" width="20" height="20" fill="${cols[i % 6]}"/><text x="${W * 0.75 + 28}" y="${146 + i * 34}" fill="#333">${esc(d[0])} (${D(Math.round(d[1] / sum * 100))}%)</text>`; });
      return s + '</svg>';
    }
    const max = Math.max(1, ...data.map(d => d[1])); const L = rtl ? 40 : 80, R2 = rtl ? W - 80 : W - 40, T = 70, B = H - 60; const n = data.length; const band = (R2 - L) / n;
    for (let k = 0; k <= 4; k++) { const v = max * k / 4, y = B - (B - T) * k / 4; s += `<line x1="${L}" y1="${y}" x2="${R2}" y2="${y}" stroke="#e3e6e5"/><text x="${rtl ? R2 + 10 : L - 10}" y="${y + 6}" text-anchor="${rtl ? 'start' : 'end'}" fill="#666">${esc(D(+v.toPrecision(3)))}</text>`; }
    const xAt = (i) => (rtl ? R2 - band * (i + 0.5) : L + band * (i + 0.5));
    if (type === 'line') { s += `<polyline points="${data.map((d, i) => `${xAt(i)},${B - (B - T) * d[1] / max}`).join(' ')}" fill="none" stroke="${cols[0]}" stroke-width="5"/>`; data.forEach((d, i) => { s += `<circle cx="${xAt(i)}" cy="${B - (B - T) * d[1] / max}" r="7" fill="${cols[0]}"/>`; }); }
    else if (type === 'bar') { const bh = (B - T) / n; data.forEach((d, i) => { const w = (R2 - L - 120) * d[1] / max; const y = T + bh * i + bh * 0.15; s += `<rect x="${rtl ? R2 - 120 - w : L + 120}" y="${y}" width="${w}" height="${bh * 0.7}" fill="${cols[i % 6]}"/><text x="${rtl ? R2 - 110 : L + 110}" y="${y + bh * 0.45}" text-anchor="${rtl ? 'start' : 'end'}" fill="#333">${esc(d[0])}</text>`; }); return s + '</svg>'; }
    else data.forEach((d, i) => { const h = (B - T) * d[1] / max; s += `<rect x="${xAt(i) - band * 0.3}" y="${B - h}" width="${band * 0.6}" height="${h}" fill="${cols[i % 6]}"/>`; });
    data.forEach((d, i) => { s += `<text x="${xAt(i)}" y="${B + 30}" text-anchor="middle" fill="#333">${esc(d[0])}</text>`; });
    return s + `<line x1="${L}" y1="${B}" x2="${R2}" y2="${B}" stroke="#888"/></svg>`;
  }
  async function headerFooter() {
    const hf = pres().hf;
    const r = await FW.dialog({ title: t('Header and Footer'), width: 420, buttons: [{ label: t('Apply to All'), value: 'ok', default: true }, { label: t('Cancel'), value: 'cancel', cancel: true }], body: `<label class="chk" style="display:block"><input type="checkbox" id="hf-date"${hf.date ? ' checked' : ''}> ${esc(t('Date and time'))}</label><div class="fld-row" style="margin-inline-start:22px"><label>${esc(t('Fixed:'))}</label><input id="hf-dt" value="${esc(hf.dateText || '')}" placeholder="${esc(new Date().toLocaleDateString(pres().rtl ? 'ar-IQ' : 'en-GB'))}" dir="auto"></div><label class="chk" style="display:block"><input type="checkbox" id="hf-num"${hf.num ? ' checked' : ''}> ${esc(t('Slide number'))}</label><label class="chk" style="display:block"><input type="checkbox" id="hf-ftr"${hf.footer ? ' checked' : ''}> ${esc(t('Footer'))}</label><div class="fld-row" style="margin-inline-start:22px"><input id="hf-text" value="${esc(hf.footer || '')}" style="flex:1" dir="auto"></div><label class="chk" style="display:block"><input type="checkbox" id="hf-title"${hf.notOnTitle !== false ? ' checked' : ''}> ${esc(t("Don't show on title slide"))}</label>` });
    if (r.value !== 'ok') return; const q = (x) => r.el.querySelector(x);
    Ed.change('Header and Footer', () => { pres().hf = { date: q('#hf-date').checked, dateText: q('#hf-dt').value.trim(), num: q('#hf-num').checked, footer: q('#hf-ftr').checked ? q('#hf-text').value : '', notOnTitle: q('#hf-title').checked }; });
  }
  function insertTextAtCaret(text) {
    if (Ed.editing) { document.execCommand('insertText', false, text); return; }
    const o = { id: P.uid(), type: 'text', x: 120, y: 120, w: 400, h: 50, rot: 0, html: P.htmlFromText(text), va: 'top', defSize: 18 };
    Ed.change('Insert', () => Ed.slide().objs.push(o)); Ed.select([o.id]);
  }
  async function symbolDialog() {
    const syms = '©®™°±×÷≈≠≤≥∑√∞πΩ€£¥$§¶•…←→↑↓★☆✓✗☐☑♥◆●○■□▲▼◀▶ﷲ﷽،؛؟٪٫٬'.split('');
    await FW.dialog({ title: t('Symbol'), width: 360, buttons: [{ label: t('Close'), value: 'close', cancel: true, default: true }], body: `<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:3px" data-notr>${syms.map(c => `<button class="btn" data-s="${esc(c)}" style="min-width:0;font-size:16px">${esc(c)}</button>`).join('')}</div>`, onInit: (d) => d.querySelectorAll('[data-s]').forEach(b => { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => insertTextAtCaret(b.dataset.s); }), restoreFocus: false });
  }

  // ================================================================ find and replace
  async function findReplace(rep) {
    let pos = { s: Ed.cur(), o: -1 };
    await FW.dialog({ title: t(rep ? 'Replace' : 'Find'), width: 420, buttons: rep ? [{ label: t('Replace All'), value: 'all' }, { label: t('Find Next'), value: 'next', default: true }, { label: t('Close'), value: 'close', cancel: true }] : [{ label: t('Find Next'), value: 'next', default: true }, { label: t('Close'), value: 'close', cancel: true }],
      body: `<div class="fld-row"><label>${esc(t('Find what:'))}</label><input id="f-what" style="flex:1" dir="auto"></div>${rep ? `<div class="fld-row"><label>${esc(t('Replace with:'))}</label><input id="f-with" style="flex:1" dir="auto"></div>` : ''}<label class="chk"><input type="checkbox" id="f-case"> ${esc(t('Match case'))}</label>`,
      onButton: (v, d) => {
        if (v === 'close') return true;
        const what = d.querySelector('#f-what').value; if (!what) return false; const mc = d.querySelector('#f-case').checked;
        const has = (h) => { const tx = P.textOf(h); return mc ? tx.includes(what) : tx.toLowerCase().includes(what.toLowerCase()); };
        if (v === 'all') {
          const wth = d.querySelector('#f-with').value; let n = 0; const re = new RegExp(what.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), mc ? 'g' : 'gi');
          Ed.change('Replace', () => pres().slides.forEach(s => s.objs.forEach(o => { if (!o.html || !has(o.html)) return; const div = document.createElement('div'); div.innerHTML = o.html; const walker = document.createTreeWalker(div, NodeFilter.SHOW_TEXT); let tn; while ((tn = walker.nextNode())) { const nv = tn.nodeValue.replace(re, () => { n++; return wth; }); tn.nodeValue = nv; } o.html = div.innerHTML; })));
          FW.status(`${t('Replaced')}: ${Suite.digits(n, AR())}`); return false;
        }
        const S = pres().slides;
        for (let k = 0; k < S.length * 2; k++) { const si = (pos.s + Math.floor((pos.o + 1 + k) / 1000)) % S.length; void si; break; }
        // linear search from the current position
        const flat = []; S.forEach((s, i) => s.objs.forEach((o, j) => flat.push([i, j, o])));
        const start = flat.findIndex(([i, j]) => i > pos.s || (i === pos.s && j > pos.o));
        const order = flat.slice(start < 0 ? 0 : start).concat(flat.slice(0, start < 0 ? 0 : start));
        const hit = order.find(([, , o]) => o.html && has(o.html));
        if (!hit) { FW.status(t('The search item was not found.')); return false; }
        pos = { s: hit[0], o: hit[1] }; Ed.go(hit[0]); Ed.select([hit[2].id]); return false;
      } });
  }

  // ================================================================ printing
  function printPages(opts = {}) {
    const p = pres(); const what = opts.what || 'slides';
    const list = p.slides.map((s, i) => i).filter(i => opts.hidden || !p.slides[i].hidden);
    let html = ''; let pw, ph;
    const slideImg = (i, w) => { const sl = P.renderSlide(p, p.slides[i], i, {}); const sc = w / p.size.w; return `<div style="position:relative;width:${w}px;height:${p.size.h * sc}px;overflow:hidden;border:1px solid #bbb;flex:none"><div style="transform:scale(${sc});transform-origin:0 0;position:absolute;left:0;top:0">${sl.outerHTML}</div></div>`; };
    if (what === 'slides') {
      pw = 11.69; ph = 8.27;
      const avail = Math.min((pw - 0.6) * 96, (ph - 0.6) * 96 * p.size.w / p.size.h);
      for (const i of list) html += `<div class="print-page" style="width:${pw}in;height:${ph}in;display:grid;place-items:center;background:#fff">${slideImg(i, avail)}</div>`;
    } else if (what === 'notes') {
      pw = 8.27; ph = 11.69;
      for (const i of list) html += `<div class="print-page" style="width:${pw}in;height:${ph}in;padding:0.6in;box-sizing:border-box;background:#fff;display:flex;flex-direction:column;align-items:center;gap:24px">${slideImg(i, (pw - 1.2) * 96)}<div style="align-self:stretch;font:12pt Calibri,Tahoma;white-space:pre-wrap" dir="auto">${esc(p.slides[i].notes || '')}</div><div style="margin-top:auto;font:9pt Calibri">${Suite.digits(i + 1, p.rtl)}</div></div>`;
    } else {
      const per = +what.replace('handout', '') || 6; pw = 8.27; ph = 11.69;
      const cols = per <= 3 ? 1 : 2, rows = Math.ceil(per / cols); const w = cols === 1 ? 3.6 * 96 : 3.4 * 96;
      for (let k = 0; k < list.length; k += per) {
        const chunk = list.slice(k, k + per);
        html += `<div class="print-page" style="width:${pw}in;height:${ph}in;padding:0.5in;box-sizing:border-box;background:#fff;display:grid;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr);gap:16px;place-items:center"${p.rtl ? ' dir="rtl"' : ''}>${chunk.map(i => per === 3 ? `<div style="display:flex;gap:16px;align-items:center;width:100%">${slideImg(i, w)}<div style="flex:1;align-self:stretch;background:repeating-linear-gradient(transparent 0 27px,#bbb 27px 28px)"></div></div>` : slideImg(i, w)).join('')}</div>`;
      }
    }
    const n = (html.match(/class="print-page"/g) || []).length;
    return { html, css: '#print-root [data-anim]{visibility:visible!important}', width: pw, height: ph, count: AR() ? Suite.digits(n, true) + ' صفحة' : n + (n === 1 ? ' page' : ' pages') };
  }

  // ================================================================ templates
  const TPL = { blank: { title: 'Blank presentation', icon: 'slidesIcon' }, lecture: { title: 'Lecture', icon: 'newSlide' }, business: { title: 'Business plan', icon: 'chColumn' }, school: { title: 'School lesson', icon: 'notesPage' }, report: { title: 'Project report', icon: 'layout' } };
  function newPres(tpl) {
    const ar = AR();
    const theme = { blank: 'noon', lecture: 'kufi', business: 'night', school: 'palm', report: 'desert' }[tpl] || FW.settings.slidesTheme || 'noon';
    const p = P.blank(FW.settings.slideSize || 'wide', theme); p.rtl = ar;
    const add = (layout, title, body, notes) => { const s = P.newSlide(p, layout); const tO = s.objs.find(o => o.ph === 'title'); if (tO && title) tO.html = P.htmlFromText(title); const bO = s.objs.find(o => o.ph === 'body' || o.ph === 'subtitle'); if (bO && body) bO.html = P.htmlFromText(body); if (notes) s.notes = notes; p.slides.push(s); return s; };
    if (!tpl || tpl === 'blank') { add('title'); return p; }
    const T = {
      lecture: ar ? [['title', 'عنوان المحاضرة', 'اسم المحاضر — القسم'], ['titleContent', 'أهداف المحاضرة', 'الهدف الأول\nالهدف الثاني\nالهدف الثالث'], ['section', 'المحور الأول', 'مقدمة عامة'], ['twoContent', 'مقارنة', ''], ['titleContent', 'الخلاصة', 'النقطة الرئيسية الأولى\nالنقطة الرئيسية الثانية'], ['title', 'شكراً لحسن الإصغاء', 'أسئلة؟']] : [['title', 'Lecture Title', 'Lecturer — Department'], ['titleContent', 'Learning Objectives', 'Objective one\nObjective two\nObjective three'], ['section', 'Part One', 'Introduction'], ['twoContent', 'Comparison', ''], ['titleContent', 'Summary', 'Key point one\nKey point two'], ['title', 'Thank You', 'Questions?']],
      business: ar ? [['title', 'خطة العمل', 'اسم الشركة'], ['titleContent', 'المشكلة', 'ما الحاجة التي نعالجها؟'], ['titleContent', 'الحل', 'منتجنا أو خدمتنا'], ['titleContent', 'السوق', 'حجم السوق والعملاء'], ['titleContent', 'الخطة المالية', 'الإيرادات المتوقعة\nالتكاليف\nنقطة التعادل'], ['titleContent', 'الفريق', 'أعضاء الفريق وأدوارهم']] : [['title', 'Business Plan', 'Company name'], ['titleContent', 'The Problem', 'What need do we address?'], ['titleContent', 'Our Solution', 'Product or service'], ['titleContent', 'The Market', 'Market size and customers'], ['titleContent', 'Financial Plan', 'Expected revenue\nCosts\nBreak-even point'], ['titleContent', 'The Team', 'Members and roles']],
      school: ar ? [['title', 'عنوان الدرس', 'المادة — الصف'], ['titleContent', 'أهداف الدرس', 'في نهاية الدرس سيكون الطالب قادراً على:\nالهدف الأول\nالهدف الثاني'], ['titleContent', 'المفاهيم الأساسية', 'المفهوم الأول\nالمفهوم الثاني'], ['twoContent', 'أمثلة', ''], ['titleContent', 'التقويم', 'سؤال 1\nسؤال 2'], ['titleContent', 'الواجب البيتي', '']] : [['title', 'Lesson Title', 'Subject — Grade'], ['titleContent', 'Lesson Objectives', 'By the end of the lesson students will be able to:\nObjective one\nObjective two'], ['titleContent', 'Key Concepts', 'Concept one\nConcept two'], ['twoContent', 'Examples', ''], ['titleContent', 'Check Your Understanding', 'Question 1\nQuestion 2'], ['titleContent', 'Homework', '']],
      report: ar ? [['title', 'تقرير المشروع', 'الفترة'], ['titleContent', 'ملخص', 'أبرز الإنجازات'], ['titleContent', 'التقدم', 'ما تم إنجازه\nقيد التنفيذ\nالمتأخر'], ['titleContent', 'المخاطر', 'المخاطر وخطط المعالجة'], ['titleContent', 'الخطوات القادمة', '']] : [['title', 'Project Report', 'Reporting period'], ['titleContent', 'Summary', 'Highlights'], ['titleContent', 'Progress', 'Done\nIn progress\nDelayed'], ['titleContent', 'Risks', 'Risks and mitigations'], ['titleContent', 'Next Steps', '']],
    }[tpl];
    for (const [l, a, b] of T) add(l, a, b);
    return p;
  }

  // ================================================================ commands
  const sizeOf = () => parseFloat(FW.fromHindi($('#font-size').value)) || 18;
  const cmds = {
    undo: () => Ed.undo(), redo: () => Ed.redo(),
    copy: () => { if (Ed.editing) document.execCommand('copy'); else { stageWrap.focus(); document.execCommand('copy'); } },
    cut: () => { if (Ed.editing) document.execCommand('cut'); else { stageWrap.focus(); document.execCommand('cut'); } },
    paste: pasteCmd,
    formatPainter: () => { const o = Ed.selObjs()[0]; if (!o) return; const st = { fill: o.fill, line: o.line, lineW: o.lineW, color: o.color, defSize: o.defSize }; FW.status(t('Click an object to apply the formatting.')); const prev = Ed.onSelect; Ed.onSelect = () => { prev(); const tgt = Ed.selObjs()[0]; if (tgt && tgt !== o) { Ed.onSelect = prev; Ed.change('Format Painter', () => { if (tgt.type === 'shape') Object.assign(tgt, st); else { tgt.color = st.color; tgt.defSize = st.defSize; } }); } }; },
    newSlide: () => { const s = Ed.addSlide(); void s; },
    resetSlide: () => Ed.resetSlide(), deleteSlide: () => Ed.deleteSlide(), duplicateSlide: () => Ed.duplicateSlide(),
    bold: () => Ed.runCmd('Bold', { fontWeight: isOn('bold') ? 'normal' : 'bold' }, Ed.editing ? ['bold'] : null),
    italic: () => Ed.runCmd('Italic', { fontStyle: isOn('italic') ? 'normal' : 'italic' }, Ed.editing ? ['italic'] : null),
    underline: () => Ed.runCmd('Underline', { textDecoration: isOn('underline') ? 'none' : 'underline' }, Ed.editing ? ['underline'] : null),
    strike: () => Ed.runCmd('Strikethrough', { textDecoration: isOn('strikeThrough') ? 'none' : 'line-through' }, Ed.editing ? ['strikeThrough'] : null),
    growFont: () => { const s = sizeOf(); setSize(P_SIZES.find(x => x > s) || s + 4); },
    shrinkFont: () => { const s = sizeOf(); setSize(P_SIZES.slice().reverse().find(x => x < s) || Math.max(4, s - 2)); },
    clearFormat: () => { if (Ed.editing) { document.execCommand('removeFormat'); Ed.saveText(); return; } Ed.change('Clear Formatting', () => Ed.selObjs().forEach(o => { const d = document.createElement('div'); d.innerHTML = o.html || ''; d.querySelectorAll('[style]').forEach(x => { const al = x.style.textAlign; x.removeAttribute('style'); if (al) x.style.textAlign = al; }); o.html = d.innerHTML; o.color = null; })); },
    fontColor: () => applyColor(lastColor),
    bullets: () => Ed.paraCmd('Bullets', (p) => { const o = Ed.selObjs()[0]; const bodyBul = o && o.bullets; if (bodyBul) { if (p.classList.contains('nb') || p.classList.contains('nl')) { p.classList.remove('nb', 'nl'); } else p.classList.add('nb'); } else { p.classList.remove('nl'); p.classList.toggle('bl'); } }),
    numbering: () => Ed.paraCmd('Numbering', (p) => { p.classList.remove('bl', 'nb'); p.classList.toggle('nl'); }),
    indent: () => Ed.indent(1), outdent: () => Ed.indent(-1),
    alignLeft: () => Ed.paraCmd('Align', (p) => { p.style.textAlign = 'left'; }), alignCenter: () => Ed.paraCmd('Align', (p) => { p.style.textAlign = 'center'; }),
    alignRight: () => Ed.paraCmd('Align', (p) => { p.style.textAlign = 'right'; }), justify: () => Ed.paraCmd('Align', (p) => { p.style.textAlign = 'justify'; }),
    rtl: () => Ed.paraCmd('Text Direction', (p) => { p.setAttribute('dir', 'rtl'); if (!p.style.textAlign || p.style.textAlign === 'left') p.style.textAlign = ''; }),
    ltr: () => Ed.paraCmd('Text Direction', (p) => { p.setAttribute('dir', 'ltr'); if (p.style.textAlign === 'right') p.style.textAlign = ''; }),
    find: () => findReplace(false), replace: () => findReplace(true),
    selectAll: () => { if (Ed.editing) { document.execCommand('selectAll'); return; } Ed.select(Ed.slide().objs.filter(o => !o.locked).map(o => o.id)); },
    insertPicture: async () => { const src = await host.imageDialog(); if (src) addPicture(src); },
    insertChart: insertChartDialog, textBox: () => { Ed.drawMode = 'textbox'; stageWrap.classList.add('drawing'); FW.status(t('Click and drag on the slide to draw the text box.')); },
    headerFooter, slideNumber: () => Ed.change('Slide Number', () => { pres().hf.num = !pres().hf.num; }),
    dateTime: () => Ed.change('Date & Time', () => { pres().hf.date = !pres().hf.date; }),
    symbol: symbolDialog,
    presRTL: () => { Ed.change('Right-to-Left Presentation', () => { const p = pres(); p.rtl = !p.rtl; for (const s of p.slides) for (const o of s.objs) { if (!o.html || o.type === 'image') continue; const d = document.createElement('div'); d.innerHTML = o.html; d.querySelectorAll('p').forEach(x => { if (p.rtl && !x.getAttribute('dir') && !/[A-Za-z]/.test(x.textContent.replace(/[^\p{L}]/gu, '').slice(0, 1))) x.setAttribute('dir', 'rtl'); if (!p.rtl && x.getAttribute('dir') === 'rtl' && !FW.isRTLText(x.textContent)) x.removeAttribute('dir'); }); o.html = d.innerHTML; } }); },
    previewTransition, transAll: () => Ed.change('Apply To All', () => { const tr = { ...Ed.slide().transition }; pres().slides.forEach(s => { s.transition = { ...tr }; }); }),
    previewAnim, animEarlier: () => moveAnim(-1), animLater: () => moveAnim(1), animPane: () => FW.openMenu($('[data-cmd=animPane]'), animPane()),
    showStart: () => startShow(0), showCurrent: () => startShow(Ed.cur()),
    hideSlide: () => Ed.change('Hide Slide', () => { Ed.slide().hidden = !Ed.slide().hidden; }),
    viewNormal: () => setView('normal'), viewSorter: () => setView('sorter'), viewReading: () => startShow(Ed.cur()),
    zoomDialog, zoomFit: () => Ed.setZoom(null), zoomIn: () => Ed.setZoom(Math.min(4, Ed.scale + 0.1)), zoomOut: () => Ed.setZoom(Math.max(0.1, Ed.scale - 0.1)),
    bringFront: () => Ed.order('front'), sendBack: () => Ed.order('back'), deleteObj: () => Ed.deleteSelection(),
    rowAbove: () => tableEdit('rowAbove'), rowBelow: () => tableEdit('rowBelow'), delRow: () => tableEdit('delRow'), colLeft: () => tableEdit('colLeft'), colRight: () => tableEdit('colRight'), delCol: () => tableEdit('delCol'),
    fontDialog: async () => { const r = await FW.dialog({ title: t('Font'), width: 360, body: `<div class="fld-row"><label>${esc(t('Font:'))}</label><input id="fd-f" value="${esc($('#font-name').value)}" list="fd-list" style="flex:1"><datalist id="fd-list">${FW.fonts.map(f => `<option value="${esc(f)}">`).join('')}</datalist></div><div class="fld-row"><label>${esc(t('Size:'))}</label><input id="fd-s" value="${esc($('#font-size').value)}" style="width:60px"></div>` }); if (r.value !== 'ok') return; const f = r.el.querySelector('#fd-f').value.trim(); if (f) setFont(f); const sz = parseFloat(FW.fromHindi(r.el.querySelector('#fd-s').value)); if (sz) setSize(sz); },
  };
  const P_SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96];
  const isOn = (k) => $(`#ribbon [data-state="${k}"]`) && $(`#ribbon [data-state="${k}"]`).classList.contains('checked');
  function setSize(sz) { if (Ed.editing) Ed.runCmd('Font Size', { fontSize: sz + 'pt' }); else Ed.change('Font Size', () => Ed.selObjs().forEach(o => { if (o.type === 'image') return; const d = document.createElement('div'); d.innerHTML = o.html || ''; d.querySelectorAll('p, td').forEach(p => { p.querySelectorAll('[style]').forEach(x => { x.style.fontSize = ''; }); if (p.dataset.lvl) p.style.fontSize = ''; }); o.html = d.innerHTML; o.defSize = sz; o.autoShrink = null; })); setTimeout(updateRibbon, 30); }
  function setFont(f) { if (Ed.editing) { document.execCommand('styleWithCSS', false, true); document.execCommand('fontName', false, f); Ed.saveText(); } else Ed.runCmd('Font', { fontFamily: `'${f}'` }); }
  let lastColor = '#C00000';
  function applyColor(c) { if (Ed.editing) { document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, c); Ed.saveText(); } else Ed.change('Font Color', () => Ed.selObjs().forEach(o => { if (o.type === 'image') return; const d = document.createElement('div'); d.innerHTML = o.html || ''; d.querySelectorAll('[style]').forEach(x => { x.style.color = ''; }); o.html = d.innerHTML; o.color = c; })); }
  $('#font-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); setFont($('#font-name').value.trim()); } });
  $('#font-size').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); setSize(sizeOf()); } });
  $('#font-name').addEventListener('mousedown', () => { Ed._keepSel = saveRange(); });
  const saveRange = () => { const s = getSelection(); return s.rangeCount ? s.getRangeAt(0).cloneRange() : null; };
  ['#obj-w', '#obj-h'].forEach(id => $(id).addEventListener('change', () => { const o = Ed.selObjs()[0]; if (!o) return; const w = +$('#obj-w').value, h = +$('#obj-h').value; Ed.change('Size', () => { if (o.type === 'image' && id === '#obj-w') { o.h = Math.round(o.h * w / o.w); } if (o.type === 'image' && id === '#obj-h') { o.w = Math.round(o.w * h / o.h); } if (id === '#obj-w') o.w = Math.max(5, w); else o.h = Math.max(5, h); }); }));
  $('#hide-decor').addEventListener('change', (e) => Ed.change('Hide Background Graphics', () => { Ed.slide().hideDecor = e.target.checked; }));
  $('#v-grid').addEventListener('change', (e) => { Ed.showGrid = e.target.checked; Ed.renderStage(); });
  $('#v-notes').addEventListener('change', (e) => { document.body.classList.toggle('no-notes', !e.target.checked); Ed.layoutStage(); });
  $('#v-snap').addEventListener('change', (e) => { Ed.snap = e.target.checked; });

  // ================================================================ menus
  const shapeIcon = (k) => `<svg width="20" height="20" viewBox="-4 -4 108 108">${P.SHAPES[k].line ? `<path d="${P.SHAPES[k].d(100, 100)}" stroke="#2f4442" stroke-width="10" fill="none"/>` : `<path d="${P.SHAPES[k].d(100, 100)}" fill="#e7efe9" stroke="#2f4442" stroke-width="6"/>`}</svg>`;
  const layoutIcon = (k) => `<svg width="92" height="52" viewBox="0 0 92 52"><rect x=".5" y=".5" width="91" height="51" fill="#fff" stroke="#bbb"/>${P.LAYOUTS[k].ph.map(d => `<rect x="${d.x * 92 + 1}" y="${d.y * 52 + 1}" width="${d.w * 92 - 2}" height="${d.h * 52 - 2}" fill="${d.ph === 'title' ? '#f6d3c5' : '#eef1ef'}" stroke="#c4cdcb" stroke-dasharray="2 1"/>`).join('')}</svg>`;
  const layoutGrid = (onPick) => { const el = document.createElement('div'); el.className = 'layout-grid'; el.innerHTML = Object.entries(P.LAYOUTS).map(([k, L]) => `<button data-l="${k}">${layoutIcon(k)}<span>${esc(t(L.name))}</span></button>`).join(''); el.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b) { FW.closeMenus(); onPick(b.dataset.l); } }); return [{ element: el }]; };
  const colorMenu = (onPick, none) => [{ element: FW.palette({ onPick: (c) => onPick(c ? '#' + c : null), none: none ? t(none) : null, autoLabel: none ? null : t('Automatic') }) }];
  const menus = {
    pasteMenu: () => [{ label: t('Paste'), icon: 'paste', action: pasteCmd }, { label: t('Keep Text Only'), action: async () => { let tx = ''; try { tx = await navigator.clipboard.readText(); } catch {} if (tx) insertTextAtCaret(tx); } }],
    newSlideMenu: () => layoutGrid((l) => Ed.addSlide(l)).concat([{ sep: true }, { label: t('Duplicate Selected Slides'), icon: 'duplicate', action: () => Ed.duplicateSlide() }]),
    layoutMenu: () => layoutGrid((l) => Ed.setLayout(l)),
    fontMenu: () => FW.fonts.map(f => ({ html: `<span style="font-family:'${esc(f)}'">${esc(f)}</span>`, label: f, action: () => setFont(f) })),
    sizeMenu: () => P_SIZES.map(s => ({ label: String(s), action: () => setSize(s) })),
    caseMenu: () => [['Sentence case.', (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()], ['lowercase', (s) => s.toLowerCase()], ['UPPERCASE', (s) => s.toUpperCase()], ['Capitalize Each Word', (s) => s.replace(/\b\p{L}/gu, c => c.toUpperCase())]].map(([l, f]) => ({ label: t(l), action: () => Ed.paraCmd('Change Case', (p) => { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) n.nodeValue = f(n.nodeValue); }) })),
    fontColorMenu: () => colorMenu((c) => { lastColor = c || '#000000'; applyColor(lastColor); }),
    spacingMenu: () => ['1.0', '1.15', '1.5', '2.0', '2.5', '3.0'].map(v => ({ label: v, action: () => Ed.paraCmd('Line Spacing', (p) => { p.style.lineHeight = String(1.2 * +v); }) })),
    vAlignMenu: () => [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']].map(([k, l]) => ({ label: t(l), checked: Ed.selObjs()[0] && Ed.selObjs()[0].va === k, action: () => Ed.change('Align Text', () => Ed.selObjs().forEach(o => { o.va = k; })) })),
    shapesMenu: () => { const el = document.createElement('div'); el.className = 'shape-grid'; el.innerHTML = Object.entries(P.SHAPES).map(([k, s]) => `<button data-s="${k}" title="${esc(t(s.name))}">${shapeIcon(k)}</button>`).join('') + `<button data-s="textbox" title="${esc(t('Text Box'))}">${FW.icon('textbox', 20)}</button>`; el.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; FW.closeMenus(); if (Ed.editing) Ed.endEdit(); Ed.drawMode = b.dataset.s; stageWrap.classList.add('drawing'); FW.status(t('Click and drag on the slide to draw the shape.')); }); return [{ element: el }]; },
    arrangeMenu: () => [{ header: t('Order Objects') }, { label: t('Bring to Front'), icon: 'bringFwd', action: () => Ed.order('front') }, { label: t('Send to Back'), icon: 'sendBack', action: () => Ed.order('back') }, { label: t('Bring Forward'), action: () => Ed.order('forward') }, { label: t('Send Backward'), action: () => Ed.order('backward') }, { header: t('Position Objects') }, { label: t('Align'), icon: 'align', sub: menus.alignMenu() }, { label: t('Rotate'), icon: 'rotate', sub: menus.rotateMenu() }],
    alignMenu: () => [['left', 'Align Left'], ['center', 'Align Center'], ['right', 'Align Right'], ['top', 'Align Top'], ['middle', 'Align Middle'], ['bottom', 'Align Bottom']].map(([k, l]) => ({ label: t(l), action: () => Ed.align(k) })),
    rotateMenu: () => [{ label: t('Rotate Right 90°'), action: () => Ed.change('Rotate', () => Ed.selObjs().forEach(o => { o.rot = ((o.rot || 0) + 90) % 360; })) }, { label: t('Rotate Left 90°'), action: () => Ed.change('Rotate', () => Ed.selObjs().forEach(o => { o.rot = ((o.rot || 0) + 270) % 360; })) }, { label: t('Reset Rotation'), action: () => Ed.change('Rotate', () => Ed.selObjs().forEach(o => { o.rot = 0; })) }],
    shapeFillMenu: () => [...pres().theme.accents.map((c, i) => ({ iconHTML: `<span style="width:14px;height:14px;display:block;background:${c};border:1px solid #888"></span>`, label: `${t('Accent')} ${i + 1}`, action: () => setShape({ fill: 'accent' + (i + 1) }) })), { sep: true }, { label: t('Other Colors'), sub: () => colorMenu((c) => setShape({ fill: c || 'none' }), 'No Fill') }, { label: t('No Fill'), action: () => setShape({ fill: 'none' }) }],
    shapeOutlineMenu: () => [...pres().theme.accents.map((c, i) => ({ iconHTML: `<span style="width:14px;height:14px;display:block;border:3px solid ${c}"></span>`, label: `${t('Accent')} ${i + 1}`, action: () => setShape({ line: 'accent' + (i + 1), lineW: (Ed.selObjs()[0] && Ed.selObjs()[0].lineW) || 2 }) })), { sep: true }, { label: t('Other Colors'), sub: () => colorMenu((c) => setShape({ line: c || 'none', lineW: 2 }), 'No Outline') }, { label: t('No Outline'), action: () => setShape({ line: 'none' }) }, { label: t('Weight'), sub: menus.outlineWidthMenu() }, { label: t('Dashes'), sub: [{ label: t('Solid'), action: () => setShape({ dash: null }) }, { label: t('Dash'), action: () => setShape({ dash: '6 4' }) }, { label: t('Dot'), action: () => setShape({ dash: '2 3' }) }] }],
    outlineWidthMenu: () => [0.75, 1, 1.5, 2.25, 3, 4.5, 6].map(w => ({ label: `${w} pt`, action: () => setShape({ lineW: w * 4 / 3, line: (Ed.selObjs()[0] && Ed.selObjs()[0].line !== 'none' && Ed.selObjs()[0].line) || 'text' }) })),
    quickStyleMenu: () => { const el = document.createElement('div'); el.className = 'shape-grid'; el.style.gridTemplateColumns = 'repeat(4,46px)'; el.innerHTML = QUICK_STYLES().map((q, i) => `<button data-qs="${i}" style="width:46px;height:34px"><span class="qs-tile" style="background:${q.fill === 'none' ? '#fff' : P.themeColor(pres().theme, q.fill)};border:2px solid ${q.line === 'none' ? 'transparent' : P.themeColor(pres().theme, q.line)};color:${q.color ? P.themeColor(pres().theme, q.color) : '#fff'}">Abc</span></button>`).join(''); el.addEventListener('click', (e) => { const b = e.target.closest('[data-qs]'); if (!b) return; FW.closeMenus(); $('#qs-gallery [data-qs="' + b.dataset.qs + '"]').click(); }); return [{ element: el }]; },
    tableMenu: () => { const el = document.createElement('div'); el.className = 'tbl-picker'; el.innerHTML = `<div class="tp-label" style="margin-bottom:4px">${esc(t('Insert Table'))}</div><div class="cells">${Array.from({ length: 80 }, (_, i) => `<div data-r="${Math.floor(i / 10)}" data-c="${i % 10}"></div>`).join('')}</div>`; el.addEventListener('mouseover', (e) => { const c = e.target.closest('[data-r]'); if (!c) return; const R = +c.dataset.r, C = +c.dataset.c; el.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', +x.dataset.r <= R && +x.dataset.c <= C)); el.querySelector('.tp-label').textContent = `${Suite.digits(C + 1, AR())}×${Suite.digits(R + 1, AR())} ${t('Table')}`; }); el.addEventListener('click', (e) => { const c = e.target.closest('[data-r]'); if (!c) return; FW.closeMenus(); insertTable(+c.dataset.r + 1, +c.dataset.c + 1); }); return [{ element: el }]; },
    slideSizeMenu: () => Object.entries(P.SIZES).map(([k, s]) => ({ label: t(s.label), checked: pres().size.key === k, action: () => resize(k) })),
    bgMenu: () => {
      const th = pres().theme; const sw = (bg) => `<span style="width:22px;height:16px;display:block;border:1px solid #888;background:${P.bgCSS(bg)}"></span>`;
      const opts = [null, { type: 'solid', color: '#FFFFFF' }, { type: 'solid', color: '#F2F2F2' }, { type: 'solid', color: '#1F2A2A' }, { type: 'solid', color: tint(th.accents[0], 0.85) }, { type: 'grad', c1: tint(th.accents[0], 0.6), c2: '#FFFFFF', angle: 180 }, { type: 'grad', c1: th.accents[0], c2: th.accents[1], angle: 135 }, { type: 'grad', c1: '#13233A', c2: '#2B4C7E', angle: 180 }];
      return opts.map((bg, i) => ({ iconHTML: sw(bg || th.bg), label: i === 0 ? t('Theme Background') : bg.type === 'grad' ? t('Gradient') : t('Solid Color'), action: () => setBg(bg) })).concat([{ sep: true }, { label: t('Other Color...'), sub: () => colorMenu((c) => setBg(c ? { type: 'solid', color: c } : null), 'Theme Background') }, { label: t('Picture...'), icon: 'picture', action: async () => { const src = await host.imageDialog(); if (src) setBg({ type: 'image', src }); } }, { sep: true }, { label: t('Apply to All Slides'), action: () => { const bg = Ed.slide().bg; Ed.change('Background', () => pres().slides.forEach(s => { s.bg = bg ? { ...bg } : null; })); } }]);
    },
  };
  function setShape(patch) { const objs = Ed.selObjs().filter(o => o.type === 'shape' || o.type === 'text' || o.type === 'image'); if (!objs.length) return; Ed.change('Shape Format', () => objs.forEach(o => { if (o.type === 'text' && (patch.fill || patch.line)) { o.type = 'shape'; o.shape = 'rect'; o.fill = o.fill || 'none'; o.line = o.line || 'none'; o.color = o.color || 'text'; } Object.assign(o, patch); })); }
  function setBg(bg) { Ed.change('Background', () => { Ed.slide().bg = bg; }); }
  function resize(k) {
    const p = pres(); if (p.size.key === k) return; const ns = P.SIZES[k]; const sx = ns.w / p.size.w;
    Ed.change('Slide Size', () => { p.size = { ...ns, key: k }; p.slides.forEach(s => s.objs.forEach(o => { o.x = Math.round(o.x * sx); if (o.type === 'image') { const ow = o.w; o.w = Math.round(o.w * sx); o.h = Math.round(o.h * o.w / ow); } else o.w = Math.round(o.w * sx); })); });
    Ed.setZoom(null);
  }

  // ================================================================ context menus and keyboard
  stageWrap.addEventListener('contextmenu', (e) => {
    e.preventDefault(); if (Ed.editing) { FW.openMenu(null, [{ label: t('Cut'), icon: 'cut', action: () => document.execCommand('cut') }, { label: t('Copy'), icon: 'copy', action: () => document.execCommand('copy') }, { label: t('Paste'), icon: 'paste', action: pasteCmd }, { sep: true }, { label: t('Font...'), action: cmds.fontDialog }, { label: t('Bullets'), icon: 'bullets', action: cmds.bullets }, { label: t('Right-to-Left Text Direction'), icon: 'rtlPara', action: cmds.rtl }, { label: t('Left-to-Right Text Direction'), icon: 'ltrPara', action: cmds.ltr }], { at: { x: e.clientX, y: e.clientY } }); return; }
    const at = { x: e.clientX, y: e.clientY };
    if (Ed.sel.length) FW.openMenu(null, [{ label: t('Cut'), icon: 'cut', action: cmds.cut }, { label: t('Copy'), icon: 'copy', action: cmds.copy }, { label: t('Paste'), icon: 'paste', action: pasteCmd }, { sep: true }, { label: t('Bring to Front'), icon: 'bringFwd', action: () => Ed.order('front') }, { label: t('Send to Back'), icon: 'sendBack', action: () => Ed.order('back') }, { label: t('Align'), icon: 'align', sub: menus.alignMenu() }, { sep: true }, { label: t('Animation'), icon: 'animation', sub: ANIMS.map(([k, l]) => ({ label: t(l), action: () => setAnim(k) })) }, { label: t('Delete'), icon: 'deleteTB', action: () => Ed.deleteSelection() }], { at });
    else FW.openMenu(null, [{ label: t('Paste'), icon: 'paste', action: pasteCmd }, { sep: true }, { label: t('Layout'), icon: 'layout', sub: Object.entries(P.LAYOUTS).map(([k, L]) => ({ label: t(L.name), checked: Ed.slide().layout === k, action: () => Ed.setLayout(k) })) }, { label: t('Reset Slide'), icon: 'resetSlide', action: () => Ed.resetSlide() }, { label: t('Format Background'), icon: 'background', sub: menus.bgMenu() }, { sep: true }, { label: t('New Slide'), icon: 'newSlide', action: () => Ed.addSlide() }], { at });
  });
  Ed.onThumbMenu = (e) => FW.openMenu(null, [{ label: t('Cut'), icon: 'cut', action: () => { clip = { slides: [JSON.parse(JSON.stringify(Ed.slide()))] }; Ed.deleteSlide(); } }, { label: t('Copy'), icon: 'copy', action: () => { clip = { slides: [JSON.parse(JSON.stringify(Ed.slide()))] }; } }, { label: t('Paste'), icon: 'paste', disabled: !(clip && clip.slides), action: () => pasteClip('', '') }, { sep: true }, { label: t('New Slide'), icon: 'newSlide', action: () => Ed.addSlide() }, { label: t('Duplicate Slide'), icon: 'duplicate', action: () => Ed.duplicateSlide() }, { label: t('Delete Slide'), icon: 'deleteSlide', action: () => Ed.deleteSlide() }, { sep: true }, { label: t('Layout'), icon: 'layout', sub: Object.entries(P.LAYOUTS).map(([k, L]) => ({ label: t(L.name), checked: Ed.slide().layout === k, action: () => Ed.setLayout(k) })) }, { label: t('Hide Slide'), icon: 'hide', checked: Ed.slide().hidden, action: cmds.hideSlide }], { at: { x: e.clientX, y: e.clientY } });
  Ed.onNewSlide = () => Ed.addSlide();
  function keydown(e) {
    if (show) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    const run = (f) => { e.preventDefault(); f(); };
    if (e.key === 'F5' && e.shiftKey) return run(() => startShow(Ed.cur()));
    if (e.key === 'F5') return run(() => startShow(0));
    if (ctrl && !e.shiftKey && k === 'z') return run(() => Ed.undo());
    if (ctrl && !e.shiftKey && k === 'y') return run(() => Ed.redo());
    if (ctrl && !e.shiftKey && k === 'm') return run(() => Ed.addSlide());
    if (ctrl && !e.shiftKey && k === 'f') return run(() => findReplace(false));
    if (ctrl && !e.shiftKey && k === 'h') return run(() => findReplace(true));
    if (ctrl && e.shiftKey && (e.key === '>' || e.code === 'Period')) return run(cmds.growFont);
    if (ctrl && e.shiftKey && (e.key === '<' || e.code === 'Comma')) return run(cmds.shrinkFont);
    if (ctrl && !e.shiftKey && ['l', 'e', 'r', 'j'].includes(k) && (Ed.editing || Ed.sel.length)) return run({ l: cmds.alignLeft, e: cmds.alignCenter, r: cmds.alignRight, j: cmds.justify }[k]);
    if (ctrl && e.shiftKey && e.key === 'Control') return;
    if (Ed.editing) {
      if (ctrl && !e.shiftKey && (k === 'b' || k === 'i' || k === 'u')) return run(cmds[{ b: 'bold', i: 'italic', u: 'underline' }[k]]);
      return;
    }
    const tag = document.activeElement && document.activeElement.tagName;
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (document.activeElement === $('#thumbs')) { if (ctrl && k === 'd') return run(() => Ed.duplicateSlide()); return; }
    if (ctrl && !e.shiftKey && k === 'd') return run(() => { if (Ed.sel.length) { const objs = Ed.selObjs().map(o => ({ ...JSON.parse(JSON.stringify(o)), id: P.uid(), x: o.x + 20, y: o.y + 20, ph: null })); Ed.change('Duplicate', () => Ed.slide().objs.push(...objs)); Ed.select(objs.map(o => o.id)); } else Ed.duplicateSlide(); });
    if (ctrl && !e.shiftKey && k === 'a') return run(cmds.selectAll);
    if (ctrl && (k === 'b' || k === 'i' || k === 'u') && Ed.sel.length) return run(cmds[{ b: 'bold', i: 'italic', u: 'underline' }[k]]);
    if (Ed.sel.length) {
      const step = e.shiftKey ? 1 : 8;
      if (e.key === 'Delete' || e.key === 'Backspace') return run(() => Ed.deleteSelection());
      if (e.key === 'ArrowLeft') return run(() => Ed.nudge(-step, 0)); if (e.key === 'ArrowRight') return run(() => Ed.nudge(step, 0));
      if (e.key === 'ArrowUp') return run(() => Ed.nudge(0, -step)); if (e.key === 'ArrowDown') return run(() => Ed.nudge(0, step));
      if (e.key === 'Escape') return run(() => Ed.select([]));
      if (e.key === 'Enter' || e.key === 'F2') { const o = Ed.selObjs()[0]; if (o && o.type !== 'image') return run(() => Ed.startEdit(o.id)); }
      if (e.key === 'Tab') return run(() => { const objs = Ed.slide().objs; const i = objs.findIndex(o => o.id === Ed.sel[0]); Ed.select([objs[(i + (e.shiftKey ? -1 : 1) + objs.length) % objs.length].id]); });
      // typing over a selected text box replaces its text
      if (e.key.length === 1 && !ctrl && !e.altKey) { const o = Ed.selObjs()[0]; if (o && o.type !== 'image' && Ed.sel.length === 1) { Ed.startEdit(o.id); const tx = Ed.editEl(); if (tx && (o.ph ? P.isEmptyHTML(o.html) : false)) { /* typing goes into the empty placeholder */ } return; } }
    } else {
      if (e.key === 'PageDown' || e.key === 'ArrowDown' || e.key === 'ArrowRight') return run(() => Ed.go(Ed.cur() + 1));
      if (e.key === 'PageUp' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') return run(() => Ed.go(Ed.cur() - 1));
      if (e.key === 'Home') return run(() => Ed.go(0)); if (e.key === 'End') return run(() => Ed.go(pres().slides.length - 1));
      if (e.key === 'Tab') { const o = Ed.slide().objs[0]; if (o) return run(() => Ed.select([o.id])); }
    }
    if (e.key === 'Escape' && Ed.drawMode) { Ed.drawMode = null; stageWrap.classList.remove('drawing'); }
  }

  // ================================================================ Arabic interface
  FW.addTranslations({
    'Presentation': 'عرض تقديمي', 'Design': 'تصميم', 'Transitions': 'انتقالات', 'Animations': 'حركات', 'Slide Show': 'عرض الشرائح', 'Drawing Tools': 'أدوات الرسم', 'Table Tools': 'أدوات الجدول', 'Table': 'جدول', 'Format': 'تنسيق',
    'New|Slide': 'شريحة|جديدة', 'New Slide': 'شريحة جديدة', 'Layout': 'تخطيط', 'Reset': 'إعادة تعيين', 'Delete': 'حذف', 'Slides': 'الشرائح', 'Font': 'الخط', 'Paragraph': 'فقرة', 'Drawing': 'رسم', 'Editing': 'تحرير', 'Clipboard': 'الحافظة',
    'Increase Font Size (Ctrl+Shift+>)': 'تكبير حجم الخط (Ctrl+Shift+>)', 'Decrease Font Size (Ctrl+Shift+<)': 'تصغير حجم الخط (Ctrl+Shift+<)', 'Clear All Formatting': 'مسح كل التنسيقات', 'Decrease List Level': 'إنقاص مستوى القائمة', 'Increase List Level': 'زيادة مستوى القائمة', 'Line Spacing': 'تباعد الأسطر', 'Align Text': 'محاذاة النص',
    'Shapes': 'أشكال', 'Arrange': 'ترتيب', 'Shape Fill': 'تعبئة الشكل', 'Shape Outline': 'مخطط الشكل', 'Quick Styles': 'أنماط سريعة', 'Find': 'بحث', 'Replace': 'استبدال', 'Select All': 'تحديد الكل',
    'Tables': 'جداول', 'Picture': 'صورة', 'Chart': 'مخطط', 'Illustrations': 'رسومات توضيحية', 'Text|Box': 'مربع|نص', 'Header|& Footer': 'رأس|وتذييل', 'Date & Time': 'التاريخ والوقت', 'Slide Number': 'رقم الشريحة', 'Symbol': 'رمز', 'Text': 'نص',
    'Slide|Size': 'حجم|الشريحة', 'Right-to-Left|Presentation': 'عرض من اليمين|إلى اليسار', 'Page Setup': 'إعداد الصفحة', 'Themes': 'النُّسق', 'Background|Styles': 'أنماط|الخلفية', 'Hide Background Graphics': 'إخفاء رسومات الخلفية', 'Background': 'الخلفية',
    'Preview': 'معاينة', 'Transition to This Slide': 'الانتقال إلى هذه الشريحة', 'Duration:': 'المدة:', 'Apply To All': 'تطبيق على الكل', 'On Mouse Click': 'عند النقر بالماوس', 'After:': 'بعد:', 'Timing': 'التوقيت', 'Animation': 'حركة', 'Start:': 'البدء:', 'Delay:': 'التأخير:',
    'On Click': 'عند النقر', 'With Previous': 'مع السابق', 'After Previous': 'بعد السابق', '▲ Move Earlier': '▲ نقل لوقت أبكر', '▼ Move Later': '▼ نقل لوقت لاحق', 'Animation Order': 'ترتيب الحركات',
    'From|Beginning': 'من|البداية', 'From Current|Slide': 'من الشريحة|الحالية', 'Start Slide Show': 'بدء عرض الشرائح', 'Hide|Slide': 'إخفاء|الشريحة', 'Loop until Esc': 'تكرار حتى Esc', 'Use Timings': 'استخدام التوقيتات', 'Set Up': 'إعداد',
    'Normal': 'عادي', 'Slide|Sorter': 'فارز|الشرائح', 'Reading|View': 'طريقة عرض|القراءة', 'Presentation Views': 'طرق عرض العرض التقديمي', 'Gridlines': 'خطوط الشبكة', 'Notes': 'الملاحظات', 'Snap to Center': 'محاذاة للمنتصف', 'Show': 'إظهار', 'Zoom': 'تكبير/تصغير', 'Fit to|Window': 'احتواء|في الإطار', 'New|Window': 'إطار|جديد', 'Window': 'إطار',
    'Insert|Shapes': 'إدراج|أشكال', 'Insert Shapes': 'إدراج أشكال', 'Weight': 'السُّمك', 'Shape Styles': 'أنماط الأشكال', 'Bring to Front': 'إحضار إلى الأمام', 'Send to Back': 'إرسال إلى الخلف', 'Align': 'محاذاة', 'Rotate': 'تدوير', 'Height:': 'الارتفاع:', 'Width:': 'العرض:', 'Size': 'الحجم',
    'Table Styles': 'أنماط الجدول', 'Insert Above': 'إدراج أعلى', 'Insert Below': 'إدراج أسفل', 'Delete Row': 'حذف الصف', 'Insert Left': 'إدراج لليسار', 'Insert Right': 'إدراج لليمين', 'Delete Column': 'حذف العمود', 'Rows & Columns': 'الصفوف والأعمدة',
    'Click to add notes': 'انقر لإضافة ملاحظات', 'Slide Sorter': 'فارز الشرائح', 'Reading View': 'طريقة عرض القراءة', 'Fit slide to current window': 'احتواء الشريحة في الإطار الحالي', 'Start From Beginning (F5)': 'البدء من البداية (F5)',
    'Click to add title': 'انقر لإضافة عنوان', 'Click to add subtitle': 'انقر لإضافة عنوان فرعي', 'Click to add text': 'انقر لإضافة نص',
    'Title Slide': 'شريحة عنوان', 'Title and Content': 'عنوان ومحتوى', 'Section Header': 'رأس المقطع', 'Two Content': 'محتوى ثنائي', 'Comparison': 'مقارنة', 'Title Only': 'عنوان فقط', 'Blank': 'فارغ',
    'Noon': 'نون', 'Desert': 'صحراء', 'Night': 'ليل', 'Palm': 'نخيل', 'Ink': 'حبر', 'Sky': 'سماء', 'Kufi': 'كوفي', 'Rose': 'وردي', 'Imported': 'مستورد',
    'None': 'بلا', 'Fade': 'تلاشٍ', 'Push': 'دفع', 'Wipe': 'مسح', 'Split': 'انقسام', 'Cover': 'تغطية', 'Shape': 'شكل', 'Blinds': 'ستائر', 'Dissolve': 'ذوبان', 'Appear': 'ظهور', 'Fly In': 'تحليق للداخل', 'Float In': 'طفو للداخل',
    'Rectangle': 'مستطيل', 'Rounded Rectangle': 'مستطيل مستدير الزوايا', 'Oval': 'شكل بيضاوي', 'Isosceles Triangle': 'مثلث متساوي الساقين', 'Right Triangle': 'مثلث قائم', 'Diamond': 'معين', 'Pentagon': 'خماسي', 'Hexagon': 'سداسي', 'Octagon': 'ثماني', '5-Point Star': 'نجمة خماسية', 'Right Arrow': 'سهم لليمين', 'Left Arrow': 'سهم لليسار', 'Up Arrow': 'سهم لأعلى', 'Down Arrow': 'سهم لأسفل', 'Chevron': 'شيفرون', 'Pentagon Arrow': 'سهم خماسي', 'Parallelogram': 'متوازي أضلاع', 'Trapezoid': 'شبه منحرف', 'Plus': 'زائد', 'Heart': 'قلب', 'Rectangular Callout': 'وسيلة شرح مستطيلة', 'Cloud': 'سحابة', 'Moon': 'قمر', 'Line': 'خط', 'Arrow': 'سهم', 'Text Box': 'مربع نص',
    'Order Objects': 'ترتيب الكائنات', 'Bring Forward': 'إحضار للأمام', 'Send Backward': 'إرسال للخلف', 'Position Objects': 'موضع الكائنات', 'Align Left': 'محاذاة لليسار', 'Align Center': 'محاذاة للوسط', 'Align Right': 'محاذاة لليمين', 'Align Top': 'محاذاة للأعلى', 'Align Middle': 'محاذاة للمنتصف', 'Align Bottom': 'محاذاة للأسفل',
    'Rotate Right 90°': 'تدوير لليمين 90°', 'Rotate Left 90°': 'تدوير لليسار 90°', 'Reset Rotation': 'إعادة تعيين التدوير', 'Accent': 'تمييز', 'Other Colors': 'ألوان أخرى', 'No Fill': 'بلا تعبئة', 'No Outline': 'بلا مخطط', 'Dashes': 'شرطات', 'Solid': 'متصل', 'Dash': 'شرطة', 'Dot': 'نقطة',
    'Insert Table': 'إدراج جدول', 'Widescreen (16:9)': 'شاشة عريضة (16:9)', 'Standard (4:3)': 'قياسي (4:3)', 'Theme Background': 'خلفية النسق', 'Gradient': 'تدرج', 'Solid Color': 'لون خالص', 'Other Color...': 'لون آخر...', 'Picture...': 'صورة...', 'Apply to All Slides': 'تطبيق على كافة الشرائح',
    'Keep Text Only': 'الاحتفاظ بالنص فقط', 'Duplicate Selected Slides': 'تكرار الشرائح المحددة', 'Sentence case.': 'حالة الجملة.', 'Capitalize Each Word': 'تكبير الحرف الأول من كل كلمة', 'Top': 'أعلى', 'Middle': 'الوسط', 'Bottom': 'أسفل',
    'Font...': 'خط...', 'Right-to-Left Text Direction': 'اتجاه النص من اليمين لليسار', 'Left-to-Right Text Direction': 'اتجاه النص من اليسار لليمين', 'Reset Slide': 'إعادة تعيين الشريحة', 'Format Background': 'تنسيق الخلفية', 'Duplicate Slide': 'تكرار الشريحة', 'Delete Slide': 'حذف الشريحة', 'Hide Slide': 'إخفاء الشريحة',
    'Next': 'التالي', 'Previous': 'السابق', 'Go to Slide': 'الانتقال إلى الشريحة', 'Slide': 'شريحة', 'Black Screen': 'شاشة سوداء', 'White Screen': 'شاشة بيضاء', 'End Show': 'إنهاء العرض', 'End of slide show, click to exit.': 'نهاية عرض الشرائح، انقر للخروج.',
    'Select an object on the slide first.': 'حدد كائناً على الشريحة أولاً.', 'No animations on this slide.': 'لا توجد حركات على هذه الشريحة.', 'Click an object to apply the formatting.': 'انقر فوق كائن لتطبيق التنسيق.', 'Click and drag on the slide to draw the text box.': 'انقر واسحب على الشريحة لرسم مربع النص.', 'Click and drag on the slide to draw the shape.': 'انقر واسحب على الشريحة لرسم الشكل.',
    'Insert Chart': 'إدراج مخطط', 'Chart type:': 'نوع المخطط:', 'Column': 'عمودي', 'Bar': 'شريطي', 'Pie': 'دائري', 'Data (one category per line: name, value):': 'البيانات (فئة في كل سطر: الاسم، القيمة):', 'Title:': 'العنوان:',
    'Header and Footer': 'رأس وتذييل', 'Apply to All': 'تطبيق على الكل', 'Date and time': 'التاريخ والوقت', 'Fixed:': 'ثابت:', 'Slide number': 'رقم الشريحة', 'Footer': 'تذييل', "Don't show on title slide": 'عدم الإظهار في شريحة العنوان',
    'Find what:': 'البحث عن:', 'Replace with:': 'استبدال بـ:', 'Match case': 'مطابقة حالة الأحرف', 'Replace All': 'استبدال الكل', 'Find Next': 'بحث عن التالي', 'Replaced': 'تم الاستبدال', 'The search item was not found.': 'لم يتم العثور على عنصر البحث.', 'Fit': 'احتواء',
    'Blank presentation': 'عرض تقديمي فارغ', 'Lecture': 'محاضرة', 'Business plan': 'خطة عمل', 'School lesson': 'درس مدرسي', 'Project report': 'تقرير مشروع',
    'PowerPoint Presentation': 'عرض PowerPoint تقديمي', 'Save the presentation in the PowerPoint format.': 'حفظ العرض التقديمي بتنسيق PowerPoint.', 'PowerPoint 97-2003 Presentation': 'عرض PowerPoint 97-2003 تقديمي', 'Save a copy that works with older versions of PowerPoint.': 'حفظ نسخة تعمل مع الإصدارات القديمة من PowerPoint.', 'Save the slides as a PDF file.': 'حفظ الشرائح كملف PDF.',
    'Print what:': 'ما سيتم طباعته:', 'Full Page Slides': 'شرائح بحجم الصفحة', 'Notes Pages': 'صفحات الملاحظات', 'Handouts (2 slides per page)': 'نشرات (شريحتان لكل صفحة)', 'Handouts (3 slides per page)': 'نشرات (3 شرائح لكل صفحة)', 'Handouts (6 slides per page)': 'نشرات (6 شرائح لكل صفحة)', 'Print hidden slides': 'طباعة الشرائح المخفية',
    'Slides in the presentation': 'شرائح العرض التقديمي', 'Theme': 'النسق', 'Slides options': 'خيارات العروض', 'Slide size for new presentations:': 'حجم الشريحة للعروض الجديدة:', 'Theme for new presentations:': 'النسق للعروض الجديدة:',
    'Start the slide show from the beginning': 'بدء عرض الشرائح من البداية', 'Start from the current slide': 'البدء من الشريحة الحالية', 'New slide': 'شريحة جديدة', 'Duplicate the selected object or slide': 'تكرار الكائن أو الشريحة المحددة', 'Next / previous slide in the show': 'الشريحة التالية / السابقة في العرض', 'Black / white screen': 'شاشة سوداء / بيضاء', 'Go to slide number': 'الانتقال إلى رقم الشريحة', 'Raise or lower the list level': 'رفع أو خفض مستوى القائمة', 'Move a selected object': 'تحريك الكائن المحدد',
    'Saving in the PowerPoint 97-2003 format (.ppt) needs the desktop app with Microsoft PowerPoint or LibreOffice installed. Save as PowerPoint Presentation (.pptx) instead.': 'يتطلب الحفظ بتنسيق PowerPoint 97-2003 ‏(.ppt) تطبيق سطح المكتب مع تثبيت Microsoft PowerPoint أو LibreOffice. احفظ كعرض PowerPoint ‏(.pptx) بدلاً من ذلك.',
    'Neither Microsoft PowerPoint nor LibreOffice could convert the presentation. Save it as a PowerPoint Presentation (.pptx) instead.': 'تعذر على Microsoft PowerPoint و LibreOffice تحويل العرض. احفظه كعرض PowerPoint ‏(.pptx) بدلاً من ذلك.',
    'This presentation was opened with the built-in reader for PowerPoint 97-2003 files, which imports the slide text only. Install Microsoft PowerPoint or LibreOffice to bring in pictures and layout as well.': 'تم فتح هذا العرض بالقارئ المدمج لملفات PowerPoint 97-2003 الذي يستورد نص الشرائح فقط. ثبّت Microsoft PowerPoint أو LibreOffice لاستيراد الصور والتخطيط أيضاً.',
    'Picture': 'صورة', 'Shape': 'شكل',
  }, [[/^Slide (\d+) of (\d+)$/, 'الشريحة $1 من $2'], [/^(\d+) pages?$/, '$1 صفحة']]);

  // ================================================================ the app for the shell
  const App = {
    kind: 'slides', name: 'Noon Slides', docWord: 'Presentation', tagline: 'A presentation program for Windows with full Arabic support',
    defaultFormat: 'pptx', nativeFormats: ['pptx'],
    legacy: { ppt: { via: 'pptx', webMessage: 'Saving in the PowerPoint 97-2003 format (.ppt) needs the desktop app with Microsoft PowerPoint or LibreOffice installed. Save as PowerPoint Presentation (.pptx) instead.', failMessage: 'Neither Microsoft PowerPoint nor LibreOffice could convert the presentation. Save it as a PowerPoint Presentation (.pptx) instead.' } },
    templates: TPL,
    saveFormats: [{ fmt: 'pptx', label: 'PowerPoint Presentation', desc: 'Save the presentation in the PowerPoint format.', icon: 'slidesIcon' }, { fmt: 'ppt', label: 'PowerPoint 97-2003 Presentation', desc: 'Save a copy that works with older versions of PowerPoint.' }, { fmt: 'pdf', label: 'PDF', desc: 'Save the slides as a PDF file.', icon: 'pdf' }],
    shortcuts: [['F5', 'Start the slide show from the beginning'], ['Shift+F5', 'Start from the current slide'], ['Ctrl+M', 'New slide'], ['Ctrl+D', 'Duplicate the selected object or slide'], ['→ / ←', 'Next / previous slide in the show'], ['B / W', 'Black / white screen'], ['1 … 9 + Enter', 'Go to slide number'], ['Tab / Shift+Tab', 'Raise or lower the list level'], ['Arrow keys', 'Move a selected object']],
    properties: () => [['Slides in the presentation', Suite.digits(pres().slides.length, AR())], ['Theme', pres().theme.name]],
    isPristine: () => !pres() || (Ed.undoCount() === 0 && pres().slides.length === 1 && pres().slides[0].objs.every(o => P.isEmptyHTML(o.html))),
    async init() {},
    async newDoc(tpl) { Ed.setPres(newPres(tpl)); renderGalleries(); updateRibbon(); },
    async load({ data, ext, path }) {
      let p, info = {};
      if (ext === 'ppt' || ext === 'pps') {
        let conv = null;
        if (host.convertDoc && path && !host.isWeb) { try { const r = await host.convertDoc({ input: path, to: 'pptx' }); if (r && r.ok && r.data) conv = new Uint8Array(r.data); } catch {} }
        if (conv) { p = await IO.readPPTX(conv); info.saveAsFormat = 'ppt'; } else { p = IO.readPPT(data); info.message = 'This presentation was opened with the built-in reader for PowerPoint 97-2003 files, which imports the slide text only. Install Microsoft PowerPoint or LibreOffice to bring in pictures and layout as well.'; info.saveAsFormat = 'ppt'; }
      } else p = await IO.readPPTX(data);
      Ed.setPres(p); renderGalleries(); updateRibbon();
      if (ext === 'ppsx' || ext === 'pps') setTimeout(() => startShow(0), 300);
      return info;
    },
    async serialize(fmt) { if (Ed.editing) Ed.saveText(); return { data: await IO.writePPTX(pres()) }; },
    snapshot: () => { try { return JSON.stringify({ pres: { ...pres(), slides: pres().slides } }); } catch { return ''; } },
    async restore(json) { try { const o = JSON.parse(json); Ed.setPres(o.pres); renderGalleries(); } catch {} },
    printPages,
    printSettingsHTML: () => `<div class="fld-row"><label>${esc(t('Print what:'))}</label><select id="pp-what"><option value="slides">${esc(t('Full Page Slides'))}</option><option value="notes">${esc(t('Notes Pages'))}</option><option value="handout2">${esc(t('Handouts (2 slides per page)'))}</option><option value="handout3">${esc(t('Handouts (3 slides per page)'))}</option><option value="handout6">${esc(t('Handouts (6 slides per page)'))}</option></select></div><label class="chk"><input type="checkbox" id="pp-hidden"> ${esc(t('Print hidden slides'))}</label>`,
    readPrintSettings: (el) => ({ what: (el.querySelector('#pp-what') || {}).value, hidden: (el.querySelector('#pp-hidden') || {}).checked }),
    optionPages: [{ id: 'slidesOpts', label: 'Slides options', html: (s) => `<div class="opt-sec">${esc(t('Slides options'))}</div><div class="opt-row"><label>${esc(t('Slide size for new presentations:'))}</label><select data-k="slideSize"><option value="wide">${esc(t('Widescreen (16:9)'))}</option><option value="standard"${s.slideSize === 'standard' ? ' selected' : ''}>${esc(t('Standard (4:3)'))}</option></select></div><div class="opt-row"><label>${esc(t('Theme for new presentations:'))}</label><select data-k="slidesTheme">${Object.entries(P.THEMES).map(([k, th]) => `<option value="${k}"${(s.slidesTheme || 'noon') === k ? ' selected' : ''}>${esc(t(th.name))}</option>`).join('')}</select></div>` }],
    keydown, cmds, menus,
    onLook() { $('#notes').placeholder = t('Click to add notes'); if (pres()) { Ed.renderAll(); renderGalleries(); updateRibbon(); } },
    onBackstageClose() { Ed.layoutStage(); },
    onResize() { Ed.layoutStage(); },
    onTab() { Ed.layoutStage(); },
    async dropFile(f) { if (/^image\//.test(f.type)) { const fr = new FileReader(); fr.onload = () => addPicture(fr.result); fr.readAsDataURL(f); return true; } return false; },
  };
  Ed.onImageDbl = () => Suite.showTab('format');
  window.SlidesApp = { startShow, endShow, printPages, newPres, addPicture, insertTable, applyTheme, updateRibbon, get show() { return show; } };
  Suite.version = '2.0';
  Suite.start(App).catch(e => console.error(e));
})();
