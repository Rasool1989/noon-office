/* Noon Writer — built-in reader for legacy Word 97–2003 documents (.doc, binary format [MS-DOC]).
   Reads text, paragraphs, tables, bold/italic/underline/strike, font, size, colour, highlight,
   alignment, right-to-left paragraphs, indents, spacing, page breaks and page size/margins.
   Pictures, headers/footers and text boxes are not read here (on the desktop, Word or LibreOffice
   are used first when installed, which keeps everything). */
(function () {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TWIP_PX = 96 / 1440;
  const ICO = ['', '000000', '0000FF', '00FFFF', '00FF00', 'FF00FF', 'FF0000', 'FFFF00', 'FFFFFF', '000080', '008080', '008000', '800080', '800000', '808000', '808080', 'C0C0C0'];
  const CP1252 = { 0x80: 0x20AC, 0x82: 0x201A, 0x83: 0x0192, 0x84: 0x201E, 0x85: 0x2026, 0x86: 0x2020, 0x87: 0x2021, 0x88: 0x02C6, 0x89: 0x2030, 0x8A: 0x0160, 0x8B: 0x2039, 0x8C: 0x0152, 0x8E: 0x017D, 0x91: 0x2018, 0x92: 0x2019, 0x93: 0x201C, 0x94: 0x201D, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0x98: 0x02DC, 0x99: 0x2122, 0x9A: 0x0161, 0x9B: 0x203A, 0x9C: 0x0153, 0x9E: 0x017E, 0x9F: 0x0178 };

  // operand size of a sprm (by its spra bits)
  const sprmLen = (sprm, buf, at) => {
    const spra = sprm >> 13;
    switch (spra) {
      case 0: case 1: return 1;
      case 2: case 4: case 5: return 2;
      case 3: return 4;
      case 7: return 3;
      default:
        if (sprm === 0xD608 || sprm === 0xD606) return 2 + (buf[at] | (buf[at + 1] << 8));   // table definitions: 2-byte length
        if (sprm === 0xC615) { const n = buf[at]; return n === 255 ? 1 + 1 + buf[at + 2] * 4 + 1 + buf[at + 3 + buf[at + 2] * 4] * 3 : 1 + n; }
        return 1 + buf[at];
    }
  };
  const eachSprm = (buf, start, end, fn) => {
    let i = start;
    end = Math.min(end, buf.length);
    while (i + 2 <= end) {
      const sprm = buf[i] | (buf[i + 1] << 8); i += 2;
      const n = sprmLen(sprm, buf, i);
      if (i + n > end) break;
      fn(sprm, i, n);
      i += n;
    }
  };

  function read(u8) {
    if (typeof CFB === 'undefined') throw new Error('The .doc reader is not available.');
    const cfb = CFB.read(u8, { type: 'array' });
    const get = (name) => { const e = CFB.find(cfb, name); return e && e.content ? Uint8Array.from(e.content) : null; };
    const wd = get('WordDocument');
    if (!wd) throw new Error('This file is not a Word 97–2003 document.');
    const dv = new DataView(wd.buffer, wd.byteOffset, wd.byteLength);
    const u16 = (o) => dv.getUint16(o, true), u32 = (o) => dv.getUint32(o, true), i32 = (o) => dv.getInt32(o, true);
    if (u16(0) !== 0xA5EC) throw new Error('This file is not a Word 97–2003 document (it may be an older Word 6/95 file).');
    const flags = u16(0x0A);
    if (flags & 0x0100) throw new Error('This document is password-protected (encrypted). Open it in Word, remove the password and save it again.');
    const table = get(flags & 0x0200 ? '1Table' : '0Table');
    if (!table) throw new Error('The document table stream is missing.');
    const tv = new DataView(table.buffer, table.byteOffset, table.byteLength);

    // ---- FIB
    let p = 32;
    const csw = u16(p); p += 2 + csw * 2;
    const cslw = u16(p); p += 2;
    const rgLw = p; p += cslw * 4;
    const ccpText = i32(rgLw + 12);
    const cbRgFcLcb = u16(p); p += 2;
    const fcLcb = (i) => (i < cbRgFcLcb ? [u32(p + i * 8), u32(p + i * 8 + 4)] : [0, 0]);
    const [fcClx, lcbClx] = fcLcb(33);
    const [fcBteChpx, lcbBteChpx] = fcLcb(12);
    const [fcBtePapx, lcbBtePapx] = fcLcb(13);
    const [fcFfn, lcbFfn] = fcLcb(15);
    const [fcSed, lcbSed] = fcLcb(6);

    // ---- piece table
    let i = fcClx;
    const clxEnd = fcClx + lcbClx;
    while (i < clxEnd && table[i] === 1) { const cb = tv.getInt16(i + 1, true); i += 3 + cb; }   // skip Prc entries
    if (table[i] !== 2) throw new Error('The document text could not be located.');
    const lcb = tv.getUint32(i + 1, true); i += 5;
    const n = (lcb - 4) / 12;
    const pieces = [];
    for (let k = 0; k < n; k++) {
      const cpA = tv.getUint32(i + k * 4, true), cpB = tv.getUint32(i + (k + 1) * 4, true);
      const pcd = i + (n + 1) * 4 + k * 8;
      const fcRaw = tv.getUint32(pcd + 2, true);
      const compressed = !!(fcRaw & 0x40000000);
      const fc = compressed ? (fcRaw & 0x3FFFFFFF) / 2 : fcRaw;
      pieces.push({ cpA, cpB, fc, compressed });
    }

    // ---- fonts
    const fonts = [];
    if (lcbFfn) {
      let q = fcFfn; const cData = tv.getUint16(q, true); q += 4;
      for (let k = 0; k < cData && q < fcFfn + lcbFfn; k++) {
        const cb = table[q] + 1;
        let name = ''; for (let z = q + 40; z + 1 < q + cb; z += 2) { const c = tv.getUint16(z, true); if (!c) break; name += String.fromCharCode(c); }
        fonts.push(name); q += cb;
      }
    }

    // ---- formatting runs (FKP pages), keyed by file offset
    const runs = (fcPlc, lcbPlc, isPap) => {
      const out = [];
      if (!lcbPlc) return out;
      const cnt = (lcbPlc - 4) / 8;
      for (let k = 0; k < cnt; k++) {
        const pn = tv.getUint32(fcPlc + (cnt + 1) * 4 + k * 4, true) & 0x3FFFFF;
        const base = pn * 512;
        if (base + 512 > wd.length) continue;
        const crun = wd[base + 511];
        for (let r = 0; r < crun; r++) {
          const a = u32(base + r * 4), b = u32(base + (r + 1) * 4);
          let s = -1, e = -1, istd = 0;
          if (!isPap) {
            const off = wd[base + (crun + 1) * 4 + r] * 2;
            if (off) { const cb = wd[base + off]; s = base + off + 1; e = s + cb; }
          } else {
            const off = wd[base + (crun + 1) * 4 + r * 13] * 2;
            if (off) {
              let cb = wd[base + off], st = base + off + 1;
              if (cb === 0) { cb = wd[st] * 2; st++; } else cb = cb * 2 - 1;
              istd = u16(st); s = st + 2; e = st + cb;
            }
          }
          out.push({ a, b, s, e, istd });
        }
      }
      out.sort((x, y) => x.a - y.a);
      return out;
    };
    const chpRuns = runs(fcBteChpx, lcbBteChpx, false);
    const papRuns = runs(fcBtePapx, lcbBtePapx, true);
    const findRun = (list, fc) => {
      let lo = 0, hi = list.length - 1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (fc < list[m].a) hi = m - 1; else if (fc >= list[m].b) lo = m + 1; else return list[m]; }
      return null;
    };
    const tog = (v, cur) => v === 0 ? false : v === 1 ? true : v === 0x81 ? !cur : v === 0x80 ? cur : !!v;
    // apply character sprms (from buffer buf, range s..e) onto c
    const applyChp = (buf, s, e, c) => {
      eachSprm(buf, s, e, (sp, at) => {
        const b = buf[at], w = buf[at] | (buf[at + 1] << 8);
        switch (sp) {
          case 0x0835: c.b = tog(b, c.b); break;
          case 0x0836: c.i = tog(b, c.i); break;
          case 0x0837: c.s = tog(b, c.s); break;
          case 0x085C: c.bBi = tog(b, c.bBi); break;
          case 0x085D: c.iBi = tog(b, c.iBi); break;
          case 0x085A: c.rtl = tog(b, c.rtl); break;
          case 0x2A3E: c.u = b !== 0; break;
          case 0x4A43: c.sz = w / 2; break;
          case 0x4A61: c.szBi = w / 2; break;
          case 0x4A4F: c.font = fonts[w]; break;
          case 0x4A5E: c.fontBi = fonts[w]; break;
          case 0x2A42: if (ICO[b]) c.color = ICO[b]; break;
          case 0x6870: { const r = buf[at], g = buf[at + 1], bl = buf[at + 2], auto = buf[at + 3]; if (auto !== 0xFF) c.color = [r, g, bl].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase(); break; }
          case 0x2A0C: if (ICO[b]) c.hl = ICO[b]; break;
          case 0x2A48: c.va = b === 1 ? 'sup' : b === 2 ? 'sub' : null; break;
          case 0x0838: c.caps = tog(b, c.caps); break;
          case 0x083C: c.vanish = tog(b, c.vanish); break;
        }
      });
      return c;
    };
    const applyPap = (buf, s, e, q) => {
      const bv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
      eachSprm(buf, s, e, (sp, at) => {
        const b = buf[at], w = buf[at] | (buf[at + 1] << 8), sw = (w << 16) >> 16;
        switch (sp) {
          case 0x2403: case 0x2461: q.jc = b; break;
          case 0x2441: q.bidi = !!b; break;
          case 0x2416: q.inTable = !!b; break;
          case 0x2417: q.ttp = !!b; break;
          case 0x6649: q.itap = bv.getUint32(at, true); if (q.itap > 0) q.inTable = true; break;
          case 0x664A: break;
          case 0x244B: q.innerCell = !!b; break;
          case 0x244C: q.innerTtp = !!b; break;
          case 0x840F: case 0x845E: q.left = sw; break;
          case 0x840E: case 0x845D: q.right = sw; break;
          case 0x8411: case 0x8460: q.first = sw; break;
          case 0xA413: q.before = w; break;
          case 0xA414: q.after = w; break;
          case 0x6412: q.line = sw; q.lineMult = buf[at + 2] | (buf[at + 3] << 8); break;
          case 0x2407: q.pageBreakBefore = !!b; break;
        }
      });
      return q;
    };

    // ---- style sheet: paragraph and character formatting of each style, following istdBase
    const styles = [];
    let defFont = fonts[0] || '';
    const [fcStsh, lcbStsh] = fcLcb(1);
    if (lcbStsh > 4) try {
      const cbStshi = tv.getUint16(fcStsh, true);
      const shi = fcStsh + 2;
      const cstd = tv.getUint16(shi, true), cbBase = tv.getUint16(shi + 2, true);
      if (cbStshi >= 14) { const f0 = tv.getUint16(shi + 12, true); if (fonts[f0]) defFont = fonts[f0]; }
      let q = shi + cbStshi;
      const raw = [];
      for (let k = 0; k < cstd && q + 2 <= fcStsh + lcbStsh; k++) {
        const cb = tv.getUint16(q, true); q += 2;
        if (!cb) { raw.push(null); continue; }
        const st = q, w1 = tv.getUint16(st + 2, true), w2 = tv.getUint16(st + 4, true);
        const stk = w1 & 0xF, base = w1 >> 4, cupx = w2 & 0xF;
        let z = st + cbBase;
        const cch = tv.getUint16(z, true); z += 2;
        let name = ''; for (let c = 0; c < cch; c++) name += String.fromCharCode(tv.getUint16(z + c * 2, true));
        z += cch * 2 + 2;
        const upx = [];
        for (let u = 0; u < cupx && z + 2 <= st + cb; u++) {
          if (z & 1 && (z - st) & 1) z++;
          const ub = tv.getUint16(z, true); z += 2;
          upx.push([z, z + ub]); z += ub; if (ub & 1) z++;
        }
        raw.push({ stk, base, name: name.toLowerCase(), upx });
        q += cb;
      }
      const done = new Map();
      const resolve = (k, guard = 0) => {
        if (done.has(k)) return done.get(k);
        const r = raw[k];
        if (!r || guard > 20) return { chp: {}, pap: {}, name: '' };
        const parent = r.base !== 0xFFF && r.base !== k ? resolve(r.base, guard + 1) : { chp: {}, pap: {} };
        const chp = { ...parent.chp }, pap = { ...parent.pap };
        if (r.stk === 1) {
          if (r.upx[0]) applyPap(table, r.upx[0][0] + 2, r.upx[0][1], pap);
          if (r.upx[1]) applyChp(table, r.upx[1][0], r.upx[1][1], chp);
        } else if (r.stk === 2 && r.upx[0]) applyChp(table, r.upx[0][0], r.upx[0][1], chp);
        const out = { chp, pap, name: r.name, stk: r.stk };
        done.set(k, out);
        return out;
      };
      for (let k = 0; k < raw.length; k++) styles[k] = resolve(k);
    } catch {}
    const styleOf = (istd) => styles[istd] || styles[0] || { chp: {}, pap: {}, name: '' };

    const papCache = new Map();
    const papOf = (fc) => {
      const run = findRun(papRuns, fc);
      const key = run || 'none';
      if (papCache.has(key)) return papCache.get(key);
      const st = styleOf(run ? run.istd : 0);
      const q = { ...st.pap, istd: run ? run.istd : 0, styleName: st.name };
      if (run && run.s >= 0) applyPap(wd, run.s, run.e, q);
      papCache.set(key, q);
      return q;
    };
    const chpCache = new Map();
    const chpOf = (fc, istd) => {
      const run = findRun(chpRuns, fc);
      const key = (run ? run.a : -1) + ':' + istd;
      if (chpCache.has(key)) return chpCache.get(key);
      const c = { ...styleOf(istd).chp };
      if (run && run.s >= 0) applyChp(wd, run.s, run.e, c);
      chpCache.set(key, c);
      return c;
    };

    // ---- page size and margins (first section)
    const page = {};
    if (lcbSed >= 16) {
      const nSed = (lcbSed - 4) / 16;
      const sedAt = fcSed + (nSed + 1) * 4;
      const fcSepx = tv.getInt32(sedAt + 2, true);
      if (fcSepx > 0 && fcSepx + 2 < wd.length) try {
        const cb = u16(fcSepx);
        eachSprm(wd, fcSepx + 2, fcSepx + 2 + cb, (sp, at) => {
          const w = u16(at);
          switch (sp) {
            case 0xB01F: page.width = Math.round(w * TWIP_PX); break;
            case 0xB020: page.height = Math.round(w * TWIP_PX); break;
            case 0xB021: (page.margins = page.margins || {}).left = Math.round(w * TWIP_PX); break;
            case 0xB022: (page.margins = page.margins || {}).right = Math.round(w * TWIP_PX); break;
            case 0x9023: (page.margins = page.margins || {}).top = Math.round(Math.abs((w << 16) >> 16) * TWIP_PX); break;
            case 0x9024: (page.margins = page.margins || {}).bottom = Math.round(Math.abs((w << 16) >> 16) * TWIP_PX); break;
          }
        });
      } catch {}
    }

    // ---- walk the main text
    const chars = [];   // { ch, fc }
    for (const pc of pieces) {
      if (pc.cpA >= ccpText) break;
      const end = Math.min(pc.cpB, ccpText);
      for (let cp = pc.cpA; cp < end; cp++) {
        const fc = pc.fc + (cp - pc.cpA) * (pc.compressed ? 1 : 2);
        if (fc >= wd.length) break;
        let code = pc.compressed ? wd[fc] : u16(fc);
        if (pc.compressed && CP1252[code]) code = CP1252[code];
        chars.push({ code, fc });
      }
    }

    const html = [];
    let para = [], paraRtl = false;
    const fieldState = [];      // per nesting: true while in the instruction part
    let tbl = null, row = null, cell = null;
    const runHTML = (txt, c, rtlPara) => {
      if (!txt) return '';
      const rtl = c.rtl || rtlPara;
      const bold = rtl ? (c.bBi ?? c.b) : c.b, ital = rtl ? (c.iBi ?? c.i) : c.i;
      const size = (rtl ? (c.szBi || c.sz) : c.sz) || 10;
      const font = (rtl && /[֐-ࣿ]/.test(txt) ? (c.fontBi || c.font) : (c.font || c.fontBi));
      if (c.vanish) return '';
      let h = esc(c.caps ? txt.toUpperCase() : txt).replace(/\t/g, '\t');
      if (c.va === 'sup') h = `<sup>${h}</sup>`; else if (c.va === 'sub') h = `<sub>${h}</sub>`;
      if (c.s) h = `<s>${h}</s>`;
      if (c.u) h = `<u>${h}</u>`;
      if (ital) h = `<i>${h}</i>`;
      if (bold) h = `<b>${h}</b>`;
      const css = [];
      if (font) css.push(`font-family:'${font.replace(/'/g, '')}'`);
      if (size) css.push(`font-size:${size}pt`);
      if (c.color && c.color !== '000000') css.push(`color:#${c.color}`);
      if (c.hl) css.push(`background-color:#${c.hl}`);
      return css.length ? `<span style="${css.join(';')}">${h}</span>` : h;
    };
    const paraCSS = (q) => {
      const css = [];
      const rtl = !!q.bidi;
      if (q.jc === 1) css.push('text-align:center');
      else if (q.jc === 3 || q.jc === 4) css.push('text-align:justify');
      else if (q.jc === 2) css.push(`text-align:${rtl ? 'left' : 'right'}`);
      else if (q.jc === 0 && rtl) css.push('text-align:right');
      if (q.left) css.push(`margin-${rtl ? 'right' : 'left'}:${(q.left / 20).toFixed(1)}pt`);
      if (q.right) css.push(`margin-${rtl ? 'left' : 'right'}:${(q.right / 20).toFixed(1)}pt`);
      if (q.first) css.push(`text-indent:${(q.first / 20).toFixed(1)}pt`);
      css.push(`margin-top:${((q.before || 0) / 20).toFixed(1)}pt`);
      css.push(`margin-bottom:${((q.after || 0) / 20).toFixed(1)}pt`);
      if (q.line && q.lineMult) css.push(`line-height:${q.line === 240 ? 'normal' : (q.line / 240).toFixed(2)}`);
      else if (q.line && q.line > 0) css.push(`line-height:${(q.line / 20).toFixed(1)}pt`);
      else css.push('line-height:normal');
      return css.join(';');
    };
    const out = (s) => { if (cell) cell.push(s); else html.push(s); };
    let cur = '', curC = null;
    const flushRun = () => { if (cur) para.push(runHTML(cur, curC, paraRtl)); cur = ''; };
    const endPara = (fc, isCellEnd) => {
      flushRun();
      const q = papOf(fc);
      const inT = q.inTable || isCellEnd;
      if (q.pageBreakBefore && !inT) out('<hr class="fw-pagebreak" contenteditable="false">');
      const body = para.join('');
      if (inT && !tbl) { tbl = []; row = null; }
      if (!inT && tbl) closeTable();
      if (inT && q.ttp) {
        // row end mark: closes the current row
        if (row) { tbl.push(row); row = null; }
        cell = null; para = [];
        return;
      }
      if (inT) {
        if (!row) row = [];
        if (!cell) cell = [];
        cell.push(`<p${q.bidi ? ' dir="rtl"' : ''} style="${paraCSS(q)}">${body || '<br>'}</p>`);
        if (isCellEnd) { row.push(cell); cell = null; }
      } else {
        const hm = /^heading ([1-4])$/.exec(q.styleName || ''), tag = hm ? 'h' + hm[1] : 'p';
        out(`<${tag}${q.bidi ? ' dir="rtl"' : ''} style="${paraCSS(q)}">${body || '<br>'}</${tag}>`);
      }
      para = [];
    };
    const closeTable = () => {
      if (!tbl) return;
      if (row && row.length) tbl.push(row);
      const t = tbl; tbl = null; row = null; cell = null;
      if (!t.length) return;
      const cols = Math.max(...t.map(r => r.length));
      html.push(`<table class="fw-table" style="border-collapse:collapse;width:100%"><tbody>${t.map(r => `<tr>${r.map(c => `<td style="border:1px solid #000;vertical-align:top;padding:0 5.4pt">${c.join('')}</td>`).join('')}${'<td style="border:1px solid #000"><p><br></p></td>'.repeat(cols - r.length)}</tr>`).join('')}</tbody></table>`);
    };
    let warnPictures = false;
    // split into paragraphs (ended by ¶, cell mark or page break), then format each with its own properties
    let segStart = 0;
    const flushSeg = (endIdx, kind) => {
      const endFc = chars[endIdx] ? chars[endIdx].fc : (chars.length ? chars[chars.length - 1].fc : 0);
      const q = papOf(endFc);
      paraRtl = !!q.bidi;
      for (let k = segStart; k < endIdx; k++) {
        const { code, fc } = chars[k];
        if (code === 0x13) { flushRun(); fieldState.push(true); continue; }
        if (code === 0x14) { flushRun(); if (fieldState.length) fieldState[fieldState.length - 1] = false; continue; }
        if (code === 0x15) { flushRun(); fieldState.pop(); continue; }
        if (fieldState.some(x => x)) continue;
        if (code === 0x0B) { flushRun(); para.push('<br>'); continue; }
        if (code === 0x01 || code === 0x08) { warnPictures = true; continue; }
        if (code === 0x1F || code < 0x09 || code === 0x0E || code === 0x0F) continue;
        const c = chpOf(fc, q.istd);
        if (curC !== c) { flushRun(); curC = c; }
        cur += code === 0x1E ? '\u2011' : String.fromCharCode(code);
      }
      endPara(endFc, kind === 'cell');
      if (kind === 'page') out('<hr class="fw-pagebreak" contenteditable="false">');
      segStart = endIdx + 1;
    };
    for (let k = 0; k < chars.length; k++) {
      const code = chars[k].code;
      if (code === 0x0D) flushSeg(k, 'para');
      else if (code === 0x07) flushSeg(k, 'cell');
      else if (code === 0x0C) flushSeg(k, 'page');
    }
    if (segStart < chars.length) flushSeg(chars.length, 'para');
    closeTable();
    const props = {};
    try { const si = CFB.find(cfb, '\u0005SummaryInformation'); if (si) props.title = ''; } catch {}
    return { html: html.join('') || '<p><br></p>', page, props, warnings: { pictures: warnPictures } };
  }

  // paragraphs need their dir attribute before the first character is read
  window.DocBinary = { read };
})();
