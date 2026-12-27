#!/usr/bin/env bash
# Buduje zip gotowy do wgrania do Chrome Web Store: dist/makro-dla-maczfit-<wersja>.zip
set -euo pipefail

cd "$(dirname "$0")/.."

npm test

version="$(node -p "require('./extension/manifest.json').version")"
out="dist/makro-dla-maczfit-${version}.zip"

mkdir -p dist
rm -f "$out"
# Manifest musi leżeć w korzeniu archiwum, więc pakujemy zawartość folderu extension/.
(cd extension && zip -r -q -X "../${out}" . -x '.*' -x '*/.*')

echo "Gotowe: ${out}"
unzip -l "$out"
