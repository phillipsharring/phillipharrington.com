# Weather picture as layers (someday)

Speculative. Nothing here is built. The picture today is 70 prebuilt
variants from `scripts/weather-images.sh` (see `weather-variants.md`). This
is the "if we were smart about it" version: one scene in layers, drawn by the
Lambda on demand and cached by state, the way the moon already is.

Ground rules:

- **It's a storybook.** The house, yard, tree and fence aren't the real ones,
  and that's fine.
- The picture looks about **N+10°** (from behind the house), so the sky is the
  northern sky.
- **The moon stays where it is**, stylized and static. The real moon is
  never up there; suspension of disbelief applies.

## Layers, back to front

Chaz = new art to draw; code = we can generate it.

| # | Layer | What's in it | Who |
|---|---|---|---|
| 1 | Sky | gradient pairs for day, night and overcast; a sunrise/sunset glow kept low near the horizon (Venus on it) | code |
| 2 | Stars | real stars from a catalog (Polaris about 35° up, the Dipper and Cassiopeia wheeling around it), a little twinkle; planets rarely in frame looking north | code |
| 3 | Moon and eclipse | `moon.png`, `harvest.png`, `eclipse.png` | have them |
| 4 | Far clouds | puffy clouds (have), a thin high-cloud set, the storm deck (have) | some Chaz |
| 5 | Fly-bys | blimp, a plane with a blinking light, fireworks, birds | Chaz |
| 6 | Near clouds | the same sheets, bigger and faster | reuse |
| 7 | Far scene | hills, back bushes, back fence, no house; a snow-covered version | Chaz (cut from bases) |
| 8 | Yard | grass alone; wet, snow-cover and frost versions; strewn leaves (have) | Chaz + code |
| 9 | Interiors | 2 or 3 rooms seen through the windows: the lamp, a TV glow, someone at a desk | Chaz (the fun one) |
| 10 | House | the house alone, windows see-through; roof snow; Santa and sleigh ("SANTA! I KNOW HIM!"); chimney smoke | Chaz |
| 11 | Patio | grill (sprite), steps | Chaz (cut) |
| 12 | Front bushes | bushes alone, a snowy version | Chaz (cut) |
| 13 | Yard things | chairs, cushions, dogs, leaf pile (have all); a snowman, a rake | mostly done |
| 14 | Front fence | needs a real cutout (`fence.png` is a crop of the day base, grass and all); a snow-capped version | Chaz (cut) |
| 15 | Tree | 5 trees (have); a snowy bare tree; spring blossoms | small Chaz |
| 16 | Front ground | leaves out front (have); a snow bank, puddles | small Chaz |
| 17 | Weather in the air | rain, snow (have); new wisps (after `whisps-reference.png`), flying leaves, lightning | some Chaz |

## Settings, not layers

Numbers the code works out, which several layers read:

- **Light:** the sun's height (from date and time) drives the day, dusk and
  night grade on every layer, plus one **emissive map** (windows, porch
  light, Christmas lights, and where their glow lands). That map is the one
  new piece of Chaz art here. Draw everything once in daylight; night, dusk
  and dawn come from the grade, as the night trees already do.
- **Shadows:** each sprite carries its outline and its ground point. A cast
  shadow comes from the outline, its length and slant from the sun's height
  and direction (`sun_shadows` already does this, with fixed numbers).
  Overcast: none. Grounded things get no blurred blob under them (that's
  what made them float); things in the air get a soft one by day.
- **Fog:** a density per depth: heavy behind the house, thin in front of the
  fence. Rain the same way: far rain behind the tree, near rain in front.
- **Wind:** one strength that picks the tree, slants the rain, flies the
  leaves and blows the cushions.
- **Snow:** a cover on several layers (roof, fence tops, ground), not its own
  base picture.

## Getting there without a rebuild

1. Cut the existing bases apart with **marker masks** (the script already uses
   magenta as its own internal marker for the sky and grass masks; asking
   Chaz to paint it is new and untested): one fixed prompt, "same picture, paint the [house / far bushes /
   patio / front fence] solid magenta, change nothing else." Only the
   bracket changes. The script cuts with the mask; Chaz never draws edges.
   Gaps behind cut-out pieces (the yard under the house) still need a fill.
2. Make the windows see-through (for interiors).
3. A scene file: each layer's file, position, anchor and when it shows.
   (First pass, 2026-12-01: the build records each picture's recipe as
   steps in `manifest.json`, and exports the parts. Masks: done.)
4. (Started 2026-12-01: the Lambda draws the backgrounds from the steps,
   `cloud/weather/scene.mjs`, with sunrise, sunset, the lights at dusk and
   Venus on top.) Move drawing into the Lambda (it already has sharp): render the first
   time a state shows up, keep it, reuse it. The 70 prebuilt files go away.

Prompting Chaz (all of them written out in `weather-chaz-prompts.md`): the format that works is repeated context, then
`*** current instruction ***`, then the repeated list of variations.
