#!/bin/sh
# Rebuilds renderer/sheets/vendor/mdb-reader.js — the Access database reader used by Data › From Access.
# Run from this folder:  npm install && sh build.sh
# Node's "stream" and "events" are only needed by the password decryption code paths of
# browserify-aes; small stand-ins in stubs/ take their place in the browser.
set -e
OUT=../../renderer/sheets/vendor/mdb-reader.js
npx esbuild entry.js --bundle --format=iife --platform=browser --minify --legal-comments=eof \
  --inject:./inject.js --define:global=globalThis \
  --alias:stream=./stubs/stream.js --alias:events=./stubs/events.js --outfile=bundle.tmp.js
{ printf '/* Access database reader for Noon Sheets (Data › From Access).\n   mdb-reader 3.2.0 by Andi Pätzold (MIT) and its dependencies, bundled with esbuild — see THIRD-PARTY-NOTICES.txt.\n   Rebuild with tools/mdb-reader/build.sh */\n'; cat bundle.tmp.js; } > "$OUT"
rm bundle.tmp.js
echo "wrote $OUT"
