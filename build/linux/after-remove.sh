#!/bin/bash
# Noon Office (Debian/Ubuntu package) — after remove

if type update-alternatives >/dev/null 2>&1; then
    update-alternatives --remove '${executable}' '/usr/bin/${executable}'
else
    rm -f '/usr/bin/${executable}'
fi
for id in writer sheets slides pdfreader pdfeditor; do
    rm -f "/usr/share/applications/noon-$id.desktop" "/usr/share/icons/hicolor/256x256/apps/noon-$id.png" "/usr/bin/noon-$id"
done
if hash update-desktop-database 2>/dev/null; then
    update-desktop-database /usr/share/applications || true
fi
if hash gtk-update-icon-cache 2>/dev/null; then
    gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
