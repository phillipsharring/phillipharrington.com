#!/usr/bin/env bash
# Draws sample weather pictures the way the Lambda would (preview.mjs), into
# art/weather/samples/ (gitignored), with a labeled contact sheet,
# samples.png. Clears the folder first.
#
#   make weather-samples                          # the standard set
#   make weather-samples ONLY="fall/day-clear|2026-12-01T21:50:00Z"
#
# Each sample is picture|ISO time[|galeSince].
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT="$ROOT/art/weather/samples"
FONT="/System/Library/Fonts/Supplemental/Arial Bold.ttf"
SET=(
    "summer/day-clear.dogs|2026-07-04T13:00:00Z"        # 9 am, July: shadows down and left
    "summer/day-clear-hotter|2026-07-07T22:00:00Z"      # 6 pm, hot: dogs lying down
    "fall/day-clear|2026-10-12T15:00:00Z"               # 11 am, October
    "fall/day-clear.raked|2026-10-14T14:00:00Z"
    "fall/day-clear|2026-12-01T21:50:00Z"               # sunset: glow, warmth, lights
    "fall/night-clear|2026-12-01T22:15:00Z"             # twilight, the moon
    "fall/night-clear|2026-12-02T11:30:00Z"             # before sunrise: Venus, east
    "summer/night-clear|2026-06-10T01:20:00Z"           # evening star, west
    "fall/day-rain|2026-12-01T22:05:00Z"                # rain at dusk: the lights
    "summer/day-storm-gale|2026-07-08T18:00:00Z|2026-07-08T16:00:00Z"
    "summer/night-storm|2026-07-09T03:10:00Z"          # a bolt and a flash
    "fall/day-clear-gale|2026-10-21T17:00:00Z"          # wisps, leaves flying, cushions blown
    "winter/day-fog|2027-01-05T17:00:00Z"
    "christmas|2026-12-25T00:15:00Z"                   # Christmas Eve, 7:15 pm: the sleigh flying
    "christmas|2026-12-25T07:00:00Z"                   # 2 am: Santa in the chimney
)
[ -n "${ONLY:-}" ] && read -r -a SET <<<"$ONLY"
rm -rf "$OUT"; mkdir -p "$OUT"
cd "$ROOT"
thumbs=()
for s in "${SET[@]}"; do
    IFS='|' read -r v t g <<<"$s"
    f="$OUT/${v//\//-}-${t//:/}.png"
    node cloud/weather/preview.mjs "$v" "$t" "$f" ${g:+"$g"} >/dev/null
    magick "$f" -resize 40% -gravity northwest -font "$FONT" -pointsize 13 -fill white -undercolor '#000a' \
        -annotate +4+4 " $v  $t " "$f.thumb.png"
    thumbs+=("$f.thumb.png"); echo "  $v $t"
done
magick montage "${thumbs[@]}" -tile 2x -geometry +4+4 -background white "$OUT/samples.png"
rm -f "$OUT"/*.thumb.png
echo "Samples in art/weather/samples/ (sheet: samples.png)"
