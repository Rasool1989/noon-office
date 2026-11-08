/* Noon Sheets — charts drawn as SVG: column, bar, line, area, pie, doughnut, scatter (mirrored in right-to-left sheets) */
(function () {
  'use strict';
  const E = Calc;
  const C = window.Charts = {};
  const X = (s) => FW.esc(s);
  C.TYPES = [['column', 'Column'], ['bar', 'Bar'], ['line', 'Line'], ['area', 'Area'], ['pie', 'Pie'], ['doughnut', 'Doughnut'], ['scatter', 'Scatter']];
  C.STYLES = [
    ['#2E86AB', '#F18F01', '#3BB273', '#C73E1D', '#7768AE', '#E1BC29', '#4D9DE0', '#E15554'],
    ['#0f6b6f', '#3aa59a', '#7fcdbb', '#f2b52b', '#c85a35', '#1d7f4e', '#5d6567', '#a0c4ff'],
    ['#4F81BD', '#C0504D', '#9BBB59', '#8064A2', '#4BACC6', '#F79646', '#2C4D75', '#772C2A'],
    ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51', '#8ab17d', '#b56576', '#6d597a'],
    ['#5b5b5b', '#8c8c8c', '#b3b3b3', '#3d3d3d', '#a6a6a6', '#707070', '#cccccc', '#262626'],
  ];
  function niceStep(range, n) { const raw = range / Math.max(1, n); const p = Math.pow(10, Math.floor(Math.log10(raw || 1))); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  const fmtNum = (v, rtl) => { let s = Math.abs(v) >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(+v.toPrecision(6)); return Suite.digits(s, rtl); };

  C.data = function (book, sh, ch) {
    const { series, cats } = SheetIO.chartSeries(book, sh, ch);
    const S = series.map(s => ({ name: s.nameRef ? String(SheetIO.refValues(book, s.nameRef)[0] ?? s.name) : s.name, vals: (s.ref ? SheetIO.refValues(book, s.ref) : s.cache || []).map(v => (typeof v === 'number' ? v : null)), color: s.color }));
    let labels = cats ? SheetIO.refValues(book, cats).map(v => (v == null ? '' : typeof v === 'number' && ch.catFmt ? E.formatValue(v, ch.catFmt).text : String(typeof v === 'number' ? E.generalNumber(v) : v))) : null;
    if (!labels && series[0] && series[0].catCache) labels = series[0].catCache;
    const n = Math.max(0, ...S.map(s => s.vals.length));
    if (!labels) labels = Array.from({ length: n }, (_, i) => String(i + 1));
    return { S, labels, xs: cats && ch.type === 'scatter' ? SheetIO.refValues(book, cats).map(v => (typeof v === 'number' ? v : null)) : null };
  };

  C.render = function (book, sh, ch, W, H) {
    const rtl = !!sh.rtl;
    const { S, labels, xs } = C.data(book, sh, ch);
    const pal = C.STYLES[ch.style || 0] || C.STYLES[0];
    const col = (i) => (S[i] && S[i].color) || pal[i % pal.length];
    const font = '"Segoe UI", Tahoma, Arial, sans-serif';
    let out = `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family='${font}' font-size="11"><rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="#fff" stroke="#c9d1cf"/>`;
    const title = ch.title || (ch.autoTitle && S.length === 1 ? S[0].name : '');
    let top = 10;
    if (title) { out += `<text x="${W / 2}" y="26" text-anchor="middle" font-size="15" font-weight="600" fill="#333" direction="${FW.isRTLText(title) ? 'rtl' : 'ltr'}">${X(title)}</text>`; top = 40; }
    const pieLike = ch.type === 'pie' || ch.type === 'doughnut';
    // legend
    let legendW = 0, legendH = 0; const leg = ch.legend || 'right';
    const legItems = pieLike ? labels.map((l, i) => [l, pal[i % pal.length]]) : S.map((s, i) => [s.name || 'Series ' + (i + 1), col(i)]);
    if (leg !== 'none' && legItems.length) {
      if (leg === 'right' || leg === 'left') { legendW = Math.min(W * 0.35, 24 + Math.max(...legItems.map(([n]) => String(n).length)) * 6.5); }
      else legendH = 24;
    }
    let L = 12, R = W - 12, T = top, B = H - 12;
    const legSide = rtl ? ({ right: 'left', left: 'right' }[leg] || leg) : leg;
    if (legSide === 'right') R -= legendW; if (legSide === 'left') L += legendW; if (leg === 'top') T += legendH; if (leg === 'bottom') B -= legendH;
    if (leg !== 'none' && legItems.length) {
      if (legSide === 'right' || legSide === 'left') {
        const x0 = legSide === 'right' ? R + 10 : 12; let y = (T + B) / 2 - legItems.length * 9;
        for (const [n, c] of legItems.slice(0, 20)) { out += `<rect x="${rtl ? x0 + legendW - 20 : x0}" y="${y - 8}" width="10" height="10" fill="${c}"/><text x="${rtl ? x0 + legendW - 24 : x0 + 14}" y="${y + 1}" fill="#444" text-anchor="${rtl ? 'end' : 'start'}">${X(String(n).slice(0, 40))}</text>`; y += 18; }
      } else {
        const y = leg === 'top' ? T - 12 : H - 14; const tw = legItems.reduce((a, [n]) => a + 24 + String(n).length * 6.5, 0); let x = rtl ? (W + tw) / 2 : (W - tw) / 2;
        for (const [n, c] of legItems) { const iw = 24 + String(n).length * 6.5; if (rtl) { x -= iw; out += `<rect x="${x + iw - 14}" y="${y - 8}" width="10" height="10" fill="${c}"/><text x="${x + iw - 18}" y="${y + 1}" fill="#444" text-anchor="end">${X(n)}</text>`; } else { out += `<rect x="${x}" y="${y - 8}" width="10" height="10" fill="${c}"/><text x="${x + 14}" y="${y + 1}" fill="#444">${X(n)}</text>`; x += iw; } }
      }
    }
    if (pieLike) {
      const vals = (S[0] ? S[0].vals : []).map(v => Math.max(0, v || 0)); const sum = vals.reduce((a, b) => a + b, 0) || 1;
      const cxp = (L + R) / 2, cyp = (T + B) / 2, rad = Math.max(10, Math.min(R - L, B - T) / 2 - 6), inner = ch.type === 'doughnut' ? rad * 0.5 : 0;
      let a0 = -Math.PI / 2;
      vals.forEach((v, i) => {
        const a1 = a0 + (v / sum) * Math.PI * 2 * (rtl ? -1 : 1);
        const p = (a, r) => [cxp + r * Math.cos(a), cyp + r * Math.sin(a)];
        const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0, sweep = rtl ? 0 : 1;
        const [x0, y0] = p(a0, rad), [x1, y1] = p(a1, rad);
        let d;
        if (v / sum >= 0.9999) d = `M${cxp - rad},${cyp}a${rad},${rad} 0 1,0 ${rad * 2},0a${rad},${rad} 0 1,0 ${-rad * 2},0` + (inner ? `M${cxp - inner},${cyp}a${inner},${inner} 0 1,1 ${inner * 2},0a${inner},${inner} 0 1,1 ${-inner * 2},0` : '');
        else if (inner) { const [ix0, iy0] = p(a0, inner), [ix1, iy1] = p(a1, inner); d = `M${x0},${y0}A${rad},${rad} 0 ${large},${sweep} ${x1},${y1}L${ix1},${iy1}A${inner},${inner} 0 ${large},${1 - sweep} ${ix0},${iy0}Z`; }
        else d = `M${cxp},${cyp}L${x0},${y0}A${rad},${rad} 0 ${large},${sweep} ${x1},${y1}Z`;
        out += `<path d="${d}" fill="${pal[i % pal.length]}" stroke="#fff" stroke-width="1.5" fill-rule="evenodd"/>`;
        if (v / sum > 0.04) { const [lx, ly] = p((a0 + a1) / 2, inner ? (rad + inner) / 2 : rad * 0.65); out += `<text x="${lx}" y="${ly + 4}" text-anchor="middle" fill="#fff" font-weight="600">${X(Suite.digits(Math.round(v / sum * 100) + '%', rtl))}</text>`; }
        a0 = a1;
      });
      return out + '</svg>';
    }
    // value range
    const all = []; const stacked = ch.stacked && (ch.type === 'column' || ch.type === 'bar' || ch.type === 'area' || ch.type === 'line');
    const n = labels.length;
    if (stacked) for (let i = 0; i < n; i++) { let pos = 0, neg = 0; S.forEach(s => { const v = s.vals[i] || 0; if (v >= 0) pos += v; else neg += v; }); all.push(pos, neg); }
    else S.forEach(s => s.vals.forEach(v => { if (v != null) all.push(v); }));
    let vmin = Math.min(0, ...all), vmax = Math.max(0, ...all); if (vmin === vmax) vmax = vmin + 1;
    const step = niceStep(vmax - vmin, 5); vmin = Math.floor(vmin / step) * step; vmax = Math.ceil(vmax / step) * step;
    const horiz = ch.type === 'bar';
    // axis label space
    const tickLabels = []; for (let v = vmin; v <= vmax + step / 2; v += step) tickLabels.push(v);
    const valLabelW = Math.max(...tickLabels.map(v => fmtNum(v, rtl).length)) * 6.5 + 8;
    const catLabelW = horiz ? Math.min(120, Math.max(...labels.map(l => String(l).length)) * 6.5 + 8) : 0;
    let pl = L + (horiz ? catLabelW : valLabelW), pr = R - 6, pt = T + 4, pb = B - (horiz ? 18 : 20);
    if (rtl) { pl = L + 6; pr = R - (horiz ? catLabelW : valLabelW); }
    const pw = Math.max(10, pr - pl), ph = Math.max(10, pb - pt);
    const vpos = (v) => (horiz ? (rtl ? pr - (v - vmin) / (vmax - vmin) * pw : pl + (v - vmin) / (vmax - vmin) * pw) : pb - (v - vmin) / (vmax - vmin) * ph);
    // gridlines and value labels
    for (const v of tickLabels) {
      const p = vpos(v);
      if (horiz) { out += `<line x1="${p}" y1="${pt}" x2="${p}" y2="${pb}" stroke="#e3e7e6"/><text x="${p}" y="${pb + 14}" text-anchor="middle" fill="#555">${X(fmtNum(v, rtl))}</text>`; }
      else { out += `<line x1="${pl}" y1="${p}" x2="${pr}" y2="${p}" stroke="#e3e7e6"/><text x="${rtl ? pr + 6 : pl - 6}" y="${p + 4}" text-anchor="${rtl ? 'start' : 'end'}" fill="#555">${X(fmtNum(v, rtl))}</text>`; }
    }
    if (ch.type === 'scatter') {
      const xv = xs || labels.map((_, i) => i + 1); const xn = xv.filter(v => v != null);
      let xmin = Math.min(...xn), xmax = Math.max(...xn); if (xmin === xmax) xmax = xmin + 1; const xs2 = niceStep(xmax - xmin, 5); xmin = Math.floor(xmin / xs2) * xs2; xmax = Math.ceil(xmax / xs2) * xs2;
      const xp = (v) => (rtl ? pr - (v - xmin) / (xmax - xmin) * pw : pl + (v - xmin) / (xmax - xmin) * pw);
      for (let v = xmin; v <= xmax + xs2 / 2; v += xs2) out += `<text x="${xp(v)}" y="${pb + 14}" text-anchor="middle" fill="#555">${X(fmtNum(v, rtl))}</text>`;
      S.forEach((s, si) => s.vals.forEach((v, i) => { if (v == null || xv[i] == null) return; out += `<circle cx="${xp(xv[i])}" cy="${vpos(v)}" r="3.5" fill="${col(si)}"/>`; }));
    } else {
      const band = (horiz ? ph : pw) / Math.max(1, n);
      const catPos = (i) => (horiz ? pt + band * (i + 0.5) : (rtl ? pr - band * (i + 0.5) : pl + band * (i + 0.5)));
      // category labels
      const every = Math.max(1, Math.ceil((horiz ? 14 : 8 * Math.max(...labels.map(l => String(l).length), 1)) / band));
      labels.forEach((l, i) => { if (i % every) return; const p = catPos(i); const txt = String(l).slice(0, 24); if (horiz) out += `<text x="${rtl ? pr + 6 : pl - 6}" y="${p + 4}" text-anchor="${rtl ? 'start' : 'end'}" fill="#444">${X(txt)}</text>`; else out += `<text x="${p}" y="${pb + 14}" text-anchor="middle" fill="#444">${X(txt)}</text>`; });
      const zero = vpos(Math.max(vmin, Math.min(0, vmax)));
      if (ch.type === 'column' || ch.type === 'bar') {
        const groupW = band * 0.7, bw = stacked ? groupW : groupW / Math.max(1, S.length);
        for (let i = 0; i < n; i++) {
          let pos = 0, neg = 0;
          S.forEach((s, k) => {
            const v = s.vals[i]; if (v == null) return;
            let a, b;
            if (stacked) { if (v >= 0) { a = vpos(pos); pos += v; b = vpos(pos); } else { a = vpos(neg); neg += v; b = vpos(neg); } }
            else { a = zero; b = vpos(v); }
            const off = stacked ? -groupW / 2 : -groupW / 2 + k * bw;
            const c = catPos(i);
            if (horiz) out += `<rect x="${Math.min(a, b)}" y="${c + off}" width="${Math.abs(b - a)}" height="${bw - 1}" fill="${col(k)}"/>`;
            else { const x = rtl ? c - off - bw : c + off; out += `<rect x="${x + 0.5}" y="${Math.min(a, b)}" width="${bw - 1}" height="${Math.abs(b - a)}" fill="${col(k)}"/>`; }
          });
        }
      } else {
        const cum = new Array(n).fill(0);
        S.forEach((s, k) => {
          const pts = []; for (let i = 0; i < n; i++) { const v = s.vals[i]; if (v == null) { pts.push(null); continue; } const base = stacked ? cum[i] : 0; const top2 = base + v; if (stacked) cum[i] = top2; pts.push([catPos(i), vpos(top2), vpos(base)]); }
          const valid = pts.filter(Boolean); if (!valid.length) return;
          if (ch.type === 'area') { const d = 'M' + valid.map(p => `${p[0]},${p[1]}`).join('L') + 'L' + valid.slice().reverse().map(p => `${p[0]},${p[2]}`).join('L') + 'Z'; out += `<path d="${d}" fill="${col(k)}" fill-opacity="0.75"/>`; }
          else { out += `<polyline points="${valid.map(p => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="${col(k)}" stroke-width="2.5" stroke-linejoin="round"/>`; valid.forEach(p => { out += `<circle cx="${p[0]}" cy="${p[1]}" r="2.8" fill="${col(k)}"/>`; }); }
        });
      }
      out += horiz ? `<line x1="${zero}" y1="${pt}" x2="${zero}" y2="${pb}" stroke="#8a9694"/>` : `<line x1="${pl}" y1="${zero}" x2="${pr}" y2="${zero}" stroke="#8a9694"/>`;
    }
    return out + '</svg>';
  };
})();
