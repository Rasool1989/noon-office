#!/bin/bash
# Noon Office (Debian/Ubuntu package) — after install

if type update-alternatives 2>/dev/null >&1; then
    if [ -L '/usr/bin/${executable}' -a -e '/usr/bin/${executable}' -a "`readlink '/usr/bin/${executable}'`" != '/etc/alternatives/${executable}' ]; then
        rm -f '/usr/bin/${executable}'
    fi
    update-alternatives --install '/usr/bin/${executable}' '${executable}' '/opt/${sanitizedProductName}/${executable}' 100 || ln -sf '/opt/${sanitizedProductName}/${executable}' '/usr/bin/${executable}'
else
    ln -sf '/opt/${sanitizedProductName}/${executable}' '/usr/bin/${executable}'
fi

# Chromium sandbox: SUID helper only where user namespaces are not available (e.g. Ubuntu 24.04 AppArmor rules)
if ! { [[ -L /proc/self/ns/user ]] && unshare --user true; }; then
    chmod 4755 '/opt/${sanitizedProductName}/chrome-sandbox' || true
else
    chmod 0755 '/opt/${sanitizedProductName}/chrome-sandbox' || true
fi

# One launcher, icon and command per program (Noon Writer is the package's own launcher)
APP='/opt/${sanitizedProductName}/${executable}'
ICONS='/opt/${sanitizedProductName}/resources/icons'
mkdir -p /usr/share/icons/hicolor/256x256/apps /usr/share/applications
add_app() { # id name generic comment mimetypes keywords
    install -m 644 "$ICONS/$1.png" "/usr/share/icons/hicolor/256x256/apps/noon-$1.png" 2>/dev/null || true
    cat > "/usr/share/applications/noon-$1.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=$2
GenericName=$3
Comment=$4
Exec="$APP" --app=$1 %F
Icon=noon-$1
Terminal=false
Categories=Office;$6
MimeType=$5
StartupWMClass=Noon Office
DESKTOP
    printf '#!/bin/sh\nexec "%s" --app=%s "$@"\n' "$APP" "$1" > "/usr/bin/noon-$1"
    chmod 755 "/usr/bin/noon-$1"
}
add_app writer 'Noon Writer' 'Word Processor' 'Write documents with full Arabic support' 'application/vnd.openxmlformats-officedocument.wordprocessingml.document;application/msword;' 'WordProcessor;'
add_app sheets 'Noon Sheets' 'Spreadsheet' 'Spreadsheets with full Arabic support' 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;application/vnd.ms-excel;text/csv;' 'Spreadsheet;'
add_app slides 'Noon Slides' 'Presentation' 'Presentations with full Arabic support' 'application/vnd.openxmlformats-officedocument.presentationml.presentation;application/vnd.openxmlformats-officedocument.presentationml.slideshow;application/vnd.ms-powerpoint;' 'Presentation;'
add_app pdfreader 'Noon PDF Reader' 'PDF Reader' 'Read, search, print and fill in PDF files' 'application/pdf;' 'Viewer;'
add_app pdfeditor 'Noon PDF Editor' 'PDF Editor' 'Edit, annotate, sign and arrange PDF files' 'application/pdf;' ''

if hash gtk-update-icon-cache 2>/dev/null; then
    gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
if hash update-mime-database 2>/dev/null; then
    update-mime-database /usr/share/mime || true
fi
if hash update-desktop-database 2>/dev/null; then
    update-desktop-database /usr/share/applications || true
fi
