# Noon Office

**حزمة مكتبية عربية مجانية ومفتوحة المصدر** — معالج نصوص وجداول بيانات وعروض تقديمية وقارئ ومحرر PDF، بواجهة عربية كاملة، لا تحتاج إلى تفعيل.

**A free, open-source, Arabic-first office suite** — word processor, spreadsheets, presentations, and a PDF reader and editor, with no activation.

**⬇️ [Download the latest version / تحميل آخر إصدار](../../releases/latest)**

![Noon Writer](docs/screenshots/writer-ar.jpg)

Five programs for **Windows**, **Linux** and the web with full Arabic support, installed together as an office suite, with their own teal-and-gold look:

* **Noon Writer** — word processor (`.docx`, `.doc`, `.html`, `.txt`, PDF)
* **Noon Sheets** — spreadsheets (`.xlsx`, `.xls`, `.csv`, PDF)
* **Noon Slides** — presentations (`.pptx`, `.ppt`, `.ppsx`, PDF)
* **Noon PDF Reader** — read, search, print and fill in PDF files
* **Noon PDF Editor** — edit the text of a PDF, annotate, sign, and rearrange, merge or split pages

Noon Office opens and saves the standard Office Open XML formats (`.docx`, `.xlsx`, `.pptx`), so files move freely between Noon, Microsoft Office, LibreOffice and Google Docs. Its interface, icons and artwork are its own.

## Screenshots

| Noon Writer (English) | Noon Sheets |
|---|---|
| ![Noon Writer in English](docs/screenshots/writer-en.jpg) | ![Noon Sheets](docs/screenshots/sheets.jpg) |
| **Noon Slides** | **Noon PDF Editor** |
| ![Noon Slides](docs/screenshots/slides.jpg) | ![Noon PDF Editor](docs/screenshots/pdf-editor.jpg) |

## Install (end users)

Download the files from the [Releases](../../releases/latest) page.

* **Installer:** run `Noon Office Setup 2.0.5.exe` and follow the wizard. A page shows the five programs so you can choose which to install, whether to add desktop shortcuts, and whether PDF files should open in Noon PDF Reader. It adds a "Noon Office" Start-menu folder and registers the file types of the programs you chose (the previous default program is restored on uninstall). Run the installer again to add or remove programs.
* **Portable:** unzip `Noon Office-2.0.5-win.zip` anywhere and run `Noon Office.exe` (Noon Writer), or `Noon Office.exe --app=sheets`, `--app=slides`, `--app=pdfreader` or `--app=pdfeditor`.

Windows SmartScreen may warn because the build is not code-signed — choose **More info → Run anyway**.

### Linux

* **Ubuntu, Debian, Linux Mint, Zorin, Pop!_OS (recommended):** install `Noon-Office-2.0.5-linux-amd64.deb` by double-clicking it, or with `sudo apt install ./Noon-Office-2.0.5-linux-amd64.deb`. The five programs appear in the applications menu, open their own file types, and can be started from a terminal with `noon-writer`, `noon-sheets`, `noon-slides`, `noon-pdfreader` and `noon-pdfeditor`. Remove with `sudo apt remove noon-office`.
* **Any other distribution (Fedora, openSUSE, Arch…):** `Noon-Office-2.0.5-linux-x86_64.AppImage` — make it executable (`chmod +x`) and run it; it opens Noon Writer, and the other programs are in File › New. Run it with `--app=sheets`, `--app=slides`, `--app=pdfreader` or `--app=pdfeditor` to start another program directly. On Ubuntu 24.04 and later, use the `.deb` (the AppImage there needs `--no-sandbox`).
* **Portable:** `Noon-Office-2.0.5-linux-x64.tar.gz` — unpack anywhere and run `noon-office`.

On Linux the windows use the desktop's own title bar. Documents keep the same layout as on Windows when the metric-compatible fonts are installed (the `.deb` recommends them): Carlito for Calibri, Caladea for Cambria, Liberation for Arial / Times New Roman / Courier New, and Noto Naskh Arabic for Arabic text. Converting old `.doc`, `.xls` and `.ppt` files uses LibreOffice when it is installed.

Settings (display language, colour scheme, numerals, user name) are shared by all five programs.

## Noon Sheets

* Grid with frozen panes, hidden rows/columns, merged cells, borders, fills, fonts, wrap and shrink, text direction per cell, and **right-to-left sheets** (column A on the right) for Arabic work.
* Formulas with more than 130 functions (math, statistics, logic, text, dates — including `NETWORKDAYS.INTL` with Friday/Saturday weekends — lookup incl. `XLOOKUP`, financial), absolute/relative references, cross-sheet references, defined names, point-and-click references while typing, function autocomplete and argument tips.
* Number formats (currency incl. Iraqi dinar, accounting, dates with Iraqi/Levant, Egyptian/Gulf or Maghreb month names, time, percent, fraction, scientific, custom codes); Arabic-Indic digits (Hindi / Context numeral options).
* Fill handle (number, date, month and weekday series, Arabic month names), sort, AutoFilter, remove duplicates, text to columns, drop-down lists (data validation), conditional formatting (highlight rules, top/bottom, data bars, colour scales), cell styles and table styles, comments.
* **Data tab:** get external data from Access databases (`.mdb`, `.accdb`), web page tables, text/CSV files (import wizard with delimited or fixed-width columns, Arabic Windows-1256 files, column formats), XML, JSON, OData/JSON feeds and other workbooks; connections that refresh on demand, on a timer or when the file opens; Edit Links for formulas that refer to other workbooks (`[Prices.xlsx]Sheet1!A1`); Reapply and Advanced Filter (criteria ranges, copy to another place, unique records); full data validation (whole numbers, decimals, lists, dates, times, text length, custom formulas, input messages, Stop/Warning/Information alerts, Circle Invalid Data); Consolidate; What-If Analysis (Scenario Manager with summary reports, Goal Seek, one- and two-variable Data Tables); Group/Ungroup, Auto Outline, Subtotal and Show/Hide Detail with outline level buttons.
* Charts (column, bar, line, area, pie, doughnut, scatter) saved as real Excel charts; pictures.
* Files: `.xlsx` read/write (styles, merges, frozen panes, filters, conditional formats, validation, outlines, data tables, scenarios, links to other workbooks, data connections, comments, charts, pictures), `.csv` (UTF-8 with BOM), `.xls` via Microsoft Excel or LibreOffice when installed, otherwise a built-in reader; print and PDF with page setup and fit-to-page.
* Templates: monthly budget, invoice, attendance sheet, student grades, loan calculator (Arabic or English according to the display language).

## Noon Slides

* Slide thumbnails, layouts (title, title and content, section, two content, comparison, title only, blank), text boxes, 24 shapes, pictures, tables and charts; move, resize, rotate, align and order objects.
* Eight original themes with Arabic-friendly fonts, background colours, gradients and pictures, 16:9 or 4:3 slides, header and footer (date, slide number, footer text).
* **Right-to-left presentations**: Arabic paragraphs, bullets and numbering read right to left; slide numbers in Arabic-Indic digits when chosen.
* Transitions (fade, push, wipe, split, cover, zoom, shape, blinds, dissolve) and entrance animations (appear, fade, fly in, float in, wipe, zoom) with start, duration and delay.
* Slide show (F5 / Shift+F5) with keyboard and mouse navigation, black/white screen, go to slide, automatic timings and looping; slide sorter; speaker notes.
* Files: `.pptx` read/write (themes, layouts, placeholders, text formatting, shapes, pictures, tables, notes, transitions, animations), `.ppsx` opens straight into the show, `.ppt` via Microsoft PowerPoint or LibreOffice when installed (otherwise the built-in reader imports the slide text); print slides, notes pages or handouts, and PDF.
* Templates: lecture, business plan, school lesson, project report.

## Noon PDF Reader and Noon PDF Editor

* **Reader:** page thumbnails, bookmarks, search, zoom and fit, one or two pages, rotate, night mode, presentation mode, print; reopens each book at the page where you stopped; fill in PDF forms (including Arabic text) and save them.
* **Translate (offline):** select English text in a PDF and a small window shows it in Arabic. The translator (Mozilla's Bergamot engine with the Firefox Translations English → Arabic model) runs on the computer, with no internet. Untick "Translate when I select text" to get a small Translate button instead. Right-click selected text for Copy, Translate to Arabic, Select All on This Page and Find; drag the translation window by its title to move it. In the single-file web copies the translation files are not included; use the desktop apps or the web folder version.
* **Large books:** only the pages near the screen are drawn and kept in memory, so books with thousands of pages open quickly and stay light.
* **Editor:** edit the PDF's own text, add text boxes, signatures, freehand ink, rectangles, ellipses, lines and arrows, white-out, sticky notes, underline and strike-through, and stamps; insert, delete, rotate and extract pages; merge and split PDFs; undo and redo. Arabic text is shaped and embedded with Noto Naskh Arabic so it looks right in every PDF viewer.

## Noon Writer

| Area | What you get |
|---|---|
| **File menu** | Info (properties, AutoRecover versions), Recent, New (Blank, Business letter, Résumé, Report, Memo, Essay templates), Print with live preview, Share & Export (DOCX, PDF, HTML, TXT), Help with shortcut list, Options |
| **Home** | Paste options, Cut/Copy, Format Painter (double-click = sticky), font name & size, grow/shrink, change case, clear formatting, bold/italic/underline/strike/sub/superscript, highlight & font colour palettes (standard document theme colours), bullets/numbering/multilevel lists, indent, sort, show ¶, alignment, line & paragraph spacing, shading, borders, Styles gallery (Normal, No Spacing, Heading 1–4, Title, Subtitle, Quote, Intense Quote), Find/Replace/Go To |
| **Insert** | Cover page, blank page, page break, tables (grid picker or dialog), pictures (resize with handles), hyperlinks, header, footer, page numbers (1,2,3 or Page X of Y, Western or Arabic-Indic digits), date & time (English / Arabic formats), horizontal line, **floating text boxes** (Simple, Right-to-Left, Pull Quote, Shaded, Shadow, or Draw Text Box), symbols |
| **Pictures** | Right-click a picture › **Wrap Text**: In Line with Text, Square, Tight, Through, Top and Bottom, Behind Text, In Front of Text; text flows beside Square/Tight/Through pictures and re-wraps as you drag them; **More Layout Options** (wrapping style, wrap side, distance from text, position on the page, size with locked aspect ratio); Bring to Front / Send to Back; all saved to .docx |
| **Text box Format tab** | Drag the frame to move it anywhere on any page, 8 resize handles, arrow keys to nudge; Shape Fill, Shape Outline (colour, weight, dashes), Shadow, Text Alignment, Position presets, Wrap Text (In Front of Text, Behind Text, Top and Bottom), Bring Forward / Send Backward, exact Height/Width, Delete |
| **Page Layout** | Margins presets & custom, orientation, paper size (Letter, Legal, A3/A4/A5, …), watermark (English & Arabic), page colour, **Borders and Shading** dialog: Page Border tab with None/Box/Shadow/3-D/Custom settings, 24 line styles, colour, width, art borders (including Basic Thin Lines, Wide Outline, Wide Inline and Wide Midline drawn exactly), per-side toggles, Apply to (whole document / first page only / all except first), Options (margins, measure from edge of page or text); Borders and Shading tabs for paragraphs |
| **Review** | Spelling & Grammar dialog and a built-in Arabic spelling checker (Hunspell with the Ayaspell dictionary, red underlines and suggestions in the right-click menu; other languages use the Windows dictionary), word count, define, comments (new/next/delete — saved into .docx), read aloud |
| **View** | Print Layout, Reading Mode, Web Layout, Draft, ruler (drag margins and indents), gridlines, Navigation Pane (headings + search results), zoom presets and zoom slider, new window |
| **Table Tools** | Contextual Layout tab: insert/delete rows & columns, merge/split cells, cell shading, borders, distribute columns, drag column borders, Tab to move between cells |
| **Print** | Printer list with status and default marker, Printer Properties (Windows printing preferences), Print All / Current Page / Custom Range, one-sided or both sides (long/short edge), collated/uncollated, orientation, paper size, margins, pages per sheet, colour/grayscale, live preview, or print via the Windows dialog |
| **Arabic** | Full Arabic interface (mirrored right-to-left ribbon, menus, dialogs, File menu) — switch in File › Configurations or Review › Display Language; Right-to-Left / Left-to-Right paragraph direction (buttons, Paragraph dialog, Ctrl+Right Shift / Ctrl+Left Shift), automatic direction from the first letter typed, mirrored ruler and indents, right-to-left tables and lists, Arabic numbering (١٢٣, أبجد, ألفبائي), Arabic fonts with previews, Arabic-aware Find (ignore diacritics/kashida, alef forms), Arabic spell checking through Windows, Arabic letter template; saved to .docx with proper bidi / complex-script properties so Word shows it correctly |
| **Configurations** | File › Configurations with General (Mini Toolbar, Teal/Light/Dark colour scheme, ScreenTip style, user name), Display (formatting marks, highlighter, printing drawings/backgrounds), Proofing (AutoCorrect list and AutoFormat As You Type, uppercase/Internet-address/repeated-word rules, custom dictionary, readability statistics), Save (default format, AutoRecover interval, keep last autosave, default file location), Language (spelling dictionaries, display language), Advanced (typing replaces selection, drag and drop, Ctrl+Click links, default paste, picture placeholders, text boundaries, crop marks, field codes and shading, recent document count, **measurement units: inches, centimetres, millimetres, points, picas**, **Numeral: Arabic (1 2 3), Hindi (١ ٢ ٣), Context (Hindi digits in right-to-left text) or System (Windows setting)**, Month names (Arabic كانون الثاني, English transliterated يناير, French transliterated جانفي), scroll bars, default page border added when opening .docx files (art and width, e.g. Wide outline 10 pt),  backup copies, Draft view on open, mailing address), Customize Ribbon (show/hide tabs and groups, custom groups with any command), Quick Buttons (add/remove/reorder, show below the Ribbon), Add-Ins and Trust Center (privacy options) |
| **Files** | Opens `.docx`, `.doc` (Word 97-2003), `.html`, `.txt`; saves `.docx`, `.doc`, `.pdf`, `.html`, `.txt`. `.doc` files are converted through Microsoft Word or LibreOffice when either is installed; otherwise a built-in reader imports their text, formatting and tables (saving as `.doc` needs Word or LibreOffice). AutoRecover every 2 minutes, unsaved-changes prompt on close |

Familiar keyboard shortcuts: Ctrl+N/O/S/P, F12, Ctrl+Z/Y, Ctrl+B/I/U, Ctrl+E/L/R/J, Ctrl+1/2/5, Ctrl+Alt+1/2/3, Ctrl+Shift+N, Ctrl+Enter, Ctrl+K, Ctrl+F/H/G, Ctrl+D, Shift+F3, F7, Ctrl+Shift+C, Ctrl+*, Ctrl+F1, Ctrl+wheel to zoom.

## Web version

The five programs also run in a web browser (Chrome, Edge, Firefox, Safari):

* **Run locally:** unzip `NoonOffice-web.zip` and open `web/index.html` (Noon Writer), `web/sheets/index.html` (Noon Sheets), `web/slides/index.html` (Noon Slides) or `web/pdf/index.html` (Noon PDF Reader; add `?app=pdfeditor` for the editor) in Chrome or Edge. `NoonWriter.html`, `NoonSheets.html`, `NoonSlides.html`, `NoonPDFReader.html` and `NoonPDFEditor.html` are single-file copies of each program, or
* **Host it:** copy the `web` folder to any static web server (IIS, Apache, nginx, GitHub Pages, an intranet share) and open `index.html`. No server code or database is needed.

Differences from the desktop app: in Chrome and Edge, Save writes back to the file you opened; other browsers download the saved file. Printing and PDF use the browser's print window (choose the printer or "Save as PDF" there). Arabic spelling uses the built-in checker; other languages are checked by the browser. Settings and AutoRecover copies are kept in the browser. Saving in the old `.doc`, `.xls` and `.ppt` formats needs the desktop app.

## Build from source

Requires Node.js 18+ on Windows 10/11 or Linux.

```powershell
npm install
npm start          # run in development
npm run dist       # Windows: installer + zip into .\dist
npm run dist:linux # Linux: .deb, AppImage and .tar.gz into ./dist
```

## Project layout

```
main.js            Electron main process: the program windows (--app=writer|sheets|slides|pdfreader|pdfeditor), file dialogs, printing/PDF, recent files, AutoRecover, Office/LibreOffice conversion of .doc/.xls/.ppt
preload.js         Safe bridge (window.host) between the UI and the main process
renderer/
  index.html       Window layout: title bar + quick buttons, Ribbon, ruler, pages, status bar, File menu
  styles.css       Noon Writer teal/light/dark theme + document styles (Calibri/Cambria defaults)
  icons.js         Original SVG icon set for the Ribbon
  core.js          State, selection helpers, undo/redo, pagination engine (incl. text wrapping around boxes), zoom, ruler
  i18n.js          English / Arabic user interface, live translation and RTL mirroring
  borders.js       Borders and Shading dialog, SVG renderer for line and art page borders
  wrap.js          Wrap Text for pictures and text boxes, Layout dialog, text flowing beside wrapped objects
  textbox.js       Floating text boxes: insert, draw, move, resize, format, DOCX anchoring
  ui.js            Menus, colour palettes, modal dialogs
  features.js      Formatting, styles, lists, tables, images, find/replace, spelling, comments, paste cleanup
  files.js         New/Open/Save, DOCX/HTML/TXT/PDF export, printing, File menu pages
  digits.css       Embedded digit font used to show Hindi digits (built by tools/make-digit-font.py)
  noon-ui.css/.js  Noon's own header (File button, pill tabs, document name, round quick buttons) and card-style ribbon, used by all five programs
  notices.js       Trademark line and Third-party notices dialog on every Help page (generated list)
  arspell.js       Arabic spelling checker (spell/: Hunspell WebAssembly + Ayaspell dictionary)
  options.js       File › Configurations, AutoCorrect, Mini Toolbar, units, Ribbon and quick-button customization
  app.js           Ribbon wiring, dialogs (Font, Paragraph, Page Setup, Zoom…), shortcuts, context menu
  docx.js          Self-contained Office Open XML reader/writer
  doc.js           Built-in reader for binary Word 97-2003 (.doc) files
  pdf/             Noon PDF Reader and Noon PDF Editor: viewer, editor, Arabic text layout, saving (vendor/: PDF.js, pdf-lib, fontkit, bidi-js)
  suite/           Shared by Noon Sheets, Noon Slides and the PDF programs: window shell, File menu, Options, files, extra icons
  sheets/          Noon Sheets: formula engine (engine.js), workbook model, grid, xlsx/csv/xls, charts, app
  slides/          Noon Slides: presentation model and themes, pptx/ppt, editor, slide show, app
build/linux/        .deb install/remove scripts: one launcher, icon and command per program
build/installer.nsh  Installer page for choosing programs, shortcuts, file types and the default PDF program
tools/             make-notices.py (THIRD-PARTY-NOTICES.txt + renderer/notices.js), make-digit-font.py, licence texts
test/              Headless smoke tests (Electron + Xvfb)
```

## Known limitations

* A single table taller than a page is not split across pages in Print Layout (saving to .docx is unaffected — Word splits it normally).
* Track changes, footnotes, sections with different headers and columns are not supported; such content is imported as plain inline content.
* Floating pictures (logos placed behind text, picture watermarks in the header) keep their position, size and washout effect; drawn lines anchored to a paragraph (such as the rule under a letterhead) are shown and kept. With Square, Tight or Through wrapping the text flows on one side of a picture or text box (the side with more room, or the side chosen in the Layout dialog); Word can also put text on both sides of an object in the middle of the page. A gap narrower than ¾ inch stays empty and the text continues below, as in Word.
* Noon Sheets: pivot tables, macros, SQL Server/Analysis Services connections, sparklines, array formulas that spill into several cells, and sheet protection are not supported; such content keeps its last values.
* Noon Slides: SmartArt, video/audio, motion paths and exit/emphasis animations are not supported; imported SmartArt and charts appear only when the file contains a picture of them.
* `.rtf` files must be converted to `.docx` first.

## License

Copyright © 2026 Eng Rasool.

Noon Office is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License, version 3 or (at your option) any later version** — see [LICENSE](LICENSE). It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.

In short: anyone may use, study, change and share Noon Office, and any modified version they distribute must also be released under the GPL with its source code.

## Contact

Support and feedback: [eng.rasool1989@gmail.com](mailto:eng.rasool1989@gmail.com) — or open an [issue](../../issues).

## Third-party components

Noon Office includes open-source components such as JSZip, PDF.js, pdf-lib, Hunspell and the Ayaspell Arabic dictionary (both used under the LGPL 2.1), and the Noto Naskh Arabic font. Their names, versions, copyright notices and full licence texts are in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt); the same list is shown in every program under File › Help › Third-party notices, and the file is installed next to the program. After adding or updating a bundled library, edit the list in `tools/make-notices.py` and run `python3 tools/make-notices.py`.

## Trademarks

Microsoft, Word, Excel, PowerPoint and Windows are trademarks of Microsoft Corporation. Noon Office is an independent product and is not affiliated with, sponsored or endorsed by Microsoft. Other names are trademarks of their respective owners; they are used here only to describe file compatibility.
