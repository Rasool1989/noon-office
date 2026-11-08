; Noon Office installer: the user chooses which apps to install.
; All five apps share one program file; the choice decides the Start-menu and desktop shortcuts,
; which file types each app opens, and which apps Noon shows in File > New. Running the installer
; again shows the same page with the current choice, so apps can be added or removed later.
!include MUI2.nsh
!include nsDialogs.nsh
!include LogicLib.nsh
!include WinMessages.nsh

!define NOON_KEY "Software\NoonOffice"

!ifndef BUILD_UNINSTALLER
Var NoonApps          ; e.g. "writer,sheets,slides,pdfreader,pdfeditor,"
Var NoonDesktop
Var NoonPdfDefault
Var NoonChkWriter
Var NoonChkSheets
Var NoonChkSlides
Var NoonChkReader
Var NoonChkEditor
Var NoonChkDesktop
Var NoonChkPdf
Var NoonIco1
Var NoonIco2
Var NoonIco3
Var NoonIco4
Var NoonIco5
Var NoonTmp

!macro customPageAfterChangeDir
  Page custom NoonAppsPage NoonAppsPageLeave
!macroend

; ---------------------------------------------------------------- helpers
; is "<app>," in $NoonApps?  → $NoonTmp = 1/0
Function NoonHasFn
  Exch $R0            ; needle
  Push $R1
  Push $R2
  Push $R3
  StrCpy $NoonTmp 0
  StrLen $R1 $R0
  StrCpy $R2 0
  loop:
    StrCpy $R3 $NoonApps $R1 $R2
    StrCmp $R3 "" done
    StrCmp $R3 $R0 0 +3
      StrCpy $NoonTmp 1
      Goto done
    IntOp $R2 $R2 + 1
    Goto loop
  done:
  Pop $R3
  Pop $R2
  Pop $R1
  Pop $R0
FunctionEnd
!macro NoonHas APP
  Push "${APP},"
  Call NoonHasFn
!macroend

; an Arabic label: right-aligned, right-to-left reading (so "PDF" and numbers sit correctly)
!macro NoonArabic X Y W TEXT
  nsDialogs::CreateControl STATIC 0x50000002 0x3000 ${X} ${Y} ${W} 9u "${TEXT}"
  Pop $7
!macroend

; one app: icon, checkbox with the name, then the English (left) and Arabic (right) description
!macro NoonRow ICOVAR CHKVAR APP ICOFILE Y NAME ENGLISH ARABIC
  File /oname=$PLUGINSDIR\${APP}.ico "${BUILD_RESOURCES_DIR}\${ICOFILE}"
  ${NSD_CreateIcon} 0u ${Y}u 14u 14u ""
  Pop ${ICOVAR}
  System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\${APP}.ico", i 1, i 24, i 24, i 0x10) p.r9'
  SendMessage ${ICOVAR} ${STM_SETICON} $9 0
  ${NSD_CreateCheckbox} 20u ${Y}u 120u 10u "${NAME}"
  Pop ${CHKVAR}
  IntOp $8 ${Y} + 9
  ${NSD_CreateLabel} 32u $8u 150u 9u "${ENGLISH}"
  Pop $7
  !insertmacro NoonArabic 160u $8u 136u "${ARABIC}"
  !insertmacro NoonHas ${APP}
  ${If} $NoonTmp == 1
    ${NSD_Check} ${CHKVAR}
  ${EndIf}
!macroend

; ---------------------------------------------------------------- the page
Function NoonAppsPage
  ; the previous choice (or everything on a first install)
  ReadRegStr $NoonApps SHCTX "${NOON_KEY}" "Apps"
  ${If} $NoonApps == ""
    StrCpy $NoonApps "writer,sheets,slides,pdfreader,pdfeditor,"
  ${EndIf}
  ReadRegStr $NoonDesktop SHCTX "${NOON_KEY}" "DesktopShortcuts"
  ReadRegStr $NoonPdfDefault SHCTX "${NOON_KEY}" "PdfDefault"

  !insertmacro MUI_HEADER_TEXT "Choose the apps to install  —  اختر التطبيقات المراد تثبيتها" "Tick the apps you want. Run Setup again later to add or remove apps."
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}

  !insertmacro NoonRow $NoonIco1 $NoonChkWriter writer    icon.ico      0  "Noon Writer"     "Documents (.docx, .doc)"          "معالج النصوص والمستندات"
  !insertmacro NoonRow $NoonIco2 $NoonChkSheets sheets    sheets.ico    20 "Noon Sheets"     "Spreadsheets (.xlsx, .xls, .csv)" "جداول البيانات"
  !insertmacro NoonRow $NoonIco3 $NoonChkSlides slides    slides.ico    40 "Noon Slides"     "Presentations (.pptx, .ppt)"      "العروض التقديمية"
  !insertmacro NoonRow $NoonIco4 $NoonChkReader pdfreader pdfreader.ico 60 "Noon PDF Reader" "Read and print PDF files"         "قراءة ملفات PDF وطباعتها"
  !insertmacro NoonRow $NoonIco5 $NoonChkEditor pdfeditor pdfeditor.ico 80 "Noon PDF Editor" "Edit, sign and fill PDF files"    "تحرير ملفات PDF وتوقيعها وتعبئتها"

  ${NSD_CreateHLine} 0u 101u 100% 1u ""
  Pop $0
  ${NSD_CreateCheckbox} 0u 105u 170u 10u "Create desktop shortcuts"
  Pop $NoonChkDesktop
  !insertmacro NoonArabic 170u 106u 126u "إنشاء اختصارات على سطح المكتب"
  ${If} $NoonDesktop != "0"
    ${NSD_Check} $NoonChkDesktop
  ${EndIf}
  ${NSD_CreateCheckbox} 0u 118u 170u 10u "Open PDF files with Noon PDF Reader"
  Pop $NoonChkPdf
  !insertmacro NoonArabic 170u 119u 126u "فتح ملفات PDF بقارئ نون"
  ${If} $NoonPdfDefault != "0"
    ${NSD_Check} $NoonChkPdf
  ${EndIf}
  ${NSD_OnClick} $NoonChkReader NoonReaderClicked
  Push $NoonChkReader
  Call NoonReaderClicked
  nsDialogs::Show
FunctionEnd

; the "open PDF files" choice only makes sense with Noon PDF Reader
Function NoonReaderClicked
  Pop $0
  ${NSD_GetState} $NoonChkReader $0
  ${If} $0 == ${BST_CHECKED}
    EnableWindow $NoonChkPdf 1
  ${Else}
    EnableWindow $NoonChkPdf 0
  ${EndIf}
FunctionEnd

Function NoonAppsPageLeave
  StrCpy $NoonApps ""
  ${NSD_GetState} $NoonChkWriter $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $NoonApps "$NoonAppswriter,"
  ${EndIf}
  ${NSD_GetState} $NoonChkSheets $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $NoonApps "$NoonAppssheets,"
  ${EndIf}
  ${NSD_GetState} $NoonChkSlides $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $NoonApps "$NoonAppsslides,"
  ${EndIf}
  ${NSD_GetState} $NoonChkReader $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $NoonApps "$NoonAppspdfreader,"
  ${EndIf}
  ${NSD_GetState} $NoonChkEditor $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $NoonApps "$NoonAppspdfeditor,"
  ${EndIf}
  ${If} $NoonApps == ""
    MessageBox MB_OK|MB_ICONEXCLAMATION "Choose at least one app to install.$\r$\nاختر تطبيقاً واحداً على الأقل لتثبيته."
    Abort
  ${EndIf}
  ${NSD_GetState} $NoonChkDesktop $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $NoonDesktop "1"
  ${Else}
    StrCpy $NoonDesktop "0"
  ${EndIf}
  ${NSD_GetState} $NoonChkPdf $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $NoonPdfDefault "1"
  ${Else}
    StrCpy $NoonPdfDefault "0"
  ${EndIf}
FunctionEnd

; ---------------------------------------------------------------- one app: shortcuts and file types
!macro NoonShortcuts APP NAME
  !insertmacro NoonHas ${APP}
  ${If} $NoonTmp == 1
    CreateShortCut "$SMPROGRAMS\Noon Office\${NAME}.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--app=${APP}" "$INSTDIR\resources\icons\${APP}.ico" 0
    WinShell::SetLnkAUMI "$SMPROGRAMS\Noon Office\${NAME}.lnk" "com.noonoffice.${APP}"
    ${If} $NoonDesktop == "1"
      CreateShortCut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--app=${APP}" "$INSTDIR\resources\icons\${APP}.ico" 0
      WinShell::SetLnkAUMI "$DESKTOP\${NAME}.lnk" "com.noonoffice.${APP}"
    ${Else}
      Delete "$DESKTOP\${NAME}.lnk"
    ${EndIf}
  ${Else}
    Delete "$SMPROGRAMS\Noon Office\${NAME}.lnk"
    Delete "$DESKTOP\${NAME}.lnk"
  ${EndIf}
!macroend

; associate an extension with an app (the previous handler is kept to restore on uninstall)
!macro NoonAssoc EXT APP CLASS DESC MAKEDEFAULT
  WriteRegStr SHCTX "Software\Classes\${CLASS}" "" "${DESC}"
  WriteRegStr SHCTX "Software\Classes\${CLASS}\DefaultIcon" "" "$INSTDIR\resources\icons\${APP}.ico"
  WriteRegStr SHCTX "Software\Classes\${CLASS}\shell" "" "open"
  WriteRegStr SHCTX "Software\Classes\${CLASS}\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --app=${APP} "%1"'
  WriteRegStr SHCTX "Software\Classes\.${EXT}\OpenWithProgids" "${CLASS}" ""
  WriteRegStr SHCTX "${NOON_KEY}\Capabilities\FileAssociations" ".${EXT}" "${CLASS}"
  ${If} ${MAKEDEFAULT} == 1
    ReadRegStr $0 SHCTX "Software\Classes\.${EXT}" ""
    ${If} $0 != "${CLASS}"
      WriteRegStr SHCTX "Software\Classes\.${EXT}" "NoonOffice_backup" "$0"
      WriteRegStr SHCTX "Software\Classes\.${EXT}" "" "${CLASS}"
    ${EndIf}
  ${EndIf}
!macroend
!macro NoonUnassoc EXT CLASS
  DeleteRegKey SHCTX "Software\Classes\${CLASS}"
  DeleteRegValue SHCTX "Software\Classes\.${EXT}\OpenWithProgids" "${CLASS}"
  DeleteRegValue SHCTX "${NOON_KEY}\Capabilities\FileAssociations" ".${EXT}"
  ReadRegStr $0 SHCTX "Software\Classes\.${EXT}" ""
  ${If} $0 == "${CLASS}"
    ReadRegStr $1 SHCTX "Software\Classes\.${EXT}" "NoonOffice_backup"
    WriteRegStr SHCTX "Software\Classes\.${EXT}" "" "$1"
  ${EndIf}
  DeleteRegValue SHCTX "Software\Classes\.${EXT}" "NoonOffice_backup"
!macroend
!macro NoonTypes APP
  !insertmacro NoonHas ${APP}
  ${If} $NoonTmp == 1
    !insertmacro NoonAssoc_${APP}
  ${Else}
    !insertmacro NoonUnassoc_${APP}
  ${EndIf}
!macroend
!macro NoonAssoc_writer
  !insertmacro NoonAssoc docx writer NoonOffice.docx "Word Document" 1
  !insertmacro NoonAssoc doc writer NoonOffice.doc "Word 97-2003 Document" 1
!macroend
!macro NoonUnassoc_writer
  !insertmacro NoonUnassoc docx NoonOffice.docx
  !insertmacro NoonUnassoc doc NoonOffice.doc
!macroend
!macro NoonAssoc_sheets
  !insertmacro NoonAssoc xlsx sheets NoonOffice.xlsx "Excel Workbook" 1
  !insertmacro NoonAssoc xlsm sheets NoonOffice.xlsm "Excel Macro-Enabled Workbook" 1
  !insertmacro NoonAssoc xls sheets NoonOffice.xls "Excel 97-2003 Workbook" 1
  !insertmacro NoonAssoc csv sheets NoonOffice.csv "CSV File" 1
!macroend
!macro NoonUnassoc_sheets
  !insertmacro NoonUnassoc xlsx NoonOffice.xlsx
  !insertmacro NoonUnassoc xlsm NoonOffice.xlsm
  !insertmacro NoonUnassoc xls NoonOffice.xls
  !insertmacro NoonUnassoc csv NoonOffice.csv
!macroend
!macro NoonAssoc_slides
  !insertmacro NoonAssoc pptx slides NoonOffice.pptx "PowerPoint Presentation" 1
  !insertmacro NoonAssoc ppsx slides NoonOffice.ppsx "PowerPoint Show" 1
  !insertmacro NoonAssoc ppt slides NoonOffice.ppt "PowerPoint 97-2003 Presentation" 1
  !insertmacro NoonAssoc pps slides NoonOffice.pps "PowerPoint 97-2003 Show" 1
!macroend
!macro NoonUnassoc_slides
  !insertmacro NoonUnassoc pptx NoonOffice.pptx
  !insertmacro NoonUnassoc ppsx NoonOffice.ppsx
  !insertmacro NoonUnassoc ppt NoonOffice.ppt
  !insertmacro NoonUnassoc pps NoonOffice.pps
!macroend
!macro NoonAssoc_pdfreader
  ${If} $NoonPdfDefault == "1"
    !insertmacro NoonAssoc pdf pdfreader NoonOffice.PDF "PDF Document" 1
  ${Else}
    !insertmacro NoonAssoc pdf pdfreader NoonOffice.PDF "PDF Document" 0
    ; no longer the PDF app: give .pdf back to the previous one
    ReadRegStr $0 SHCTX "Software\Classes\.pdf" ""
    ${If} $0 == "NoonOffice.PDF"
      ReadRegStr $1 SHCTX "Software\Classes\.pdf" "NoonOffice_backup"
      WriteRegStr SHCTX "Software\Classes\.pdf" "" "$1"
    ${EndIf}
  ${EndIf}
  WriteRegStr SHCTX "Software\Classes\NoonOffice.PDF\shell\open" "" "Open with Noon PDF Reader"
!macroend
!macro NoonUnassoc_pdfreader
  !insertmacro NoonUnassoc pdf NoonOffice.PDF
!macroend
!macro NoonAssoc_pdfeditor
  ; "Edit with Noon PDF Editor" on the right-click menu of every PDF
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\NoonPdfEdit" "" "Edit with Noon PDF Editor"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\NoonPdfEdit" "Icon" "$INSTDIR\resources\icons\pdfeditor.ico"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\NoonPdfEdit\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --app=pdfeditor "%1"'
!macroend
!macro NoonUnassoc_pdfeditor
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\NoonPdfEdit"
!macroend
!endif

; ---------------------------------------------------------------- install
!macro customInstall
  ; a silent install (/S) skips the page: everything, as before
  ${If} $NoonApps == ""
    ReadRegStr $NoonApps SHCTX "${NOON_KEY}" "Apps"
    ${If} $NoonApps == ""
      StrCpy $NoonApps "writer,sheets,slides,pdfreader,pdfeditor,"
    ${EndIf}
    StrCpy $NoonDesktop "1"
    StrCpy $NoonPdfDefault "1"
  ${EndIf}
  WriteRegStr SHCTX "${NOON_KEY}" "Apps" "$NoonApps"
  WriteRegStr SHCTX "${NOON_KEY}" "DesktopShortcuts" "$NoonDesktop"
  WriteRegStr SHCTX "${NOON_KEY}" "PdfDefault" "$NoonPdfDefault"
  ; the app reads the choice from here (to show only these apps in File > New)
  FileOpen $0 "$INSTDIR\resources\noon-apps.txt" w
  FileWrite $0 "$NoonApps"
  FileClose $0

  ; shortcuts from older versions (all at the top of the Start menu)
  Delete "$SMPROGRAMS\Noon Writer.lnk"
  Delete "$SMPROGRAMS\Noon Sheets.lnk"
  Delete "$SMPROGRAMS\Noon Slides.lnk"
  Delete "$SMPROGRAMS\Noon PDF Reader.lnk"
  Delete "$SMPROGRAMS\Noon PDF Editor.lnk"
  CreateDirectory "$SMPROGRAMS\Noon Office"
  !insertmacro NoonShortcuts writer "Noon Writer"
  !insertmacro NoonShortcuts sheets "Noon Sheets"
  !insertmacro NoonShortcuts slides "Noon Slides"
  !insertmacro NoonShortcuts pdfreader "Noon PDF Reader"
  !insertmacro NoonShortcuts pdfeditor "Noon PDF Editor"

  ; file types of the chosen apps (and none for the others)
  WriteRegStr SHCTX "${NOON_KEY}\Capabilities" "ApplicationName" "Noon Office"
  WriteRegStr SHCTX "${NOON_KEY}\Capabilities" "ApplicationDescription" "Office apps with full Arabic support"
  WriteRegStr SHCTX "Software\RegisteredApplications" "Noon Office" "${NOON_KEY}\Capabilities"
  !insertmacro NoonTypes writer
  !insertmacro NoonTypes sheets
  !insertmacro NoonTypes slides
  !insertmacro NoonTypes pdfreader
  !insertmacro NoonTypes pdfeditor
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

; ---------------------------------------------------------------- uninstall
!macro NoonUnassocU EXT CLASS
  DeleteRegKey SHCTX "Software\Classes\${CLASS}"
  DeleteRegValue SHCTX "Software\Classes\.${EXT}\OpenWithProgids" "${CLASS}"
  ReadRegStr $0 SHCTX "Software\Classes\.${EXT}" ""
  ${If} $0 == "${CLASS}"
    ReadRegStr $1 SHCTX "Software\Classes\.${EXT}" "NoonOffice_backup"
    WriteRegStr SHCTX "Software\Classes\.${EXT}" "" "$1"
  ${EndIf}
  DeleteRegValue SHCTX "Software\Classes\.${EXT}" "NoonOffice_backup"
!macroend
!macro customUnInstall
  ; when Setup replaces this version with a newer one, the choice and shortcuts are kept for it
  ${IfNot} ${isUpdated}
    RMDir /r "$SMPROGRAMS\Noon Office"
    Delete "$DESKTOP\Noon Writer.lnk"
    Delete "$DESKTOP\Noon Sheets.lnk"
    Delete "$DESKTOP\Noon Slides.lnk"
    Delete "$DESKTOP\Noon PDF Reader.lnk"
    Delete "$DESKTOP\Noon PDF Editor.lnk"
    !insertmacro NoonUnassocU docx NoonOffice.docx
    !insertmacro NoonUnassocU doc NoonOffice.doc
    !insertmacro NoonUnassocU xlsx NoonOffice.xlsx
    !insertmacro NoonUnassocU xlsm NoonOffice.xlsm
    !insertmacro NoonUnassocU xls NoonOffice.xls
    !insertmacro NoonUnassocU csv NoonOffice.csv
    !insertmacro NoonUnassocU pptx NoonOffice.pptx
    !insertmacro NoonUnassocU ppsx NoonOffice.ppsx
    !insertmacro NoonUnassocU ppt NoonOffice.ppt
    !insertmacro NoonUnassocU pps NoonOffice.pps
    !insertmacro NoonUnassocU pdf NoonOffice.PDF
    DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\NoonPdfEdit"
    DeleteRegValue SHCTX "Software\RegisteredApplications" "Noon Office"
    DeleteRegKey SHCTX "${NOON_KEY}"
  ${EndIf}
  ; older versions' shortcuts and file types
  Delete "$SMPROGRAMS\Noon Sheets.lnk"
  Delete "$SMPROGRAMS\Noon Slides.lnk"
  Delete "$SMPROGRAMS\Noon PDF Reader.lnk"
  Delete "$SMPROGRAMS\Noon PDF Editor.lnk"
!macroend
