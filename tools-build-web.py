# Builds web/ (folder version) and one self-contained HTML file per app:
# web/NoonWriter.html, web/NoonSheets.html, web/NoonSlides.html
import re, os, shutil, base64
R='renderer'; OUT='web'
shutil.rmtree(OUT, ignore_errors=True); shutil.copytree(R, OUT)
shutil.copy2(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'THIRD-PARTY-NOTICES.txt'), OUT)
shutil.copy2(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'LICENSE'), os.path.join(OUT, 'LICENSE.txt'))
for n in ('icon', 'sheets', 'slides', 'pdfreader', 'pdfeditor'): shutil.copy(f'build/{n}.png', f'{OUT}/{n}.png')
APPS = [('', 'Noon Writer', 'Document1 - Noon Writer', 'icon', 'NoonWriter.html'),
        ('sheets', 'Noon Sheets', 'Book1 - Noon Sheets', 'sheets', 'NoonSheets.html'),
        ('slides', 'Noon Slides', 'Presentation1 - Noon Slides', 'slides', 'NoonSlides.html'),
        ('pdf', 'Noon PDF Reader', 'Noon PDF', 'pdfreader', 'NoonPDFReader.html')]
for sub, name, title, icon, single in APPS:
    src = os.path.join(R, sub, 'index.html')
    html = open(src, encoding='utf-8').read()
    rel = '../' if sub else ''
    html = html.replace(f'<title>{title}</title>', f'<title>{name}</title>\n<link rel="icon" href="{rel}{icon}.png">')
    open(os.path.join(OUT, sub, 'index.html'), 'w', encoding='utf-8').write(html)
    one = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\s*', '', html)
    base = os.path.join(R, sub)
    def css(m):
        p = os.path.normpath(os.path.join(base, m.group(1)))
        return '<style>\n' + open(p, encoding='utf-8').read() + '\n</style>'
    one = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, one)
    data = 'data:image/png;base64,' + base64.b64encode(open(f'build/{icon}.png', 'rb').read()).decode()
    one = one.replace(f'href="{rel}{icon}.png"', f'href="{data}"')
    def js(m):
        p = os.path.normpath(os.path.join(base, m.group(1)))
        return '<script>\n' + open(p, encoding='utf-8').read().replace('</script', '<\\/script') + '\n</script>'
    one = re.sub(r'<script src="([^"]+)"></script>', js, one)
    if not sub:
        # the Arabic spelling checker's engine and dictionary travel inside the single file
        names = ['hunspell-glue.js', 'worker-main.js', 'hunspell.wasm', 'ar.aff', 'ar.dic.gz']
        assets = ','.join('"%s":"%s"' % (n, base64.b64encode(open(os.path.join(R, 'spell', n), 'rb').read()).decode()) for n in names)
        one = one.replace('<script>\n/* Noon Writer — Arabic spelling checker', '<script>window.NOON_ASSETS={' + assets + '};</script>\n<script>\n/* Noon Writer — Arabic spelling checker', 1)
    if sub == 'pdf':
        # the PDF.js worker and the Arabic fonts travel inside the single file
        names = {'pdf.worker.min.js': 'vendor', 'NotoNaskhArabic-Regular.ttf': 'fonts', 'NotoNaskhArabic-Bold.ttf': 'fonts'}
        assets = ','.join('"%s":"%s"' % (n, base64.b64encode(open(os.path.join(R, 'pdf', d, n), 'rb').read()).decode()) for n, d in names.items())
        one = one.replace('<script>\n/* Noon PDF', '<script>window.NOON_PDF_ASSETS={' + assets + '};</script>\n<script>\n/* Noon PDF', 1) if '<script>\n/* Noon PDF' in one else one.replace('</head>', '<script>window.NOON_PDF_ASSETS={' + assets + '};</script>\n</head>', 1)
        open(os.path.join(OUT, single), 'w', encoding='utf-8').write(one)
        print(single, len(one.encode()))
        ed = one.replace('<head>', '<head>\n<script>window.NOON_DEFAULT_KIND="pdfeditor";</script>', 1).replace('<title>Noon PDF Reader</title>', '<title>Noon PDF Editor</title>', 1)
        open(os.path.join(OUT, 'NoonPDFEditor.html'), 'w', encoding='utf-8').write(ed)
        print('NoonPDFEditor.html', len(ed.encode()))
        continue
    open(os.path.join(OUT, single), 'w', encoding='utf-8').write(one)
    print(single, len(one.encode()))
