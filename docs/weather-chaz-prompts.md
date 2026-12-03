# Chaz prompts for the layered weather picture

The art for `weather-layers.md`, one prompt at a time. The format that
works: paste the **context** (same every time), then **one current
instruction**, then the **checklist** (same every time, ticked as we go).
Attach the reference images the instruction names. Swap only the
instruction.

Save each result under the filename the instruction gives, in
`art/weather/`, and check it landed on the right name before committing
(an export once overwrote `clouds-rain.png`).

---

## Context (paste every time)

```
CONTEXT (same for every request in this series)

We're building a weather picture for a personal website, in layers. It's one
scene: the back of a small single-story house on a gentle hill, a green yard,
a white fence in front, a leafy tree at the left edge, bushes and trees
behind, sky above. It updates with the real weather and time of day.

Style: a storybook illustration. Hand-inked, bold black outlines, fine
hatching, flat saturated colors, cheerful and a little cartoony. Match the
attached day-base.png exactly in line weight, color and texture. It's
supposed to look like a storybook, not a photo, and not realistic.

Canvas: 2172 x 724 pixels, landscape, the exact framing of day-base.png.
Anything that belongs at a place in the scene must line up pixel for pixel
with day-base.png, as if it were drawn on a transparent sheet laid over it.

Unless the instruction says otherwise:
- Transparent background (PNG with alpha). Draw ONLY the thing asked for.
- Flat, even daylight. No cast shadows on the ground and no drop shadows;
  we add shadows ourselves.
- Don't add anything that wasn't asked for: no text, no signature, no
  border, no extra objects.
- Sprite sheets: each item whole, separated by clear empty space, none
  touching, no ground drawn under them.
- Mask requests: copy the picture exactly and paint only the named part
  solid magenta (#FF00FF), edge to edge, with no anti-aliasing into the
  neighbors. Change nothing else.
```

## Checklist (paste every time, after the instruction)

```
THE FULL LIST (for context; do only the CURRENT INSTRUCTION)
[ ] 1  high-clouds.png: thin high clouds
[ ] 2  flybys-sprites.png: blimp, small plane, birds
[ ] 3  fireworks-sprites.png: fireworks bursts
[ ] 4  mask-far.png: far scene masked
[ ] 5  far-scene-snow.png: far scene under snow
[ ] 6  yard.png: the yard alone, filled in
[ ] 7  yard-wet.png / yard-frost.png / yard-snow.png
[ ] 8  mask-house.png: house masked
[ ] 9  mask-windows.png: window glass masked
[ ] 10 interiors.png: the rooms behind the windows
[ ] 11 roof-snow.png: snow on the roof
[ ] 12 santa-sprites.png: Santa, sleigh, reindeer
[ ] 13 chimney-smoke-sprites.png
[ ] 14 mask-patio.png: patio and grill masked
[ ] 15 mask-front-bushes.png: front bushes masked
[ ] 16 front-bushes-snow.png
[ ] 17 yard-things-sprites.png: snowman, rake
[ ] 18 mask-front-fence.png: front fence masked
[ ] 19 front-fence-snow.png: snow on the fence tops
[ ] 20 tree-no-leaves-snow.png: snowy bare tree
[ ] 21 tree-spring.png: tree in blossom
[ ] 22 front-snow.png / front-puddles.png
[ ] 23 wisps-2.png: new wind wisps
[ ] 24 flying-leaves-sprites.png
[ ] 25 lightning-sprites.png
[ ] 26 glow-map.png: what gives off light at night
[x] 27 tree-spring-wind.png: the blossom tree in the wind
[ ] 28 trash-cans.png: the garbage and recycling carts at the curb
```

---

## Current instructions, in order

Paste one of these between the context and the checklist, starting with:

```
*** CURRENT INSTRUCTION ***
```

### 1. high-clouds.png

Attach: day-base.png, clouds-sun.png.

```
Draw a set of thin, high clouds: wispy cirrus streaks and a few thin,
stretched bands, high in the sky, across the top half of the canvas only.
Pale white, partly see-through, a light ink line on the brightest edges and
none on the thinnest parts. Much lighter and flatter than the puffy clouds
in clouds-sun.png. Leave the bottom half of the canvas empty. Transparent
background, 2172x724. Save as high-clouds.png.
```

### 2. flybys-sprites.png

Attach: day-base.png.

```
A sprite sheet of things that fly past, sized for the sky of day-base.png
(they're far away, so small: the blimp about 180 px long, the plane about
90 px, birds about 20 px each):
- a classic silver-grey blimp, side view, facing right, with a blank
  banner area on its side (no words)
- a small single-engine propeller plane, side view, facing right
- the same plane at night: dark silhouette with a red light on the left
  wingtip, a green on the right, and a white tail light
- a loose V of 7 birds, and a scatter of 5 single birds in different wing
  positions
Transparent background, each item separate. Save as flybys-sprites.png.
```

### 3. fireworks-sprites.png

Attach: day-base.png, night-base.png.

```
A sprite sheet of fireworks bursts for the night sky of night-base.png:
6 bursts, each about 160 to 240 px across. Red, gold, white, green, blue,
and one two-color. Mix the shapes: a round peony, a drooping willow, a ring,
a crackling sparkle. Storybook style: inked sparks and dots, not a photo.
Transparent background, each burst separate. Save as fireworks-sprites.png.
```

### 4. mask-far.png

Attach: day-base.png.

```
Mask request. Copy day-base.png exactly: same canvas, framing and
position. Paint solid magenta (#FF00FF) everything in the far background:
1. the trees and bushes behind the house, on both sides
2. the far fences: the white fence running along the left side of the
   yard, up the hill to the house, and the white fence running along the
   right side, from the house down to the right edge. Every post, rail and
   picket of both, and the gaps between the pickets too.
Do NOT paint the sky, the house, the bushes against the house, the patio,
the grill, the yard grass, the big front fence along the bottom, or the
tree. Save as mask-far.png.
```

### 5. far-scene-snow.png

Attach: day-base.png, snow-day.png.

```
Draw only the far background of day-base.png (the hills, the trees and
bushes behind the house, the far fence) under fresh snow, matching the
snow look of snow-day.png: snow on the tops of the trees and bushes, on the
fence rails and posts, and over the hills. Everywhere else transparent: no
sky, no house, no yard, no front fence, no tree. Lined up exactly with
day-base.png. Save as far-scene-snow.png.
```

### 6. yard.png

Attach: day-base.png.

```
Draw only the yard: the green grass of day-base.png, from the bottom of the
far scene down to the bottom of the canvas. Where the house, patio, bushes,
grill, chairs, tree and front fence stand, continue the grass as if they
weren't there (it'll be covered). Same grass texture and hatching as
day-base.png. Everything above the yard transparent. Save as yard.png.
```

### 7. yard-wet.png, yard-frost.png, yard-snow.png

Attach: day-base.png, yard.png (from step 6), snow-day.png.

```
Three versions of yard.png, the same shape and lined up exactly:
- yard-wet.png: after rain. Darker, deeper green, with a few small shiny
  puddle highlights.
- yard-frost.png: a cold morning. The grass pale, frosted, blue-white on
  the tips.
- yard-snow.png: covered in snow, like snow-day.png, a few grass tufts
  poking through near the edges.
Transparent outside the yard. Three files.
```

### 8. mask-house.png

Attach: day-base.png.

```
Mask request. Copy day-base.png exactly. Paint solid magenta (#FF00FF) the
house itself: walls, roof, chimney, windows, doors, wall lamps, trim. Do
NOT paint the bushes in front of the house, the patio or steps, the grill,
the chairs, the yard, or anything behind the house. Save as mask-house.png.
```

### 9. mask-windows.png

Attach: day-base.png.

```
Mask request. Copy day-base.png exactly. Paint solid magenta (#FF00FF) only
the glass of each window and the glass in the doors: the panes, inside the
frames and mullions. Keep the frames, mullions and everything else as is.
Save as mask-windows.png.
```

### 10. interiors.png

Attach: day-base.png, night-base.png, mask-windows.png.

```
Draw what you'd see inside the house through its windows and glass doors,
lined up exactly with the windows in day-base.png (the magenta areas in
mask-windows.png). Cozy and simple, in the storybook style:
- left window: a living room with a yellow table lamp and a bookshelf
- the glass doors: a kitchen counter and a hanging light
- right window: a desk with a computer monitor and a potted plant
Draw the rooms only, filling a little beyond each window's edges.
Transparent everywhere else. Daylight version. Save as interiors.png.
```

### 11. roof-snow.png

Attach: day-base.png, snow-day.png.

```
Draw only snow lying on the roof of the house in day-base.png: a soft,
rounded layer along the roof planes and the chimney top, with a slight
overhang at the eaves and a few icicles. Same look as the snow in
snow-day.png. Lined up exactly with the roof. Everything else transparent.
Save as roof-snow.png.
```

### 12. santa-sprites.png

Attach: day-base.png, night-base.png.

```
A sprite sheet for Christmas Eve, sized for the roof of day-base.png
(Santa about 50 px tall):
- Santa standing on a roof, waving, his sack over his shoulder
- Santa climbing into a chimney, only his top half showing
- the sleigh, parked, loaded with presents
- eight reindeer, standing in harness, as one group
- the same sleigh and reindeer flying across the sky, small, facing left
Classic red suit, round and jolly, storybook style. Transparent
background, each item separate. Save as santa-sprites.png.
```

### 13. chimney-smoke-sprites.png

Attach: day-base.png.

```
A sprite sheet of chimney smoke, for the chimney of day-base.png: 4 wisps,
each about 60 px wide and 120 to 180 px tall, rising and curling. One
straight up (no wind), two leaning right (light wind), one blown almost
flat (strong wind). Soft grey-white, light ink line, partly see-through.
Transparent background. Save as chimney-smoke-sprites.png.
```

### 14. mask-patio.png

Attach: day-base.png.

```
Mask request. Copy day-base.png exactly. Paint solid magenta (#FF00FF) the
patio: the steps and slab at the back door, and the grill. Do NOT paint the
house, the bushes, the chairs, or the yard. Save as mask-patio.png.
```

### 15. mask-front-bushes.png

Attach: day-base.png.

```
Mask request. Copy day-base.png exactly. Paint solid magenta (#FF00FF) the
bushes along the front of the house. Do NOT paint the house, the patio, the
far trees and bushes, or the yard. Save as mask-front-bushes.png.
```

### 16. front-bushes-snow.png

Attach: day-base.png, snow-day.png.

```
Draw only the bushes along the front of the house in day-base.png, under
fresh snow, like snow-day.png. Lined up exactly. Everything else
transparent. Save as front-bushes-snow.png.
```

### 17. yard-things-sprites.png

Attach: day-base.png, seat-cushion-sprites.png.

```
A sprite sheet of things in the yard, sized like the chairs in
seat-cushion-sprites.png (a chair is about 72 px tall in the scene):
- a snowman, three balls, a stick-arm wave, a scarf and a hat (about 70 px)
- a leaf rake lying on the grass, and the same rake leaning upright
Flat daylight, no shadows. Transparent background, each item separate.
Save as yard-things-sprites.png.
```

### 18. mask-front-fence.png

Attach: day-base.png.

```
Mask request. Copy day-base.png exactly. Paint solid magenta (#FF00FF) the
front fence along the bottom of the picture: every post, rail and picket.
Do NOT paint the grass seen between the pickets, the tree, or anything
else. Save as mask-front-fence.png.
```

### 19. front-fence-snow.png

Attach: day-base.png, snow-day.png.

```
Draw only snow lying on the front fence of day-base.png: caps on each post,
a thin line along the top rail, little caps on the pickets. Like
snow-day.png. Lined up exactly. Everything else transparent. Save as
front-fence-snow.png.
```

### 20. tree-no-leaves-snow.png

Attach: tree-no-leaves.png, snow-day.png.

```
Redraw tree-no-leaves.png exactly (same size, shape, position) with fresh
snow along the tops of the branches and in the crook of the trunk, like
snow-day.png. Transparent background. Save as tree-no-leaves-snow.png.
```

### 21. tree-spring.png

Attach: tree.png, tree-fall.png.

```
Redraw tree.png exactly (same size, shape, branches, position) as a spring
tree: fresh light-green leaves mixed with white and pale-pink blossoms,
fuller than tree-fall.png, a few petals drifting near it. Transparent
background. Save as tree-spring.png.
```

### 22. front-snow.png, front-puddles.png

Attach: day-base.png, fallen-leaves-cropped.png, snow-day.png.

```
Draw ONLY a snow bank on the ground along the very bottom of the picture,
in front of the fence, laid out like fallen-leaves-cropped.png: a soft,
lumpy line of snow, about 40 to 90 px tall, across the full width, the
look of the snow in snow-day.png.
Do NOT draw the fence, or any part of it: no posts, rails, pickets or
outlines. The fence is a separate layer that goes on top of this one. Where
the fence stands, leave it transparent. If any fence shows up, it's wrong.
Transparent everywhere except the snow. 2172x724. Save as front-snow.png.
```

For front-puddles.png (done, kept): three or four rain puddles along the
bottom, reflecting a little sky, no fence.

### 23. wisps-2.png

Attach: wisps.png, whisps-reference.png.

```
Draw a new set of wind wisps, like whisps-reference.png: thin, curling
lines of moving air, smaller and less regular than wisps.png, in varied
lengths, some single curls and some double. White with a light ink line,
partly see-through. Spread loosely across the middle and lower sky and the
yard, leaving the house clear. Transparent background, 2172x724. Save as
wisps-2.png.
```

### 24. flying-leaves-sprites.png

Attach: tree-fall.png, fallen-leaves-sprite-rect.png.

```
A sprite sheet of single leaves blowing in the wind, matching the leaves in
tree-fall.png: 16 leaves, each about 14 to 24 px, orange, red, gold and
brown, tumbling at different angles (flat, edge-on, curled), some with a
small motion line behind them. Transparent background, each leaf separate.
Save as flying-leaves-sprites.png.
```

### 25. lightning-sprites.png

Attach: night-base.png, clouds-rain.png.

```
A sprite sheet of lightning for the storm sky: 4 bolts, each 200 to 400 px
tall, jagged and branching, bright white-yellow with a soft glow, inked in
the storybook style. One reaches down to the horizon, two stay in the
clouds, one is a short double fork. Transparent background, each bolt
separate. Save as lightning-sprites.png.
```

### 26. glow-map.png

Attach: day-base.png, night-base.png.

```
Draw only the light sources of the scene at night, as they glow in
night-base.png, on a black background, lined up exactly with day-base.png:
- the window glass and door glass, warm yellow
- the two wall lamps by the doors, bright warm yellow with a small halo
- the warm light those spill onto the patio and the grass in front of the
  house, soft, fading outward
Everything that doesn't give off light stays pure black. Save as
glow-map.png.
```

### 27. tree-spring-wind.png

Attach: tree-day-wind.png, tree-spring.png.

```
Redraw tree-day-wind.png exactly (same size, same bent trunk and branches,
same position on the canvas) as a spring tree in the wind: the leaves and
blossoms of tree-spring.png (fresh light-green leaves mixed with white and
pale-pink blossoms), all swept the same way the leaves in tree-day-wind.png
are swept, and a stream of petals blowing off it in the same direction.
Same line weight and colors as tree-spring.png. Transparent background.
Save as tree-spring-wind.png.
```

### 28. trash-cans.png

Attach: day-base.png, fence.png (or a crop of the front fence from day-base.png).

```
Draw two wheeled curbside carts standing side by side, close together, as
they'd stand at the curb on trash day: a dark green trash cart and a blue
recycling cart, lids closed, wheels toward the viewer, seen from the front
and a little to the side, in the storybook style of day-base.png (bold ink
outlines, flat colors, fine hatching). They stand on the ground just in
front of the white front fence, very close to the viewer, so they're big:
about 150 px tall. Flat daylight, no shadow, nothing else drawn (no ground,
no fence). Transparent background. Save as trash-cans.png.
```
