#!/bin/sh
# Build the Chrome Web Store upload zip. Run from the repo root.
set -e
V=$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
OUT="rendered-$V.zip"
rm -f "$OUT"
zip -qr "$OUT" manifest.json icons src themes fonts vendor -x "*.DS_Store"
echo "built $OUT"
unzip -l "$OUT" | tail -1
