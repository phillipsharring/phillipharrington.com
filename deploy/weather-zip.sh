#!/usr/bin/env bash
# Builds the weather Lambda's zip: the code plus sharp (for the moon), with
# sharp's Linux x64 binaries whatever machine this runs on.
#   deploy/weather-zip.sh OUT.zip
set -euo pipefail
OUT=$1
SRC="$(cd "$(dirname "$0")/.." && pwd)/cloud/weather"
T=$(mktemp -d)
cp "$SRC"/app.mjs "$SRC"/index.mjs "$SRC"/things.mjs "$SRC"/shadow.mjs "$SRC"/render.mjs "$SRC"/scene.mjs "$SRC"/stars.mjs "$SRC"/package.json "$SRC"/package-lock.json "$T"/
(cd "$T" && npm ci --ignore-scripts --omit=dev --os=linux --cpu=x64 --libc=glibc --no-audit --no-fund >/dev/null &&
    zip -q -r -X "$OUT" app.mjs index.mjs things.mjs shadow.mjs render.mjs scene.mjs stars.mjs package.json node_modules)
rm -rf "$T"
