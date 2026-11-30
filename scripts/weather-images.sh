#!/usr/bin/env bash
# Builds the weather variants in public/img/weather/ from the layers in
# art/weather/ (see docs/weather-variants.md for the list and what each word
# means in the picture).
#
#   make weather-images                         # everything
#   make weather-images ONLY="day-rain night-fog"   # just these
#
# Needs ImageMagick 7 (magick) and cwebp. Intermediate layers (masks, night
# trees, fog, clouds) are cached in art/weather/.cache and rebuilt when their
# sources change. Writes a labeled contact sheet to art/weather/review.png.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
ART="$ROOT/art/weather"
OUT="$ROOT/public/img/weather"
C="$ART/.cache"
S=2172x724
FONT="/System/Library/Fonts/Supplemental/Arial Bold.ttf"
mkdir -p "$C" "$OUT"
cd "$ART"

# ---------------------------------------------------------------- helpers

# fresh OUT IN...: true when OUT exists and is newer than every IN
fresh() { local o=$1; shift; [ -f "$o" ] || return 1; for i in "$@"; do [ "$o" -nt "$i" ] || return 1; done; }

# the color at a point, as #rrggbb
at() { echo "#$(magick "$1" -format "%[hex:p{$2}]" info:)"; }

# sky mask by color, anywhere in the picture (day skies; also greys the windows)
mask_color() { # base color fuzz out
    magick "$1" -fuzz "$3" -fill magenta -opaque "$2" -fuzz 0 -fill black +opaque magenta \
        -fill white -opaque magenta -colorspace gray "$4"
}

# sky mask by flood fill from seed points (night skies), stars closed over
mask_fill() { # base out seed...
    local base=$1 out=$2 args=(); shift 2
    for p in "$@"; do args+=(-floodfill "+${p%,*}+${p#*,}" "$(at "$base" "$p")"); done
    magick "$base" -fuzz 6% -fill magenta "${args[@]}" -fuzz 0 -fill black +opaque magenta \
        -fill white -opaque magenta -colorspace gray -morphology Close Disk:4 "$out"
}

# Night tree from a day tree. Gains measured from Chaz's lit night tree:
# leaves x(0.64,0.49,0.5); trunk shadow side x(0.27,0.31,0.37); the right edge,
# lit by the porch light, x(0.47,0.51,0.31).
nightify() { # in out
    local in=$1 out=$2 k=70 t; t=$(mktemp -d)
    magick "$in" -alpha extract "$t/a.png"
    magick "$t/a.png" -background black -gravity east -splice ${k}x0 -gravity west -chop ${k}x0 "$t/as.png"
    magick "$t/a.png" \( "$t/as.png" -negate \) -compose multiply -composite -blur 0x$((k / 4)) -auto-level "$t/rim.png"
    magick "$in" -alpha off -fx '(u.g>0.5 && u.g>=0.8*u.r) || (u.r>0.6 && u.b<0.25 && u.r-u.g>0.3) ? 1 : 0' \
        -colorspace gray -blur 0x1 "$t/leaf.png"
    gain() { magick "$in" -alpha off \( +clone -fill "srgb($1)" -colorize 100 \) -compose multiply -composite "$2"; }
    gain '27%,31%,37%' "$t/dark.png"; gain '47%,51%,31%' "$t/lit.png"; gain '64%,49%,50%' "$t/leafc.png"
    magick "$t/dark.png" "$t/lit.png" "$t/rim.png" -compose over -composite "$t/trunk.png"
    magick "$t/trunk.png" "$t/leafc.png" "$t/leaf.png" -compose over -composite \
        "$t/a.png" -alpha off -compose copy_opacity -composite "$out"
    rm -rf "$t"
}

# a layer's alpha times a factor
fade() { magick "$1" -channel A -evaluate multiply "$2" +channel "$3"; }

# keep a full-frame layer only inside the sky: layer mask factor out
in_sky() {
    magick "$1" \( +clone -alpha extract "$2" -compose multiply -composite -evaluate multiply "$3" \) \
        -alpha off -compose copy_opacity -composite "$4"
}

# ---------------------------------------------------------------- shared layers

prepare() {
    fresh "$C/mask-day.png" day-base.png || mask_color day-base.png '#40B6FC' 13% "$C/mask-day.png"
    fresh "$C/mask-snow-day.png" snow-day.png || mask_color snow-day.png '#4AB5FD' 13% "$C/mask-snow-day.png"
    fresh "$C/mask-night.png" night-base.png ||
        mask_fill night-base.png "$C/mask-night.png" 2150,10 20,10 1086,10 1600,200 500,200 30,380 2160,430 1500,300 700,300 300,330 1900,360 575,307 520,290
    fresh "$C/mask-snow-night.png" snow-night.png ||
        mask_fill snow-night.png "$C/mask-snow-night.png" 2150,10 20,10 1086,10 300,250 1900,300 1500,280 1600,150 500,150

    for t in tree tree-day-wind tree-no-leaves; do
        fresh "$C/$t-night.png" "$t.png" || nightify "$t.png" "$C/$t-night.png"
    done

    if ! fresh "$C/clouds.png" clouds-sun.png; then
        magick -size $S xc:none \( clouds-sun.png -resize 70% \) -geometry +0+0 -composite \
            \( clouds-sun.png -flop -resize 70% \) -geometry +950+20 -composite "$C/clouds.png"
        magick "$C/clouds.png" \( +clone -alpha off -fill 'srgb(30%,33%,42%)' -colorize 100 \) -compose multiply \
            -composite "$C/clouds.png" -compose copy_opacity -composite "$C/clouds-night.png"
    fi
    fresh "$C/clouds-day-sky.png" "$C/clouds.png" "$C/mask-day.png" || in_sky "$C/clouds.png" "$C/mask-day.png" 1 "$C/clouds-day-sky.png"
    fresh "$C/clouds-night-sky.png" "$C/clouds-night.png" "$C/mask-night.png" ||
        in_sky "$C/clouds-night.png" "$C/mask-night.png" 0.9 "$C/clouds-night-sky.png"

    # storm clouds: Chaz's rain clouds, darkened, inside the sky
    if ! fresh "$C/storm-day.png" clouds-rain.png "$C/mask-day.png" "$C/mask-night.png"; then
        magick clouds-rain.png -channel RGB -evaluate multiply 0.55 +channel "$C/sc-day.png"
        magick clouds-rain.png -channel RGB -evaluate multiply 0.2 +channel "$C/sc-night.png"
        in_sky "$C/sc-day.png" "$C/mask-day.png" 0.95 "$C/storm-day.png"
        in_sky "$C/sc-night.png" "$C/mask-night.png" 0.95 "$C/storm-night.png"
        rm -f "$C/sc-day.png" "$C/sc-night.png"
    fi

    # rain: brighter by day, 75% at night; heavy = the same layer twice, shifted
    if ! fresh "$C/rain-night.png" rain.png rain-day.png; then
        fade rain.png 0.75 "$C/rain-night.png"
        magick rain-day.png \( rain-day.png -roll +700+37 \) -compose over -composite "$C/rain-heavy-day.png"
        magick "$C/rain-night.png" \( rain.png -roll +700+37 -channel A -evaluate multiply 0.85 +channel \) \
            -compose over -composite "$C/rain-heavy-night.png"
    fi

    # fog: soft noise stretched sideways, densest at the horizon, thin up front
    if ! [ -f "$C/fog-day-a.png" ]; then
        magick -size 272x181 -seed 11 plasma:grey50-grey50 -colorspace gray -blur 0x3 -resize "${S}!" -blur 0x6 \
            -auto-level "$C/fog-noise.png"
        magick -size 1x724 xc:black \
            -fx 'yy=j/h; yy<0.35 ? 0.55+0.45*yy/0.35 : (yy<0.62 ? 1.0 : max(0.25, 1.0-(yy-0.62)/0.38*0.75))' \
            -scale "${S}!" "$C/fog-vert.png"
        magick "$C/fog-noise.png" -level 15%,100% \( -size $S xc:gray60 \) -compose plus -composite \
            "$C/fog-vert.png" -compose multiply -composite -level 0,115% "$C/fog-alpha.png"
        magick -size $S xc:'#e6e9ec' "$C/fog-alpha.png" -alpha off -compose copy_opacity -composite "$C/fog-day.png"
        magick -size $S xc:'#4b5564' "$C/fog-alpha.png" -alpha off -compose copy_opacity -composite "$C/fog-night.png"
        fade "$C/fog-day.png" 0.85 "$C/fog-day-a.png"; fade "$C/fog-day.png" 0.35 "$C/fog-day-b.png"
        fade "$C/fog-night.png" 0.80 "$C/fog-night-a.png"; fade "$C/fog-night.png" 0.30 "$C/fog-night-b.png"
    fi

    # dogs and cushioned chairs, cut from the sprite sheets
    if ! fresh "$C/dogs-run.png" dog-sprites.png seat-cushion-sprites.png; then
        magick dog-sprites.png -crop 686x320+12+221 +repage -resize 14% "$C/dogs-run.png"
        magick dog-sprites.png -crop 616x346+774+190 +repage -resize 12% "$C/dogs-sit.png"
        magick dog-sprites.png -crop 732x211+1432+327 +repage -resize 11% "$C/dogs-lie.png"
        magick seat-cushion-sprites.png -crop 487x541+103+90 +repage -resize x72 "$C/chair-l.png"
        magick seat-cushion-sprites.png -crop 488x542+586+94 +repage -resize x72 "$C/chair-r.png"
    fi
    # Chairs are sprites (the bases have none): cushioned ones from the seat
    # cushion sheet, bare ones (for the gales) from chair-sprites, the same
    # height. Night ones are lit by the porch light, measured off the old night
    # chairs.
    if ! fresh "$C/bare-r-night.png" seat-cushion-sprites.png chair-sprites.png; then
        magick chair-sprites.png -crop 297x357+1498+173 +repage -resize x72 "$C/bare-l.png"
        magick chair-sprites.png -crop 300x362+1783+172 +repage -resize x72 "$C/bare-r.png"
        tint() { # in out gain
            magick "$1" \( +clone -alpha off -fill "srgb($3)" -colorize 100 \) -compose multiply -composite "$1" \
                -compose copy_opacity -composite "$2"
        }
        for k in l r; do
            tint "$C/chair-$k.png" "$C/chair-$k-night.png" 92%,80%,72%
            tint "$C/chair-$k.png" "$C/chair-$k-snownight.png" 92%,82%,80%
            tint "$C/bare-$k.png" "$C/bare-$k-night.png" 92%,80%,72%
        done
    fi

    # Christmas lights along the eaves: four strings on the main roof
    # (x 705 to 1460, y 265), one short one on the left wing (x 580 to 710, y 280)
    if ! fresh "$C/lights.png" christmas-lights-sprites.png; then
        local L=christmas-lights-sprites.png
        magick -size $S xc:none \
            \( $L -crop 745x195+67+76 +repage -resize 189x \) -geometry +705+262 -composite \
            \( $L -crop 617x170+770+298 +repage -resize 189x \) -geometry +894+262 -composite \
            \( $L -crop 647x186+873+86 +repage -resize 189x \) -geometry +1083+262 -composite \
            \( $L -crop 548x176+127+295 +repage -resize 189x \) -geometry +1272+262 -composite \
            \( $L -crop 317x143+126+512 +repage -resize 130x \) -geometry +580+277 -composite "$C/lights.png"
    fi
    # the loose cushions, blown down the hill: tumbled, and darkened for night
    if ! fresh "$C/cushion-b-night.png" seat-cushion-sprites.png; then
        magick seat-cushion-sprites.png -crop 473x292+1577+337 +repage -resize 13% -background none -rotate -24 "$C/cushion-a.png"
        magick seat-cushion-sprites.png -crop 436x291+1159+239 +repage -resize 13% -background none -rotate 17 "$C/cushion-b.png"
        for k in a b; do
            magick "$C/cushion-$k.png" \( +clone -alpha off -fill 'srgb(32%,36%,48%)' -colorize 100 \) -compose multiply \
                -composite "$C/cushion-$k.png" -compose copy_opacity -composite "$C/cushion-$k-night.png"
        done
    fi
}

# ---------------------------------------------------------------- recipe steps
# Each step reads and writes "$W" (the picture being built).

W=""
start() { W="$C/work.png"; cp "$1" "$W"; }
sky() { # gradient-top gradient-bottom mask modulate
    magick "$W" \( -size $S gradient:"$1"-"$2" \) \( "$3" -blur 0x1 \) -composite -modulate "$4" "$W"
}
modulate() { magick "$W" -modulate "$1" "$W"; }
over() { magick "$W" "$1" -compose over -composite "$W"; }
calm_tree() { magick "$W" \( "$1" -resize 65% \) -geometry -10-101 -compose over -composite "$W"; }
wind_tree() { magick "$W" \( "$1" -resize 72.7% \) -geometry +36-55 -compose over -composite "$W"; }
sprite() { # file x bottom-y: a soft shadow under it, then the sprite
    local f=$1 x=$2 by=$3 w h; w=$(magick "$f" -format %w info:); h=$(magick "$f" -format %h info:)
    magick "$W" \( -size $((w + 20))x24 xc:none -fill 'rgba(0,0,0,0.35)' \
        -draw "ellipse $(((w + 20) / 2)),12 $((w / 2 - 4)),5 0,360" -blur 0x3 \) \
        -geometry +$((x - 10))+$((by - 12)) -compose over -composite \
        "$f" -geometry +"$x"+$((by - h)) -compose over -composite "$W"
}
# the chairs: cushioned (cushions) or bare (bare), "" or -night or -snownight.
# Left chair's top-left corner at 1285,370, right at 1355,372 (where the old
# base had them); they can move per recipe.
cushions() { sprite "$C/chair-l$1.png" 1285 442; sprite "$C/chair-r$1.png" 1355 444; }
bare() { sprite "$C/bare-l$1.png" 1285 442; sprite "$C/bare-r$1.png" 1355 444; }
# the hot sun throws long shadows to the right
sun_shadows() {
    local f x by
    for f in "$C/chair-l.png:1285:442" "$C/chair-r.png:1355:444"; do
        IFS=: read -r f x by <<<"$f"
        magick "$W" \( "$f" -alpha extract -background black -alpha shape -channel A -evaluate multiply 0.3 +channel \
            -resize '100%x40%' -background none -shear 55x0 -blur 0x1 \) -gravity northwest \
            -geometry +$((x + 6))+$((by - 30)) -compose over -composite "$W"
    done
}
blown() { sprite "$C/cushion-a$1.png" 1540 492; sprite "$C/cushion-b$1.png" 1705 540; }
dogs_run() { sprite "$C/dogs-run.png" 1660 572; }
dogs_sit() { sprite "$C/dogs-sit.png" 1190 458; }
dogs_lie() { sprite "$C/dogs-lie.png" 1185 456; }

# trees by day or night
T_CALM=tree.png; T_WIND=tree-day-wind.png; T_BARE=tree-no-leaves.png
N_CALM="$C/tree-night.png"; N_WIND="$C/tree-day-wind-night.png"; N_BARE="$C/tree-no-leaves-night.png"

# skies
day_rain_sky() { sky '#7b8690' '#aab2b8' "$C/mask-day.png" 92,72; }
night_rain_sky() { sky '#0e141e' '#212a38' "$C/mask-night.png" 95,85; }
day_fog_sky() { sky '#c3c9ce' '#d9dde0' "$C/mask-day.png" 98,60; over "$C/fog-day-a.png"; }
night_fog_sky() { sky '#161c26' '#262e3b' "$C/mask-night.png" 95,80; over "$C/fog-night-a.png"; }
day_storm_sky() { sky '#3f4750' '#626a72' "$C/mask-day.png" 78,62; over "$C/storm-day.png"; }
night_storm_sky() { sky '#06080c' '#121821' "$C/mask-night.png" 90,80; over "$C/storm-night.png"; }

# ---------------------------------------------------------------- the variants

build() {
    case "$1" in
        day-clear) start day-base.png; cushions ""; calm_tree $T_CALM ;;
        day-clear.dogs) start day-base.png; cushions ""; dogs_run; calm_tree $T_CALM ;;
        day-clear-windy) start day-base.png; cushions ""; wind_tree $T_WIND ;;
        day-clear-windy.dogs) start day-base.png; cushions ""; dogs_run; wind_tree $T_WIND ;;
        day-clear-cold) start day-base.png; cushions ""; calm_tree $T_BARE ;;
        day-clear-hot) start day-hot.png; sun_shadows; cushions ""; dogs_sit; calm_tree $T_CALM ;;
        day-clear-hotter) start day-hot.png; sun_shadows; cushions ""; dogs_lie; calm_tree $T_CALM ;;
        day-clear-hottest) start day-hot.png; sun_shadows; cushions ""; calm_tree $T_CALM ;;
        night-clear) start night-base.png; cushions -night; calm_tree "$N_CALM" ;;
        night-clear-windy) start night-base.png; cushions -night; wind_tree "$N_WIND" ;;
        night-clear-cold) start night-base.png; cushions -night; calm_tree "$N_BARE" ;;

        day-cloudy) start day-base.png; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; calm_tree $T_CALM ;;
        day-cloudy.dogs) start day-base.png; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; dogs_run; calm_tree $T_CALM ;;
        day-cloudy-windy) start day-base.png; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; wind_tree $T_WIND ;;
        day-cloudy-windy.dogs) start day-base.png; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; dogs_run; wind_tree $T_WIND ;;
        day-cloudy-cold) start day-base.png; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; calm_tree $T_BARE ;;
        night-cloudy) start night-base.png; cushions -night; over "$C/clouds-night-sky.png"; calm_tree "$N_CALM" ;;
        night-cloudy-windy) start night-base.png; cushions -night; over "$C/clouds-night-sky.png"; wind_tree "$N_WIND" ;;
        night-cloudy-cold) start night-base.png; cushions -night; over "$C/clouds-night-sky.png"; calm_tree "$N_BARE" ;;

        day-rain) start day-base.png; cushions ""; day_rain_sky; calm_tree $T_CALM; over rain-day.png ;;
        day-rain-windy) start day-base.png; cushions ""; day_rain_sky; wind_tree $T_WIND; over rain-day.png ;;
        day-rain-cold) start day-base.png; cushions ""; day_rain_sky; calm_tree $T_BARE; over rain-day.png ;;
        night-rain) start night-base.png; cushions -night; night_rain_sky; calm_tree "$N_CALM"; over "$C/rain-night.png" ;;
        night-rain-windy) start night-base.png; cushions -night; night_rain_sky; wind_tree "$N_WIND"; over "$C/rain-night.png" ;;
        night-rain-cold) start night-base.png; cushions -night; night_rain_sky; calm_tree "$N_BARE"; over "$C/rain-night.png" ;;

        day-clear-gale) start day-base.png; bare ""; blown ""; wind_tree $T_WIND ;;
        night-clear-gale) start night-base.png; bare -night; blown -night; wind_tree "$N_WIND" ;;
        day-storm-gale) start day-base.png; bare ""; blown ""; day_storm_sky; wind_tree $T_WIND; over "$C/rain-heavy-day.png" ;;
        night-storm-gale) start night-base.png; bare -night; blown -night; night_storm_sky; wind_tree "$N_WIND"; over "$C/rain-heavy-night.png" ;;
        day-storm) start day-base.png; cushions ""; day_storm_sky; wind_tree $T_WIND; over "$C/rain-heavy-day.png" ;;
        night-storm) start night-base.png; cushions -night; night_storm_sky; wind_tree "$N_WIND"; over "$C/rain-heavy-night.png" ;;

        day-snow) start snow-day.png; cushions ""; sky '#c4cad0' '#dde1e4' "$C/mask-snow-day.png" 98,85; calm_tree $T_BARE; over snow.png ;;
        night-snow) start snow-night.png; cushions -snownight; sky '#121822' '#222a36' "$C/mask-snow-night.png" 100,90; calm_tree "$N_BARE"
            fade snow.png 0.9 "$C/snow-night.png"; over "$C/snow-night.png" ;;

        christmas) start snow-night.png; cushions -snownight; sky '#121822' '#222a36' "$C/mask-snow-night.png" 100,90
            over "$C/lights.png"; calm_tree "$N_BARE"; fade snow.png 0.9 "$C/snow-night.png"; over "$C/snow-night.png" ;;

        day-fog) start day-base.png; cushions ""; day_fog_sky; calm_tree $T_CALM; over "$C/fog-day-b.png" ;;
        day-fog-cold) start day-base.png; cushions ""; day_fog_sky; calm_tree $T_BARE; over "$C/fog-day-b.png" ;;
        night-fog) start night-base.png; cushions -night; night_fog_sky; calm_tree "$N_CALM"; over "$C/fog-night-b.png" ;;
        night-fog-cold) start night-base.png; cushions -night; night_fog_sky; calm_tree "$N_BARE"; over "$C/fog-night-b.png" ;;

        *) echo "unknown variant: $1" >&2; return 1 ;;
    esac
    cwebp -quiet -q 82 -m 6 "$W" -o "$OUT/$1.webp"
    magick "$W" -resize 25% -gravity northwest -font "$FONT" -pointsize 14 -fill white -undercolor '#000a' \
        -annotate +4+4 " $1 " "$C/thumb-$1.png"
}

ALL="day-clear day-clear.dogs day-clear-windy day-clear-windy.dogs day-clear-cold
day-clear-hot day-clear-hotter day-clear-hottest day-clear-gale
night-clear night-clear-windy night-clear-cold night-clear-gale
day-cloudy day-cloudy.dogs day-cloudy-windy day-cloudy-windy.dogs day-cloudy-cold
night-cloudy night-cloudy-windy night-cloudy-cold
day-rain day-rain-windy day-rain-cold night-rain night-rain-windy night-rain-cold
day-storm night-storm day-storm-gale night-storm-gale day-snow night-snow christmas day-fog day-fog-cold night-fog night-fog-cold"

prepare
LIST=${ONLY:-$ALL}
n=0
for v in $LIST; do build "$v"; n=$((n + 1)); echo "  $v"; done
# the picker's last resort is the plain clear day
[ -f "$OUT/day-clear.webp" ] && cp "$OUT/day-clear.webp" "$OUT/default.webp"

thumbs=(); for v in $ALL; do [ -f "$C/thumb-$v.png" ] && thumbs+=("$C/thumb-$v.png"); done
magick montage "${thumbs[@]}" -tile 4x -geometry +4+4 -background white "$ART/review.png"
rm -f "$C/work.png"
echo "Built $n into public/img/weather/. Review sheet: art/weather/review.png"
