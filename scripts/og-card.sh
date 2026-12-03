#!/usr/bin/env bash
# Renders scripts/og-card.html (1200x630) to public/img/og-default.jpg, the
# share image for pages without their own og:image. Needs Google Chrome.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
tmp=$(mktemp -d)
"$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --window-size=1200,630 --virtual-time-budget=3000 \
    --screenshot="$tmp/og.png" "file://$PWD/scripts/og-card.html" 2>/dev/null
magick "$tmp/og.png" -quality 88 public/img/og-default.jpg
rm -rf "$tmp"
identify public/img/og-default.jpg
