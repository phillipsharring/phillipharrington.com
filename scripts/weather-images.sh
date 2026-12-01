#!/usr/bin/env bash
# Builds the weather variants in public/img/weather/ from the layers in
# art/weather/ (see docs/weather-variants.md for the list and what each word
# means in the picture). Each season has a folder (summer/, fall/, winter/);
# snow and christmas look the same in any season and sit in img/weather/.
#
#   make weather-images                                   # everything
#   make weather-images ONLY=fall                         # one season
#   make weather-images ONLY="fall/day-rain day-snow"     # just these
#
# Needs ImageMagick 7 (magick) and cwebp. Intermediate layers (masks, night
# trees, fog, clouds) are cached in art/weather/.cache and rebuilt when their
# sources change. Writes a labeled contact sheet per season to
# art/weather/review-<season>.png (shared pictures in review-shared.png).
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

# A crop can catch a stray speck of the next sprite on the sheet: drop any
# bit smaller than 40 px that isn't part of the thing.
despeck() { # file [smallest area to keep, 40]
    magick "$1" \( +clone -alpha extract -threshold 5% -define connected-components:area-threshold="${2:-40}" \
        -define connected-components:mean-color=true -connected-components 8 \) \
        \( -clone 0 -alpha extract \) -delete 0 -compose multiply -composite "$1.mask.png"
    magick "$1" "$1.mask.png" -alpha off -compose copy_opacity -composite "$1"; rm -f "$1.mask.png"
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
    # The window glass (from mask-windows), and the day sky without it: the
    # glass reflects the sky's blue, but the rooms are behind it now, and a
    # rainy sky shouldn't paint over them. (Multiplying again is harmless.)
    fresh "$C/glass.png" mask-windows.png || magick mask-windows.png -alpha off -fuzz 30% -fill white \
        -opaque '#FF00FF' -fuzz 0 -fill black +opaque white -colorspace gray "$C/glass.png"
    magick "$C/mask-day.png" \( "$C/glass.png" -morphology Dilate Disk:1 -negate \) -compose multiply -composite "$C/mask-day.png"
    fresh "$C/mask-snow-day.png" snow-day.png || mask_color snow-day.png '#4AB5FD' 13% "$C/mask-snow-day.png"
    fresh "$C/mask-night.png" night-base.png ||
        mask_fill night-base.png "$C/mask-night.png" 2150,10 20,10 1086,10 1600,200 500,200 30,380 2160,430 1500,300 700,300 300,330 1900,360 575,307 520,290
    fresh "$C/mask-snow-night.png" snow-night.png ||
        mask_fill snow-night.png "$C/mask-snow-night.png" 2150,10 20,10 1086,10 300,250 1900,300 1500,280 1600,150 500,150

    for t in tree tree-day-wind tree-spring $([ -f tree-spring-wind.png ] && echo tree-spring-wind) tree-no-leaves tree-no-leaves-snow tree-fall tree-fall-wind; do
        fresh "$C/$t-night.png" "$t.png" || nightify "$t.png" "$C/$t-night.png"
    done

    # Fallen leaves (fall, calm and dry). Strewn over the grass: the strewn
    # sheet, small and squashed to lie flat, tiled with mirrored copies and
    # kept to the grass below y 400 (so they show between the slats too).
    # Up front: fallen-leaves-cropped, full frame, along the bottom left.
    # Raked: the pile, small, in the yard. Night ones are darkened like the
    # grass around them; the front ones less, like the lit fence.
    if ! fresh "$C/leaves-raked-night.png" fallen-leaves-sprite-rect.png fallen-leaves-cropped.png \
        fallen-leaves-sprite-raked.png day-base.png night-base.png; then
        grass() { # base color out
            mask_color "$1" "$2" 14% "$3"
            magick "$3" -morphology Open Disk:2 \( -size $S xc:black -fill white -draw "rectangle 0,400 2172,724" \) \
                -compose multiply -composite "$3"
        }
        grass day-base.png 'srgb(119,186,51)' "$C/grass-day.png"
        grass night-base.png 'srgb(39,84,27)' "$C/grass-night.png"
        local t="$C/strewn-tile.png"
        magick fallen-leaves-sprite-rect.png -resize 30%x15% "$t"
        magick -size $S xc:none \
            "$t" -geometry +150+405 -composite \( "$t" -flop \) -geometry +650+410 -composite \
            "$t" -geometry +1150+405 -composite \( "$t" -flop \) -geometry +1650+410 -composite \
            \( "$t" -flop \) -geometry +0+530 -composite "$t" -geometry +500+535 -composite \
            \( "$t" -flop \) -geometry +1000+530 -composite "$t" -geometry +1500+535 -composite \
            \( "$t" -flop \) -geometry +250+640 -composite "$t" -geometry +900+645 -composite \
            \( "$t" -flop \) -geometry +1550+640 -composite "$C/strewn.png"
        local m
        for m in day night; do
            magick "$C/strewn.png" \( +clone -alpha extract "$C/grass-$m.png" -compose multiply -composite \) \
                -alpha off -compose copy_opacity -composite "$C/leaves-yard-$m.png"
        done
        cp fallen-leaves-cropped.png "$C/leaves-front.png"
        magick fallen-leaves-sprite-raked.png -trim +repage -resize 14% "$C/leaves-raked.png"
        leaf_tint() { # in out gain
            magick "$1" \( +clone -alpha off -fill "srgb($3)" -colorize 100 \) -compose multiply -composite "$1" \
                -compose copy_opacity -composite "$2"
        }
        leaf_tint "$C/leaves-yard-night.png" "$C/leaves-yard-night.png" 50%,45%,50%
        leaf_tint "$C/leaves-front.png" "$C/leaves-front-night.png" 70%,60%,58%
        leaf_tint "$C/leaves-raked.png" "$C/leaves-raked-night.png" 50%,45%,50%
        rm -f "$t" "$C/strewn.png"
    fi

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

    # dogs and cushioned chairs, cut from the sprite sheets (the dogs about
    # 10% up from where they started)
    if ! fresh "$C/dogs-run.png" dog-sprites.png seat-cushion-sprites.png "$ROOT/scripts/weather-images.sh"; then
        magick dog-sprites.png -crop 686x320+12+221 +repage -resize 15.4% "$C/dogs-run.png"
        magick dog-sprites.png -crop 616x346+774+190 +repage -resize 13.2% "$C/dogs-sit.png"
        magick dog-sprites.png -crop 732x211+1432+327 +repage -resize 12.1% "$C/dogs-lie.png"
        magick seat-cushion-sprites.png -crop 487x541+103+90 +repage -resize x72 "$C/chair-l.png"
        magick seat-cushion-sprites.png -crop 488x542+586+94 +repage -resize x72 "$C/chair-r.png"
        for f in dogs-run dogs-sit dogs-lie chair-l chair-r; do despeck "$C/$f.png"; done
    fi
    # Chairs are sprites (the bases have none): cushioned ones from the seat
    # cushion sheet, bare ones (for the gales) from chair-sprites, the same
    # height. Night ones are lit by the porch light, measured off the old night
    # chairs.
    if ! fresh "$C/bare-r-night.png" seat-cushion-sprites.png chair-sprites.png "$C/chair-l.png"; then
        magick chair-sprites.png -crop 297x357+1498+173 +repage -resize x72 "$C/bare-l.png"
        magick chair-sprites.png -crop 300x362+1783+172 +repage -resize x72 "$C/bare-r.png"
        despeck "$C/bare-l.png"; despeck "$C/bare-r.png"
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
    if ! fresh "$C/cushion-b-night.png" seat-cushion-sprites.png "$C/chair-l.png"; then
        magick seat-cushion-sprites.png -crop 473x292+1577+337 +repage -resize 13% -background none -rotate -24 "$C/cushion-a.png"
        magick seat-cushion-sprites.png -crop 436x291+1159+239 +repage -resize 13% -background none -rotate 17 "$C/cushion-b.png"
        despeck "$C/cushion-a.png"; despeck "$C/cushion-b.png"
        for k in a b; do
            magick "$C/cushion-$k.png" \( +clone -alpha off -fill 'srgb(32%,36%,48%)' -colorize 100 \) -compose multiply \
                -composite "$C/cushion-$k.png" -compose copy_opacity -composite "$C/cushion-$k-night.png"
        done
    fi

    # Hot days: the day base with the grass sun-bleached, yellower and
    # brighter (the gains measured off day-hot.png, whose baked-in shadows fall
    # the wrong way for a picture that looks north).
    if ! fresh "$C/day-hot.png" day-base.png "$C/grass-day.png"; then
        magick day-base.png -alpha off \( +clone -color-matrix '1.53 0 0  0 1.19 0  0 0 0.85' \) \
            \( "$C/grass-day.png" -blur 0x1 \) -compose over -composite "$C/day-hot.png"
    fi

    # The yard things, for the Lambda to lay on the pictures (things.mjs).
    mkdir -p "$OUT/things"
    local k t
    for k in l r; do
        cp "$C/chair-$k.png" "$OUT/things/chair-$k-day.png"
        for t in night snownight; do cp "$C/chair-$k-$t.png" "$OUT/things/chair-$k-$t.png"; done
        cp "$C/bare-$k.png" "$OUT/things/bare-$k-day.png"; cp "$C/bare-$k-night.png" "$OUT/things/bare-$k-night.png"
    done
    for k in a b; do
        cp "$C/cushion-$k.png" "$OUT/things/cushion-$k-day.png"; cp "$C/cushion-$k-night.png" "$OUT/things/cushion-$k-night.png"
    done
    for k in run sit lie; do cp "$C/dogs-$k.png" "$OUT/things/dogs-$k.png"; done

    # Chimney smoke: straight up (calm), leaning (a breeze), more (windy), flat
    # (a gale), a quarter size; night ones in the dark. And Christmas: Santa in
    # the chimney, the sleigh and the reindeer parked, and the whole team
    # flying, sized for the roof.
    if ! fresh "$OUT/things/smoke-3-night.png" chimney-smoke-sprites.png "$ROOT/scripts/weather-images.sh"; then
        local i=0 box
        for box in 246x562+163+68 366x503+563+107 481x409+999+201 633x208+1421+390; do
            magick chimney-smoke-sprites.png -crop "$box" +repage -resize 25% "$C/smoke-$i.png"; despeck "$C/smoke-$i.png"
            cp "$C/smoke-$i.png" "$OUT/things/smoke-$i-day.png"
            magick "$C/smoke-$i.png" \( +clone -alpha off -fill 'srgb(40%,44%,56%)' -colorize 100 \) -compose multiply \
                -composite "$C/smoke-$i.png" -compose copy_opacity -composite "$OUT/things/smoke-$i-night.png"
            i=$((i + 1))
        done
    fi
    # Lightning (four bolts, half size) and the leaves that blow around in a
    # fall wind (twenty, cut from their grid, night ones darker).
    if ! fresh "$OUT/things/bolt-3.png" lightning-sprites.png "$ROOT/scripts/weather-images.sh"; then
        local i=0 box
        for box in 391x710+70+14 733x320+588+33 399x484+1350+51 206x218+1865+170; do
            magick lightning-sprites.png -crop "$box" +repage -resize 50% "$OUT/things/bolt-$i.png"
            i=$((i + 1))
        done
    fi
    if ! fresh "$OUT/things/leaf-19-night.png" flying-leaves-sprites.png "$ROOT/scripts/weather-images.sh"; then
        local i=0 col row
        for row in 0 185 375 555; do
            for col in 110 530 950 1390 1810; do
                magick flying-leaves-sprites.png -crop "400x180+$col+$row" +repage -trim +repage -resize 22% \
                    "$OUT/things/leaf-$i-day.png"
                despeck "$OUT/things/leaf-$i-day.png"
                magick "$OUT/things/leaf-$i-day.png" \( +clone -alpha off -fill 'srgb(40%,40%,50%)' -colorize 100 \) \
                    -compose multiply -composite "$OUT/things/leaf-$i-day.png" -compose copy_opacity -composite \
                    "$OUT/things/leaf-$i-night.png"
                i=$((i + 1))
            done
        done
    fi
    # Fly-bys: the blimp, the plane (by day, and at night with its lights),
    # a V of birds, and five single birds, all facing right, full size (the
    # Lambda scales them: mostly small and far, a plane now and then close).
    if ! fresh "$OUT/things/bird-4.png" flybys-sprites.png "$ROOT/scripts/weather-images.sh"; then
        local i=0 box
        magick flybys-sprites.png -crop 224x112+378+173 +repage "$OUT/things/blimp.png"
        magick flybys-sprites.png -crop 147x78+1043+184 +repage "$OUT/things/plane-day.png"
        magick flybys-sprites.png -crop 148x77+1611+184 +repage "$OUT/things/plane-night.png"
        magick flybys-sprites.png -crop 385x105+325+443 +repage "$OUT/things/flock.png"
        for box in 51x42+1566+464 48x38+1432+477 46x40+1152+470 54x28+1289+475 50x30+1722+473; do
            magick flybys-sprites.png -crop "$box" +repage "$OUT/things/bird-$i.png"
            i=$((i + 1))
        done
        for f in blimp plane-day plane-night flock; do despeck "$OUT/things/$f.png"; done
    fi
    # Trash day: the carts at the curb, in front of the fence, bottom right,
    # once Chaz's are in (prompt 28).
    if [ -f trash-cans.png ] && ! fresh "$OUT/things/cans-night.png" trash-cans.png; then
        magick trash-cans.png -channel A -level 50%,100% +channel -trim +repage -resize x320 "$OUT/things/cans-day.png"
        despeck "$OUT/things/cans-day.png"
        magick "$OUT/things/cans-day.png" \( +clone -alpha off -fill 'srgb(40%,44%,56%)' -colorize 100 \) -compose multiply \
            -composite "$OUT/things/cans-day.png" -compose copy_opacity -composite "$OUT/things/cans-night.png"
    fi
    # Fireworks: six bursts, at full size (the Lambda scales them).
    if ! fresh "$OUT/things/firework-5.png" fireworks-sprites.png "$ROOT/scripts/weather-images.sh"; then
        local i=0 box
        for box in 335x318+22+197 335x335+380+189 326x323+735+198 350x327+1084+190 337x326+1453+192 334x324+1813+194; do
            magick fireworks-sprites.png -crop "$box" +repage -resize 60% "$OUT/things/firework-$i.png"
            i=$((i + 1))
        done
    fi
    if ! fresh "$OUT/things/santa-flying.png" santa-sprite.png "$ROOT/scripts/weather-images.sh"; then
        # Santa down the chimney: just Santa, cut off above his own (bigger)
        # chimney's rim at his gloves, sized for ours; he goes on top of it
        magick santa-sprite.png -crop 207x137+446+90 +repage -trim +repage -resize 44% "$OUT/things/santa-chimney.png"
        magick santa-sprite.png -crop 380x260+718+93 +repage -resize 22% "$OUT/things/santa-sleigh.png"
        magick santa-sprite.png -crop 898x257+1196+92 +repage -resize 22% "$OUT/things/santa-reindeer.png"
        magick santa-sprite.png -crop 918x173+577+455 +repage -resize 24% "$OUT/things/santa-flying.png"
        # it's always night when he's out: a little darker, a little blue
        for k in chimney sleigh reindeer flying; do
            despeck "$OUT/things/santa-$k.png"
            magick "$OUT/things/santa-$k.png" \( +clone -alpha off -fill 'srgb(70%,70%,82%)' -colorize 100 \) \
                -compose multiply -composite "$OUT/things/santa-$k.png" -compose copy_opacity -composite \
                "$OUT/things/santa-$k.png"
        done
    fi

    # The rooms behind the windows (Chaz's interiors sheet: three framed
    # windows, about three times too big). Each room is cut inside its frame,
    # fitted to cover its window's glass (boxes from mask-windows), and kept to
    # the glass, so the house's own frames and mullions stay in front. At
    # night the rooms are lit: warmer and brighter.
    if ! fresh "$C/interiors-night.png" interiors.png mask-windows.png; then
        room() { # crop box(w h x y)
            magick interiors.png -crop "$1" +repage -shave 16x16 -resize "${2}x${3}^" -gravity center \
                -extent "${2}x${3}" +gravity "$C/room.png"
            magick "$C/rooms.png" "$C/room.png" -geometry "+$4+$5" -compose over -composite PNG32:"$C/rooms.png"
        }
        magick -size $S xc:none PNG32:"$C/rooms.png"
        room 364x260+215+202 101 70 803 285   # living room, the left window
        room 366x374+894+202 103 94 1027 292  # kitchen, the glass doors
        room 422x262+1542+203 139 70 1235 285 # study, the right window
        magick "$C/rooms.png" \( +clone -alpha extract "$C/glass.png" -compose multiply -composite \
            -evaluate multiply 0.92 \) -alpha off -compose copy_opacity -composite PNG32:"$C/interiors-day.png"
        magick "$C/interiors-day.png" \( +clone -alpha off -fill 'rgb(255,210,140)' -colorize 100 \) \
            -compose multiply -composite -modulate 128,112 "$C/interiors-day.png" -compose copy_opacity \
            -composite PNG32:"$C/interiors-night.png"
        rm -f "$C/room.png" "$C/rooms.png"
    fi

    # Snow, in layers over the plain bases (so the windows, the rooms and the
    # chimney stay where they are): the far scene, the yard, the roof, the
    # bushes by the house, the front fence cut from its base and laid back on
    # top, snow on its rails, the bank in front. Night ones are the day ones
    # tinted blue-grey, measured off Chaz's snow-night; the porch light's
    # spill comes back on top of the snow (glow-night).
    if ! fresh "$C/front-snow-night.png" far-scene-snow.png yard-snow.png roof-snow.png front-bushes-snow.png \
        front-fence-snow.png front-snow.png mask-front-fence.png glow-map.png; then
        magick mask-front-fence.png -alpha off -fuzz 30% -fill white -opaque '#FF00FF' -fuzz 0 -fill black +opaque white \
            -colorspace gray "$C/fence-front-mask.png"
        magick day-base.png -alpha off "$C/fence-front-mask.png" -compose copy_opacity -composite PNG32:"$C/fence-front-day.png"
        magick night-base.png -alpha off "$C/fence-front-mask.png" -compose copy_opacity -composite PNG32:"$C/fence-front-night.png"
        # Chaz's snow for the fence tops is a little wider than the fence, and
        # unevenly: each stretch between posts is fitted to the fence (the snow
        # caps' x, measured, to the posts' x), and the pieces put back together.
        local caps=(0 311 609 951 1237 1514 2138 2172) posts=(0 342 633 964 1244 1507 2140 2172) i
        magick -size $S xc:none PNG32:"$C/front-fence-snow-fit.png"
        for i in 0 1 2 3 4 5 6; do
            magick "$C/front-fence-snow-fit.png" \( front-fence-snow.png -crop "$((caps[i + 1] - caps[i]))x724+${caps[i]}+0" +repage \
                -resize "$((posts[i + 1] - posts[i]))x724!" \) -geometry "+${posts[i]}+0" -compose over -composite \
                PNG32:"$C/front-fence-snow-fit.png"
        done
        # and the little caps on the pickets go: Chaz spaced the pickets
        # differently, so they'd sit between them
        despeck "$C/front-fence-snow-fit.png" 1000
        local k src
        for k in far-scene-snow yard-snow roof-snow front-bushes-snow front-fence-snow front-snow; do
            src="$k.png"; [ "$k" = front-fence-snow ] && src="$C/front-fence-snow-fit.png"
            cp "$src" "$C/$k-day.png"
            magick "$src" \( +clone -alpha off -fill 'srgb(56%,62%,74%)' -colorize 100 \) -compose multiply -composite \
                "$src" -compose copy_opacity -composite PNG32:"$C/$k-night.png"
        done
        magick glow-map.png -evaluate multiply 0.7 "$C/glow-night.png"
    fi

    # Wet grass and puddles (after rain), and thin high clouds (partly
    # cloudy): the Lambda adds these to a picture's steps when the weather
    # calls for them, so they're exported as parts here. Night ones tinted
    # like the night grass (measured: day grass x 0.33, 0.45, 0.53); the high
    # clouds kept to the sky, dim and blue-grey at night.
    if ! fresh "$C/high-clouds-night.png" yard-wet.png front-puddles.png yard-frost.png high-clouds.png "$C/mask-day.png" \
        "$C/mask-night.png"; then
        local k
        for k in yard-wet front-puddles yard-frost; do
            cp "$k.png" "$C/$k-day.png"
            magick "$k.png" \( +clone -alpha off -fill 'srgb(33%,45%,53%)' -colorize 100 \) -compose multiply -composite \
                "$k.png" -compose copy_opacity -composite PNG32:"$C/$k-night.png"
        done
        magick high-clouds.png \( +clone -alpha extract "$C/mask-day.png" -compose multiply -composite \) -alpha off \
            -compose copy_opacity -composite PNG32:"$C/high-clouds-day.png"
        magick high-clouds.png \( +clone -alpha off -fill 'srgb(30%,33%,42%)' -colorize 100 \) -compose multiply -composite \
            \( high-clouds.png -alpha extract "$C/mask-night.png" -compose multiply -composite -evaluate multiply 0.7 \) \
            -alpha off -compose copy_opacity -composite PNG32:"$C/high-clouds-night.png"
    fi
    local x
    for x in yard-frost-day yard-frost-night yard-wet-day yard-wet-night front-puddles-day front-puddles-night high-clouds-day high-clouds-night \
        fence-front-day fence-front-night glow-night; do
        part "$C/$x.png" >/dev/null
    done

    # Wind wisps for the windy pictures: as drawn by day, dimmer and cooler
    # at night.
    if ! fresh "$C/wisps-night.png" wisps-2.png; then
        magick wisps-2.png -channel A -evaluate multiply 0.65 +channel PNG32:"$C/wisps-day.png"
        magick wisps-2.png \( +clone -alpha off -fill 'srgb(55%,62%,78%)' -colorize 100 \) -compose multiply -composite \
            wisps-2.png -compose copy_opacity -composite -channel A -evaluate multiply 0.55 +channel PNG32:"$C/wisps-night.png"
    fi

    # The house's lights (Chaz's glow map: windows, porch lights and their
    # spill on the grass, on black), for the Lambda to turn on at dusk.
    fresh "$OUT/lights.webp" glow-map.png || cwebp -quiet -q 85 glow-map.png -o "$OUT/lights.webp"

    # The sky masks, for the Lambda's sunrise and sunset glow (white is sky).
    mkdir -p "$OUT/masks"
    for k in day night snow-day snow-night; do
        fresh "$OUT/masks/$k.png" "$C/mask-$k.png" ||
            magick "$C/mask-$k.png" -colorspace gray -depth 8 PNG8:"$OUT/masks/$k.png"
    done
}

# ---------------------------------------------------------------- the moon
# Eight phases cut from one full moon (moon.png), and the harvest moon
# (harvest.png, full only), in one strip the Lambda cuts from:
# public/img/weather/moon-strip.png, cells 0 to 7 by eighths of the month
# (0 new, 4 full), 8 the harvest moon. Each cell is MOON_CELL square: a MOON_PX
# moon in the middle with its glow. The shadow edge is tilted MOON_TILT degrees
# clockwise, for a storybook look; the dark side is faint earthshine.
MOON_PX=92; MOON_CELL=172; MOON_TILT=30
moon_strip() {
    # rebuilt only when the moon art or these settings change (not whenever
    # this script does: a rebuild changes its bytes, and the Lambda redraws)
    local params="$MOON_PX $MOON_CELL $MOON_TILT"
    if fresh "$OUT/moon-strip.png" moon.png harvest.png && [ "$(cat "$C/moon-strip.params" 2>/dev/null)" = "$params" ]; then
        return 0
    fi
    local N=520 R=260 t e src pp glow cells=()
    t=$(mktemp -d)
    magick moon.png -resize ${N}x${N}! "$t/moon.png"
    magick harvest.png -resize ${N}x${N}! "$t/harvest.png"
    for e in 0 1 2 3 4 5 6 7 8; do
        src="$t/moon.png"; pp=$e; glow='rgb(255,244,214)'
        if [ "$e" = 8 ]; then src="$t/harvest.png"; pp=4; glow='rgb(255,196,110)'; fi
        # lit past the shadow edge, x = cos(2 pi p) sqrt(1 - y^2) in the tilted
        # frame; waxing (p <= 1/2) lit on one side, waning on the other
        magick -size ${N}x${N} xc:black -fx "pp=$pp/8; tt=$MOON_TILT*pi/180; mx=(i-$R)/$R; my=(j-$R)/$R;
            xx=mx*cos(tt)+my*sin(tt); yy=-mx*sin(tt)+my*cos(tt); ss=sqrt(max(0,1-yy*yy)); cc=cos(2*pi*pp);
            (mx*mx+my*my<=1) && (pp<=0.5 ? xx>cc*ss : xx<-cc*ss) ? 1 : 0" -blur 0x2 "$t/lit.png"
        magick "$src" \( +clone -alpha off -fill 'srgb(12%,15%,28%)' -colorize 100 \) -compose multiply -composite \
            "$src" -compose copy_opacity -composite -channel A -evaluate multiply 0.8 +channel "$t/dark.png"
        magick "$src" \( +clone -alpha extract "$t/lit.png" -compose multiply -composite \) -alpha off \
            -compose copy_opacity -composite "$t/lit-part.png"
        magick "$t/dark.png" "$t/lit-part.png" -compose over -composite -resize ${MOON_PX}x${MOON_PX} "$t/m.png"
        # the glow comes off the lit part only
        magick "$t/lit-part.png" -resize ${MOON_PX}x${MOON_PX} -alpha extract -bordercolor black \
            -border $(((MOON_CELL - MOON_PX) / 2)) -blur 0x16 -level 0,70% \( +clone -fill "$glow" -colorize 100 \) \
            +swap -alpha off -compose copy_opacity -composite -channel A -evaluate multiply 0.4 +channel "$t/glow.png"
        magick "$t/glow.png" "$t/m.png" -gravity center -compose over -composite "$t/cell-$e.png"
        cells+=("$t/cell-$e.png")
    done
    magick "${cells[@]}" +append "$OUT/moon-strip.png"
    echo "$params" >"$C/moon-strip.params"
    magick "$OUT/moon-strip.png" -background '#0d1a3a' -alpha remove "$ART/review-moon.png"
    rm -rf "$t"
    echo "  moon-strip"
}

# ---------------------------------------------------------------- recipe steps
# Each picture is built in two layers: the under ("$W": everything behind the
# yard things) and the over ("$O", transparent: whatever falls in front of
# them: the tree, clouds, rain, fog, snow). The yard things (chairs, cushions,
# dogs) aren't drawn here. The Lambda lays them between the two, in spots it
# picks each day (cloud/weather/things.mjs). A recipe names them with thing;
# from then on, layers go to the over, and grades (modulate, sky) are
# recorded so the Lambda can grade the things to match.

# The scene: each picture's recipe is also recorded as steps (the manifest's
# "steps"), naming parts exported to img/weather/parts/, so the Lambda can
# draw the picture itself (cloud/weather/scene.mjs):
#   ["base", part]                       start the under from a base
#   ["sky", top, bottom, mask, [b, s]]   a gradient through a sky mask, then
#                                        the whole under modulated
#   ["modulate", [b, s]]                 the under modulated (HSL, percent)
#   ["over", part, "under"|"front"]      a full-frame layer over one of the two
#   ["sprite", part, x, y]               a sprite on the under, top-left at x, y
#   ["screen", part]                     a layer added as light, on the under
STEPS=()
step() { STEPS+=("$1"); }
part() { # file: export it as a part (once), echo its name
    local n; n=$(basename "$1" .png)
    case "$1" in "$C"/*) n="c-$n" ;; esac # the cache's own (snow-night is both)
    echo "$n	$1" >>"$C/parts.txt"; echo "$n"
}

W=""; O=""; SPLIT=""; THINGS=(); GRADE=()
start() {
    W="$C/work.png"; O="$C/work-over.png"; cp "$1" "$W"; magick -size $S xc:none -type TrueColorAlpha PNG32:"$O"
    SPLIT=""; THINGS=(); GRADE=(); STEPS=()
    step "[\"base\",\"$(part "$1")\"]"
    # which sky mask fits this base (the manifest's "sky")
    local sky
    case "$(basename "$1")" in
        night-base.png) sky=night ;;
        snow-day.png) sky=snow-day ;;
        snow-night.png) sky=snow-night ;;
        *) sky=day ;;
    esac
    THINGS+=("\"sky\":\"$sky\"")
    # the rooms behind the windows
    # (not on the snow bases: Chaz drew their windows a little elsewhere)
    case "$sky" in night) over "$C/interiors-night.png" ;; day) over "$C/interiors-day.png" ;; esac
}
target() { if [ -n "$SPLIT" ]; then echo "$O"; else echo "$W"; fi; }
graded() { [ -z "$SPLIT" ] || GRADE+=("$1"); }
sky() { # gradient-top gradient-bottom mask modulate
    magick "$W" \( -size $S gradient:"$1"-"$2" \) \( "$3" -blur 0x1 \) -composite -modulate "$4" "$W"
    graded "$4"
    local m; m=$(basename "$3" .png); m=${m#mask-}
    step "[\"sky\",\"$1\",\"$2\",\"$m\",[$4]]"
}
modulate() { magick "$W" -modulate "$1" "$W"; graded "$1"; step "[\"modulate\",[$1]]"; }
# (PNG32: an empty over would otherwise be saved grey, and stay grey)
over() {
    local t; t=$(target); magick "$t" "$1" -compose over -composite PNG32:"$t"
    step "[\"over\",\"$(part "$1")\",\"$([ -n "$SPLIT" ] && echo front || echo under)\"]"
}
# trees are placed once, full frame, as parts of their own
placed_tree() { # file resize geometry how
    local p; p="$C/$(basename "$1" .png)-$4.png"
    fresh "$p" "$1" || magick -size $S xc:none \( "$1" -resize "$2" \) -geometry "$3" -compose over -composite PNG32:"$p"
    over "$p"
}
calm_tree() { placed_tree "$1" 65% -10-101 calm; }
wind_tree() { placed_tree "$1" 72.7% +36-55 wind; }
sprite() { # file x bottom-y: on the under, its bottom edge at bottom-y (no shadow)
    local f=$1 x=$2 by=$3 h; h=$(magick "$f" -format %h info:)
    magick "$W" "$f" -geometry +"$x"+$((by - h)) -compose over -composite "$W"
    step "[\"sprite\",\"$(part "$f")\",$x,$((by - h))]"
}
thing() { SPLIT=1; THINGS+=("$1"); }
tint_of() { local t=${1#-}; echo "${t:-day}"; }
# the chairs, cushioned or bare (a gale), "" or -night or -snownight
cushions() { thing "\"chairs\":\"cushions\",\"tint\":\"$(tint_of "$1")\""; }
bare() { thing "\"chairs\":\"bare\",\"tint\":\"$(tint_of "$1")\""; }
# the loose cushions, blown down the hill
blown() { thing "\"blown\":\"$(tint_of "$1")\""; }
dogs_run() { thing '"dogs":"run"'; }
dogs_sit() { thing '"dogs":"sit"'; }
dogs_lie() { thing '"dogs":"lie"'; }

# The tree comes from the season: summer leafy, fall orange, and winter (and
# the shared snow and christmas pictures) bare. A bare tree doesn't blow.
# SEASON and NIGHT are set by build().
SEASON=""; NIGHT=""; SNOWY=""
tree() { # calm|wind
    local f how=$1
    case "$SEASON" in
        summer) if [ "$how" = wind ]; then f=tree-day-wind; else f=tree; fi ;;
        spring) # blossoms; the windy one once tree-spring-wind.png is in
            if [ "$how" = wind ] && [ -f tree-spring-wind.png ]; then f=tree-spring-wind; else f=tree-spring; how=calm; fi ;;
        fall) if [ "$how" = wind ]; then f=tree-fall-wind; else f=tree-fall; fi ;;
        *) f=tree-no-leaves; how=calm; [ -z "$SNOWY" ] || f=tree-no-leaves-snow ;;
    esac
    if [ -n "$NIGHT" ]; then f="$C/$f-night.png"; else f="$f.png"; fi
    if [ "$how" = wind ]; then wind_tree "$f"; else calm_tree "$f"; fi
}
# fallen leaves, fall only: strewn on the grass and against the front fence
leaves() {
    [ "$SEASON" = fall ] || return 0
    if [ -n "$NIGHT" ]; then over "$C/leaves-yard-night.png"; over "$C/leaves-front-night.png"
    else over "$C/leaves-yard-day.png"; over "$C/leaves-front.png"; fi
}
# raked into a pile; the ones out front are past the fence
raked() {
    local n=""; [ -z "$NIGHT" ] || n=-night
    over "$C/leaves-front$n.png"; sprite "$C/leaves-raked$n.png" 760 508
    THINGS+=('"pile":true') # so the Lambda keeps the chairs off it
}

# snow on everything: day or night
snow_layers() {
    local n=$1
    over "$C/far-scene-snow-$n.png"; over "$C/yard-snow-$n.png"; over "$C/roof-snow-$n.png"
    over "$C/front-bushes-snow-$n.png"; over "$C/fence-front-$n.png"; over "$C/front-fence-snow-$n.png"
    over "$C/front-snow-$n.png"
    [ "$n" = day ] || screen "$C/glow-night.png"
}
# a layer added as light (black adds nothing), on the under
screen() { magick "$W" "$1" -compose screen -composite "$W"; step "[\"screen\",\"$(part "$1")\"]"; }

# wind you can see
wisps() { if [ -n "$NIGHT" ]; then over "$C/wisps-night.png"; else over "$C/wisps-day.png"; fi; }

# skies
# a night sky with no stars painted in: the Lambda puts the real ones up (on
# clear nights, and dimmer behind the clouds on cloudy ones; the other night
# skies paint over the painted stars themselves)
night_clear_sky() { sky '#00285d' '#00409c' "$C/mask-night.png" 100,100; }
day_rain_sky() { sky '#7b8690' '#aab2b8' "$C/mask-day.png" 92,72; }
night_rain_sky() { sky '#0e141e' '#212a38' "$C/mask-night.png" 95,85; }
day_fog_sky() { sky '#c3c9ce' '#d9dde0' "$C/mask-day.png" 98,60; over "$C/fog-day-a.png"; }
night_fog_sky() { sky '#161c26' '#262e3b' "$C/mask-night.png" 95,80; over "$C/fog-night-a.png"; }
day_storm_sky() { sky '#3f4750' '#626a72' "$C/mask-day.png" 78,62; over "$C/storm-day.png"; }
night_storm_sky() { sky '#06080c' '#121821' "$C/mask-night.png" 90,80; over "$C/storm-night.png"; }

# ---------------------------------------------------------------- the variants

build() { # [season/]name
    local v=$1
    if [[ $v == */* ]]; then SEASON=${v%%/*}; v=${v#*/}; else SEASON=""; fi
    NIGHT=""; if [[ $v == night-* || $v == christmas ]]; then NIGHT=1; fi
    SNOWY=""; if [[ $v == *snow* || $v == christmas ]]; then SNOWY=1; fi
    case "$v" in
        day-clear) start day-base.png; leaves; cushions ""; tree calm ;;
        day-clear.dogs) start day-base.png; leaves; cushions ""; dogs_run; tree calm ;;
        day-clear.raked) start day-base.png; raked; cushions ""; tree calm ;;
        day-clear-windy) start day-base.png; cushions ""; tree wind; wisps ;;
        day-clear-windy.dogs) start day-base.png; cushions ""; dogs_run; tree wind; wisps ;;
        day-clear-hot) start "$C/day-hot.png"; cushions ""; dogs_sit; tree calm ;;
        day-clear-hotter) start "$C/day-hot.png"; cushions ""; dogs_lie; tree calm ;;
        day-clear-hottest) start "$C/day-hot.png"; cushions ""; tree calm ;;
        night-clear) start night-base.png; night_clear_sky; leaves; cushions -night; tree calm ;;
        night-clear-windy) start night-base.png; night_clear_sky; cushions -night; tree wind; wisps ;;

        day-cloudy) start day-base.png; leaves; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; tree calm ;;
        day-cloudy.dogs) start day-base.png; leaves; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; dogs_run; tree calm ;;
        day-cloudy.raked) start day-base.png; raked; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; tree calm ;;
        day-cloudy-windy) start day-base.png; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; tree wind; wisps ;;
        day-cloudy-windy.dogs) start day-base.png; cushions ""; modulate 100,88; over "$C/clouds-day-sky.png"; dogs_run; tree wind; wisps ;;
        night-cloudy) start night-base.png; night_clear_sky; leaves; cushions -night; over "$C/clouds-night-sky.png"; tree calm ;;
        night-cloudy-windy) start night-base.png; night_clear_sky; cushions -night; over "$C/clouds-night-sky.png"; tree wind; wisps ;;

        day-rain) start day-base.png; cushions ""; day_rain_sky; tree calm; over rain-day.png ;;
        day-rain-windy) start day-base.png; cushions ""; day_rain_sky; tree wind; over rain-day.png ;;
        night-rain) start night-base.png; cushions -night; night_rain_sky; tree calm; over "$C/rain-night.png" ;;
        night-rain-windy) start night-base.png; cushions -night; night_rain_sky; tree wind; over "$C/rain-night.png" ;;

        day-clear-gale) start day-base.png; bare ""; blown ""; tree wind; wisps ;;
        night-clear-gale) start night-base.png; night_clear_sky; bare -night; blown -night; tree wind; wisps ;;
        day-storm-gale) start day-base.png; bare ""; blown ""; day_storm_sky; tree wind; over "$C/rain-heavy-day.png" ;;
        night-storm-gale) start night-base.png; bare -night; blown -night; night_storm_sky; tree wind; over "$C/rain-heavy-night.png" ;;
        day-storm) start day-base.png; cushions ""; day_storm_sky; tree wind; over "$C/rain-heavy-day.png" ;;
        night-storm) start night-base.png; cushions -night; night_storm_sky; tree wind; over "$C/rain-heavy-night.png" ;;

        day-fog) start day-base.png; leaves; cushions ""; day_fog_sky; tree calm; over "$C/fog-day-b.png" ;;
        night-fog) start night-base.png; leaves; cushions -night; night_fog_sky; tree calm; over "$C/fog-night-b.png" ;;

        day-snow) start day-base.png; sky '#c4cad0' '#dde1e4' "$C/mask-day.png" 100,100; snow_layers day
            cushions ""; modulate 98,85; tree calm; over snow.png ;;
        night-snow) start night-base.png; sky '#121822' '#222a36' "$C/mask-night.png" 100,100; snow_layers night
            cushions -snownight; modulate 100,90; tree calm; fade snow.png 0.9 "$C/snow-night.png"; over "$C/snow-night.png" ;;
        christmas) start night-base.png; sky '#121822' '#222a36' "$C/mask-night.png" 100,100; snow_layers night
            cushions -snownight; modulate 100,90; over "$C/lights.png"; tree calm
            fade snow.png 0.9 "$C/snow-night.png"; over "$C/snow-night.png" ;;

        *) echo "unknown variant: $1" >&2; return 1 ;;
    esac
    mkdir -p "$(dirname "$OUT/$1")" "$(dirname "$OUT/over/$1")" "$C/manifest"
    cwebp -quiet -q 82 -m 6 "$W" -o "$OUT/$1.webp"
    cwebp -quiet -q 82 -alpha_q 90 -m 6 -exact "$O" -o "$OUT/over/$1.webp"
    local things grade="" g steps
    things=$(IFS=,; echo "${THINGS[*]}")
    steps=$(IFS=,; echo "${STEPS[*]}")
    for g in "${GRADE[@]+"${GRADE[@]}"}"; do grade+="${grade:+,}[${g}]"; done
    printf '{%s,"grade":[%s],"steps":[%s]}\n' "$things" "$grade" "$steps" >"$C/manifest/${1//\//--}.json"
    magick "$W" "$O" -compose over -composite -resize 25% -gravity northwest -font "$FONT" -pointsize 14 -fill white -undercolor '#000a' \
        -annotate +4+4 " $1 " "$C/thumb-${1//\//-}.png"
}

# Which pictures each season has. Winter has no windy ones (a bare tree
# doesn't blow; they fall back to the calm ones) and no dogs; only summer has
# the heat tiers; fall has the raked-leaves alternates.
SUMMER="day-clear day-clear.dogs day-clear-windy day-clear-windy.dogs day-clear-hot day-clear-hotter
day-clear-hottest day-clear-gale night-clear night-clear-windy night-clear-gale
day-cloudy day-cloudy.dogs day-cloudy-windy day-cloudy-windy.dogs night-cloudy night-cloudy-windy
day-rain day-rain-windy night-rain night-rain-windy day-storm night-storm day-storm-gale night-storm-gale
day-fog night-fog"
FALL="day-clear day-clear.dogs day-clear.raked day-clear-windy day-clear-windy.dogs day-clear-gale
night-clear night-clear-windy night-clear-gale
day-cloudy day-cloudy.dogs day-cloudy.raked day-cloudy-windy day-cloudy-windy.dogs night-cloudy night-cloudy-windy
day-rain day-rain-windy night-rain night-rain-windy day-storm night-storm day-storm-gale night-storm-gale
day-fog night-fog"
SPRING="day-clear day-clear.dogs day-clear-hot day-clear-hotter day-clear-hottest day-clear-gale night-clear night-clear-gale
day-clear-windy day-clear-windy.dogs night-clear-windy day-cloudy-windy day-cloudy-windy.dogs night-cloudy-windy
day-cloudy day-cloudy.dogs night-cloudy day-rain night-rain day-storm night-storm day-storm-gale night-storm-gale
day-fog night-fog"
WINTER="day-clear night-clear day-cloudy night-cloudy day-rain night-rain day-storm night-storm
day-clear-gale night-clear-gale day-storm-gale night-storm-gale day-fog night-fog"
SHARED="day-snow night-snow christmas"
in_season() { local v; for v in $2; do echo "$1/$v"; done; }
ALL="$(in_season spring "$SPRING") $(in_season summer "$SUMMER") $(in_season fall "$FALL") $(in_season winter "$WINTER") $SHARED"

prepare
moon_strip
# ONLY: names, or a whole season (spring, summer, fall, winter, shared)
LIST=""
for w in ${ONLY:-$ALL}; do
    case "$w" in
        spring) LIST+=" $(in_season spring "$SPRING")" ;;
        summer) LIST+=" $(in_season summer "$SUMMER")" ;;
        fall) LIST+=" $(in_season fall "$FALL")" ;;
        winter) LIST+=" $(in_season winter "$WINTER")" ;;
        shared) LIST+=" $SHARED" ;;
        *) LIST+=" $w" ;;
    esac
done
n=0
for v in $LIST; do build "$v"; n=$((n + 1)); echo "  $v"; done
# the picker's last resort is the plain clear summer day
if [ -f "$OUT/summer/day-clear.webp" ]; then
    cp "$OUT/summer/day-clear.webp" "$OUT/default.webp"; cp "$OUT/over/summer/day-clear.webp" "$OUT/over/default.webp"
    cp "$C/manifest/summer--day-clear.json" "$C/manifest/default.json"
fi
# the parts the steps name, for the Lambda (only the ones that changed)
mkdir -p "$OUT/parts"
if [ -f "$C/parts.txt" ]; then
    sort -u "$C/parts.txt" | while IFS='	' read -r n f; do
        fresh "$OUT/parts/$n.webp" "$f" || cwebp -quiet -q 85 -alpha_q 90 -m 6 -exact "$f" -o "$OUT/parts/$n.webp"
    done
fi
# what each picture has: its yard things, its grades and its steps, for the Lambda
{
    echo "{"; first=1
    for f in "$C"/manifest/*.json; do
        k=$(basename "$f" .json); k=${k//--//}
        [ -n "$first" ] || echo ","; first=""
        printf '  "%s": %s' "$k" "$(cat "$f")"
    done
    echo; echo "}"
} >"$OUT/manifest.json"

# a contact sheet per season, from every thumb there is (not just this run's)
sheet() { # name list
    local thumbs=() v
    for v in $2; do [ -f "$C/thumb-${v//\//-}.png" ] && thumbs+=("$C/thumb-${v//\//-}.png"); done
    [ ${#thumbs[@]} -gt 0 ] && magick montage "${thumbs[@]}" -tile 4x -geometry +4+4 -background white "$ART/review-$1.png"
    return 0
}
sheet spring "$(in_season spring "$SPRING")"
sheet summer "$(in_season summer "$SUMMER")"
sheet fall "$(in_season fall "$FALL")"
sheet winter "$(in_season winter "$WINTER")"
sheet shared "$SHARED"
rm -f "$C/work.png" "$C/work-over.png"
echo "Built $n into public/img/weather/. Review sheets: art/weather/review-*.png"
