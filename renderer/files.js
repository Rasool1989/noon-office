/* Noon Writer — documents: new/open/save, export (DOCX, PDF, HTML, TXT), printing, Backstage view */
(function () {
  'use strict';
  const { $, $$, esc, editor } = FW;
  const IN = FW.IN;

  // ======================================================== TEMPLATES
  const today = () => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  FW.TEMPLATES = {
    blank: { name: 'Blank document', icon: 'blankDoc', html: () => FW.defaultParagraphHTML() },
    arabicLetter: {
      name: 'Arabic letter (right-to-left)', icon: 'letter', html: () => `<p dir="rtl" class="NoSpacing">${esc(FW.settings.userName || '[الاسم]')}</p><p dir="rtl" class="NoSpacing">[العنوان]</p><p dir="rtl">[المدينة، الرمز البريدي]</p><p dir="rtl">${esc(new Date().toLocaleDateString('ar-IQ', { year: 'numeric', month: 'long', day: 'numeric' }))}</p><p dir="rtl" class="NoSpacing">السيد/ [اسم المستلم] المحترم</p><p dir="rtl">[اسم الجهة]</p><p dir="rtl"><b>الموضوع: [موضوع الرسالة]</b></p><p dir="rtl">تحية طيبة وبعد،</p><p dir="rtl" style="text-align:justify">اكتب نص الرسالة هنا. لاستبدال أي نص بين قوسين، حدده وابدأ الكتابة. يمكنك استخدام معرض الأنماط في علامة التبويب "الصفحة الرئيسية" لتنسيق النص بنقرة واحدة.</p><p dir="rtl">وتفضلوا بقبول فائق الاحترام والتقدير،</p><p dir="rtl"><br></p><p dir="rtl">${esc(FW.settings.userName || '[الاسم]')}</p>`,
    },
    letter: {
      name: 'Business letter', icon: 'letter', html: () => `<p class="NoSpacing">${esc(FW.settings.userName || '[Your Name]')}</p>${(FW.settings.mailingAddress || '').trim() ? FW.settings.mailingAddress.trim().split(/\r?\n/).map(l => `<p class="NoSpacing">${esc(l)}</p>`).join('') : '<p class="NoSpacing">[Street Address]</p><p class="NoSpacing">[City, ST ZIP Code]</p>'}<p><br></p><p>${esc(today())}</p><p class="NoSpacing">[Recipient Name]</p><p class="NoSpacing">[Title]</p><p class="NoSpacing">[Company Name]</p><p class="NoSpacing">[Street Address]</p><p>[City, ST ZIP Code]</p><p>Dear [Recipient Name]:</p><p>Thank you for your interest. Type the body of your letter here. To replace any placeholder text, simply select it and start typing.</p><p>Use the Styles gallery on the Home tab to format text quickly with a single click.</p><p>Sincerely,</p><p><br></p><p>${esc(FW.settings.userName || '[Your Name]')}</p>`,
    },
    resume: {
      name: 'Résumé', icon: 'resume', html: () => `<p class="Title">${esc(FW.settings.userName || 'Your Name')}</p><p class="NoSpacing">[Street Address] · [City, ST ZIP] · [Phone] · [Email]</p><h1>Objective</h1><p>To get started right away, just click any placeholder text (such as this) and start typing to replace it with your own.</p><h1>Experience</h1><h2>[Job Title] · [Company Name]</h2><p class="NoSpacing" style="color:#7F7F7F">[Dates From] – [To]</p><ul><li>Summarize your key responsibilities and accomplishments.</li><li>Focus on results — numbers help.</li></ul><h2>[Job Title] · [Company Name]</h2><p class="NoSpacing" style="color:#7F7F7F">[Dates From] – [To]</p><ul><li>Describe what you did and the impact it had.</li></ul><h1>Education</h1><h2>[Degree] · [School]</h2><p>[Dates] — You might want to include your GPA and a summary of relevant coursework, awards, and honors.</p><h1>Skills</h1><ul><li>[Skill]</li><li>[Skill]</li><li>[Skill]</li></ul>`,
    },
    report: {
      name: 'Report', icon: 'report', html: () => `<p class="Title">Report Title</p><p class="Subtitle">Subtitle or short description</p><p>${esc(FW.settings.userName || 'Author Name')} · ${esc(today())}</p><h1>Executive Summary</h1><p>Summarize the purpose, key findings and recommendations of the report in a few sentences.</p><h1>Introduction</h1><p>Describe the background and scope of the report.</p><h2>Objectives</h2><ol><li>First objective</li><li>Second objective</li><li>Third objective</li></ol><h1>Findings</h1><p>Present your findings. A table often helps:</p><table><tbody><tr><td style="background-color:#DBE5F1"><p><b>Item</b></p></td><td style="background-color:#DBE5F1"><p><b>Value</b></p></td><td style="background-color:#DBE5F1"><p><b>Notes</b></p></td></tr><tr><td><p>Example</p></td><td><p>100</p></td><td><p>—</p></td></tr><tr><td><p>Example</p></td><td><p>200</p></td><td><p>—</p></td></tr></tbody></table><h1>Conclusion</h1><p>Wrap up the report and state next steps.</p>`,
    },
    memo: {
      name: 'Memo', icon: 'memo', html: () => `<p class="Title">Memo</p><p class="NoSpacing"><b>To:</b>\t[Recipient Names]</p><p class="NoSpacing"><b>From:</b>\t${esc(FW.settings.userName || '[Your Name]')}</p><p class="NoSpacing"><b>CC:</b>\t[Other Recipients]</p><p class="NoSpacing"><b>Date:</b>\t${esc(today())}</p><p style="border-bottom:1px solid #000000;padding-bottom:4pt"><b>Re:</b>\t[Subject]</p><p>Type your memo text here. To get started, select this paragraph and start typing.</p>`,
    },
    essay: {
      name: 'Essay (double spaced)', icon: 'letter', html: () => `<p class="NoSpacing" style="line-height:2">${esc(FW.settings.userName || 'Your Name')}</p><p class="NoSpacing" style="line-height:2">Instructor Name</p><p class="NoSpacing" style="line-height:2">Course Number</p><p class="NoSpacing" style="line-height:2">${esc(today())}</p><p class="NoSpacing" style="text-align:center;line-height:2">Title of the Essay</p><p class="NoSpacing" style="line-height:2;text-indent:36pt">Begin your essay here. This template uses double line spacing and a half-inch first-line indent for each paragraph.</p>`,
    },
  };

  // ======================================================== LOAD / NEW
  FW.setContent = (html, page, props) => {
    FW.selectTextbox && FW.selectTextbox(null);
    editor.innerHTML = html || FW.defaultParagraphHTML();
    // remove whitespace-only text nodes between blocks (they would render with pre-wrap)
    const strip = (el) => { for (const n of Array.from(el.childNodes)) { if (n.nodeType === 3 && !n.nodeValue.trim() && /^(DIV|UL|OL|TABLE|TBODY|THEAD|TR|COLGROUP)$/.test(el.tagName === 'DIV' && el === editor ? 'DIV' : el.tagName)) n.remove(); else if (n.nodeType === 1 && /^(UL|OL|TABLE|TBODY|THEAD|TR|LI|TD)$/.test(n.tagName)) strip(n); } };
    strip(editor);
    $$('hr.fw-pagebreak', editor).forEach(h => h.setAttribute('contenteditable', 'false'));
    FW.page = Object.assign(FW.defaultPage(), page || {});
    if (props) { FW.doc.title = props.title || ''; FW.doc.author = props.author || ''; if (props.created) FW.doc.created = new Date(props.created); }
    FW.normalize();
    FW.applyPageSetup();
    if (FW.resolvePendingTextboxes && FW.resolvePendingTextboxes()) FW.paginate();
    FW.resetHistory();
    const first = FW.firstBlock();
    if (first) FW.placeCaret(first, 0);
    FW.workspace.scrollTop = 0;
    FW.updateStatusSoon && FW.updateStatusSoon();
    FW.onDocChanged && FW.onDocChanged();
    setTimeout(() => FW.paginate(), 300); // after web fonts settle
  };

  FW.newDocName = () => (FW.lang && FW.lang() === 'ar' ? 'مستند' : 'Document') + FW.docNumber;
  FW.isPristine = () => !FW.doc.dirty && !FW.doc.path && !editor.textContent.trim() && !editor.querySelector('img,table');

  FW.newDocument = (tpl = 'blank') => {
    if (FW.isPristine()) {
      FW.setContent(FW.TEMPLATES[tpl] ? FW.TEMPLATES[tpl].html() : FW.defaultParagraphHTML());
      if (tpl === 'blank' && FW.applyDefaultBorder) FW.applyDefaultBorder('new');
      if (tpl !== 'blank') { FW.doc.dirty = true; }
      FW.updateTitle();
      FW.closeBackstage();
      editor.focus();
    } else {
      host.newWindow(tpl === 'blank' ? '' : 'tpl:' + tpl);
      FW.closeBackstage();
    }
  };

  FW.readDocumentBuffer = async (name, data) => {
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (ext === 'docx' || ext === 'docm' || ext === 'dotx') {
      const res = await DocxIO.readDocx(data);
      return { html: res.html, page: res.page, props: res.props, format: 'docx' };
    }
    if (ext === 'doc' || ext === 'dot') {
      const res = window.DocBinary.read(data instanceof Uint8Array ? data : new Uint8Array(data));
      const page = res.page && res.page.width ? { ...res.page, margins: { ...FW.defaultPage().margins, ...(res.page.margins || {}) } } : null;
      return { html: res.html, page, props: res.props, format: 'doc', builtinDoc: true, warnings: res.warnings };
    }
    const text = new TextDecoder('utf-8').decode(data);
    if (ext === 'html' || ext === 'htm' || ext === 'fwd') {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      let page = null;
      const meta = doc.querySelector('meta[name=fw-page]');
      if (meta) { try { page = JSON.parse(meta.getAttribute('content')); } catch {} }
      const isOurs = !!doc.querySelector('meta[name=generator][content="Noon Writer"], meta[name=generator][content="RahWord"], meta[name=generator][content="Folio Writer"]');
      const root = doc.querySelector('#fw-document') || doc.body;
      const html = FW.sanitizeHTML(root.innerHTML, isOurs ? 'internal' : 'keep');
      return { html, page, props: { title: doc.title }, format: 'html' };
    }
    if (ext === 'doc' || ext === 'rtf' || ext === 'odt') throw new Error(`The .${ext} format is not supported. Please save the file as .docx and try again.`);
    return { html: text.replace(/\r\n?/g, '\n').split('\n').map(l => `<p>${l ? esc(l) : '<br>'}</p>`).join(''), page: null, props: null, format: 'txt' };
  };

  FW.openPath = async (filePath) => {
    try {
      FW.status('Opening ' + filePath + '…', 0);
      const f = await host.readFile(filePath);
      let res = null;
      if (/\.(doc|dot)$/i.test(f.name) && host.convertDoc) {
        // full fidelity (pictures, headers, text boxes) through Microsoft Word or LibreOffice when installed
        FW.status(FW.t('Converting the Word 97-2003 document…'), 0);
        const conv = await host.convertDoc({ input: f.path, to: 'docx' });
        if (conv && conv.ok && conv.data) { res = await FW.readDocumentBuffer('converted.docx', conv.data); res.format = 'doc'; }
      }
      if (!res) res = await FW.readDocumentBuffer(f.name, f.data);
      FW.doc = { ...FW.doc, path: f.path, name: f.name, format: res.format, dirty: false, size: f.size, created: new Date(f.created), modified: new Date(f.modified) };
      FW.setContent(res.html, res.page, res.props);
      if ((res.format === 'docx' || res.format === 'doc') && FW.applyDefaultBorder) FW.applyDefaultBorder('open');
      if (res.builtinDoc) setTimeout(() => FW.alert(FW.esc(FW.t(host.isWeb
        ? 'This Word 97-2003 document was opened with the built-in reader: text, tables and formatting are kept, but pictures, headers, footers and text boxes are not shown. Save it as a Word Document (.docx) to keep working on it.'
        : 'This Word 97-2003 document was opened with the built-in reader because Microsoft Word or LibreOffice was not found: text, tables and formatting are kept, but pictures, headers, footers and text boxes are not shown. Install LibreOffice (free) to open .doc files completely.'))), 300);
      FW.doc.dirty = false;
      FW.doc.hideSpelling = false;
      if (FW.settings.draftOnOpen) FW.setView('draft');
      FW.applySpell && FW.applySpell();
      FW.updateTitle();
      FW.closeBackstage();
      FW.status('');
      editor.focus();
    } catch (err) {
      FW.status('');
      FW.alert(`Noon Writer cannot open <b>${esc(filePath)}</b>.<br><br>${esc(err.message || String(err))}`);
    }
  };

  FW.open = async (filePath) => {
    const p = filePath || await host.openDialog();
    if (!p) return;
    if (host.isWeb) { if (!FW.isPristine() && !await FW.confirmDiscard()) return; await FW.openPath(p); FW.closeBackstage(); return; }
    if (FW.isPristine()) await FW.openPath(p);
    else { host.newWindow(p); FW.closeBackstage(); }
  };

  // ======================================================== SERIALISE
  const metaInfo = () => { const st = FW.stats(); return { title: FW.doc.title, author: FW.settings.removePersonal ? '' : (FW.doc.author || FW.settings.userName), created: FW.doc.created, pages: st.pages, words: st.words, chars: st.chars }; };

  FW.toDocx = async () => {
    // text boxes are anchored to the paragraph that starts their page, so layout must be the page view
    const mode = FW.view.mode;
    if (mode !== 'print' && FW.textboxes().length) FW.setView('print');
    try {
      const meta = metaInfo();
      meta.anchors = FW.textboxAnchorMap();
      return await DocxIO.writeDocx(editor, FW.page, meta);
    } finally { if (FW.view.mode !== mode) FW.setView(mode); }
  };

  FW.EXPORT_CSS = `body{margin:0;background:#fff}#fw-document{font-family:Calibri,Carlito,sans-serif;font-size:11pt;line-height:1.15;color:#000;white-space:pre-wrap;tab-size:.5in}
#fw-document p{margin:0 0 10pt}#fw-document li{margin:0}#fw-document ul,#fw-document ol{margin:0 0 10pt;padding-inline-start:.5in;padding-left:0}#fw-document ul:not([dir=rtl]),#fw-document ol:not([dir=rtl]){padding-left:.5in}#fw-document li>ul,#fw-document li>ol{margin:0}
#fw-document h1,#fw-document h2,#fw-document h3,#fw-document h4{font-family:Cambria,Georgia,serif;font-weight:bold;margin:0}#fw-document h1{font-size:14pt;color:#365F91;margin-top:24pt}#fw-document h2{font-size:13pt;color:#4F81BD;margin-top:10pt}#fw-document h3{font-size:11pt;color:#4F81BD;margin-top:10pt}#fw-document h4{font-size:11pt;color:#4F81BD;margin-top:10pt;font-style:italic}
#fw-document .Title{font-family:Cambria,Georgia,serif;font-size:26pt;color:#17365D;border-bottom:1pt solid #4F81BD;padding-bottom:4pt;margin-bottom:15pt;line-height:1}#fw-document .Subtitle{font-family:Cambria,Georgia,serif;font-size:12pt;font-style:italic;color:#4F81BD}#fw-document .Quote{font-style:italic}#fw-document .IntenseQuote{font-weight:bold;font-style:italic;color:#4F81BD;border-bottom:1px solid #4F81BD;padding-bottom:4pt;margin:10pt 46.8pt 14pt}#fw-document .NoSpacing{margin-bottom:0;line-height:1}#fw-document .TextBox{border:1px solid #4F81BD;background:#eef3fa;padding:6pt 8pt;margin-left:36pt;margin-right:36pt}
#fw-document table{border-collapse:collapse;table-layout:fixed;width:100%;margin:0 0 10pt}#fw-document td{border:1px solid #000;padding:0 5.4pt;vertical-align:top}#fw-document td>p{margin:0;line-height:1}#fw-document table.fw-noborder td{border-color:transparent}#fw-document img{max-width:100%}
#fw-document hr.fw-pagebreak{border:none;margin:0;break-after:page}#fw-document a{color:#0000FF}#fw-document .fw-comment{background:#fdeba6}#fw-document{position:relative}#fw-document .fw-textbox{position:absolute;box-sizing:border-box;border:1px solid #000;background:#fff;padding:4.8px 9.6px;overflow:hidden}#fw-document .fw-tb-inner>:last-child{margin-bottom:0}
@counter-style fw-abjad{system:fixed;symbols:"أ" "ب" "ج" "د" "هـ" "و" "ز" "ح" "ط" "ي" "ك" "ل" "م" "ن" "س" "ع" "ف" "ص" "ق" "ر" "ش" "ت" "ث" "خ" "ذ" "ض" "ظ" "غ";suffix:". ";fallback:arabic-indic}@counter-style fw-arabic-alpha{system:fixed;symbols:"أ" "ب" "ت" "ث" "ج" "ح" "خ" "د" "ذ" "ر" "ز" "س" "ش" "ص" "ض" "ط" "ظ" "ع" "غ" "ف" "ق" "ك" "ل" "م" "ن" "هـ" "و" "ي";suffix:". ";fallback:arabic-indic}`;

  FW.toHTML = () => {
    const pg = FW.page;
    const clone = editor.cloneNode(true);
    clone.removeAttribute('contenteditable'); clone.removeAttribute('spellcheck'); clone.removeAttribute('style');
    clone.id = 'fw-document';
    $$('.img-selected', clone).forEach(e => e.classList.remove('img-selected'));
    const css = FW.EXPORT_CSS + `@page{size:${pg.width / IN}in ${pg.height / IN}in;margin:${pg.margins.top / IN}in ${pg.margins.right / IN}in ${pg.margins.bottom / IN}in ${pg.margins.left / IN}in}
@media screen{body{background:#a9b8cb;padding:24px 0}#fw-document{background:#${pg.pageColor || 'FFFFFF'};width:${pg.width}px;box-sizing:border-box;padding:${pg.margins.top}px ${pg.margins.right}px ${pg.margins.bottom}px ${pg.margins.left}px;margin:0 auto;box-shadow:0 2px 8px rgba(0,0,0,.35);min-height:${pg.height}px}}`;
    return FW.stripDigitFonts(`<!DOCTYPE html>\n<html><head><meta charset="utf-8"><meta name="generator" content="Noon Writer"><meta name="fw-page" content='${esc(JSON.stringify(pg)).replace(/'/g, '&#39;')}'><title>${esc(FW.doc.title || FW.doc.name.replace(/\.[^.]+$/, ''))}</title><style>${css}</style></head><body>${clone.outerHTML}</body></html>`);
  };

  FW.toText = () => {
    const out = [];
    const walk = (el) => {
      for (const c of el.children) {
        if (c.tagName === 'UL' || c.tagName === 'OL') { let i = parseInt(c.getAttribute('start') || '1', 10); for (const li of c.children) { if (li.tagName !== 'LI') { walk({ children: [li] }); continue; } const own = Array.from(li.childNodes).filter(n => !(n.nodeType === 1 && /^(UL|OL)$/.test(n.tagName))).map(n => n.textContent).join(''); out.push((c.tagName === 'OL' ? `${i++}. ` : '• ') + own); const nested = li.querySelector(':scope > ul, :scope > ol'); if (nested) walk({ children: [nested] }); } }
        else if (c.tagName === 'TABLE') { for (const tr of c.rows) out.push(Array.from(tr.cells).map(td => td.innerText.replace(/\n+/g, ' ').trim()).join('\t')); }
        else if (c.tagName === 'HR') out.push(c.classList.contains('fw-pagebreak') ? '\f' : '');
        else out.push(c.innerText.replace(/\n$/, ''));
      }
    };
    walk(editor);
    return out.join('\r\n');
  };

  // ======================================================== PRINT / PDF
  FW.withPrintLayout = async (fn) => {
    const prev = { mode: FW.view.mode, zoom: FW.view.zoom, scroll: FW.workspace.scrollTop };
    const selImg = FW.selectedImage;
    if (selImg) selImg.classList.remove('img-selected');
    $('#img-handles').hidden = true;
    FW.clearHighlights && FW.clearHighlights();
    const wasMarks = editor.classList.contains('marks');
    editor.classList.remove('marks');
    document.body.classList.add('printing');
    FW.view.printing = true;
    if (prev.mode !== 'print') FW.setView('print');
    FW.view.zoom = 1;
    FW.paginate();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    try { return await fn(); }
    finally {
      FW.view.printing = false;
      document.body.classList.remove('printing');
      if (wasMarks) editor.classList.add('marks');
      FW.view.zoom = prev.zoom;
      if (prev.mode !== 'print') FW.setView(prev.mode); else FW.paginate();
      FW.workspace.scrollTop = prev.scroll;
      if (selImg && document.contains(selImg)) FW.selectImage(selImg);
    }
  };
  // printToPDF takes inches; webContents.print takes microns
  const pdfSize = () => ({ pageSize: { width: FW.page.width / IN, height: FW.page.height / IN }, landscape: false });
  const printSize = () => ({ pageSize: { width: Math.round(FW.page.width / IN * 25400), height: Math.round(FW.page.height / IN * 25400) }, landscape: false });
  FW.exportPDF = async (filePath) => {
    if (host.isWeb) {
      // browsers create PDFs from the print window: choose "Save as PDF" (or "Microsoft Print to PDF") as the printer
      FW.closeBackstage();
      FW.status(FW.t('In the print window, choose "Save as PDF" as the destination.'), 8000);
      const s = pdfSize();
      await FW.withPrintLayout(() => host.print({ pdf: true, pageSize: s.pageSize }));
      return true;
    }
    const p = filePath || await host.saveDialog(FW.doc.name.replace(/\.[^.]+$/, '') + '.pdf', 'pdf');
    if (!p) return false;
    FW.status('Publishing PDF…', 0);
    try {
      const s = pdfSize();
      await FW.withPrintLayout(() => host.savePDF(p, s.pageSize, s.landscape));
      FW.status('Published ' + p);
      return true;
    } catch (e) { FW.status(''); FW.alert('Could not create the PDF: ' + esc(e.message)); return false; }
  };
  // page size for webContents.print: named size when it matches, portrait dimensions + landscape flag
  const printPageSize = () => {
    const pg = FW.page, land = pg.width > pg.height;
    const w = Math.min(pg.width, pg.height) / IN, h = Math.max(pg.width, pg.height) / IN;
    const named = [['Letter', 8.5, 11], ['Legal', 8.5, 14], ['Tabloid', 11, 17], ['A3', 11.69, 16.54], ['A4', 8.27, 11.69], ['A5', 5.83, 8.27]].find(([, a, b]) => Math.abs(a - w) < 0.03 && Math.abs(b - h) < 0.03);
    return { pageSize: named ? named[0] : { width: Math.round(w * 25400), height: Math.round(h * 25400) }, landscape: land };
  };
  FW.printState = { printer: '', range: 'all', pages: '', duplex: 'simplex', collate: true, perSheet: 1, color: true, copies: 1 };
  FW.printerStatus = (p) => {
    const st = p.status || 0;
    if (host.platform !== 'win32') return st === 4 ? 'Printing' : st === 5 ? 'Paused' : 'Ready';   // CUPS printer-state
    if (!st) return 'Ready';
    if (st & 0x80) return 'Offline';
    if (st & 0x1) return 'Paused';
    if (st & 0x58) return 'Paper problem';
    if (st & 0x2) return 'Error';
    if (st & 0x400) return 'Printing';
    if (st & 0x200) return 'Busy';
    return 'Ready';
  };
  FW.getPrinters = async () => { try { return await host.printers(); } catch { return []; } };
  const parseRanges = (txt) => txt.split(/[,،]/).map(x => x.trim()).filter(Boolean).map(x => { const m = x.match(/^(\d+)(?:\s*-\s*(\d+))?$/); return m ? { from: +m[1] - 1, to: (m[2] ? +m[2] : +m[1]) - 1 } : null; }).filter(Boolean);

  /** opts: { dialog: true } shows the Windows print dialog; otherwise prints straight to the chosen printer */
  FW.print = async (opts = {}) => {
    if (FW.checkCommentsWarning && !await FW.checkCommentsWarning('print')) return;
    const ps = { ...FW.printState, ...opts };
    const curPage = (() => { const t = $('#sb-page').dataset.page; return t ? +t : 1; })();
    FW.closeBackstage();
    let printers = await FW.getPrinters();
    let device = ps.printer && printers.find(p => p.name === ps.printer);
    if (!device) device = printers.find(p => p.isDefault) || printers[0];
    const useDialog = !!opts.dialog || !device || host.isWeb;
    const size = printPageSize();
    let pageRanges;
    if (ps.range === 'current') pageRanges = [{ from: curPage - 1, to: curPage - 1 }];
    else if (ps.range === 'custom' && ps.pages.trim()) pageRanges = parseRanges(ps.pages);
    const o = {
      silent: !useDialog, copies: Math.max(1, ps.copies | 0), collate: !!ps.collate, color: ps.color !== false,
      duplexMode: ps.duplex || 'simplex', pageSize: size.pageSize, landscape: size.landscape,
      ...(ps.perSheet > 1 ? { pagesPerSheet: ps.perSheet } : {}),
      ...(device ? { deviceName: device.name } : {}),
      ...(pageRanges && pageRanges.length ? { pageRanges } : {}),
    };
    if (!useDialog) FW.status(FW.t('Sending the document to the printer…'), 0);
    const res = await FW.withPrintLayout(() => host.print(o));
    if (res && res.success) FW.status(useDialog ? '' : FW.t('The document was sent to the printer.'));
    else { FW.status(''); if (res && res.reason && !/cancel/i.test(res.reason)) FW.alert('Printing failed: ' + esc(res.reason)); }
  };

  // ======================================================== SAVE
  FW.writeAs = async (filePath, format) => {
    let data, isText = false;
    if (format === 'docx') data = await FW.toDocx();
    else if (format === 'html') { data = FW.toHTML(); isText = true; }
    else if (format === 'txt') { data = '﻿' + FW.toText(); isText = true; }
    else if (format === 'pdf') return FW.exportPDF(filePath);
    else if (format === 'doc') {
      if (!host.convertDoc) throw new Error(FW.t('Saving in the Word 97-2003 format (.doc) needs the desktop app with Microsoft Word or LibreOffice installed. Save as Word Document (.docx) instead.'));
      const r = await host.convertDoc({ data: await FW.toDocx(), to: 'doc', output: filePath });
      if (!r || !r.ok) throw new Error(FW.t('Saving in the Word 97-2003 format (.doc) needs Microsoft Word or LibreOffice installed on this computer. Save as Word Document (.docx) instead.'));
      const name = filePath.split(/[\\/]/).pop();
      return { name, path: filePath, size: r.size || 0, modified: Date.now() };
    }
    const res = await host.writeFile(filePath, data, isText);
    return res;
  };

  FW.save = async () => {
    if (!FW.doc.path || FW.doc.format === 'pdf') return FW.saveAs();
    if (FW.checkCommentsWarning && !await FW.checkCommentsWarning('save')) return false;
    try {
      FW.status('Saving…', 0);
      const res = await FW.writeAs(FW.doc.path, FW.doc.format);
      FW.doc.dirty = false; FW.doc.size = res.size; FW.doc.modified = new Date(res.modified);
      FW.updateTitle();
      host.recoverClear(FW.doc.recoverId);
      FW.status('Saved ' + FW.doc.name);
      return true;
    } catch (e) {
      FW.status('');
      await FW.alert(`Could not save the document.<br><br>${esc(e.message || String(e))}`);
      return false;
    }
  };

  FW.saveAs = async (format) => {
    const base = FW.doc.path ? FW.doc.path.replace(/\.[^.\\/]+$/, '') : (FW.firstLineName() || FW.doc.name.replace(/\.[^.]+$/, ''));
    const fmt = format || (FW.doc.format === 'txt' || FW.doc.format === 'html' || FW.doc.format === 'doc' ? FW.doc.format : FW.doc.path ? 'docx' : (FW.settings.saveFormat || 'docx'));
    if (FW.checkCommentsWarning && !await FW.checkCommentsWarning('save')) return false;
    const p = await host.saveDialog(base + '.' + fmt, fmt);
    if (!p) return false;
    const ext = (p.split('.').pop() || 'docx').toLowerCase();
    const f = ['docx', 'doc', 'html', 'htm', 'txt', 'pdf'].includes(ext) ? (ext === 'htm' ? 'html' : ext) : 'docx';
    if (f === 'pdf') return FW.exportPDF(p);
    if (f === 'txt' && (editor.querySelector('img,table') || $$('[style]', editor).length)) {
      if (!await FW.confirm('Saving as Plain Text will lose all formatting, pictures and other objects. Continue?', 'Noon Writer', 'OK', 'Cancel')) return false;
    }
    try {
      FW.status('Saving…', 0);
      const res = await FW.writeAs(p, f);
      FW.doc.path = res.path; FW.doc.name = res.name; FW.doc.format = f; FW.doc.dirty = false; FW.doc.size = res.size; FW.doc.modified = new Date(res.modified);
      FW.updateTitle();
      host.recoverClear(FW.doc.recoverId);
      FW.status('Saved ' + res.name);
      FW.closeBackstage();
      return true;
    } catch (e) {
      FW.status('');
      await FW.alert(`Could not save the document.<br><br>${esc(e.message || String(e))}`);
      return false;
    }
  };
  FW.firstLineName = () => {
    const b = editor.querySelector(FW.BLOCK_SEL);
    const t = b ? b.textContent.trim().slice(0, 60).replace(/[\\/:*?"<>|\t]/g, '').trim() : '';
    return t || null;
  };

  // prompt for unsaved changes; returns true when it is OK to proceed
  FW.confirmDiscard = async () => {
    if (!FW.doc.dirty) return true;
    const r = await host.confirmSave(FW.doc.name);
    if (r === 'cancel') return false;
    if (r === 'save') return await FW.save();
    return true;
  };
  FW.closeDocument = async () => {
    if (!await FW.confirmDiscard()) return;
    host.recoverClear(FW.doc.recoverId);
    FW.doc = { ...FW.doc, path: null, name: FW.newDocName(), format: 'docx', dirty: false, title: '', author: '', created: new Date(), size: 0 };
    FW.setContent(FW.defaultParagraphHTML());
    FW.updateTitle();
    FW.closeBackstage();
  };

  // AutoRecover
  setInterval(() => {
    if (FW.doc.dirty && FW.settings.autosaveMinutes > 0 && (Date.now() - (FW._lastRecover || 0)) > FW.settings.autosaveMinutes * 60000) {
      FW._lastRecover = Date.now();
      host.recoverSave(FW.doc.recoverId, FW.doc.name, JSON.stringify({ html: editor.innerHTML, page: FW.page }));
    }
  }, 20000);

  // ======================================================== BACKSTAGE
  const bs = $('#backstage');
  const content = $('#bs-content');
  FW.openBackstage = (page = 'info') => {
    FW.closeMenus();
    bs.hidden = false;
    FW.showBackstagePage(page);
  };
  FW.closeBackstage = () => { if (!bs.hidden) { bs.hidden = true; content.innerHTML = ''; setTimeout(() => FW.restoreSelection(), 0); } };
  FW.backstageOpen = () => !bs.hidden;
  $$('.bs-page', bs).forEach(b => b.addEventListener('click', () => FW.showBackstagePage(b.dataset.bs)));
  $$('.bs-nav [data-icon]').forEach(e => { e.innerHTML = FW.icon(e.dataset.icon, +e.dataset.size || 16) + e.innerHTML; });

  const fmtDate = (d) => d ? new Date(d).toLocaleString(FW.lang && FW.lang() === 'ar' ? 'ar-IQ' : undefined, { dateStyle: 'medium', timeStyle: 'short' }) : FW.t('Not saved yet');
  const fmtSize = (n) => n ? (n < 1024 ? n + ' bytes' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB') : '—';

  FW.showBackstagePage = async (page) => {
    $$('.bs-page', bs).forEach(b => b.classList.toggle('active', b.dataset.bs === page));
    content.innerHTML = '';
    if (page === 'info') {
      const st = FW.stats();
      const rec = (await host.recoverList()).filter(r => r.id !== FW.doc.recoverId);
      content.innerHTML = `<div class="bs-col" style="flex:1;max-width:560px">
        <h2 class="bs-h">Information about ${esc(FW.doc.name)}</h2><div style="color:#555;margin:-8px 0 16px">${esc(FW.doc.path || 'This document has not been saved yet.')}</div>
        <div style="display:flex;gap:14px;align-items:flex-start;margin-bottom:12px"><button class="bs-bigbtn" data-act="saveas">${FW.icon('save', 32)}<span><b>Save As</b><small>Save a copy in another format or location.</small></span></button></div>
        <div style="display:flex;gap:14px;align-items:flex-start;margin-bottom:12px"><button class="bs-bigbtn" data-act="pdf">${FW.icon('pdf', 32)}<span><b>Publish as PDF</b><small>Create a PDF copy that preserves the layout.</small></span></button></div>
        <h3 class="bs-h2">Versions</h3>
        ${rec.length ? rec.map(r => `<div class="recent-item" data-recover="${esc(r.id)}">${FW.icon('blankDoc', 24)}<div><div>${esc(r.name)} (AutoRecover)</div><div class="rp">${esc(fmtDate(r.time))}</div></div></div>`).join('') : '<div style="color:#666">There are no previous versions of this file.</div>'}
      </div>
      <div class="bs-col" style="width:340px">
        <h3 class="bs-h2" style="margin-top:0">Properties</h3>
        <table class="bs-props">
          <tr><td>Size</td><td>${fmtSize(FW.doc.size)}</td></tr>
          <tr><td>Pages</td><td>${st.pages}</td></tr>
          <tr><td>Words</td><td>${st.words.toLocaleString()}</td></tr>
          <tr><td>Title</td><td><input type="text" id="bs-title" value="${esc(FW.doc.title)}" placeholder="Add a title" style="width:180px;border:1px solid #ccd5e2;padding:2px 4px"></td></tr>
          <tr><td>Author</td><td><input type="text" id="bs-author" value="${esc(FW.doc.author || FW.settings.userName)}" placeholder="Add an author" style="width:180px;border:1px solid #ccd5e2;padding:2px 4px"></td></tr>
        </table>
        <h3 class="bs-h2">Related Dates</h3>
        <table class="bs-props"><tr><td>Last Modified</td><td>${esc(fmtDate(FW.doc.modified))}</td></tr><tr><td>Created</td><td>${esc(fmtDate(FW.doc.created))}</td></tr></table>
      </div>`;
      content.querySelector('[data-act=saveas]').onclick = () => FW.saveAs();
      content.querySelector('[data-act=pdf]').onclick = () => FW.exportPDF();
      content.querySelector('#bs-title').onchange = (e) => { FW.doc.title = e.target.value; FW.markDirty(); };
      content.querySelector('#bs-author').onchange = (e) => { FW.doc.author = e.target.value; FW.markDirty(); };
      $$('[data-recover]', content).forEach(el => el.onclick = async () => {
        const d = await host.recoverLoad(el.dataset.recover);
        if (!d) return;
        let parsed; try { parsed = JSON.parse(d.html); } catch { parsed = { html: d.html }; }
        if (!FW.isPristine()) { if (!await FW.confirmDiscard()) return; }
        FW.setContent(parsed.html, parsed.page);
        FW.doc.name = d.name.replace(/(\.[^.]+)?$/, ' (Recovered)$1'); FW.doc.path = null; FW.doc.dirty = true; FW.updateTitle();
        host.recoverClear(el.dataset.recover);
        FW.closeBackstage();
      });
    } else if (page === 'recent') {
      const list = (await host.recentList()).slice(0, FW.settings.recentCount == null ? 25 : FW.settings.recentCount);
      content.innerHTML = `<div class="bs-col" style="flex:1"><h2 class="bs-h">Recent Documents</h2>${list.length ? list.map(p => `<div class="recent-item" data-path="${esc(p)}">${FW.icon(/\.docx$/i.test(p) ? 'letter' : /\.html?$/i.test(p) ? 'webLayout' : 'blankDoc', 24)}<div><div>${esc(p.split(/[\\/]/).pop())}</div><div class="rp">${esc(p)}</div></div></div>`).join('') : '<div style="color:#666">You have not opened any documents recently.</div>'}${list.length ? '<button class="btn" id="bs-clear" style="margin-top:14px">Clear recent documents</button>' : ''}</div>`;
      $$('[data-path]', content).forEach(el => el.onclick = () => FW.open(el.dataset.path));
      const c = $('#bs-clear', content); if (c) c.onclick = async () => { await host.recentClear(); FW.showBackstagePage('recent'); };
    } else if (page === 'new') {
      let sel = 'blank';
      content.innerHTML = `<div class="bs-col" style="flex:1"><h2 class="bs-h">Available Templates</h2><div class="tpl-grid">${Object.entries(FW.TEMPLATES).map(([k, t]) => `<button class="tpl${k === 'blank' ? ' sel' : ''}" data-tpl="${k}">${FW.icon(t.icon, 32).replace('width="32" height="32"', 'width="64" height="64"')}<span>${esc(t.name)}</span></button>`).join('')}</div></div>
        <div class="bs-col" style="width:260px;display:flex;flex-direction:column;align-items:center;gap:12px"><div id="tpl-prev">${FW.icon('blankDoc', 32).replace('width="32" height="32"', 'width="120" height="120"')}</div><div id="tpl-name" style="font-size:13px">Blank document</div><button class="ps-print-btn" id="tpl-create">${FW.icon('newDoc', 32)}Create</button>
          <h3 class="bs-h2" style="align-self:stretch;margin-top:18px">Other Noon apps</h3>
          <button class="bs-bigbtn" data-app="sheets" style="align-self:stretch">${FW.icon('sheetsIcon', 32)}<span><b>Noon Sheets</b><small>New workbook</small></span></button>
          <button class="bs-bigbtn" data-app="slides" style="align-self:stretch">${FW.icon('slidesIcon', 32)}<span><b>Noon Slides</b><small>New presentation</small></span></button>
          <button class="bs-bigbtn" data-app="pdfreader" style="align-self:stretch">${FW.icon('pdfReaderIcon', 32)}<span><b>Noon PDF Reader</b><small>Read PDF files</small></span></button>
          <button class="bs-bigbtn" data-app="pdfeditor" style="align-self:stretch">${FW.icon('pdfEditorIcon', 32)}<span><b>Noon PDF Editor</b><small>Edit PDF files</small></span></button></div>`;
      $$('[data-app]', content).forEach(b => { b.onclick = () => { FW.closeBackstage && FW.closeBackstage(); host.newWindow('', b.dataset.app); }; });
      if (host.installedApps) host.installedApps().then(list => $$('[data-app]', content).forEach(b => { if (!list.includes(b.dataset.app)) b.remove(); })).catch(() => {});
      $$('[data-tpl]', content).forEach(b => {
        b.onclick = () => { sel = b.dataset.tpl; $$('.tpl', content).forEach(x => x.classList.toggle('sel', x === b)); $('#tpl-name', content).textContent = FW.TEMPLATES[sel].name; $('#tpl-prev', content).innerHTML = FW.icon(FW.TEMPLATES[sel].icon, 32).replace('width="32" height="32"', 'width="120" height="120"'); };
        b.ondblclick = () => FW.newDocument(b.dataset.tpl);
      });
      $('#tpl-create', content).onclick = () => FW.newDocument(sel);
    } else if (page === 'print') {
      FW.showPrintPage();
    } else if (page === 'send') {
      content.innerHTML = `<div class="bs-col" style="width:300px"><h2 class="bs-h">Share &amp; Export</h2><h3 class="bs-h2">File Types</h3>
        <button class="bs-bigbtn" data-fmt="docx" style="width:100%">${FW.icon('letter', 32)}<span><b>Change File Type</b><small>Word Document (*.docx)</small></span></button>
        <button class="bs-bigbtn" data-fmt="pdf" style="width:100%">${FW.icon('pdf', 32)}<span><b>Create PDF Document</b><small>Preserve layout and formatting</small></span></button>
        <button class="bs-bigbtn" data-fmt="html" style="width:100%">${FW.icon('webLayout', 32)}<span><b>Web Page</b><small>Single file HTML (*.html)</small></span></button>
        <button class="bs-bigbtn" data-fmt="txt" style="width:100%">${FW.icon('draft', 32)}<span><b>Plain Text</b><small>Text only (*.txt)</small></span></button></div>
        <div class="bs-col" style="flex:1;color:#333;line-height:1.6;max-width:520px"><h3 class="bs-h2" style="margin-top:0">Share your document</h3><p>A PDF keeps your layout identical on every computer and is ideal for sending by e-mail or printing at a copy shop.</p><p>Word Documents (*.docx) open in Microsoft Word 2007 and later, LibreOffice, Google Docs and Noon Writer.</p></div>`;
      $$('[data-fmt]', content).forEach(b => b.onclick = () => b.dataset.fmt === 'pdf' ? FW.exportPDF() : FW.saveAs(b.dataset.fmt));
    } else if (page === 'help') {
      const keys = [['Ctrl+N', 'New document'], ['Ctrl+O', 'Open'], ['Ctrl+S', 'Save'], ['F12', 'Save As'], ['Ctrl+P', 'Print'], ['Ctrl+Z / Ctrl+Y', 'Undo / Redo'], ['Ctrl+B / I / U', 'Bold / Italic / Underline'], ['Ctrl+= / Ctrl+Shift+=', 'Subscript / Superscript'], ['Ctrl+Shift+> / <', 'Grow / Shrink font'], ['Ctrl+Space', 'Clear character formatting'], ['Shift+F3', 'Change case'], ['Ctrl+L / E / R / J', 'Align left / center / right / justify'], ['Ctrl+1 / 5 / 2', 'Single / 1.5 / double line spacing'], ['Ctrl+Alt+1 / 2 / 3', 'Heading 1 / 2 / 3'], ['Ctrl+Shift+N', 'Normal style'], ['Ctrl+Enter', 'Page break'], ['Ctrl+K', 'Insert hyperlink'], ['Ctrl+F / Ctrl+H / Ctrl+G', 'Find / Replace / Go To'], ['F7', 'Spelling'], ['Ctrl+D', 'Font dialog'], ['Ctrl+Shift+C', 'Format Painter'], ['Ctrl+*', 'Show/Hide ¶'], ['Ctrl+F1', 'Minimize the Ribbon'], ['Ctrl+Mouse wheel', 'Zoom']];
      content.innerHTML = `<div class="bs-col" style="width:360px"><h2 class="bs-h">Noon Writer</h2><div style="display:flex;gap:14px;align-items:center;margin-bottom:12px">${FW.icon('appIcon', 32).replace('width="32" height="32"', 'width="56" height="56"')}<div><div style="font-size:15px;color:#1e395b">Noon Writer 2.0</div><div style="color:#555">A word processor for Windows with full Arabic support</div></div></div>
        <p style="line-height:1.6;color:#333">Noon Writer reads and writes Microsoft Word documents (.docx), and also saves Web Pages, Plain Text and PDF.</p><p style="color:#555">Your documents stay on your computer. AutoRecover copies are kept in your app data folder until you save.</p><div class="bs-contact" style="margin-top:16px;padding:10px 12px;border:1px solid #cfd8d6;border-radius:6px;background:#f6f8f7"><div style="font-weight:600;margin-bottom:4px">${esc(FW.t('Contact and support'))}</div><a href="mailto:eng.rasool1989@gmail.com" data-mail="eng.rasool1989@gmail.com" data-notr style="color:#0f6b6f;font-size:14px" dir="ltr">eng.rasool1989@gmail.com</a></div>${FW.legalHTML ? FW.legalHTML() : ''}</div>
        <div class="bs-col" style="flex:1"><h3 class="bs-h2" style="margin-top:0">Keyboard shortcuts</h3><table class="bs-props">${keys.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')}</table></div>`;
    }
  };

  // ---------------- Print page with printer selection and live preview
  FW.showPrintPage = async () => {
    const pg = FW.page;
    const ps = FW.printState;
    if (!ps.printer && FW.settings.printer) ps.printer = FW.settings.printer;
    content.innerHTML = `<div class="print-wrap"><div class="bs-col print-settings">
      <h2 class="bs-h">Print</h2>
      <div style="display:flex;gap:12px;align-items:center"><button class="ps-print-btn" id="ps-print">${FW.icon('print', 32)}<span>Print</span></button><div class="ps-row" style="flex:1"><label>Copies:</label><input type="number" id="ps-copies" min="1" max="999" value="${ps.copies}" style="width:70px"></div></div>
      <h3 class="bs-h2">Printer</h3>
      <div id="ps-printer-slot"></div>
      <div style="display:flex;justify-content:space-between;margin-top:3px"><a href="#" class="ps-link" id="ps-props">Printer Properties</a><a href="#" class="ps-link" id="ps-refresh">Refresh</a></div>
      <h3 class="bs-h2">Settings</h3>
      <div id="ps-range-slot"></div>
      <div class="ps-row ps-pages-row"><label>Pages:</label><input type="text" id="ps-pages" value="${esc(ps.pages)}" placeholder="1-3, 5" title="Enter specific pages to print"></div>
      <div id="ps-duplex-slot"></div>
      <div id="ps-collate-slot"></div>
      <div id="ps-orient-slot"></div>
      <div id="ps-size-slot"></div>
      <div id="ps-margins-slot"></div>
      <div id="ps-sheet-slot"></div>
      <div id="ps-color-slot"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><a href="#" class="ps-link" id="ps-setup">Page Setup</a></div>
      <h3 class="bs-h2">PDF</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="ps-pdf">Save as PDF...</button><button class="btn" id="ps-dialog">${host.isWeb ? 'Print using the browser dialog...' : 'Print using the Windows dialog...'}</button></div>
    </div><div class="print-preview" id="pv"></div></div>`;
    const q = (x) => $(x, content);
    let printers = [];

    // generic Word-style drop-down: big button showing the current choice
    const drop = (slot, items, get, set, opts = {}) => {
      const el = q(slot);
      const draw = () => {
        const it = items().find(i => i.value === get()) || items()[0];
        el.innerHTML = `<button class="ps-drop" ${opts.notr ? 'data-notr' : ''}>${it ? (it.iconHTML || FW.icon(it.icon || 'blankDoc', 32)) : ''}<span class="ps-drop-text"><b>${esc(it ? it.title : '')}</b><small>${esc(it ? it.desc || '' : '')}</small></span><span class="caret"></span></button>`;
        el.querySelector('.ps-drop').onclick = (e) => FW.openMenu(e.currentTarget, items().map(i => ({ big: true, iconHTML: i.iconHTML, icon: i.icon, html: `<b>${esc(FW.t(i.title))}</b><small>${esc(FW.t(i.desc || ''))}</small>`, checked: false, action: () => { set(i.value); draw(); opts.after && opts.after(); } })), { className: 'ps-menu' + (opts.notr ? ' notr' : '') });
        if (opts.after2) opts.after2();
      };
      draw();
      return draw;
    };
    const prnIcon = (p) => `<span class="ps-prn">${FW.icon('print', 32)}${p && p.isDefault ? '<span class="ps-def">✓</span>' : ''}</span>`;
    const printerItems = () => printers.length ? printers.map(p => ({ value: p.name, iconHTML: prnIcon(p), title: p.displayName || p.name, desc: FW.t(FW.printerStatus(p)) + (p.isDefault ? ' — ' + FW.t('Default printer') : '') }))
      : [{ value: '', icon: 'close', title: FW.t('No printers are installed.'), desc: FW.t('Add Printer') + '...' }];
    let drawPrinter;
    const loadPrinters = async () => {
      printers = await FW.getPrinters();
      if (!printers.find(p => p.name === ps.printer)) ps.printer = (printers.find(p => p.isDefault) || printers[0] || {}).name || '';
      drawPrinter = drop('#ps-printer-slot', printerItems, () => ps.printer, (v) => { if (!v) { host.printerSettings(); return; } ps.printer = v; FW.settings.printer = v; host.setSettings(FW.settings); }, { notr: true });
    };
    if (host.isWeb) {
      // browsers choose the printer (and copies, duplex, color…) in their own print window
      q('#ps-printer-slot').innerHTML = `<div class="ps-drop" style="cursor:default">${FW.icon('print', 32)}<span class="ps-drop-text"><b>${esc(FW.t('Choose in the print window'))}</b><small>${esc(FW.t('Your browser lists all installed printers and Save as PDF'))}</small></span></div>`;
      q('#ps-props').style.visibility = 'hidden'; q('#ps-refresh').style.visibility = 'hidden';
      ['#ps-duplex-slot', '#ps-collate-slot', '#ps-sheet-slot', '#ps-color-slot'].forEach(x => { q(x).style.display = 'none'; });
    } else await loadPrinters();
    // keep printer names untranslated but translate the status line
    const showPages = () => { q('.ps-pages-row').style.display = ps.range === 'custom' ? '' : 'none'; };
    drop('#ps-range-slot', () => [
      { value: 'all', icon: 'twoPages', title: 'Print All Pages', desc: 'Print the entire document' },
      { value: 'current', icon: 'onePage', title: 'Print Current Page', desc: 'Just print the current page' },
      { value: 'custom', icon: 'pageNumber', title: 'Print Custom Range', desc: 'Enter specific pages to print' },
    ], () => ps.range, (v) => { ps.range = v; }, { after: showPages });
    showPages();
    drop('#ps-duplex-slot', () => [
      { value: 'simplex', icon: 'onePage', title: 'Print One Sided', desc: 'Only print on one side of the page' },
      { value: 'longEdge', icon: 'twoPages', title: 'Print on Both Sides', desc: 'Flip pages on long edge' },
      { value: 'shortEdge', icon: 'orientation', title: 'Print on Both Sides', desc: 'Flip pages on short edge' },
    ], () => ps.duplex, (v) => { ps.duplex = v; });
    drop('#ps-collate-slot', () => [
      { value: true, icon: 'copy', title: 'Collated', desc: '1,2,3   1,2,3   1,2,3' },
      { value: false, icon: 'copy', title: 'Uncollated', desc: '1,1,1   2,2,2   3,3,3' },
    ], () => ps.collate, (v) => { ps.collate = v; });
    drop('#ps-orient-slot', () => [
      { value: false, icon: 'onePage', title: 'Portrait Orientation', desc: '' },
      { value: true, icon: 'orientation', title: 'Landscape Orientation', desc: '' },
    ], () => FW.page.width > FW.page.height, (v) => { FW.setOrientation(v); }, { after: () => render() });
    drop('#ps-size-slot', () => FW.PAGE_SIZES.map((sz, i) => ({ value: i, icon: 'size', title: sz.name, desc: sz.label }))
      .concat(FW.PAGE_SIZES.some(sz => Math.abs(sz.w * IN - Math.min(FW.page.width, FW.page.height)) < 2 && Math.abs(sz.h * IN - Math.max(FW.page.width, FW.page.height)) < 2) ? [] : [{ value: -1, icon: 'size', title: FW.t('Custom size'), desc: `${FW.fmtLen(Math.min(FW.page.width, FW.page.height))} x ${FW.fmtLen(Math.max(FW.page.width, FW.page.height))}` }]),
      () => FW.PAGE_SIZES.findIndex(sz => Math.abs(sz.w * IN - Math.min(FW.page.width, FW.page.height)) < 2 && Math.abs(sz.h * IN - Math.max(FW.page.width, FW.page.height)) < 2),
      (v) => { const sz = FW.PAGE_SIZES[v]; if (sz) FW.setPaperSize(sz.w, sz.h); }, { after: () => render() });
    drop('#ps-margins-slot', () => {
      const m = FW.page.margins;
      const cur = FW.MARGIN_PRESETS.findIndex(p => p.m.every((v, i) => Math.abs(v * IN - [m.top, m.right, m.bottom, m.left][i]) < 1));
      return FW.MARGIN_PRESETS.map((p, i) => ({ value: i, icon: 'margins', title: p.name, desc: p.desc })).concat(cur < 0 ? [{ value: -1, icon: 'margins', title: FW.t('Custom Margins'), desc: `T ${FW.fmtLen(m.top)}  B ${FW.fmtLen(m.bottom)}  L ${FW.fmtLen(m.left)}  R ${FW.fmtLen(m.right)}` }] : []);
    }, () => { const m = FW.page.margins; const i = FW.MARGIN_PRESETS.findIndex(p => p.m.every((v, k) => Math.abs(v * IN - [m.top, m.right, m.bottom, m.left][k]) < 1)); return i < 0 ? -1 : i; },
      (v) => { const p = FW.MARGIN_PRESETS[v]; if (p) FW.setMargins(p.m); }, { after: () => render() });
    drop('#ps-sheet-slot', () => [1, 2, 4, 6, 9, 16].map(n => ({ value: n, icon: n === 1 ? 'onePage' : 'twoPages', title: n === 1 ? '1 Page Per Sheet' : `${n} Pages Per Sheet`, desc: '' })), () => ps.perSheet, (v) => { ps.perSheet = v; });
    drop('#ps-color-slot', () => [
      { value: true, icon: 'pageColor', title: 'Color', desc: 'Print in color' },
      { value: false, icon: 'draft', title: 'Grayscale', desc: 'Print in black and white' },
    ], () => ps.color, (v) => { ps.color = v; }, { after: () => render() });

    q('#ps-copies').oninput = (e) => { ps.copies = Math.max(1, parseInt(e.target.value, 10) || 1); };
    q('#ps-pages').oninput = (e) => { ps.pages = e.target.value; };
    q('#ps-props').onclick = (e) => { e.preventDefault(); if (ps.printer) host.printerProperties(ps.printer); else host.printerSettings(); };
    q('#ps-refresh').onclick = async (e) => { e.preventDefault(); await loadPrinters(); };
    q('#ps-setup').onclick = (e) => { e.preventDefault(); FW.pageSetupDialog().then(() => FW.backstageOpen() && render()); };
    q('#ps-print').onclick = () => FW.print();
    q('#ps-dialog').onclick = () => FW.print({ dialog: true });
    q('#ps-pdf').onclick = () => FW.exportPDF();

    let cur = 0;
    const pv = q('#pv');
    function render() {
      if (!FW.backstageOpen()) return;
      FW.paginate();
      const n = FW.pageCount;
      cur = Math.min(cur, n - 1);
      const availH = pv.clientHeight - 70, availW = pv.clientWidth - 40;
      const s = Math.min(availH / FW.page.height, availW / FW.page.width, 1);
      const stride = FW.page.height + FW.view.gap;
      const box = document.createElement('div');
      box.className = 'pv-page';
      box.setAttribute('data-notr', '');
      box.style.width = FW.page.width * s + 'px'; box.style.height = FW.page.height * s + 'px';
      if (ps.color === false) box.style.filter = 'grayscale(1)';
      const inner = $('#zoom-inner').cloneNode(true);
      inner.removeAttribute('id');
      inner.style.position = 'absolute'; inner.style.left = '0'; inner.style.top = (-cur * stride * s) + 'px';
      inner.style.transform = `scale(${s})`; inner.style.transformOrigin = '0 0';
      $$('[contenteditable]', inner).forEach(e => e.removeAttribute('contenteditable'));
      $$('.crop,#img-handles,#tb-handles,.tb-ghost', inner).forEach(e => e.remove());
      $$('.img-selected', inner).forEach(e => e.classList.remove('img-selected'));
      $$('.tb-sel,.tb-edit', inner).forEach(e => e.classList.remove('tb-sel', 'tb-edit'));
      const ed = inner.querySelector('#editor'); if (ed) ed.classList.remove('marks');
      $$('.sheet', inner).forEach(sh => sh.style.boxShadow = 'none');
      box.appendChild(inner);
      pv.innerHTML = '';
      pv.appendChild(box);
      const nav = document.createElement('div'); nav.className = 'pv-nav';
      nav.innerHTML = `<button id="pv-prev">◀</button><span>${cur + 1} of ${n}</span><button id="pv-next">▶</button>`;
      pv.appendChild(nav);
      $('#pv-prev', nav).onclick = () => { if (cur > 0) { cur--; render(); } };
      $('#pv-next', nav).onclick = () => { if (cur < n - 1) { cur++; render(); } };
    }
    requestAnimationFrame(render);
  };

  // ======================================================== PAGE SETUP helpers
  FW.PAGE_SIZES = [
    { name: 'Letter', w: 8.5, h: 11, label: '8.5" x 11"' }, { name: 'Legal', w: 8.5, h: 14, label: '8.5" x 14"' },
    { name: 'Executive', w: 7.25, h: 10.5, label: '7.25" x 10.5"' }, { name: 'Tabloid', w: 11, h: 17, label: '11" x 17"' },
    { name: 'A3', w: 11.69, h: 16.54, label: '29.7 cm x 42 cm' }, { name: 'A4', w: 8.27, h: 11.69, label: '21 cm x 29.7 cm' },
    { name: 'A5', w: 5.83, h: 8.27, label: '14.8 cm x 21 cm' }, { name: 'B5 (JIS)', w: 7.17, h: 10.12, label: '18.2 cm x 25.7 cm' },
    { name: 'Envelope #10', w: 4.13, h: 9.5, label: '4.13" x 9.5"' },
  ];
  const marginDesc = (m) => `${FW.t('Top:')} ${FW.fmtLen(m[0] * IN)}  ${FW.t('Bottom:')} ${FW.fmtLen(m[2] * IN)}  ${FW.t('Left:')} ${FW.fmtLen(m[3] * IN)}  ${FW.t('Right:')} ${FW.fmtLen(m[1] * IN)}`;
  FW.MARGIN_PRESETS = [
    { name: 'Normal', m: [1, 1, 1, 1] },
    { name: 'Narrow', m: [0.5, 0.5, 0.5, 0.5] },
    { name: 'Moderate', m: [1, 0.75, 1, 0.75] },
    { name: 'Wide', m: [1, 2, 1, 2] },
    { name: 'Wide Sides', m: [1, 1.25, 1, 1.25] },
  ].map(p => Object.defineProperty(p, 'desc', { get: () => marginDesc(p.m), enumerable: true }));
  const pageChange = (fn) => { FW.capture('cmd'); fn(); FW.applyPageSetup(); FW.markDirty(); };
  FW.setMargins = ([t, r, b, l]) => pageChange(() => { FW.page.margins = { top: t * IN, right: r * IN, bottom: b * IN, left: l * IN }; });
  FW.setOrientation = (landscape) => pageChange(() => {
    const p = FW.page; const isL = p.width > p.height;
    if (isL !== landscape) { [p.width, p.height] = [p.height, p.width]; const m = p.margins; FW.page.margins = landscape ? { top: m.left, right: m.top, bottom: m.right, left: m.bottom } : { top: m.right, right: m.bottom, bottom: m.left, left: m.top }; }
  });
  FW.setPaperSize = (w, h) => pageChange(() => { const l = FW.page.width > FW.page.height; FW.page.width = (l ? h : w) * IN; FW.page.height = (l ? w : h) * IN; });
})();
