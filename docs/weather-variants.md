# Weather image variants

The picker looks for the most specific name first and falls back step by step
(`day-rain-cold-windy`, then `day-rain-cold`, then `day-rain-windy`, then
`day-rain`, ...; see `candidates()` in `cloud/weather/app.mjs`). So we don't
need every intersection, only the ones that look different. This is that list:
27 images, all buildable from the layers in `art/weather/`.

Checked means built from the current layers and in `public/img/weather/`.
Art is 2172×724. Build them all with `make weather-images` (or
`make weather-images ONLY="day-rain night-fog"`); the source layers live in
`art/weather/`, which is never deployed. `default.webp` is a copy of
`day-clear`.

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
| cold (below 40°F) | bare tree |
| hot (above 85°F) | `day-hot` base (day only) |
| windy | windy tree |
| gale | windy tree, cushions blown down the hill (clear and storm only) |
| calm, mild | calm tree |

Night trees are made from the day trees: leaves and trunk darkened by the
amounts measured from Chaz's lit night tree, with porch light on the right
edge.

## The set

### clear
- [x] `day-clear`
- [x] `day-clear-windy`
- [x] `day-clear-hot`
- [x] `day-clear-cold`
- [x] `night-clear`
- [x] `night-clear-windy`
- [x] `night-clear-cold`

### cloudy
- [x] `day-cloudy`
- [x] `day-cloudy-windy`
- [x] `day-cloudy-cold`
- [x] `night-cloudy`
- [x] `night-cloudy-windy`
- [x] `night-cloudy-cold`

### rain
- [x] `day-rain`
- [x] `day-rain-windy`
- [x] `day-rain-cold`
- [x] `night-rain`
- [x] `night-rain-windy`
- [x] `night-rain-cold`

### storm
- [x] `day-storm`
- [x] `night-storm`

### snow
- [x] `day-snow`
- [x] `night-snow`

### fog
- [x] `day-fog`
- [x] `night-fog`
- [x] `day-fog-cold`
- [x] `night-fog-cold`

## Extras

Hot days get cushions on the chairs; the dogs go inside as it gets hotter.
The heat tiers fall back to each other (hottest, then hotter, then hot).

- [x] `day-clear-hotter`: above 90°F, cushions, dogs lying down
- [x] `day-clear-hottest`: above 95°F, cushions, no dogs (they're inside)
- (`day-clear-hot`, above 85°F: cushions, dogs sitting near the house)

Alternates: a file named `<variant>.<something>.webp` is another picture for
that variant. The picker takes turns between them by the hour, so one stays up
for a whole hour. Dogs run in the yard on clear and cloudy days, never at night
or in cold, rain, snow or fog:

- [x] `day-clear.dogs`
- [x] `day-clear-windy.dogs`
- [x] `day-cloudy.dogs`
- [x] `day-cloudy-windy.dogs`

A gale (30 mph, or gusts of 40) blows the cushions off the chairs and down the
hill. It falls back to windy, and it sticks: once the cushions are in the yard
they stay there until the wind drops back to calm, so a storm never flips
between cushions and no cushions.

- [x] `day-clear-gale`
- [x] `night-clear-gale`
- [x] `day-storm-gale`
- [x] `night-storm-gale`

Christmas: on Christmas Eve and Christmas night, 6 pm to 6 am Smithfield time,
the picker shows `christmas` whatever the weather: the snowy night with lights
along the eaves.

- [x] `christmas`

## Covered by fallback (no file needed)

- `*-hot` at night, and `*-hot-windy`: fall back to the plain or hot version.
- `*-cold-windy`: falls back to `*-cold` (the bare tree doesn't blow).
- `*-snow-cold`, `*-snow-windy`: fall back to `*-snow`.
- `*-storm-*`: storms already have the windy tree.

## Later (needs new art or a picker change)

- **Moon phases** at night.

- **Wind wisps:** smaller and less uniform than `wisps.png`, closer to
  `whisps-reference.png`. Would go on every windy variant.
- **Cushions:** on the chairs for hot, blown into the yard for windy.
- **Lightning:** a bolt or flash for storm.
- **Chimney smoke:** for cold.
- **Fall tree:** `tree-fall` and `tree-fall-wind` are ready, but nothing in the
  picker means "fall" yet. It would need a season check (October and November)
  in `app.mjs`.
