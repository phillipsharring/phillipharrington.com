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
| spring | Mar 20 | `tree-spring` (blossoms), `tree-spring-wind` | `spring/` |
| summer | Jun 21 | `tree`, `tree-day-wind` | `summer/` |
| fall | Sep 22 | `tree-fall`, `tree-fall-wind`, leaves on the ground | `fall/` |
| winter | Dec 21 | `tree-no-leaves`, and it doesn't blow | `winter/` |

Snow and Christmas look the same in any season (the snow bases have the bare
tree), so they sit in `img/weather/` itself, with `default`.

## Snow, smoke and Santa

Snow pictures are built in layers over the plain day and night bases (so the
windows, the rooms and the chimney line up): `far-scene-snow`, `yard-snow`,
`roof-snow`, `front-bushes-snow`, the front fence cut from its base
(`mask-front-fence`) and laid back on top, `front-fence-snow`, `front-snow`,
and `tree-no-leaves-snow`. Night ones are tinted blue-grey (measured off
Chaz's old snow-night), with the porch light's spill screened back on top.
Chaz's `snow-day` and `snow-night` bases aren't used any more.

The Lambda adds:

- **Wet:** while it rains and for three hours after, the wet yard
  (`yard-wet`), the front fence back on top, and puddles out front
  (`front-puddles`); at night tinted like the night grass, with the porch
  light's spill back on top. Not under snow. `isWet()`, `extraSteps()`
  (they're added to the picture's steps, so no new pictures).
- **Frost** on the grass at 34°F or colder, from midnight to 10 am, on clear
  or cloudy mornings (not wet, not snowing): `yard-frost`, the fence back on
  top. `isFrost()`.
- **High clouds** when the station says partly cloudy (a few or scattered
  clouds, which count as clear): thin, high streaks (`high-clouds`), dim
  and blue-grey at night.
- **Wind you can see:** wisps (`wisps-2`) on the windy and gale pictures,
  clear or cloudy, dimmer at night (built in). In a fall wind, six leaves
  blow past (eleven in a gale), somewhere new each hour, downwind
  (`flyingLeavesFor()`).
- **Lightning** in storms: a bolt in about half the runs, a new one each
  time, somewhere over the house or to its right, kept to the sky, with a
  faint flash (`lightningFor()`).
- **Fireworks** on the Fourth of July (9 pm to midnight) and New Year's Eve
  (11 pm to 1 am), clear or cloudy nights: three to five bursts, new ones
  every run, high in the sky (behind the clouds and the house, off the
  moon). `fireworksFor()`, `fireworksNight()`.
- **Fly-bys** on clear and cloudy days (not in a gale): the blimp about one
  hour in a dozen, drifting across its hour; a plane, a V of birds, a bird or
  two, now and then; at night, sometimes a plane with its lights. Never right
  over the house: in the open sky between the tree and the house (over the
  wing is fine) or off to the upper right, and not up against the top.
  Mostly far off and small; now and then a plane close by, low and big (the
  airport's down the block). In the sky, behind the clouds. `flybysFor()`,
  `SKY_ZONES`.
- **Chimney smoke** when it's cold (under 40°F) or snowing: straight up when
  it's calm, leaning in a breeze, more when windy, flat in a gale, blown
  downwind (the NWS wind direction; a west wind blows it right).
  `smokeFor()`.
- **Santa**, on Christmas Eve: the sleigh and the team fly across the sky,
  right to left, from 6 pm to midnight; from midnight to 6 am Santa's in the
  chimney (no smoke), the sleigh and the reindeer parked on the roof.
  Christmas night he's gone home. `santaFor()`, `christmasPhase()`.

## The rooms

Behind the windows (Chaz's `interiors`): the living room with its lamp on the
left, the kitchen through the glass doors, the study with the desk and the
plant on the right. Each room is cut inside its frame and fitted to its
window's glass (`mask-windows`); the house's frames stay in front. Lit and
warmer at night. The day sky mask leaves the glass out, so rain and fog skies
don't paint over the rooms.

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

### spring (25)
- [x] `day-clear`, `day-clear.dogs`, `day-clear-gale`, `night-clear`, `night-clear-gale`
- [x] `day-clear-hot`, `day-clear-hotter`, `day-clear-hottest` (late spring gets hot)
- [x] `day-clear-windy`, `day-clear-windy.dogs`, `night-clear-windy`, `day-cloudy-windy`,
  `day-cloudy-windy.dogs`, `night-cloudy-windy`
- [x] `day-cloudy`, `day-cloudy.dogs`, `night-cloudy`
- [x] `day-rain`, `night-rain`, `day-storm`, `night-storm`, `day-storm-gale`, `night-storm-gale`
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

- **Sunrise and sunset** on clear skies (half as much under clouds): golden
  hour (the sun under 12° up) warms the day picture and puts a glow low in
  the sky on the sun's side, left at sunset (west), right at sunrise
  (east); twilight (the sun up to 9° under) adds the glow to the night
  picture, fading as the sun sinks. Kept to the sky by the sky masks
  (`img/weather/masks/`). `lightFor()` in `things.mjs`.

- **The house's lights** come on at dusk on the day pictures (Chaz's
  `glow-map`, `img/weather/lights.webp`): from nothing with the sun 4° up to
  full at 2° down, whatever the weather (`lampsFor()`).
- **The real stars** on clear nights (`stars.mjs`): about 230 of the
  brighter stars, typed in, placed for the date and time (J2000; precession
  is going a bit too far), laid out Mercator-style: the horizon flat along
  the treeline, north in the middle, Polaris a third of the way down. The
  frame is so wide it takes in most of the horizon, out to the
  south-southwest and south-southeast at the edges. Polaris
  stays put; the Big Dipper and Cassiopeia wheel around it through the night
  and the year. Fewer in twilight. Clear-night backgrounds have no painted
  stars any more (`night_clear_sky`).
- **The planets:** Mars, Jupiter and Saturn, worked out from their orbits
  (`planetPositions()`), drawn bigger than the stars, in their colors, with a
  glow: red Mars, bright Jupiter, pale-gold Saturn. Where the real one is in
  open sky, there; otherwise (mostly: they ride the southern sky, high or
  behind us), like Venus, in the open sky on its side, east on the right,
  west on the left, as high as it really is. From the sun 4° down.
  `planetsFor()`. The colored stars have a touch of color (Arcturus,
  Aldebaran, Betelgeuse, Antares orange; Vega, Rigel, Sirius blue-white).
- **Venus** on clear evenings and mornings while it's up and the sun is down:
  the evening star on the left, between the tree and the house; the morning
  star on the right, over the trees; as high as it really is
  (`venusPosition()`, `venusFor()`). The real one is out of frame (we look
  north); it's a storybook.

Then it lays the moon in, and the over on top. The background itself is drawn from the
scene: as the build makes each picture it records the recipe as steps
(`"steps"` in `manifest.json`: base, sky, modulate, over, sprite) naming the
parts it used, exported to `img/weather/parts/`; the Lambda follows the steps
(`cloud/weather/scene.mjs`) and gets the same picture, within a couple of
levels in 255. If that fails, it uses the prebuilt layers, which stay. It draws only when something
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

## Later: where we left off (2026-12-01)

Live: the Lambda draws the yard things (chairs daily, dogs hourly, cushions
per gale), real sun shadows on clear days, and the moon. The rest is waiting.

**New art, in `art/weather/`, not wired up yet** (prompts in
`weather-chaz-prompts.md`, plan in `weather-layers.md`):

- Yard: `yard`,
  `yard-things-sprites` (snowman, rake).
- Masks: all six line up with `day-base.png` and are good (`mask-far`'s
  retry got the side fences; `mask-house`'s chimney filled in by hand).
  Chaz's other changes outside the magenta don't matter.

**Ideas:**

- **The whole thing drawn by the Lambda** (`weather-layers.md`): the Lambda
  draws the backgrounds from the recorded steps now (the 70 prebuilt stay,
  as the fallback). Next: write the scene by hand instead of recording it,
  cut the bases apart with the masks, the interiors through the windows,
  fog and rain between depth planes.

**Small tweaks:**

- Shadows: length and darkness are guesses (`MAX_LENGTH`, opacity 0.25 in
  `shadow.mjs`); tune after a few clear days live. Storm-day cushions still
  get the soft blob under them; maybe not without sun.
- Chairs land on the lawn about one day in seven; zones in `CHAIR_ZONES`.
- Hot, hotter and hottest share one bleached base; the hotter ones could
  bleach more.
- The moon phase uses an average month (up to about 15 hours late between
  drawings); the true lit fraction is about ten lines.
- `moon_strip` rebuilds whenever the build script changes, which changes its
  bytes; make it depend on the moon art only.
- Old pictures: `img/weather/moon/` (unused since the Lambda draws the moon;
  kept for now, along with the deploy rule and the IAM permission for it).
