# Builds THIRD-PARTY-NOTICES.txt and the generated part of renderer/notices.js
# from the component list below. Run from the project folder after adding or
# updating a bundled library:   python3 tools/make-notices.py
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *p: os.path.join(ROOT, *p)
read = lambda *p: open(P(*p), encoding='utf-8').read().strip('\n') + '\n'

MIT = read('tools', 'licenses', 'MIT-template.txt')
TEXTS = {
    'Apache-2.0': ('Apache License 2.0', read('renderer', 'pdf', 'vendor', 'LICENSE-pdfjs.txt')),
    'LGPL-2.1': ('GNU Lesser General Public License 2.1', read('renderer', 'spell', 'LICENSE-LGPL-2.1.txt')),
    'OFL-1.1 (Noto)': ('SIL Open Font License 1.1 — Noto Naskh Arabic', read('renderer', 'pdf', 'fonts', 'OFL.txt')),
    'OFL-1.1 (Liberation)': ('SIL Open Font License 1.1 — Liberation Sans', read('renderer', 'pdf', 'standard_fonts', 'LICENSE_LIBERATION')),
    'BSD-3-Clause (Foxit)': ('BSD 3-Clause License — Foxit fonts', read('renderer', 'pdf', 'standard_fonts', 'LICENSE_FOXIT')),
    'MPL-2.0': ('Mozilla Public License 2.0', read('renderer', 'pdf', 'translate', 'LICENSE-MPL-2.0.txt')),
    'Zlib': ('zlib License', read('tools', 'licenses', 'Zlib.txt')),
    'Bitstream-Vera': ('Bitstream Vera Fonts License', read('tools', 'licenses', 'Bitstream-Vera.txt')),
    'BSD-3-Clause (ieee754)': ('BSD 3-Clause License — ieee754', read('tools', 'licenses', 'BSD-3-Clause-ieee754.txt')),
    'ISC (inherits)': ('ISC License — inherits', read('tools', 'licenses', 'ISC-inherits.txt')),
    'MIT and BSD-3-Clause (sha.js)': ('sha.js licence (MIT, with BSD-licensed parts by Paul Johnston)', read('tools', 'licenses', 'sha.js-LICENSE.txt')),
}

W, S, SL, PR, PE = 'Noon Writer', 'Noon Sheets', 'Noon Slides', 'Noon PDF Reader', 'Noon PDF Editor'
OFFICE = [W, S, SL]
PDF = [PR, PE]
ALL = OFFICE + PDF

# name, version, what it does in Noon, programs, licence key, copyright, homepage, bundled sub-components [(name, licence, copyright)]
COMPONENTS = [
    ('JSZip', '3.10.2', 'Reads and writes .docx, .xlsx and .pptx files', OFFICE, 'MIT',
     'Copyright (c) 2009-2016 Stuart Knightley, David Duponchel, Franz Buchinger, António Afonso',
     'https://github.com/Stuk/jszip', [
         ('pako 1.0', 'MIT and Zlib', 'Copyright (C) 2014-2017 by Vitaly Puzrin and Andrei Tuputcyn; zlib port (C) 1995-2013 Jean-loup Gailly and Mark Adler'),
         ('lie 3.3', 'MIT', 'Copyright (c) 2014-2018 Calvin Metcalf, Jordan Harband'),
         ('immediate 3.0', 'MIT', 'Copyright (c) 2012 Barnesandnoble.com, llc, Donavon West, Domenic Denicola, Brian Cavalier'),
         ('setimmediate 1.0', 'MIT', 'Copyright (c) 2012 Barnesandnoble.com, llc, Donavon West, and Domenic Denicola'),
     ], 'JSZip is dual-licensed (MIT or GPL-3.0); Noon Office uses it under the MIT License.'),
    ('CFB (SheetJS)', '1.2.2', 'Reads old .doc, .xls and .ppt files', OFFICE, 'Apache-2.0',
     'Copyright (C) 2013-present SheetJS LLC', 'https://github.com/SheetJS/js-cfb', [
         ('CRC-32 code from SheetJS crc-32', 'Apache-2.0', 'Copyright (C) 2014-present SheetJS LLC'),
     ], ''),
    ('Hunspell (hunspell-wasm)', '0.3.0', 'Arabic spelling checker engine', [W], 'LGPL-2.1',
     'Hunspell: Copyright (C) László Németh and the Hunspell contributors, based on MySpell, Copyright (C) Kevin B. Hendricks; WebAssembly port: Copyright (c) Rotem Dan',
     'https://github.com/hunspell/hunspell , https://github.com/rotemdan/hunspell-wasm', [
         ('Emscripten runtime code', 'MIT', 'Copyright (c) 2010-2014 Emscripten authors'),
     ], 'Hunspell is tri-licensed (MPL 1.1 / LGPL 2.1 / GPL 2); Noon Office uses it under the GNU Lesser General Public License 2.1. The files are unmodified apart from two lines that let them run as a classic web worker. Source code: see the homepages above.'),
    ('Ayaspell Arabic dictionary', '', 'Arabic word list for the spelling checker', [W], 'LGPL-2.1',
     'Copyright (C) the Ayaspell project contributors (Taha Zerrouki and others)',
     'http://ayaspell.sourceforge.net', [],
     'Tri-licensed (GPL 2.0 / LGPL 2.1 / MPL 1.1); Noon Office uses it under the GNU Lesser General Public License 2.1 and distributes it unmodified (gzip-compressed).'),
    ('DejaVu Sans (digit glyphs)', '2.37', 'The small "FW Hindi Digits" font that shows Arabic-Indic digits on screen', ALL, 'Bitstream-Vera',
     'Copyright (c) 2003 by Bitstream, Inc. All Rights Reserved. Bitstream Vera is a trademark of Bitstream, Inc. DejaVu changes are in the public domain.',
     'https://dejavu-fonts.github.io', [],
     'Only the ten Arabic-Indic digit glyphs are used, in a font renamed "FW Hindi Digits" as the licence requires.'),
    ('PDF.js', '3.11.174', 'Shows PDF pages and reads their text', PDF, 'Apache-2.0',
     'Copyright 2023 Mozilla Foundation', 'https://github.com/mozilla/pdf.js', [], ''),
    ('Foxit standard fonts (from PDF.js)', '', 'Replacement fonts for PDFs that do not embed their fonts', PDF, 'BSD-3-Clause (Foxit)',
     'Copyright 2014 PDFium Authors. All rights reserved.', 'https://pdfium.googlesource.com/pdfium/', [], ''),
    ('Liberation Sans (from PDF.js)', '1.07.4', 'Replacement font for PDFs that do not embed their fonts', PDF, 'OFL-1.1 (Liberation)',
     'Digitized data copyright (c) 2010 Google Corporation with Reserved Font Arimo, Tinos and Cousine. Copyright (c) 2012 Red Hat, Inc. with Reserved Font Name Liberation.',
     'https://github.com/liberationfonts', [], ''),
    ('pdf-lib', '1.17.1', 'Saves edited PDFs, fills forms, merges and splits files', PDF, 'MIT',
     'Copyright (c) 2019 Andrew Dillon', 'https://github.com/Hopding/pdf-lib', [
         ('@pdf-lib/standard-fonts', 'MIT', 'Copyright (c) 2018 Andrew Dillon'),
         ('@pdf-lib/upng', 'MIT', 'Copyright (c) 2017 Photopea'),
         ('pako 1.0', 'MIT and Zlib', 'Copyright (C) 2014-2017 by Vitaly Puzrin and Andrei Tuputcyn; zlib port (C) 1995-2013 Jean-loup Gailly and Mark Adler'),
         ('tslib', 'Apache-2.0', 'Copyright (c) Microsoft Corporation'),
     ], ''),
    ('@pdf-lib/fontkit', '1.1.1', 'Embeds fonts (including Arabic) into saved PDFs', PDF, 'MIT',
     'Copyright (c) Devon Govett and Andrew Dillon', 'https://github.com/Hopding/fontkit', [
         ('restructure, brotli, unicode-properties (pdf-lib forks)', 'MIT', 'Copyright (c) Devon Govett and Andrew Dillon'),
         ('unicode-trie, tiny-inflate, dfa', 'MIT', 'Copyright (c) Devon Govett'),
         ('clone', 'MIT', 'Copyright (c) 2011-2015 Paul Vorbach'),
         ('deep-equal', 'MIT', 'Copyright (c) 2012, 2013, 2014 James Halliday, 2009 Thomas Robinson'),
         ('base64-arraybuffer', 'MIT', 'Copyright (c) 2012 Niklas von Hertzen'),
         ('buffer', 'MIT', 'Copyright (c) Feross Aboukhadijeh, and other contributors'),
         ('pako 1.0', 'MIT and Zlib', 'Copyright (C) 2014-2017 by Vitaly Puzrin and Andrei Tuputcyn'),
     ], ''),
    ('bidi-js', '1.1.0', 'Right-to-left text order for Arabic text written into PDFs', PDF, 'MIT',
     'Copyright (c) 2021 Jason Johnston', 'https://github.com/lojjic/bidi-js', [], ''),
    ('Noto Naskh Arabic', '2.021', 'Arabic font embedded into PDFs that Noon PDF Editor saves', PDF, 'OFL-1.1 (Noto)',
     'Copyright 2022 The Noto Project Authors', 'https://github.com/notofonts/arabic', [], ''),
    ('Bergamot translator', '0.4.9', 'Offline English → Arabic translation of selected text', PDF, 'MPL-2.0',
     'Copyright (c) the Bergamot project contributors (University of Edinburgh, Charles University, University of Sheffield, University of Tartu, Mozilla)', 'https://github.com/browsermt/bergamot-translator', [
         ('Marian NMT', 'MIT', 'Copyright (c) 2016-2021 Marcin Junczys-Dowmunt, the University of Edinburgh, Adam Mickiewicz University, Microsoft'),
         ('SentencePiece', 'Apache-2.0', 'Copyright (c) 2016 Google Inc.'),
         ('intgemm', 'MIT', 'Copyright (c) 2017-2020 Kenneth Heafield, Mateusz Chudyk and others'),
         ('Emscripten runtime code', 'MIT', 'Copyright (c) 2010-2014 Emscripten authors'),
     ], 'The two worker scripts are joined into renderer/pdf/translate/bergamot-worker.js (see README.txt there); source code is at the homepage above.'),
    ('Firefox Translations model en→ar', '2.2', 'English → Arabic translation model used by the translator', PDF, 'MPL-2.0',
     'Copyright (c) Mozilla Foundation and contributors', 'https://github.com/mozilla/translations', [],
     'Distributed unmodified (files renamed).'),
    ('mdb-reader', '3.2.0', 'Reads Microsoft Access databases for Data › From Access', [S], 'MIT',
     'Copyright (c) 2020 Andi Pätzold', 'https://github.com/andipaetzold/mdb-reader', [
         ('fast-xml-parser 5.12, fast-xml-builder 1.3, strnum 2.5, anynum 1.0, is-unsafe 2.0, xml-naming 0.3, path-expression-matcher 1.6, @nodable/entities 3.1', 'MIT', 'Copyright (c) 2017-2026 Amit Kumar Gupta / Natural Intelligence'),
         ('pako 2.2', 'MIT and Zlib', 'Copyright (C) 2014-2017 by Vitaly Puzrin and Andrei Tuputcyn; zlib port (C) 1995-2013 Jean-loup Gailly and Mark Adler'),
         ('browserify-aes 1.2, create-hash 1.2, cipher-base 1.0, evp_bytestokey 1.0, ripemd160 2.0', 'MIT', 'Copyright (c) 2014-2017 browserify-aes and crypto-browserify contributors'),
         ('md5.js 1.3, hash-base 3.1', 'MIT', 'Copyright (c) 2016 Kirill Fomichev'),
         ('sha.js 2.4', 'MIT and BSD-3-Clause (sha.js)', 'Copyright (c) 2013-2018 sha.js contributors; parts Copyright (c) 1998-2009 Paul Johnston and others'),
         ('buffer 6.0, safe-buffer 5.2', 'MIT', 'Copyright (c) Feross Aboukhadijeh, and other contributors'),
         ('ieee754 1.2', 'BSD-3-Clause (ieee754)', 'Copyright 2008 Fair Oaks Labs, Inc.'),
         ('base64-js 1.5', 'MIT', 'Copyright (c) 2014 Jameson Little'),
         ('buffer-xor 1.0', 'MIT', 'Copyright (c) 2015 Daniel Cousens'),
         ('to-buffer 1.2', 'MIT', 'Copyright (c) 2016 Mathias Buus'),
         ('inherits 2.0', 'ISC (inherits)', 'Copyright (c) Isaac Z. Schlueter'),
         ('readable-stream 2.3, string_decoder 1.1, core-util-is 1.0', 'MIT', 'Copyright Node.js contributors and Joyent, Inc.'),
         ('process-nextick-args 2.0', 'MIT', 'Copyright (c) 2015 Calvin Metcalf'),
         ('util-deprecate 1.0', 'MIT', 'Copyright (c) 2014 Nathan Rajlich'),
         ('isarray 1.0', 'MIT', 'Copyright (c) 2013 Julian Gruber'),
         ('call-bind, call-bound, call-bind-apply-helpers, define-data-property, es-define-property, es-errors, es-object-atoms, get-intrinsic, get-proto, gopd, has-symbols, hasown, is-callable, is-typed-array, possible-typed-array-names, set-function-length, typed-array-buffer, which-typed-array', 'MIT', 'Copyright (c) 2015-2025 Jordan Harband and contributors'),
         ('available-typed-arrays, has-property-descriptors, has-tostringtag', 'MIT', 'Copyright (c) 2020-2022 Inspect JS'),
         ('dunder-proto, math-intrinsics', 'MIT', 'Copyright (c) 2024 ECMAScript Shims'),
         ('for-each, function-bind', 'MIT', 'Copyright (c) 2012-2013 Raynos'),
     ], 'Bundled into renderer/sheets/vendor/mdb-reader.js with esbuild; tools/mdb-reader/ has the build recipe.'),
    ('Electron', '33.4.11', 'Desktop application runtime (desktop apps only)', ['Windows and Linux apps'], 'MIT',
     'Copyright (c) Electron contributors; Copyright (c) 2013-2020 GitHub Inc.', 'https://www.electronjs.org', [
         ('Chromium and its components', 'BSD-3-Clause and others', 'See LICENSES.chromium.html in the Noon Office installation folder'),
     ], 'The desktop packages also place LICENSE.electron.txt and LICENSES.chromium.html in the installation folder.'),
]

LIC_LABEL = {'MIT': 'MIT License', 'Apache-2.0': 'Apache License 2.0', 'LGPL-2.1': 'GNU LGPL 2.1',
             'Bitstream-Vera': 'Bitstream Vera Fonts License', 'BSD-3-Clause (Foxit)': 'BSD 3-Clause License',
             'OFL-1.1 (Liberation)': 'SIL Open Font License 1.1', 'OFL-1.1 (Noto)': 'SIL Open Font License 1.1', 'MPL-2.0': 'Mozilla Public License 2.0'}

def build_text():
    out = []
    bar = '=' * 78
    out += ['NOON OFFICE — THIRD-PARTY NOTICES', '',
            'Noon Office (Noon Writer, Noon Sheets, Noon Slides, Noon PDF Reader and Noon PDF Editor)',
            'is free software by Eng Rasool, released under the GNU General Public License,',
            'version 3 or (at your option) any later version; see the LICENSE file.', '',
            'Noon Office includes the open-source components listed below. Each is distributed under its own',
            'licence; the full licence texts follow the list. Noon Office\'s own code, icons and',
            'artwork are by Eng Rasool.', '',
            'Trademarks: Microsoft, Word, Excel, PowerPoint and Windows are trademarks of Microsoft',
            'Corporation. Noon Office is an independent product and is not affiliated with, sponsored',
            'or endorsed by Microsoft. Other names are trademarks of their respective owners.', '', bar, 'COMPONENTS', bar, '']
    for i, (name, ver, what, apps, lic, cr, url, subs, note) in enumerate(COMPONENTS, 1):
        out.append(f'{i}. {name}' + (f' {ver}' if ver else ''))
        out.append(f'   Used for: {what} ({", ".join(apps)})')
        out.append(f'   Licence:  {LIC_LABEL[lic]}')
        out.append(f'   {cr}')
        out.append(f'   {url}')
        if note: out.append(f'   Note: {note}')
        for sn, sl, sc in subs:
            out.append(f'   Includes {sn} — {sl} — {sc}')
        out.append('')
    out += [bar, 'LICENCE TEXTS', bar, '']
    # MIT: one copy of the text, preceded by every MIT copyright line it covers
    mit_lines = []
    for (name, ver, what, apps, lic, cr, url, subs, note) in COMPONENTS:
        if lic == 'MIT': mit_lines.append(f'{name}: {cr}')
        for sn, sl, sc in subs:
            if 'MIT' in sl: mit_lines.append(f'{sn} (in {name}): {sc}')
    out += ['-' * 78, 'MIT License', '-' * 78, 'Applies to the following, each with its own copyright notice:', '']
    out += ['  ' + l for l in dict.fromkeys(mit_lines)]
    out += ['', MIT]
    for key, (title, text) in TEXTS.items():
        users = [c[0] for c in COMPONENTS if c[4] == key or (key.startswith(c[4]) and c[4] != 'MIT')]
        users += [f'{s[0]} (in {c[0]})' for c in COMPONENTS for s in c[7] if s[1].startswith(key) or (key == 'Zlib' and 'Zlib' in s[1])]
        out += ['-' * 78, title, '-' * 78]
        if users: out += ['Applies to: ' + ', '.join(dict.fromkeys(users)), '']
        out += [text]
    return '\n'.join(out).replace('\r\n', '\n')

def build_js(text):
    items = [{'name': c[0], 'version': c[1], 'what': c[2], 'apps': c[3], 'license': LIC_LABEL[c[4]], 'url': c[6].split(' , ')[0]} for c in COMPONENTS]
    return ('/* BEGIN GENERATED by tools/make-notices.py — do not edit by hand */\n'
            f'  const ITEMS = {json.dumps(items, ensure_ascii=False)};\n'
            f'  const FULL_TEXT = {json.dumps(text, ensure_ascii=True)};\n'
            f'  const LICENSE_TEXT = {json.dumps(read("LICENSE"), ensure_ascii=True)};\n'
            '  /* END GENERATED */')

text = build_text()
open(P('THIRD-PARTY-NOTICES.txt'), 'w', encoding='utf-8', newline='\r\n').write(text)
js_path = P('renderer', 'notices.js')
js = open(js_path, encoding='utf-8').read()
js = re.sub(r'/\* BEGIN GENERATED[\s\S]*?/\* END GENERATED \*/', lambda m: build_js(text), js, count=1)
open(js_path, 'w', encoding='utf-8').write(js)
print('THIRD-PARTY-NOTICES.txt', len(text), 'chars;', len(COMPONENTS), 'components')
