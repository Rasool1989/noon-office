/* Noon Office — shared basics for Noon Sheets and Noon Slides (loaded before ui.js and i18n.js) */
(function () {
  'use strict';
  const FW = window.FW = window.FW || {};
  FW.$ = (s, r = document) => r.querySelector(s);
  FW.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  FW.esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  FW.restoreSelection = FW.restoreSelection || (() => {});
  FW.settings = FW.settings || {};
  // first strong character decides the direction of a piece of text
  FW.isRTLText = (s) => { const m = /[A-Za-zÀ-ɏ֐-ࣿיִ-﷿ﹰ-﻿]/.exec(String(s || '')); return !!m && /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(m[0]); };
  FW.hasArabic = (s) => /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/.test(String(s || ''));
  const HINDI = '٠١٢٣٤٥٦٧٨٩';
  FW.toHindi = (s) => String(s).replace(/(\d)\.(?=\d)/g, '$1٫').replace(/(\d),(?=\d)/g, '$1٬').replace(/(\d)%|%(?=\d)/g, (m, d) => (d ? d + '٪' : '٪')).replace(/[0-9]/g, (d) => HINDI[d]);
  FW.fromHindi = (s) => String(s).replace(/[٠-٩]/g, (d) => HINDI.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g, '.').replace(/٬/g, ',').replace(/٪/g, '%');
  FW.uid = () => Math.random().toString(36).slice(2, 10);
  FW.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  FW.download = (blob, name) => { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  FW.bytesToB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  FW.b64ToBytes = (b) => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  FW.xmlEsc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  FW.parseXML = (txt) => new DOMParser().parseFromString(txt, 'application/xml');
  /** children / descendants by local name (namespace-agnostic) */
  FW.kids = (el, name) => el ? Array.from(el.children).filter(c => !name || c.localName === name) : [];
  FW.kid = (el, name) => el ? Array.from(el.children).find(c => c.localName === name) || null : null;
  FW.desc = (el, name) => el ? Array.from(el.getElementsByTagNameNS('*', name)) : [];
  FW.desc1 = (el, name) => el ? el.getElementsByTagNameNS('*', name)[0] || null : null;
  FW.attr = (el, name) => { if (!el) return null; if (el.hasAttribute(name)) return el.getAttribute(name); for (const a of el.attributes) if (a.localName === name) return a.value; return null; };
  FW.fonts = ['Calibri', 'Arial', 'Tahoma', 'Segoe UI', 'Times New Roman', 'Cambria', 'Georgia', 'Verdana', 'Trebuchet MS', 'Courier New', 'Simplified Arabic', 'Traditional Arabic', 'Arabic Typesetting', 'Sakkal Majalla', 'Andalus', 'Aldhabi', 'Urdu Typesetting', 'Noto Naskh Arabic', 'Noto Kufi Arabic', 'Amiri', 'Cairo', 'Tajawal', 'Dubai', 'Sultan Medium', 'Kurdish Kufi'];
  FW.SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96];
  // installed fonts (Chromium Local Font Access) are added when allowed
  FW.loadSystemFonts = async () => {
    try {
      if (!window.queryLocalFonts) return;
      const list = await window.queryLocalFonts();
      const fams = Array.from(new Set(list.map(f => f.family))).sort((a, b) => a.localeCompare(b));
      if (fams.length) FW.fonts = Array.from(new Set(FW.fonts.filter(f => fams.includes(f)).concat(fams)));
    } catch {}
  };
})();
