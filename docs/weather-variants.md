# Weather image variants

The picker looks for the most specific name first and falls back step by step
(`day-rain-cold-windy`, then `day-rain-cold`, then `day-rain-windy`, then
`day-rain`, ...; see `candidates()` in `cloud/weather/app.mjs`), first in this
season's folder and then in `img/weather/` itself. So we don't need every
intersection, only the ones that look different. This is that list.

Checked means built from the current layers and in `public/img/weather/`.
Art is 2172×724. Build them with `make weather-images` (or
`make weather-images ONLY=fall`, or `ONLY="fall/day-rain day-snow"`); the
source layers live in `art/weather/`, which is never deployed. Each run writes
a contact sheet per season to `art/weather/review-<season>.png`.
`default.webp` is a copy of `summer/day-clear`.

## Seasons

The date decides the tree, not the weather (trees don't drop their leaves and
grow them back day to day):

| Season | From | Tree | Folder |
|---|---|---|---|
| summer (spring too, for now) | Mar 20 | `tree`, `tree-day-wind` | `summer/` |
| fall | Sep 22 | `tree-fall`, `tree-fall-wind`, leaves on the ground | `fall/` |
| winter | Dec 21 | `tree-no-leaves`, and it doesn't blow | `winter/` |

Snow and Christmas look the same in any season (the snow bases have the bare
tree), so they sit in `img/weather/` itself, with `default`.

## What each word means in a picture

| Condition | Picture |
|---|---|
| day / night | `day-base` / `night-base` (windows lit, porch light on the tree) |
| clear | sky as drawn |
| cloudy | day: puffy clouds; night: the same clouds, dimmed, over the stars |
| rain | grey sky, rain (brighter by day, 75% at night) |
| storm | darker sky, windy tree, heavy rain (rain doubled) |
| snow | `snow-day` / `snow-night` base, pale sky, bare tree, falling snow |
| fog | pale sky (dark by night), fog layer, a thin veil over the tree |
| cold (below 40°F) | nothing new to see yet; the dogs stay in |
| hot (above 85°F) | the day base with the grass sun-bleached (summer days only) |
| windy | windy tree (not in winter) |
| gale | windy tree, cushions blown down the hill (clear and storm only) |
| calm, mild | calm tree |

Night trees are made from the day trees: leaves and trunk darkened by the
amounts measured from Chaz's lit night tree, with porch light on the right
edge.

Fall leaves on the ground, on calm dry days only (clear, cloudy, fog): strewn
over the grass (`fallen-leaves-sprite-rect`, kept to the grass, so they show
between the slats too) and along the bottom in front of the fence
(`fallen-leaves-cropped`, full frame). Wind and rain take them away. The raked
alternate keeps the ones out front and rakes the yard into a pile
(`fallen-leaves-sprite-raked`). The horizontal strip and the two small piles
aren't used.

## The set

### summer (27)
- [x] `day-clear`, `day-clear.dogs`, `day-clear-windy`, `day-clear-windy.dogs`
- [x] `day-clear-hot`, `day-clear-hotter`, `day-clear-hottest`, `day-clear-gale`
- [x] `night-clear`, `night-clear-windy`, `night-clear-gale`
- [x] `day-cloudy`, `day-cloudy.dogs`, `day-cloudy-windy`, `day-cloudy-windy.dogs`
- [x] `night-cloudy`, `night-cloudy-windy`
- [x] `day-rain`, `day-rain-windy`, `night-rain`, `night-rain-windy`
- [x] `day-storm`, `night-storm`, `day-storm-gale`, `night-storm-gale`
- [x] `day-fog`, `night-fog`

### fall (26)
- [x] `day-clear`, `day-clear.dogs`, `day-clear.raked`, `day-clear-windy`, `day-clear-windy.dogs`, `day-clear-gale`
- [x] `night-clear`, `night-clear-windy`, `night-clear-gale`
- [x] `day-cloudy`, `day-cloudy.dogs`, `day-cloudy.raked`, `day-cloudy-windy`, `day-cloudy-windy.dogs`
- [x] `night-cloudy`, `night-cloudy-windy`
- [x] `day-rain`, `day-rain-windy`, `night-rain`, `night-rain-windy`
- [x] `day-storm`, `night-storm`, `day-storm-gale`, `night-storm-gale`
- [x] `day-fog`, `night-fog`

### winter (14)
- [x] `day-clear`, `night-clear`, `day-cloudy`, `night-cloudy`
- [x] `day-rain`, `night-rain`, `day-storm`, `night-storm`
- [x] `day-clear-gale`, `night-clear-gale`, `day-storm-gale`, `night-storm-gale`
- [x] `day-fog`, `night-fog`

### any season (3, plus `default`)
- [x] `day-snow`, `night-snow`
- [x] `christmas`

## Extras

Hot summer days: the dogs go inside as it gets hotter. The heat tiers fall
back to each other (hottest, then hotter, then hot).

- `day-clear-hot`, above 85°F: dogs sitting near the house
- `day-clear-hotter`, above 90°F: dogs lying down
- `day-clear-hottest`, above 95°F: no dogs (they're inside)

Alternates: a file named `<variant>.<something>.webp` is another picture for
that variant. The picker takes turns between them by the hour, so one stays up
for a whole hour. The dogs run in the yard on clear and cloudy days, summer
and fall, never at night, in rain, snow or fog, or in winter; and the picker
skips them under 40°F. Fall has the raked leaves too.

A gale (30 mph, or gusts of 40) blows the cushions off the chairs and down the
hill, in any season. It falls back to windy, and it sticks: once the cushions
are in the yard they stay there until the wind drops back to calm, so a storm
never flips between cushions and no cushions.

Christmas: on Christmas Eve and Christmas night, 6 pm to 6 am Smithfield time,
the picker shows `christmas` whatever the weather: the snowy night with lights
along the eaves.

## Layers: drawn by the Lambda

Each picture is built in two layers: the under (`<name>.webp`, everything
behind the yard things) and the over (`over/<name>.webp`, transparent: the
tree, clouds, rain, fog, snow). `manifest.json` says which yard things each
picture has and how it's graded. The Lambda draws the yard things between
the two layers (`cloud/weather/things.mjs`, `render.mjs`), in spots it picks:

- **Chairs:** once a day: both left of the steps, both right of the grill,
  one on each side, or out on the lawn, a random gap apart. Off the leaf pile.
- **Dogs:** once an hour: running on the lawn, or sitting and lying near the
  house on hot days.
- **Blown cushions:** once per gale, with a little tumble; they stay put for
  the whole gale. A soft shadow under them by day.
- **Sun shadows** on clear days, from the real sun: the picture looks about
  N+10°, so the sun is behind us at noon (shadows short, up the picture),
  the morning ones lean down and left, the afternoon ones right. Subtle.

Then it lays the moon in, and the over on top. It draws only when something
changed. `node cloud/weather/preview.mjs <variant> <iso time> <out>` draws
one locally. Sprites are in `img/weather/things/`.

## The moon

On clear nights (partly cloudy counts: no clouds are drawn), the Lambda lays
the moon on the picture, upper right. `moon.png` is the full moon;
`harvest.png` is the orange one, for a full moon in October. The build
script cuts eight phases from the full moon (the shadow edge tilted 30°, to
1 o'clock; the dark side faint earthshine; the glow off the lit part) into
`public/img/weather/moon-strip.png`, nine cells of 172 px: 0 new, 2 first
quarter, 4 full, 6 last quarter, 8 harvest. Review: `art/weather/review-moon.png`.
Change the tilt with `MOON_TILT` in the script.

The Lambda lays the moon in when it draws the picture. No moon on cloudy,
rain, storm, snow or fog nights, or on Christmas. (`img/weather/moon/` holds
moon pictures from before the Lambda drew the whole picture; unused now.)

## Covered by fallback (no file needed)

- `*-cold`: falls back to the plain picture (the dogs are skipped).
- `*-hot` at night or outside summer, and `*-hot-windy`: the plain or hot one.
- Winter `*-windy`: the calm picture (a bare tree doesn't blow).
- `*-snow-*`: `day-snow` / `night-snow`, any season.
- `*-storm-*`: storms already have the windy tree.

## Later (needs new art or a picker change)

- **Spring:** a `spring/` folder (blossoms?) and a date in `seasonOf()`.
- **Dawn and dusk.**
- **Wind wisps:** smaller and less uniform than `wisps.png`, closer to
  `whisps-reference.png`. Would go on every windy variant.
- **Lightning:** a bolt or flash for storm.
- **Chimney smoke:** for cold.
- **Santa on the roof:** Christmas Eve. SANTA! I KNOW HIM! (Yes, I know.)
- **Real stars:** the actual sky over Smithfield for the date and time
  (bright star catalog, RA/Dec to alt/az by sidereal time, J2000; precession
  is going a bit too far). The picture looks about N+10°, so it's the
  northern sky: Polaris about 35° up, the Dipper and Cassiopeia wheeling
  around it. Planets ride the ecliptic, in the south, so they'll rarely be
  in frame. The moon stays where it is: it's a storybook.
- **The whole thing as layers, drawn by the Lambda** (full list in
  `weather-layers.md`): one daylight drawing
  per layer; light (night, dusk, dawn) as a grade plus an emissive layer;
  shadows from each sprite's outline and the real sun angle; fog and rain
  between depth planes; a scene file; render on demand and cache by state,
  like the moon.
