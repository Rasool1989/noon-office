/* Noon PDF — ribbon icons (original artwork, 32×32 grid) */
(function () {
  const { LINE, BLUE, LBLUE, NAVY, GOLD, RED, GREEN, DGRAY } = Icons.C;
  const { page, lines, T } = Icons;
  const NOON = '<path d="M5.8 13.6C6 20.4 10.4 24.6 16.2 24.6c6.2 0 10.4-5 10-14.2l-2.4.6c.2 6.9-2.8 10.5-7.6 10.5-4.6 0-7.6-2.8-8.2-7.6z" fill="#fff"/><circle cx="16.4" cy="13.6" r="2.4" fill="#f2b52b"/>';
  const PURPLE = '#6d43b8';
  Icons.add({
    pdfFile: `${page(6, 3, 20, 26, 6)}<rect x="3" y="15" width="18" height="9" rx="1.5" fill="#c8362b"/>${T('PDF', 4.2, 22.4, 7.4, '#fff')}`,
    handTool: `<path d="M10 16V7.5a2 2 0 014 0V15M14 14V5.5a2 2 0 014 0V15M18 14.5V7a2 2 0 014 0v9M22 15v-4a2 2 0 014 0v8c0 6-4 10-9 10-4 0-6-2-8-5l-4-6a2 2 0 013-2.5l3 3" fill="#fde7c8" stroke="${DGRAY}" stroke-width="1.4" stroke-linejoin="round"/>`,
    selectTool: `<path d="M8 3v22l6-6 4 9 3.5-1.5-4-9H26z" fill="#fff" stroke="#222" stroke-width="1.6" stroke-linejoin="round"/>`,
    textSelect: `<path d="M12 5h8M16 5v22M12 27h8" stroke="#222" stroke-width="2" fill="none"/>${lines(21, 11, 9, 3, 4, BLUE)}`,
    editText: `${page(3, 3, 20, 26, 5)}${lines(6, 10, 13, 4, 4)}<path d="M26.5 9.5l3 3-12 12-4 1 1-4z" fill="${GOLD}" stroke="#8a5a00"/><rect x="5" y="14" width="10" height="5" fill="${LBLUE}" fill-opacity=".6"/>`,
    addText: `<rect x="3.5" y="5.5" width="25" height="21" fill="#fff" stroke="${BLUE}" stroke-dasharray="2 1.5"/>${T('T', 10, 23, 18, NAVY)}`,
    signature: `<path d="M3 22c3-10 6-14 8-12s-3 12-1 12 4-8 6-8-1 7 1 7 3-4 5-4 2 3 4 3" fill="none" stroke="${NAVY}" stroke-width="1.8" stroke-linecap="round"/><path d="M3 27h26" stroke="${DGRAY}" stroke-width="1.2"/><path d="M23 4l5 5-9 9-6 1 1-6z" fill="${GOLD}" stroke="#8a5a00"/>`,
    inkPen: `<path d="M4 25c4-6 8-12 12-8s-2 9 3 8 7-9 9-12" fill="none" stroke="${BLUE}" stroke-width="2.2" stroke-linecap="round"/><path d="M22 3l6 6-3 3-6-6z" fill="${DGRAY}"/>`,
    rectShape: `<rect x="4.5" y="7.5" width="23" height="17" fill="${LBLUE}" fill-opacity=".35" stroke="${BLUE}" stroke-width="2"/>`,
    ellipseShape: `<ellipse cx="16" cy="16" rx="12" ry="9" fill="${LBLUE}" fill-opacity=".35" stroke="${BLUE}" stroke-width="2"/>`,
    lineShape: `<path d="M5 26L27 6" stroke="${BLUE}" stroke-width="2.4"/>`,
    arrowShape: `<path d="M5 26L25 8" stroke="${BLUE}" stroke-width="2.4"/><path d="M27 5l-9 2 7 7z" fill="${BLUE}"/>`,
    whiteout: `<rect x="4.5" y="9.5" width="23" height="14" fill="#fff" stroke="${DGRAY}"/>${lines(7, 6, 18, 1, 3, '#9fb3cf')}${lines(7, 27, 18, 1, 3, '#9fb3cf')}<path d="M9 16h14" stroke="#e6e6e6" stroke-width="3"/>`,
    note: `<path d="M5.5 5.5h21v16l-6 6h-15z" fill="#ffe680" stroke="#a88a00"/><path d="M20.5 27.5v-6h6" fill="#f2cf40" stroke="#a88a00"/>${lines(9, 10, 14, 3, 3.5, '#a88a00')}`,
    underlineTxt: `${T('ab', 5, 20, 15, '#222')}<rect x="4" y="24" width="24" height="2.6" fill="#2b9b4b"/>`,
    strikeTxt: `${T('ab', 5, 21, 15, '#222')}<rect x="3" y="15" width="26" height="2.4" fill="${RED}"/>`,
    rotateLeft: `${page(11, 9, 16, 20, 4)}<path d="M5 15a10 10 0 0115-9" fill="none" stroke="${BLUE}" stroke-width="2.2"/><path d="M2 12l3 5 4-4z" fill="${BLUE}"/>`,
    rotateRight: `${page(5, 9, 16, 20, 4)}<path d="M27 15a10 10 0 00-15-9" fill="none" stroke="${BLUE}" stroke-width="2.2"/><path d="M30 12l-3 5-4-4z" fill="${BLUE}"/>`,
    deletePage: `${page(5, 3, 18, 25, 5)}${lines(8, 11, 11, 3, 3.5)}<path d="M18 18l11 11M29 18L18 29" stroke="${RED}" stroke-width="3"/>`,
    insertPage: `${page(5, 3, 18, 25, 5)}<circle cx="23" cy="23" r="7" fill="${GREEN}"/><path d="M23 19v8M19 23h8" stroke="#fff" stroke-width="2.2"/>`,
    extractPage: `${page(3, 6, 16, 22, 4)}${page(13, 3, 16, 22, 4)}<path d="M15 22h12M23 18l4 4-4 4" fill="none" stroke="${BLUE}" stroke-width="2"/>`,
    mergePdf: `${page(2, 3, 13, 18, 4)}${page(17, 3, 13, 18, 4)}<path d="M9 22v4h14v-4M16 26v4" fill="none" stroke="${BLUE}" stroke-width="2"/>`,
    splitPdf: `${page(9, 2, 14, 15, 3)}<path d="M16 18v4M8 22h16M8 22v5M24 22v5" fill="none" stroke="${BLUE}" stroke-width="2"/><rect x="4.5" y="26.5" width="7" height="4" fill="#fff" stroke="${LINE}"/><rect x="20.5" y="26.5" width="7" height="4" fill="#fff" stroke="${LINE}"/>`,
    thumbnails: `${[[3, 3], [17, 3], [3, 17], [17, 17]].map(([x, y]) => `<rect x="${x + .5}" y="${y + .5}" width="11" height="11" fill="#fff" stroke="${LINE}"/>`).join('')}<rect x="4" y="4" width="10" height="10" fill="${LBLUE}" fill-opacity=".5"/>`,
    bookmarks: `<path d="M8.5 3.5h15v25l-7.5-6-7.5 6z" fill="${BLUE}" stroke="${NAVY}"/>`,
    fitPage: `${page(9, 4, 14, 24, 4)}<path d="M3 8V3h5M29 8V3h-5M3 24v5h5M29 24v5h-5" fill="none" stroke="${BLUE}" stroke-width="2"/>`,
    fitWidth: `${page(8, 6, 16, 22, 4)}<path d="M2 16h7M30 16h-7M5 13l-3 3 3 3M27 13l3 3-3 3" fill="none" stroke="${BLUE}" stroke-width="2"/>`,
    prevPage: `<path d="M8 20l8-8 8 8" fill="none" stroke="${NAVY}" stroke-width="3"/>`,
    nextPage: `<path d="M8 12l8 8 8-8" fill="none" stroke="${NAVY}" stroke-width="3"/>`,
    formFill: `<rect x="3.5" y="5.5" width="25" height="7" fill="#fff" stroke="${LINE}"/><rect x="3.5" y="16.5" width="7" height="7" fill="#fff" stroke="${LINE}"/><path d="M5 20l2 2 4-5" fill="none" stroke="${GREEN}" stroke-width="2"/>${lines(13, 19.5, 15, 1)}<path d="M6 9h10" stroke="${NAVY}" stroke-width="1.6"/>`,
    stamp: `<path d="M12 4h8v8l4 3v4H8v-4l4-3z" fill="${PURPLE}"/><rect x="5.5" y="21.5" width="21" height="4" fill="#cdb8f2" stroke="${PURPLE}"/><path d="M5 29h22" stroke="${PURPLE}" stroke-width="2"/>`,
    twoPagesView: `${page(2, 6, 13, 20, 3)}${page(17, 6, 13, 20, 3)}`,
    nightMode: `<path d="M20 4a12 12 0 100 24 10 10 0 01-6-12A10 10 0 0120 4z" fill="${NAVY}"/>`,
    presentMode: `<rect x="3.5" y="5.5" width="25" height="16" fill="#fff" stroke="${LINE}"/><path d="M16 22v5M10 29h12" stroke="${DGRAY}" stroke-width="2"/><path d="M13 10v7l6-3.5z" fill="${GREEN}"/>`,
    editInEditor: `${page(4, 3, 18, 25, 5)}${lines(7, 11, 11, 3, 3.5)}<path d="M27 11l3 3-11 11-4 1 1-4z" fill="#8a5cd6" stroke="#452680"/>`,
  });
})();
