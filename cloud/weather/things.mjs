// The yard things: where the chairs, the dogs and the blown cushions go, and
// the sun's shadows under them. Pure logic, no AWS, no sharp; render.mjs
// draws what this lays out.
//
// The prebuilt pictures come in two layers, the under (everything behind the
// yard things) and the over (the tree, clouds, rain, fog, snow, in front of
// them), and manifest.json says which things each picture has (see
// scripts/weather-images.sh). The spots are random within places that make
// sense, and they stick:
//   chairs   once a day, like somebody moved them: both left of the steps,
//            both right of the grill, one on each side, or out on the lawn
//   dogs     once an hour (running on the lawn; sitting or lying near the
//            house on hot days)
//   cushions once per gale: wherever they landed, they stay till it's over
// Coordinates are the 2172x724 picture's; y is a thing's bottom edge, where it
// meets the grass.

// Each thing's size, and the y it was drawn for (things farther down the hill
// are closer, so a little bigger).
export const SPRITES = {
    'chair-l': { w: 65, h: 72, at: 443 },
    'chair-r': { w: 65, h: 72, at: 443 },
    'bare-l': { w: 60, h: 72, at: 443 },
    'bare-r': { w: 60, h: 72, at: 443 },
    'cushion-a': { w: 73, h: 62, at: 492 },
    'cushion-b': { w: 67, h: 56, at: 540 },
    'dogs-run': { w: 106, h: 49, at: 572 },
    'dogs-sit': { w: 81, h: 46, at: 458 },
    'dogs-lie': { w: 89, h: 26, at: 456 },
};
const DEPTH = 0.003; // growth per pixel down the hill
export function scaleAt(name, y) {
    return (1 + (y - 443) * DEPTH) / (1 + (SPRITES[name].at - 443) * DEPTH);
}

// The top of the front fence, roughly: nothing in the yard may come down past it.
export const fenceTop = (x) => 535 + 0.03 * x;

// Places that make sense (x is the left edge range for a pair or a single).
export const CHAIR_ZONES = {
    left: { x: [640, 905], y: [440, 452] }, // left of the steps, in front of the bushes
    right: { x: [1225, 1430], y: [442, 452] }, // right of the grill
    lawn: { x: [700, 1350], y: [470, 505] }, // out on the grass
};
const DOGS_RUN = { x: [520, 1640], y: [486, 999] };
const DOGS_NEAR = { x: [660, 1430], y: [452, 470] };
const BLOWN = { a: { x: [1380, 1600], y: [478, 520] }, b: { x: [1560, 1760], y: [520, 999] } };

// ---------------------------------------------------------------- randomness

// FNV-1a: text -> 32-bit seed
export function seedOf(text) {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return h;
}
// mulberry32: a small seeded generator, [0, 1)
export function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const between = (r, [a, b]) => a + r() * (b - a);

// "2026-12-01" and "2026-12-01 14" in Smithfield
export function dayKey(now) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
}
export function hourKey(now) {
    const h = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(now);
    return `${dayKey(now)} ${h}`;
}

// ---------------------------------------------------------------- the sun

// Smithfield, NC (the town; close enough for the sun)
export const LAT = 35.51;
export const LON = -78.34;
// Where the sun is: altitude above the horizon and azimuth clockwise from
// north, in degrees. The usual low-precision formula, good to a degree or so.
export function sunPosition(now, lat = LAT, lon = LON) {
    const rad = Math.PI / 180;
    const d = now / 86400000 + 2440587.5 - 2451545.0;
    const g = (357.529 + 0.98560028 * d) * rad;
    const q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
    return skyPosition(L, now, lat, lon);
}

// Ecliptic longitude (radians, latitude taken as 0) -> altitude and azimuth.
function skyPosition(L, now, lat = LAT, lon = LON) {
    const rad = Math.PI / 180;
    const d = now / 86400000 + 2440587.5 - 2451545.0;
    const e = (23.439 - 0.00000036 * d) * rad;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
    const ha = (gmst * 15 + lon) * rad - ra;
    const phi = lat * rad;
    const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
    const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha));
    return { alt: alt / rad, az: ((az / rad) % 360 + 360) % 360 };
}

// The picture looks north, a little east (the back of the house faces the
// viewer). A shadow falls away from the sun: at noon straight up the
// picture (away from us), in the morning down and to the left, in the
// afternoon to the right. The ground is seen at a slant, so going away is
// squashed (FORESHORTEN). Returns the shadow's reach per pixel of a thing's
// height, rounded so it changes every half hour or so, or null when the sun is
// too low to bother.
export const VIEW_AZ = 10;
export const FORESHORTEN = 0.35;
export const MAX_LENGTH = 2.2; // the longest shadow, in heights
export function shadowVector(sun) {
    if (!sun || sun.alt < 5) return null;
    const rad = Math.PI / 180;
    const length = Math.min(1 / Math.tan(sun.alt * rad), MAX_LENGTH);
    const rel = (sun.az + 180 - VIEW_AZ) * rad;
    const round = (v) => Math.round(v * 20) / 20 || 0;
    return { dx: round(Math.sin(rel) * length), dy: round(-Math.cos(rel) * length * FORESHORTEN) };
}

// ---------------------------------------------------------------- the layout

function place(name, file, x, y) {
    const scale = Math.round(scaleAt(name, y) * 100) / 100;
    const { w, h } = SPRITES[name];
    return { file, x: Math.round(x), y: Math.round(y), w: Math.round(w * scale), h: Math.round(h * scale), scale };
}
const overlaps = (a, b, pad = 6) =>
    a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y - a.h < b.y + pad && b.y - b.h < a.y + pad;

// pile: the raked leaves are in the yard (x 760 to 1056); the chairs stay
// clear of it, on the right or at the far left.
function chairs(kind, tint, r, pile = false) {
    const base = kind === 'bare' ? 'bare' : 'chair';
    const l = `${base}-l`;
    const rt = `${base}-r`;
    const file = (n) => `${n}-${kind === 'bare' && tint === 'snownight' ? 'night' : tint}`;
    const pick = pile ? 0.3 + r() * 0.55 : r();
    const gap = between(r, [2, 34]);
    const pair = (zone) => {
        const width = SPRITES[l].w + SPRITES[rt].w + gap;
        const x = between(r, [zone.x[0], Math.max(zone.x[0], zone.x[1] - width + SPRITES[l].w)]);
        const y = between(r, zone.y);
        const a = place(l, file(l), x, y);
        const y2 = Math.min(zone.y[1], Math.max(zone.y[0], y + between(r, [-5, 5])));
        return [a, place(rt, file(rt), x + a.w + gap, y2)];
    };
    if (pick < 0.3) return pair(CHAIR_ZONES.left);
    if (pick < 0.6) return pair(CHAIR_ZONES.right);
    if (pick < 0.85) {
        const L = CHAIR_ZONES.left;
        const R = CHAIR_ZONES.right;
        return [
            place(l, file(l), between(r, [L.x[0], pile ? 690 : L.x[1] - 60]), between(r, L.y)),
            place(rt, file(rt), between(r, [R.x[0], R.x[1] - 60]), between(r, R.y)),
        ];
    }
    return pair(CHAIR_ZONES.lawn);
}

// A spot in a zone that clears the fence and the things already placed.
function spot(name, file, zone, r, taken) {
    let best = null;
    for (let i = 0; i < 40; i++) {
        const x = between(r, zone.x);
        const w = SPRITES[name].w;
        const yMax = Math.min(zone.y[1], fenceTop(x + w) - 8);
        const p = place(name, file, x, between(r, [zone.y[0], Math.max(zone.y[0], yMax)]));
        best ||= p;
        if (!taken.some((t) => overlaps(p, t))) return p;
    }
    return best;
}

// entry: the picture's line in manifest.json, e.g.
//   { chairs: 'cushions', tint: 'day', dogs: 'run', blown: 'day', grade: [[100, 88]] }
// at: { now, galeSince } (galeSince: when this gale started, for the cushions)
// Returns the things in drawing order, back to front (by their bottom edge).
export function layout(entry, { now, galeSince = null }) {
    if (!entry) return [];
    const things = [];
    if (entry.chairs) things.push(...chairs(entry.chairs, entry.tint || 'day', rng(seedOf(`chairs ${dayKey(now)}`)), entry.pile));
    if (entry.dogs) {
        const r = rng(seedOf(`dogs ${hourKey(now)}`));
        const name = `dogs-${entry.dogs}`;
        things.push(spot(name, name, entry.dogs === 'run' ? DOGS_RUN : DOGS_NEAR, r, things));
    }
    if (entry.blown) {
        const r = rng(seedOf(`gale ${galeSince || dayKey(now)}`));
        for (const k of ['a', 'b']) {
            const p = spot(`cushion-${k}`, `cushion-${k}-${entry.blown === 'day' ? 'day' : 'night'}`, BLOWN[k], r, things);
            things.push({ ...p, rotate: Math.round(between(r, [-15, 15])), airborne: true });
        }
    }
    return things.sort((a, b) => a.y - b.y);
}

// ---------------------------------------------------------------- sunrise and sunset

// The light at the ends of the day, from the sun's height, on clear skies (and
// half as much under clouds):
//   golden hour  the sun under 12° up, on the day picture: a warm glow low in
//                the sky on the sun's side, and the whole picture warmed
//   twilight     the sun up to 9° under the horizon, on the night picture: the
//                glow alone, fading as the sun sinks
// The picture looks north, so the sun sets off to the left (west) and rises
// off to the right (east). Rounded to twentieths, so the picture is redrawn
// every ten minutes or so while it's changing. null: plain daylight or night.
export function lightFor(time, sky, sun) {
    if (!sun || (sky !== 'clear' && sky !== 'cloudy')) return null;
    const k = sky === 'cloudy' ? 0.5 : 1;
    const side = sun.az > 190 ? 'left' : 'right';
    const round = (v) => Math.round(Math.min(1, Math.max(0, v)) * k * 20) / 20;
    if (time === 'day') {
        if (sun.alt >= 12) return null;
        const s = round((12 - sun.alt) / 12);
        return s ? { side, glow: s, warm: s, dusk: false } : null;
    }
    if (sun.alt < -9) return null;
    const s = round((sun.alt + 9) / 9);
    return s ? { side, glow: s, warm: 0, dusk: true } : null;
}

// ---------------------------------------------------------------- the lights

// The house's lights come on at dusk and go off after dawn, on the day
// pictures (the night ones have them drawn in): from nothing with the sun 4°
// up to full with it 2° down, whatever the weather. Tenths.
export function lampsFor(time, sun) {
    if (time !== 'day' || !sun) return 0;
    return Math.round(Math.min(1, Math.max(0, (4 - sun.alt) / 6)) * 10) / 10;
}

// ---------------------------------------------------------------- Venus

// Where Venus is: from circular orbits (good to a degree or two, plenty for a
// dot), its geocentric ecliptic longitude, then altitude and azimuth like the
// sun's. east: true when it's east of the sun (the evening star).
export function venusPosition(now) {
    const rad = Math.PI / 180;
    const T = (now / 86400000 + 2440587.5 - 2451545.0) / 36525;
    const lv = (181.979801 + 58517.815676 * T) * rad;
    const le = (100.464572 + 35999.372851 * T) * rad;
    const x = 0.72333 * Math.cos(lv) - Math.cos(le);
    const y = 0.72333 * Math.sin(lv) - Math.sin(le);
    const L = Math.atan2(y, x);
    const sunL = le + Math.PI;
    const elongation = ((((L - sunL) / rad) % 360) + 540) % 360 - 180;
    return { ...skyPosition(L, now), elongation, east: elongation > 0 };
}

// Venus in the picture, on clear evenings and mornings: when the sun is down
// (under 2° below) and Venus is up (over 3°). The real Venus is off to the
// west or east, out of frame (the picture looks north), so it's set in the
// sky on that side, in the open sky between the tree and the house (evening)
// or over the right-hand trees (morning), as high as it really is. null when
// it isn't out.
export function venusFor(time, sky, sun, venus) {
    if (sky !== 'clear' || !sun || !venus || sun.alt > -2 || venus.alt < 3) return null;
    const y = Math.round((330 - Math.min(venus.alt, 40) * 4) / 5) * 5;
    return { x: venus.east ? 560 : 1985, y };
}

// ---------------------------------------------------------------- smoke and Santa

// The chimney's top: smoke comes out at its middle.
export const CHIMNEY = { x: 1366, y: 99 };
// Each plume's size and where its base is (px from its left edge): straight
// up, leaning (a breeze), more (windy), flat (a gale).
const SMOKE = [
    { w: 62, h: 141, base: 30 },
    { w: 92, h: 126, base: 7 },
    { w: 120, h: 102, base: 4 },
    { w: 158, h: 52, base: 4 },
];

// Smoke from the chimney when it's cold or snowing. The wind leans it:
// straight up under 5 mph, then more with the wind, flat in a gale; it blows
// downwind (the wind's direction is where it comes from; the picture looks
// north, so a west wind blows it right, an east wind left).
export function smokeFor(conditions) {
    const { temp, sky, wind, windMph, windDir, time } = conditions;
    if (temp !== 'cold' && sky !== 'snow') return null;
    const lean = wind === 'gale' ? 3 : wind === 'windy' ? 2 : (windMph ?? 0) >= 5 ? 1 : 0;
    const s = SMOKE[lean];
    const flop = lean > 0 && windDir !== null && windDir !== undefined && windDir > 0 && windDir < 180;
    const x = flop ? CHIMNEY.x - (s.w - s.base) : CHIMNEY.x - s.base;
    return {
        file: `smoke-${lean}-${time === 'night' ? 'night' : 'day'}`,
        x, y: CHIMNEY.y + 4, w: s.w, h: s.h, scale: 1, flop, still: true,
    };
}

// Christmas: on Christmas Eve evening the sleigh flies across the sky, right
// to left, from 6 pm to midnight; from midnight to 6 am Santa's in the
// chimney with the sleigh and the reindeer parked on the roof. phase:
// 'flying' (with progress, 0 to 1) or 'parked'.
export function santaFor(phase, progress = 0) {
    if (phase === 'flying') {
        const x = Math.round(2172 - progress * (2172 + 220));
        const y = Math.round(78 + 18 * Math.sin(progress * Math.PI * 3));
        // nose up a little, climbing (they fly right to left)
        return [{ file: 'santa-flying', x, y, w: 220, h: 42, scale: 1, still: true, rotate: 4 }];
    }
    if (phase === 'parked') {
        return [
            // the team in front (they face left), the sleigh behind them
            { file: 'santa-reindeer', x: 850, y: 146, w: 198, h: 57, scale: 1, still: true },
            { file: 'santa-sleigh', x: 1052, y: 146, w: 84, h: 57, scale: 1, still: true },
            // just Santa, his gloves on our chimney's snowy top
            { file: 'santa-chimney', x: 1325, y: 114, w: 77, h: 51, scale: 1, still: true },
        ];
    }
    return [];
}

// ---------------------------------------------------------------- storms and wind

// "2026-12-01 14:3": changes every ten minutes, like the Lambda's runs.
export function tenMinuteKey(now) {
    const m = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', minute: 'numeric' }).format(now);
    return `${hourKey(now)}:${Math.floor(Number(m) / 10)}`;
}

// The bolts (half size), and where one may strike: over the house and to its
// right, clear of the tree, coming down out of the clouds.
const BOLTS = [
    { w: 196, h: 355 },
    { w: 367, h: 160 },
    { w: 200, h: 242 },
    { w: 103, h: 109 },
];

// Lightning in a storm: a bolt in about half the pictures, a new one every
// run, somewhere in the sky; it's drawn in front of the clouds and kept to
// the sky (behind the trees and the house), with a faint flash. null: none.
export function lightningFor(conditions, now) {
    if (conditions.sky !== 'storm') return null;
    const r = rng(seedOf(`bolt ${tenMinuteKey(now)}`));
    if (r() < 0.45) return null;
    const i = Math.floor(r() * BOLTS.length);
    const { w, h } = BOLTS[i];
    const x = Math.round(between(r, [620, 2120 - w]));
    const top = Math.round(between(r, [0, 40]));
    return { file: `bolt-${i}`, x, y: top + h, w, h, scale: 1, still: true, front: true, sky: true, flash: true };
}

// Leaves blowing past in a fall wind: six when it's windy, eleven in a gale,
// somewhere new each hour, tumbling, carried downwind (the sprites trail
// their motion lines to the right, so they fly left; a west wind flips them).
// They're in front of everything.
export function flyingLeavesFor(conditions, season, now) {
    if (season !== 'fall' || (conditions.wind !== 'windy' && conditions.wind !== 'gale')) return [];
    if (conditions.sky === 'snow') return [];
    const r = rng(seedOf(`leaves ${hourKey(now)}`));
    const n = conditions.wind === 'gale' ? 11 : 6;
    const toRight = conditions.windDir !== null && conditions.windDir !== undefined && conditions.windDir >= 180;
    const tint = conditions.time === 'night' ? 'night' : 'day';
    const leaves = [];
    for (let k = 0; k < n; k++) {
        const i = Math.floor(r() * 20);
        const s = between(r, [0.75, 1.2]);
        leaves.push({
            file: `leaf-${i}-${tint}`,
            x: Math.round(between(r, [380, 2080])),
            y: Math.round(between(r, [60, 560])),
            w: Math.round(40 * s),
            h: Math.round(22 * s),
            scale: 1,
            still: true,
            front: true,
            flop: toRight,
            rotate: Math.round(between(r, [-35, 35])),
            fit: true,
        });
    }
    return leaves;
}

// ---------------------------------------------------------------- wet and high clouds

export const WET_FOR_HOURS = 3;

// Wet while it rains and for a few hours after: lastRain is when the last
// run saw rain (or a storm). Not under snow.
export function isWet(conditions, lastRain, now) {
    if (conditions.sky === 'snow') return false;
    if (conditions.sky === 'rain' || conditions.sky === 'storm') return true;
    return Boolean(lastRain) && (now - new Date(lastRain)) / 3600000 < WET_FOR_HOURS;
}

// A picture's steps with the weather's extras laid in right after its base
// (and its plain night sky, and the rooms): high clouds (partly cloudy), and
// when it's wet, the wet yard, the front fence back on top of it, the puddles,
// and at night the porch light's spill. Parts from scripts/weather-images.sh.
export function extraSteps(steps, { wet = false, highClouds = false, frost = false, night = false }) {
    if (!steps || (!wet && !highClouds && !frost)) return steps;
    const n = night ? 'night' : 'day';
    const extra = [];
    if (highClouds) extra.push(['over', `c-high-clouds-${n}`, 'under']);
    if (frost && !wet) {
        extra.push(['over', `c-yard-frost-${n}`, 'under'], ['over', `c-fence-front-${n}`, 'under']);
        if (night) extra.push(['screen', 'c-glow-night']);
    }
    if (wet) {
        extra.push(['over', `c-yard-wet-${n}`, 'under'], ['over', `c-fence-front-${n}`, 'under']);
        extra.push(['over', `c-front-puddles-${n}`, 'under']);
        if (night) extra.push(['screen', 'c-glow-night']);
    }
    let i = 0;
    while (
        i < steps.length &&
        (steps[i][0] === 'base' || steps[i][0] === 'sky' || (steps[i][0] === 'over' && steps[i][1].startsWith('c-interiors')))
    ) i++;
    return [...steps.slice(0, i), ...extra, ...steps.slice(i)];
}

// Frost on the grass: 34°F or colder, from midnight to 10 am, on a clear or
// cloudy morning (not wet, not snowing). hour: Smithfield's.
export const FROST_AT_F = 34;
export function isFrost(conditions, hour, wet) {
    if (wet || (conditions.sky !== 'clear' && conditions.sky !== 'cloudy')) return false;
    return conditions.tempF !== null && conditions.tempF !== undefined && conditions.tempF <= FROST_AT_F && hour < 10;
}

// ---------------------------------------------------------------- fireworks

// Fireworks on the Fourth of July (9 pm to midnight) and New Year's Eve
// (11 pm to 1 am), on clear or cloudy nights: three to five bursts, new ones
// every run, over the trees and the house, some near, some far. In the sky,
// behind the clouds, added as light. when: from fireworksNight().
export function fireworksFor(conditions, when, now) {
    if (!when || conditions.time !== 'night') return [];
    if (conditions.sky !== 'clear' && conditions.sky !== 'cloudy') return [];
    const r = rng(seedOf(`fireworks ${tenMinuteKey(now)}`));
    const n = 3 + Math.floor(r() * 3);
    const out = [];
    for (let k = 0; k < n; k++) {
        const size = Math.round(between(r, [100, 210]));
        let cx;
        let cy;
        // high in the open sky, and off the moon (upper right)
        do {
            cx = between(r, [480, 2090]);
            cy = between(r, [35, 185]);
        } while (cx > 1700 && cx < 2050 && cy < 230 && r() < 0.95);
        out.push({
            file: `firework-${Math.floor(r() * 6)}`,
            x: Math.round(cx - size / 2), y: Math.round(cy + size / 2), w: size, h: size,
            scale: 1, still: true, sky: true, fit: true, blend: 'screen',
        });
    }
    return out;
}

// ---------------------------------------------------------------- fly-bys

// Things in the sky now and then, on clear and cloudy days (not in a gale):
// the blimp (about one hour in a dozen, drifting across over its hour), a
// plane, a V of birds, a bird or two; at night, now and then, a plane with
// its lights. Never right over the house: in the open sky between the tree
// and the house (over the wing is fine), or off to the upper right, and not
// up against the top. Mostly far off and small; now and then a plane close
// by, low and big (the airport's down the block). New ones every run. In
// the sky, behind the clouds.
const FLY = {
    blimp: { w: 224, h: 112, far: 0.5 },
    'plane-day': { w: 147, h: 78, far: 0.4, near: 1.15 },
    'plane-night': { w: 148, h: 77, far: 0.4 },
    flock: { w: 385, h: 105, far: 0.42 },
    bird: { w: 50, h: 36, far: 0.8 }, // the little birds a bit closer: they're cute
};
// the open sky, left of the house and right of it (x ranges); TOP: the
// highest a thing's top may go; LOW: the lowest its bottom may go
export const SKY_ZONES = { left: [470, 830], right: [1480, 2090] };
const TOP = 40;
const LOW = 240;
export function flybysFor(conditions, now) {
    if (conditions.sky !== 'clear' && conditions.sky !== 'cloudy') return [];
    if (conditions.wind === 'gale') return [];
    const out = [];
    const size = (kind, scale) => ({ w: Math.round(FLY[kind].w * scale), h: Math.round(FLY[kind].h * scale) });
    // a spot in one of the zones for a thing this size (left of its zone's
    // edge, its top under TOP, its bottom above LOW), or in the zone given
    const spot = (r, { w, h }, zone = r() < 0.45 ? 'left' : 'right') => {
        const [x0, x1] = SKY_ZONES[zone];
        return { x: between(r, [x0, Math.max(x0, x1 - w)]), y: between(r, [TOP + h, Math.max(TOP + h, LOW)]) };
    };
    const put = (file, { w, h }, { x, y }, flop = false) =>
        out.push({ file, x: Math.round(x), y: Math.round(y), w, h, scale: 1, still: true, sky: true, fit: true, flop });
    const r = rng(seedOf(`fly ${tenMinuteKey(now)}`));
    if (conditions.time === 'night') {
        // left of the house: the moon's up on the right
        const s = size('plane-night', FLY['plane-night'].far);
        if (r() < 0.12) put('plane-night', s, spot(r, s, 'left'), r() < 0.5);
        return out;
    }
    // the blimp: chosen by the hour, drifting left to right across its zone
    const h = rng(seedOf(`blimp ${hourKey(now)}`));
    if (h() < 0.08) {
        const s = size('blimp', FLY.blimp.far);
        const zone = h() < 0.4 ? 'left' : 'right';
        const [x0, x1] = SKY_ZONES[zone];
        const minute = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', minute: 'numeric' }).format(now));
        put('blimp', s, { x: x0 + (minute / 60) * (x1 - s.w - x0), y: between(h, [TOP + s.h + 10, LOW - 30]) });
    }
    if (r() < 0.12) {
        // now and then one close by, coming in low and big
        const near = r() < 0.2;
        const s = size('plane-day', near ? FLY['plane-day'].near : FLY['plane-day'].far);
        put('plane-day', s, spot(r, s), r() < 0.5);
    }
    if (r() < 0.15) {
        const s = size('flock', FLY.flock.far);
        put('flock', s, spot(r, s), r() < 0.5);
    }
    if (r() < 0.25) {
        const s = size('bird', FLY.bird.far);
        const n = 1 + Math.floor(r() * 3);
        const zone = r() < 0.45 ? 'left' : 'right';
        const at = spot(r, { w: s.w * n * 2, h: s.h + 12 }, zone);
        const flop = r() < 0.5;
        for (let k = 0; k < n; k++) {
            put(`bird-${Math.floor(r() * 5)}`, s, { x: at.x + k * between(r, [s.w * 1.2, s.w * 2]), y: at.y + between(r, [-6, 6]) }, flop);
        }
    }
    return out;
}

// ---------------------------------------------------------------- the front corner

// The bottom right, in front of the fence, closest to us: the trash carts
// at the curb on Friday mornings, 7 to 10 (things/cans-*.png, once they're
// drawn; until then the renderer skips them). More can go here: a package,
// a snowman.
// (the carts stand close, so big, with their bottoms off the picture: about
// the top two-thirds show), leaning a little, comic-book style
export const FRONT_CORNER = { x: 1790, y: 800 };
export function frontCornerFor(conditions, local) {
    const out = [];
    if (local.weekday === 5 && local.hour >= 7 && local.hour < 10) {
        const tint = conditions.time === 'night' ? 'night' : 'day';
        out.push({ file: `cans-${tint}`, x: FRONT_CORNER.x, y: FRONT_CORNER.y, w: 320, h: 248, scale: 1, fit: true, rotate: 6, front: true });
    }
    return out;
}
