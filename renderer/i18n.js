/* Noon Writer — user-interface language (English / العربية) with a mirrored right-to-left layout */
(function () {
  'use strict';
  const AR = {
    // ---- tabs & title bar
    'File': 'ملف', 'Home': 'الصفحة الرئيسية', 'Insert': 'إدراج', 'Page Layout': 'تخطيط الصفحة', 'Review': 'مراجعة', 'View': 'عرض', 'Layout': 'تخطيط', 'Format': 'تنسيق',
    'Save': 'حفظ', 'Undo': 'تراجع', 'Redo': 'إعادة', 'Quick Print': 'طباعة سريعة', 'New': 'جديد', 'Open': 'فتح', 'Customize Quick Buttons': 'تخصيص الأزرار السريعة',
    'Minimize the Ribbon': 'تصغير الشريط', 'Expand the Ribbon': 'توسيع الشريط', 'Help': 'تعليمات', 'Table Tools': 'أدوات الجدول', 'Text Box Tools': 'أدوات مربع النص',
    // ---- Home
    'Clipboard': 'الحافظة', 'Paste': 'لصق', 'Cut': 'قص', 'Copy': 'نسخ', 'Format Painter': 'نسخ التنسيق',
    'Font': 'الخط', 'Font Size': 'حجم الخط', 'Grow Font': 'تكبير الخط', 'Shrink Font': 'تصغير الخط', 'Change Case': 'تغيير حالة الأحرف', 'Clear Formatting': 'مسح التنسيق',
    'Bold': 'غامق', 'Italic': 'مائل', 'Underline': 'تسطير', 'Strikethrough': 'يتوسطه خط', 'Subscript': 'منخفض', 'Superscript': 'مرتفع',
    'Text Highlight Color': 'لون تمييز النص', 'Font Color': 'لون الخط',
    'Paragraph': 'فقرة', 'Bullets': 'تعداد نقطي', 'Numbering': 'تعداد رقمي', 'Multilevel List': 'قائمة متعددة المستويات', 'Decrease Indent': 'إنقاص المسافة البادئة', 'Increase Indent': 'زيادة المسافة البادئة',
    'Sort': 'فرز', 'Show/Hide ¶': 'إظهار/إخفاء ¶', 'Align Text Left': 'محاذاة النص لليسار', 'Center': 'توسيط', 'Align Text Right': 'محاذاة النص لليمين', 'Justify': 'ضبط',
    'Line and Paragraph Spacing': 'تباعد الأسطر والفقرات', 'Shading': 'تظليل', 'Bottom Border': 'حد سفلي', 'Borders': 'حدود',
    'Left-to-Right Text Direction': 'اتجاه النص من اليسار لليمين', 'Right-to-Left Text Direction': 'اتجاه النص من اليمين لليسار',
    'Styles': 'أنماط', 'Normal': 'عادي', 'No Spacing': 'بلا تباعد', 'Heading 1': 'عنوان 1', 'Heading 2': 'عنوان 2', 'Heading 3': 'عنوان 3', 'Heading 4': 'عنوان 4',
    'Title': 'العنوان', 'Subtitle': 'عنوان فرعي', 'Quote': 'اقتباس', 'Intense Quote': 'اقتباس مكثف', 'Row up': 'صف لأعلى', 'Row down': 'صف لأسفل', 'More': 'المزيد',
    'Editing': 'تحرير', 'Find': 'بحث', 'Replace': 'استبدال', 'Select': 'تحديد', 'Select All': 'تحديد الكل', 'Select Objects (pictures)': 'تحديد الكائنات (الصور)',
    // ---- Insert
    'Pages': 'صفحات', 'Cover Page': 'صفحة غلاف', 'Blank Page': 'صفحة فارغة', 'Page Break': 'فاصل صفحات', 'Tables': 'جداول', 'Table': 'جدول',
    'Illustrations': 'رسومات توضيحية', 'Picture': 'صورة', 'Links': 'ارتباطات', 'Hyperlink': 'ارتباط تشعبي', 'Header & Footer': 'رأس وتذييل الصفحة', 'Header': 'رأس الصفحة', 'Footer': 'تذييل الصفحة',
    'Page Number': 'رقم الصفحة', 'Text': 'نص', 'Text Box': 'مربع نص', 'Date & Time': 'التاريخ والوقت', 'Horizontal Line': 'خط أفقي', 'Symbols': 'رموز', 'Symbol': 'رمز',
    'Insert a formatted title page': 'إدراج صفحة عنوان منسقة', 'Insert a new blank page': 'إدراج صفحة فارغة جديدة', 'Insert a picture from a file': 'إدراج صورة من ملف', 'Insert Hyperlink': 'إدراج ارتباط تشعبي',
    'Insert Date and Time': 'إدراج التاريخ والوقت', 'Insert a horizontal line': 'إدراج خط أفقي', 'Insert a page break': 'إدراج فاصل صفحات',
    'Built-In': 'مضمّن', 'Simple Text Box': 'مربع نص بسيط', 'Right-to-Left Text Box (Arabic)': 'مربع نص من اليمين لليسار (عربي)', 'Pull Quote': 'اقتباس بارز', 'Shaded Box': 'مربع مظلل', 'Box with Shadow': 'مربع مع ظل', 'Draw Text Box': 'رسم مربع نص',
    'Click and drag in the document to draw the text box. Press Esc to cancel.': 'انقر واسحب في المستند لرسم مربع النص. اضغط Esc للإلغاء.',
    // ---- Page layout
    'Page Setup': 'إعداد الصفحة', 'Margins': 'الهوامش', 'Orientation': 'الاتجاه', 'Size': 'الحجم', 'Breaks': 'فواصل', 'Page Background': 'خلفية الصفحة',
    'Watermark': 'علامة مائية', 'Page Color': 'لون الصفحة', 'Page Borders': 'حدود الصفحة', 'Indent': 'إزاحة', 'Spacing': 'تباعد', 'Left': 'يسار', 'Right': 'يمين', 'Before': 'قبل', 'After': 'بعد',
    'Add or change the border around the page': 'إضافة الحد حول الصفحة أو تغييره',
    // ---- Review
    'Proofing': 'تدقيق', 'Spelling & Grammar': 'التدقيق الإملائي|والنحوي', 'Check spelling': 'تدقيق الإملاء', 'Word Count': 'عدد الكلمات', 'Define': 'تعريف', 'Look up the selected word online': 'البحث عن الكلمة المحددة عبر الإنترنت',
    'Comments': 'تعليقات', 'New Comment': 'تعليق|جديد', 'Add a comment about the selection': 'إضافة تعليق حول التحديد', 'Delete': 'حذف', 'Next': 'التالي', 'Delete the comment at the cursor': 'حذف التعليق عند المؤشر', 'Go to the next comment': 'الانتقال إلى التعليق التالي',
    'Speech': 'كلام', 'Read Aloud': 'قراءة|بصوت عالٍ', 'Read the selected text aloud': 'قراءة النص المحدد بصوت عالٍ', 'Language': 'اللغة', 'Display Language': 'لغة|العرض', 'English': 'الإنجليزية', 'Arabic': 'العربية',
    // ---- View
    'Document Views': 'طرق عرض المستند', 'Print Layout': 'تخطيط|الطباعة', 'Reading Mode': 'وضع|القراءة', 'Web Layout': 'تخطيط|ويب', 'Draft': 'مسودة',
    'Show': 'إظهار', 'Ruler': 'المسطرة', 'Gridlines': 'خطوط الشبكة', 'Navigation Pane': 'جزء التنقل', 'Zoom': 'تكبير/تصغير', 'One Page': 'صفحة واحدة', 'Two Pages': 'صفحتان', 'Page Width': 'عرض الصفحة',
    'Window': 'نافذة', 'New Window': 'نافذة|جديدة', 'Open a new window': 'فتح نافذة جديدة', 'Zoom Out': 'تصغير', 'Zoom In': 'تكبير',
    // ---- Table layout
    'Select Table': 'تحديد الجدول', 'Rows & Columns': 'صفوف وأعمدة', 'Insert Above': 'إدراج|أعلى', 'Insert Below': 'إدراج أسفل', 'Insert Left': 'إدراج إلى اليسار', 'Insert Right': 'إدراج إلى اليمين',
    'Merge': 'دمج', 'Merge Cells': 'دمج الخلايا', 'Split Cell': 'تقسيم الخلية', 'Split Cells': 'تقسيم الخلايا', 'Cell Shading': 'تظليل الخلية', 'Cell Size': 'حجم الخلية', 'Distribute Columns': 'توزيع الأعمدة', 'AutoFit Window': 'احتواء تلقائي للإطار',
    'Delete Cells': 'حذف الخلايا', 'Delete Columns': 'حذف الأعمدة', 'Delete Rows': 'حذف الصفوف', 'Delete Table': 'حذف الجدول',
    'Insert Columns to the Left': 'إدراج أعمدة إلى اليسار', 'Insert Columns to the Right': 'إدراج أعمدة إلى اليمين', 'Insert Rows Above': 'إدراج صفوف أعلى', 'Insert Rows Below': 'إدراج صفوف أسفل',
    // ---- Text box format tab
    'Shape Styles': 'أنماط الأشكال', 'Shape Fill': 'تعبئة|الشكل', 'Shape Outline': 'مخطط|الشكل', 'Shadow': 'ظل', 'Arrange': 'ترتيب', 'Position': 'الموضع', 'Wrap Text': 'التفاف|النص',
    'Bring Forward': 'إحضار للأمام', 'Send Backward': 'إرسال للخلف', 'Bring to Front': 'إحضار إلى المقدمة', 'Send to Back': 'إرسال إلى الخلف', 'Height': 'الارتفاع', 'Width': 'العرض',
    'Delete Text Box': 'حذف مربع|النص', 'In Front of Text': 'أمام النص', 'Behind Text': 'خلف النص', 'Top and Bottom': 'أعلى وأسفل', 'Square': 'مربع', 'No Fill': 'بلا تعبئة', 'No Outline': 'بلا مخطط تفصيلي',
    'Weight': 'الوزن', 'Dashes': 'شرطات', 'Solid': 'خط متصل', 'Dashed': 'متقطع', 'Dotted': 'منقط', 'Double': 'مزدوج', 'Text Alignment': 'محاذاة|النص', 'Top': 'أعلى', 'Middle': 'وسط', 'Bottom': 'أسفل',
    'Top Left': 'أعلى اليسار', 'Top Center': 'أعلى الوسط', 'Top Right': 'أعلى اليمين', 'Middle Left': 'وسط اليسار', 'Middle Center': 'وسط الوسط', 'Middle Right': 'وسط اليمين', 'Bottom Left': 'أسفل اليسار', 'Bottom Center': 'أسفل الوسط', 'Bottom Right': 'أسفل اليمين',
    'With Text Wrapping': 'مع التفاف النص', 'Insert Shapes': 'إدراج أشكال',
    // ---- ruler & status bar
    'First Line Indent': 'مسافة بادئة للسطر الأول', 'Top Margin': 'الهامش العلوي', 'Bottom Margin': 'الهامش السفلي', 'Hanging Indent': 'مسافة بادئة معلقة', 'Right Indent': 'مسافة بادئة يمنى', 'Left Margin': 'الهامش الأيسر', 'Right Margin': 'الهامش الأيمن', 'Tab: Left': 'علامة جدولة: يسار',
    'English (U.S.)': 'الإنجليزية (الولايات المتحدة)', 'Arabic (Iraq)': 'العربية (العراق)', 'Proofing': 'تدقيق',
    'Spelling: checking as you type': 'التدقيق الإملائي: يتم أثناء الكتابة', 'Spelling: off': 'التدقيق الإملائي: متوقف', 'Zoom level. Click to open the Zoom dialog box': 'مستوى التكبير/التصغير. انقر لفتح مربع الحوار',
    'Page number in document. Click to open Go To': 'رقم الصفحة في المستند. انقر لفتح "انتقال إلى"', 'Number of words in document. Click to open Word Count': 'عدد الكلمات في المستند. انقر لفتح "عدد الكلمات"',
    // ---- navigation pane
    'Navigation': 'تنقل', 'Search Document': 'البحث في المستند', 'Search': 'بحث', 'Headings': 'العناوين', 'Results': 'النتائج',
    'Browse the headings in your document': 'استعراض العناوين في المستند', 'Browse the results from your current search': 'استعراض نتائج البحث الحالي',
    'This document does not contain headings.': 'لا يحتوي هذا المستند على عناوين.', 'To create navigation tabs, apply heading styles to the headings in your document.': 'لإنشاء علامات تبويب للتنقل، طبّق أنماط العناوين على عناوين المستند.',
    'Search for text in your document. Type in the box above.': 'ابحث عن نص في المستند. اكتب في المربع أعلاه.', '(empty heading)': '(عنوان فارغ)', 'No matches': 'لا توجد تطابقات',
    // ---- backstage
    'Save As': 'حفظ باسم', 'Close': 'إغلاق', 'Info': 'معلومات', 'Recent': 'حديث', 'Print': 'طباعة', 'Share & Export': 'مشاركة وتصدير', 'Configurations': 'إعدادات', 'Exit': 'إنهاء',
    'This document has not been saved yet.': 'لم يتم حفظ هذا المستند بعد.', 'Save a copy in another format or location.': 'احفظ نسخة بتنسيق أو في موقع آخر.', 'Publish as PDF': 'نشر بتنسيق PDF',
    'Create a PDF copy that preserves the layout.': 'إنشاء نسخة PDF تحافظ على التخطيط.', 'Versions': 'الإصدارات', 'There are no previous versions of this file.': 'لا توجد إصدارات سابقة لهذا الملف.',
    'Properties': 'الخصائص', 'Words': 'الكلمات', 'Author': 'الكاتب', 'Add a title': 'إضافة عنوان', 'Add an author': 'إضافة كاتب', 'Related Dates': 'تواريخ ذات صلة', 'Last Modified': 'آخر تعديل', 'Created': 'تاريخ الإنشاء', 'Not saved yet': 'لم يُحفظ بعد',
    'Recent Documents': 'المستندات الحديثة', 'You have not opened any documents recently.': 'لم تفتح أي مستندات مؤخراً.', 'Clear recent documents': 'مسح المستندات الحديثة',
    'Available Templates': 'القوالب المتوفرة', 'Blank document': 'مستند فارغ', 'Business letter': 'رسالة عمل', 'Résumé': 'سيرة ذاتية', 'Report': 'تقرير', 'Memo': 'مذكرة', 'Essay (double spaced)': 'مقال (تباعد مزدوج)', 'Arabic letter (right-to-left)': 'رسالة عربية (من اليمين لليسار)', 'Create': 'إنشاء',
    'File Types': 'أنواع الملفات', 'Change File Type': 'تغيير نوع الملف', 'Word Document (*.docx)': 'مستند Word (*.docx)', 'Create PDF Document': 'إنشاء مستند PDF', 'Preserve layout and formatting': 'الاحتفاظ بالتخطيط والتنسيق',
    'Web Page': 'صفحة ويب', 'Single file HTML (*.html)': 'ملف HTML منفرد (*.html)', 'Plain Text': 'نص عادي', 'Text only (*.txt)': 'نص فقط (*.txt)', 'Share your document': 'مشاركة المستند',
    'A PDF keeps your layout identical on every computer and is ideal for sending by e-mail or printing at a copy shop.': 'يحافظ ملف PDF على تخطيط المستند كما هو على أي جهاز كمبيوتر، وهو مثالي للإرسال بالبريد الإلكتروني أو للطباعة.',
    'Word Documents (*.docx) open in Microsoft Word 2007 and later, LibreOffice, Google Docs and Noon Writer.': 'تفتح مستندات Word ‏(*.docx) في Microsoft Word 2007 والإصدارات الأحدث وLibreOffice وGoogle Docs وNoon Writer.',
    'A word processor with full Arabic support': 'معالج نصوص بدعم كامل للعربية', 'Keyboard shortcuts': 'اختصارات لوحة المفاتيح',
    'Noon Writer reads and writes Microsoft Word documents (.docx), and also saves Web Pages, Plain Text and PDF.': 'يقرأ Noon Writer مستندات Microsoft Word ‏(.docx) ويكتبها، ويحفظ أيضاً صفحات الويب والنص العادي وPDF.',
    'Your documents stay on your computer. AutoRecover copies are kept in your app data folder until you save.': 'تبقى مستنداتك على جهاز الكمبيوتر. يتم الاحتفاظ بنسخ الاسترداد التلقائي في مجلد بيانات التطبيق حتى تقوم بالحفظ.',
    // print page
    'Copies': 'النسخ', 'Printer': 'الطابعة', 'Printer Properties': 'خصائص الطابعة', 'Settings': 'الإعدادات', 'Print All Pages': 'طباعة كافة الصفحات', 'Print the entire document': 'طباعة المستند بأكمله',
    'Print Current Page': 'طباعة الصفحة الحالية', 'Just print the current page': 'طباعة الصفحة الحالية فقط', 'Print Custom Range': 'طباعة نطاق مخصص', 'Enter specific pages to print': 'أدخل صفحات معينة لطباعتها',
    'Print One Sided': 'طباعة على وجه واحد', 'Only print on one side of the page': 'الطباعة على وجه واحد فقط من الصفحة', 'Print on Both Sides': 'طباعة على الوجهين',
    'Flip pages on long edge': 'قلب الصفحات على الحافة الطويلة', 'Flip pages on short edge': 'قلب الصفحات على الحافة القصيرة', 'Collated': 'مرتبة', 'Uncollated': 'غير مرتبة',
    'Portrait Orientation': 'اتجاه عمودي', 'Landscape Orientation': 'اتجاه أفقي', 'Paper size': 'حجم الورق', '1 Page Per Sheet': 'صفحة واحدة لكل ورقة', '2 Pages Per Sheet': 'صفحتان لكل ورقة', '4 Pages Per Sheet': '4 صفحات لكل ورقة',
    '6 Pages Per Sheet': '6 صفحات لكل ورقة', '9 Pages Per Sheet': '9 صفحات لكل ورقة', '16 Pages Per Sheet': '16 صفحة لكل ورقة', 'Color': 'اللون', 'Grayscale': 'تدرج الرمادي', 'Print in color': 'طباعة بالألوان', 'Print in black and white': 'طباعة بالأبيض والأسود',
    'Ready': 'جاهزة', 'Offline': 'غير متصلة', 'Printing': 'تتم الطباعة', 'Paper problem': 'مشكلة في الورق', 'Error': 'خطأ', 'Paused': 'متوقفة مؤقتاً', 'Busy': 'مشغولة', 'Default printer': 'الطابعة الافتراضية',
    'Add Printer': 'إضافة طابعة', 'Print using the system dialog': 'طباعة باستخدام مربع حوار النظام', 'Save as PDF': 'حفظ بتنسيق PDF', 'No printers are installed.': 'لا توجد طابعات مثبتة.', 'Refresh': 'تحديث',
    'Sending the document to the printer…': 'جارٍ إرسال المستند إلى الطابعة…', 'The document was sent to the printer.': 'تم إرسال المستند إلى الطابعة.',
    // ---- dialogs (common)
    'OK': 'موافق', 'Cancel': 'إلغاء الأمر', 'Yes': 'نعم', 'No': 'لا', 'Insert': 'إدراج', 'Apply': 'تطبيق', 'Reset': 'إعادة تعيين', 'Preview': 'معاينة', 'General': 'عام',
    'Font style': 'نمط الخط', 'Regular': 'عادي', 'Bold Italic': 'غامق مائل', 'Font color': 'لون الخط', '(none)': '(بلا)', 'Effects': 'تأثيرات', 'All caps': 'أحرف كبيرة بالكامل', 'Small caps': 'أحرف استهلالية صغيرة',
    'Alignment': 'المحاذاة', 'Centered': 'توسيط', 'Justified': 'ضبط', 'Indentation': 'المسافة البادئة', 'Special': 'خاص', 'First line': 'السطر الأول', 'Hanging': 'معلق', 'By': 'بمقدار', 'Values in inches.': 'القيم بالبوصة.',
    'Line spacing': 'تباعد الأسطر', 'Single': 'مفرد', '1.5 lines': '1.5 سطر', 'Multiple': 'متعدد', 'Exactly': 'بالضبط', 'At': 'عند', 'Direction': 'الاتجاه', 'Right-to-left': 'من اليمين لليسار', 'Left-to-right': 'من اليسار لليمين',
    'Before/After in points; "At" is a multiple (or points when Exactly).': 'قبل/بعد بالنقاط؛ "عند" مضاعف (أو بالنقاط عند اختيار "بالضبط").',
    'Paper': 'الورق', 'Portrait': 'عمودي', 'Landscape': 'أفقي', 'Custom size': 'حجم مخصص', 'All measurements in inches.': 'جميع القياسات بالبوصة.', 'Page': 'الصفحة', 'Borders...': 'الحدود...',
    'Borders and Shading': 'حدود وتظليل', 'Page Border': 'حدود الصفحة', 'Setting': 'الإعداد', 'None': 'بلا', 'Box': 'مربع', '3-D': 'ثلاثي الأبعاد', 'Custom': 'مخصص', 'Style': 'النمط', 'Art': 'صورة',
    'Click on diagram below or use buttons to apply borders': 'انقر فوق الرسم التخطيطي أدناه أو استخدم الأزرار لتطبيق الحدود', 'Apply to': 'تطبيق على', 'Whole document': 'المستند بأكمله',
    'This section - First page only': 'هذا المقطع - الصفحة الأولى فقط', 'This section - All except first page': 'هذا المقطع - الكل باستثناء الصفحة الأولى', 'Fill': 'تعبئة', 'Current fill': 'التعبئة الحالية',
    'Border and Shading Options': 'خيارات الحدود والتظليل', 'Margin': 'الهامش', 'Measure from': 'قياس من', 'Edge of page': 'حافة الصفحة', 'Values in points (0–31).': 'القيم بالنقاط (0–31).',
    'Top border': 'حد علوي', 'Bottom border': 'حد سفلي', 'Left border': 'حد أيسر', 'Right border': 'حد أيمن', 'Borders and Shading...': 'حدود وتظليل...',
    'Automatic': 'تلقائي', 'Theme Colors': 'ألوان النسق', 'Standard Colors': 'ألوان قياسية', 'More Colors': 'ألوان إضافية', 'No Color': 'بلا لون',
    'Find and Replace': 'بحث واستبدال', 'Go To': 'انتقال إلى', 'Find what': 'البحث عن', 'Replace with': 'استبدال بـ', 'Match case': 'مطابقة حالة الأحرف', 'Find whole words only': 'البحث عن كلمات كاملة فقط',
    'Use wildcards (* and ?)': 'استخدام أحرف البدل (* و ?)', 'Match diacritics': 'مطابقة علامات التشكيل', 'Match kashida': 'مطابقة الكشيدة', 'Match alef hamza': 'مطابقة الألف والهمزة', 'Reading Highlight': 'تمييز القراءة',
    'Replace All': 'استبدال الكل', 'Find Next': 'بحث عن التالي', 'Enter page number': 'أدخل رقم الصفحة', 'Type something to find.': 'اكتب شيئاً للبحث عنه.', 'No more matches.': 'لا توجد تطابقات أخرى.',
    'Reached the end of the document; continued from the beginning.': 'تم الوصول إلى نهاية المستند؛ تمت المتابعة من البداية.',
    'Insert Table': 'إدراج جدول', 'Table size': 'حجم الجدول', 'Number of columns': 'عدد الأعمدة', 'Number of rows': 'عدد الصفوف', 'Show borders': 'إظهار الحدود',
    'Date and Time': 'التاريخ والوقت', 'Available formats': 'التنسيقات المتوفرة', 'Subset': 'مجموعة فرعية', 'Character code': 'رمز الحرف',
    'Noon Writer Configurations': 'إعدادات Noon Writer', 'Personalize your copy of Noon Writer': 'تخصيص نسختك من Noon Writer', 'User name': 'اسم المستخدم', 'Initials': 'الأحرف الأولى',
    'Check spelling as you type': 'تدقيق الإملاء أثناء الكتابة', 'Save AutoRecover information every': 'حفظ معلومات الاسترداد التلقائي كل', 'minutes': 'دقائق', 'Display': 'عرض', 'Show all formatting marks': 'إظهار كل علامات التنسيق',
    'Display language': 'لغة العرض', 'New documents start': 'المستندات الجديدة تبدأ', 'Left-to-right (English)': 'من اليسار لليمين (إنجليزي)', 'Right-to-left (Arabic)': 'من اليمين لليسار (عربي)', 'Same as display language': 'مثل لغة العرض',
    'Edit Hyperlink': 'تحرير ارتباط تشعبي', 'Text to display': 'النص المراد عرضه', 'Address': 'العنوان', 'ScreenTip': 'تلميح شاشة', 'Remove Link': 'إزالة الارتباط',
    'Statistics': 'الإحصائيات', 'Words in selection': 'الكلمات في التحديد', 'Characters (no spaces)': 'الأحرف (بدون مسافات)', 'Characters (with spaces)': 'الأحرف (مع المسافات)', 'Paragraphs': 'الفقرات', 'Lines': 'الأسطر',
    'Spelling': 'التدقيق الإملائي', 'Not in Dictionary': 'ليست في القاموس', 'Suggestions': 'اقتراحات', 'Ignore Once': 'تجاهل مرة واحدة', 'Ignore All': 'تجاهل الكل', 'Add to Dictionary': 'إضافة إلى القاموس',
    'Change': 'تغيير', 'Change All': 'تغيير الكل', '(No Suggestions)': '(لا توجد اقتراحات)', '(No Spelling Suggestions)': '(لا توجد اقتراحات إملائية)', 'The spelling check is complete.': 'اكتمل التدقيق الإملائي.',
    'The spelling check is complete. No spelling errors were found.': 'اكتمل التدقيق الإملائي. لم يتم العثور على أخطاء إملائية.', 'Spell checking is not available.': 'التدقيق الإملائي غير متوفر.',
    'Zoom to': 'تكبير/تصغير إلى', 'Text width': 'عرض النص', 'Whole page': 'الصفحة بأكملها', 'Percent': 'النسبة المئوية',
    'Picture Size': 'حجم الصورة', 'Width (in)': 'العرض (بوصة)', 'Height (in)': 'الارتفاع (بوصة)', 'Lock aspect ratio': 'تأمين نسبة العرض إلى الارتفاع',
    'Sort Text': 'فرز النص', 'Sort by': 'فرز حسب', 'Number': 'رقم', 'Date': 'تاريخ', 'Ascending': 'تصاعدي', 'Descending': 'تنازلي', 'Select two or more paragraphs to sort.': 'حدد فقرتين أو أكثر لفرزها.',
    'Header text (shown on every page)': 'نص رأس الصفحة (يظهر في كل صفحة)', 'Footer text (shown on every page)': 'نص تذييل الصفحة (يظهر في كل صفحة)',
    'Page Number': 'رقم الصفحة', 'Number of Pages': 'عدد الصفحات', 'Picture': 'صورة', 'Header from Top': 'رأس الصفحة من الأعلى', 'Footer from Bottom': 'تذييل الصفحة من الأسفل', 'Remove Header': 'إزالة رأس الصفحة', 'Remove Footer': 'إزالة تذييل الصفحة',
    'In the print window, choose "Save as PDF" as the destination.': 'في نافذة الطباعة، اختر "حفظ بتنسيق PDF" كوجهة.', 'Print using the browser dialog': 'طباعة باستخدام مربع حوار المتصفح', 'Choose in the print window': 'اختر من نافذة الطباعة', 'Your browser lists all installed printers and Save as PDF': 'يعرض المتصفح كل الطابعات المثبتة وخيار الحفظ بتنسيق PDF', 'File name': 'اسم الملف',
    'Your browser checks spelling as you type: misspelled words are underlined in red. Hold Ctrl and right-click a word to see suggestions.': 'يدقق المتصفح الإملاء أثناء الكتابة: يتم تسطير الكلمات الخاطئة باللون الأحمر. اضغط Ctrl مع النقر بزر الماوس الأيمن على الكلمة لرؤية الاقتراحات.',
    'Saving files is not available in this view.': 'حفظ الملفات غير متوفر في طريقة العرض هذه.', 'The save was cancelled.': 'تم إلغاء الحفظ.', 'Printing and PDF are not available inside this hosted page. Save the document as .docx and print it from Word, or use the downloadable web version or the desktop app.': 'الطباعة وPDF غير متوفرة داخل هذه الصفحة المستضافة. احفظ المستند بتنسيق ‎.docx واطبعه من Word، أو استخدم نسخة الويب القابلة للتنزيل أو تطبيق سطح المكتب.',
    'Comment by': 'تعليق بواسطة', 'Select some text to comment on.': 'حدد نصاً للتعليق عليه.', 'Number of columns to split the cell into': 'عدد الأعمدة لتقسيم الخلية',
    'Do you want to save the changes?': 'هل تريد حفظ التغييرات؟', 'Watermark text': 'نص العلامة المائية', 'Printed Watermark': 'علامة مائية مطبوعة', 'Start new list at': 'بدء قائمة جديدة عند', 'Set Numbering Value': 'تعيين قيمة الترقيم',
    // ---- menus
    'Paste Options': 'خيارات اللصق', 'Keep Source Formatting': 'الاحتفاظ بتنسيق المصدر', 'Merge Formatting': 'دمج التنسيق', 'Keep Text Only': 'الاحتفاظ بالنص فقط',
    'Theme Fonts': 'خطوط النسق', 'Recently Used Fonts': 'الخطوط المستخدمة مؤخراً', 'All Fonts': 'كافة الخطوط', 'Arabic Fonts': 'الخطوط العربية',
    'Sentence case.': 'حالة الجملة.', 'lowercase': 'أحرف صغيرة', 'UPPERCASE': 'أحرف كبيرة', 'Capitalize Each Word': 'كل كلمة بحرف كبير', 'tOGGLE cASE': 'تبديل حالة الأحرف',
    'Double underline (as underline)': 'تسطير مزدوج', 'Underline Color': 'لون التسطير',
    'Right Border': 'حد أيمن', 'Left Border': 'حد أيسر', 'Top Border': 'حد علوي', 'No Border': 'بلا حدود', 'Outside Borders': 'حدود خارجية',
    'Bullet Library': 'مكتبة التعداد النقطي', 'Filled circle': 'دائرة ممتلئة', 'Hollow circle': 'دائرة مجوفة', 'Numbering Library': 'مكتبة الترقيم', 'Arabic numbering': 'ترقيم عربي',
    'List Library': 'مكتبة القوائم', 'Numbered outline': 'مخطط تفصيلي مرقم', 'Bulleted outline': 'مخطط تفصيلي نقطي', 'Increase List Level': 'زيادة مستوى القائمة', 'Decrease List Level': 'إنقاص مستوى القائمة',
    'Line Spacing Options': 'خيارات تباعد الأسطر', 'Add Space Before Paragraph': 'إضافة مسافة قبل الفقرة', 'Remove Space Before Paragraph': 'إزالة المسافة قبل الفقرة', 'Add Space After Paragraph': 'إضافة مسافة بعد الفقرة', 'Remove Space After Paragraph': 'إزالة المسافة بعد الفقرة',
    'Advanced Find': 'بحث متقدم', 'Edit Header': 'تحرير رأس الصفحة', 'Title as Header': 'العنوان كرأس صفحة', 'Remove Header': 'إزالة رأس الصفحة', 'Edit Footer': 'تحرير تذييل الصفحة', 'Remove Footer': 'إزالة تذييل الصفحة',
    'Top of Page': 'أعلى الصفحة', 'Bottom of Page': 'أسفل الصفحة', 'Format: 1, 2, 3': 'تنسيق: 1، 2، 3', 'Format: Page X of Y': 'تنسيق: صفحة X من Y', 'Arabic-Indic digits (١، ٢، ٣)': 'أرقام هندية (١، ٢، ٣)', 'Western digits (1, 2, 3)': 'أرقام عربية (1، 2، 3)', 'Remove Page Numbers': 'إزالة أرقام الصفحات',
    'More Symbols': 'رموز إضافية', 'Narrow': 'ضيقة', 'Moderate': 'معتدلة', 'Wide': 'عريضة', 'Wide Sides': 'جوانب عريضة', 'Custom Margins': 'هوامش مخصصة', 'More Paper Sizes': 'أحجام ورق إضافية',
    'Custom Watermark': 'علامة مائية مخصصة', 'Remove Watermark': 'إزالة العلامة المائية', 'Size...': 'الحجم...', 'Reset Picture Size': 'إعادة تعيين حجم الصورة', 'Split Cells...': 'تقسيم الخلايا...',
    'Open Hyperlink': 'فتح الارتباط التشعبي', 'Copy Hyperlink': 'نسخ الارتباط التشعبي', 'Remove Hyperlink': 'إزالة الارتباط التشعبي', 'Delete Comment': 'حذف التعليق',
    // ---- messages
    'Saving…': 'جارٍ الحفظ…', 'Publishing PDF…': 'جارٍ النشر بتنسيق PDF…', 'Format Painter is on. Press Esc to stop.': 'نسخ التنسيق قيد التشغيل. اضغط Esc للإيقاف.', 'Select text to apply the copied formatting.': 'حدد نصاً لتطبيق التنسيق المنسوخ.',
    'Stopped reading.': 'تم إيقاف القراءة.', 'Reading aloud… click Read Aloud again to stop.': 'جارٍ القراءة بصوت عالٍ… انقر "قراءة بصوت عالٍ" مرة أخرى للإيقاف.', 'Select a word to look up.': 'حدد كلمة للبحث عنها.',
    'There are no comments in this document.': 'لا توجد تعليقات في هذا المستند.', 'Place the cursor in commented text to delete its comment.': 'ضع المؤشر في النص الذي عليه تعليق لحذف التعليق.',
    'Select two or more adjacent cells (drag across them) to merge.': 'حدد خليتين متجاورتين أو أكثر (اسحب عبرها) لدمجها.', 'A page break cannot be inserted in a text box.': 'لا يمكن إدراج فاصل صفحات في مربع نص.',
    'Saving as Plain Text will lose all formatting, pictures and other objects. Continue?': 'سيؤدي الحفظ كنص عادي إلى فقدان كل التنسيقات والصور والكائنات الأخرى. هل تريد المتابعة؟',
  };
  const PATTERNS = [
    [/^Page: (\d+) of (\d+)$/, 'الصفحة: $1 من $2'],
    [/^Words: (.+)$/, 'الكلمات: $1'],
    [/^Document(\d+)( - Noon Writer)?$/, 'مستند$1$2'],
    [/^Information about (.+)$/, 'معلومات حول $1'],
    [/^(\d+)x(\d+) Table$/, 'جدول $1×$2'],
    [/^Match (\d+) of (\d+)$/, 'التطابق $1 من $2'],
    [/^(\d+) of (\d+)$/, '$1 من $2'],
    [/^(\d+) match(es)?$/, '$1 تطابق'],
    [/^(\d+) match\(es\)$/, '$1 تطابق'],
    [/^(\d+) item\(s\) highlighted\.$/, 'تم تمييز $1 عنصر.'],
    [/^All done\. (\d+) replacement\(s\) made\.$/, 'تم. تم إجراء $1 عملية استبدال.'],
    [/^Noon Writer cannot find "(.*)"\.$/, 'تعذر على Noon Writer العثور على "$1".'],
    [/^Saved (.+)$/, 'تم حفظ $1'],
    [/^Published (.+)$/, 'تم النشر: $1'],
    [/^Plain Number ([123]) \((left|center|right)\)$/, (m, n, a) => `رقم عادي ${n} (${{ left: 'يسار', center: 'وسط', right: 'يمين' }[a]})`],
    [/^Spelling: (.+)$/, 'التدقيق الإملائي: $1'],
    [/^Comment by (.+):$/, 'تعليق بواسطة $1:'],
    [/^The document has (\d+) page\(s\)\.$/, 'يحتوي المستند على $1 صفحة.'],
    [/^(\d+) Pages? Per Sheet$/, '$1 صفحة لكل ورقة'],
    [/^Pages: (.+)$/, 'الصفحات: $1'],
    [/^(\d+) unsaved document\(s\) can be recovered — see File › Info\.$/, 'يمكن استرداد $1 مستند غير محفوظ — راجع ملف › معلومات.'],
    [/^Reading Mode — (.+)$/, 'وضع القراءة — $1'],
    [/^Opening (.+)…$/, 'جارٍ فتح $1…'],
  ];

  let lang = 'en';
  const lookup = (t) => {
    if (Object.prototype.hasOwnProperty.call(AR, t)) return AR[t];
    for (const [re, rep] of PATTERNS) if (re.test(t)) return t.replace(re, rep);
    let m;
    if ((m = t.match(/^(.*?)(\.\.\.|…)$/)) && AR[m[1]] != null) return AR[m[1]].replace(/\|/g, ' ') + '...';
    if ((m = t.match(/^(.*?):$/)) && AR[m[1]] != null) return AR[m[1]].replace(/\|/g, ' ') + ':';
    if ((m = t.match(/^(.*?)\s*(\([^()]*\))$/)) && m[1]) { const a = lookup(m[1]); if (a != null) return a.replace(/\|/g, ' ') + ' ' + m[2]; }
    return null;
  };
  /** Translate a UI string into the current display language. */
  const t = (str) => {
    if (lang !== 'ar' || str == null) return str;
    const s = String(str), k = s.trim();
    if (!k) return s;
    const r = lookup(k);
    return r == null ? s : s.replace(k, r.replace(/\|/g, ' '));
  };
  FW.t = t;
  FW.lang = () => lang;
  /** Add Arabic strings (and optional patterns) from other modules. */
  FW.addTranslations = (obj, pats) => { Object.assign(AR, obj); if (pats) PATTERNS.push(...pats); };

  // ------------------------------------------------------------ live DOM translation
  const ROOTS = ['#titlebar', '#tabstrip', '#ribbon', '#ruler-row', '#navpane', '#statusbar', '#backstage', '#menu-layer', '#modal-layer'];
  const SKIP = '#editor, [data-notr], .font-item, .np-result, .rp, script, style, textarea, .gsample-skip';
  const ATTRS = ['title', 'placeholder', 'data-label'];

  function trText(node) {
    const p = node.parentElement;
    if (!p || p.closest(SKIP)) return;
    if (node.__fwTr != null && node.nodeValue === node.__fwTr) return;
    const orig = node.nodeValue;
    const out = t(orig);
    node.__fwOrig = orig;
    node.__fwTr = out !== orig ? out : null;
    if (out !== orig) node.nodeValue = out;
  }
  function trAttrs(el) {
    if (el.closest(SKIP)) return;
    el.__fwA = el.__fwA || {};
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v == null) continue;
      const rec = el.__fwA[a];
      if (rec && v === rec.tr) continue;
      const out = t(v);
      el.__fwA[a] = { orig: v, tr: out };
      if (out !== v) el.setAttribute(a, out);
    }
  }
  // two-line labels on big ribbon buttons ("Page<br>Number")
  function trLabel(el) {
    if (el.__fwLbl && el.innerHTML === el.__fwLbl.tr) return true;
    const texts = Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.nodeValue.trim()).filter(Boolean);
    const key = texts.join(' ');
    if (!key || AR[key] == null) return false;
    const caret = el.querySelector('.caret') ? ' <span class="caret"></span>' : '';
    const parts = AR[key].split('|');
    const html = parts.join('<br>') + (parts.length > 1 || !caret ? caret : '<br>' + caret.trim());
    el.__fwLbl = { orig: el.innerHTML, tr: html };
    el.innerHTML = html;
    return true;
  }
  function walk(n) {
    if (lang !== 'ar') return;
    if (n.nodeType === 3) { trText(n); return; }
    if (n.nodeType !== 1) return;
    if (n.matches(SKIP)) return;
    trAttrs(n);
    if (n.classList.contains('lbl') && n.closest('.rb.big') && trLabel(n)) return;
    for (const c of Array.from(n.childNodes)) walk(c);
  }
  function revert(n) {
    if (n.nodeType === 3) { if (n.__fwTr != null && n.nodeValue === n.__fwTr) n.nodeValue = n.__fwOrig; n.__fwTr = null; return; }
    if (n.nodeType !== 1) return;
    if (n.__fwA) { for (const [a, rec] of Object.entries(n.__fwA)) if (n.getAttribute(a) === rec.tr) n.setAttribute(a, rec.orig); n.__fwA = null; }
    if (n.__fwLbl) { if (n.innerHTML === n.__fwLbl.tr) n.innerHTML = n.__fwLbl.orig; n.__fwLbl = null; return; }
    for (const c of Array.from(n.childNodes)) revert(c);
  }
  const mo = new MutationObserver((muts) => {
    if (lang !== 'ar') return;
    for (const m of muts) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') trText(m.target);
      else if (m.type === 'attributes') trAttrs(m.target);
    }
  });
  const observe = () => {
    for (const sel of ROOTS) { const el = document.querySelector(sel); if (el) mo.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); }
    mo.observe(document.body, { childList: true });
  };

  FW.setLanguage = (l) => {
    lang = l === 'ar' ? 'ar' : 'en';
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.body.classList.toggle('ui-ar', lang === 'ar');
    for (const sel of ROOTS.concat(['#fsr-bar'])) { const el = document.querySelector(sel); if (!el) continue; if (lang === 'ar') walk(el); else revert(el); }
    window.host && host.setLang && host.setLang(lang);
    FW.updateTitle && FW.updateTitle();
    FW.drawRuler && requestAnimationFrame(() => FW.drawRuler());
  };
  observe();
})();
