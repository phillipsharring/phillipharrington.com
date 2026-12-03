// Draws a weather picture locally, from public/img/weather/, the way the
// Lambda would (not deployed; for looking at layouts and shadows).
//
//   node cloud/weather/preview.mjs <variant> <iso time> <out.png|webp> [galeSince]
//   node cloud/weather/preview.mjs fall/day-clear 2026-10-10T20:00:00Z /tmp/a.webp
//
// Day pictures with "clear" in the name get the sun's shadows for that time;
// night ones with "clear" get the moon.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { extraSteps, fireworksFor, flybysFor, frontCornerFor, flyingLeavesFor, lampsFor, layout, lightFor, lightningFor, santaFor, shadowVector, smokeFor, sunPosition, venusFor, venusPosition } from './things.mjs';
import { MOON, moonPhase, christmasPhase, fireworksNight, weekdayOf, localHour } from './app.mjs';
import { render } from './render.mjs';
import { planetsFor, starsFor } from './stars.mjs';
import { drawBackground } from './scene.mjs';

const [variant, iso, out, galeSince = null] = process.argv.slice(2);
if (!variant || !iso || !out) {
    console.error('usage: preview.mjs <variant> <iso time> <out> [galeSince]');
    process.exit(1);
}
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/img/weather');
const now = new Date(iso);
const manifest = JSON.parse(await readFile(`${dir}/manifest.json`, 'utf8'));
const entry = manifest[variant];
const name = variant.split('/').pop();
const day = name.startsWith('day-');
const clear = /-clear(\b|-|\.|$)/.test(name);
const sky = clear ? 'clear' : /-cloudy/.test(name) ? 'cloudy' : 'other';
const sun = sunPosition(now);
const light = variant === 'christmas' ? null : lightFor(day ? 'day' : 'night', sky, sun);
// smoke when it's snowing, or COLD=1; WIND=mph and WIND_DIR=degrees lean it
const wind = Number(process.env.WIND || 0);
const smoke = smokeFor({
    temp: process.env.COLD ? 'cold' : 'mild', sky: /snow|christmas/.test(name) ? 'snow' : sky,
    wind: wind >= 30 ? 'gale' : wind >= 20 ? 'windy' : 'calm', windMph: wind,
    windDir: process.env.WIND_DIR ? Number(process.env.WIND_DIR) : null, time: day ? 'day' : 'night',
});
const xmas = variant === 'christmas' ? christmasPhase(now) : null;
const season = variant.includes('/') ? variant.split('/')[0] : null;
const conditions = {
    sky: /storm/.test(name) ? 'storm' : sky, time: day ? 'day' : 'night',
    wind: /gale/.test(name) ? 'gale' : /windy/.test(name) ? 'windy' : 'calm',
    windDir: process.env.WIND_DIR ? Number(process.env.WIND_DIR) : null,
};
const things = [
    ...layout(entry, { now, galeSince }),
    ...[lightningFor(conditions, now)].filter(Boolean),
    ...fireworksFor(conditions, fireworksNight(now), now),
    ...(variant === 'christmas' ? [] : flybysFor(conditions, now)),
    ...frontCornerFor(conditions, { weekday: weekdayOf(now), hour: localHour(now) }),
    ...flyingLeavesFor(conditions, season, now),
    ...(smoke && xmas?.phase !== 'parked' ? [smoke] : []),
    ...(xmas ? santaFor(xmas.phase, xmas.progress) : []),
];
const cell = !day && clear ? moonPhase(now) : null;

// the background from the scene's steps (PREBUILT=1: the build's layers instead)
const bg =
    entry?.steps && !process.env.PREBUILT
        ? await drawBackground(extraSteps(entry.steps, {
              // wet when it's raining, or WET=1 (just rained); SOME_CLOUDS=1: partly cloudy
              wet: /rain|storm/.test(name) || Boolean(process.env.WET),
              highClouds: clear && Boolean(process.env.SOME_CLOUDS),
              frost: Boolean(process.env.FROST), // FROST=1: a frosty morning
              night: !day,
          }), {
              part: (n) => readFile(`${dir}/parts/${n}.webp`),
              mask: (n) => readFile(`${dir}/masks/${n}.png`),
          })
        : { under: await readFile(`${dir}/${variant}.webp`), over: await readFile(`${dir}/over/${variant}.webp`).catch(() => null) };
const body = await render({
    under: bg.under,
    over: bg.over,
    moon: cell === null ? null : { strip: await readFile(`${dir}/moon-strip.png`), cell, size: MOON.cell, x: MOON.x, y: MOON.y },
    things,
    sprite: (file) => readFile(`${dir}/things/${file}.png`),
    grade: entry?.grade || [],
    shadow: day && clear ? shadowVector(sun) : null,
    daylight: day,
    light,
    skyMask: entry?.sky ? await readFile(`${dir}/masks/${entry.sky}.png`) : null,
    lamps: day && /day/.test(entry?.sky || '') ? { image: await readFile(`${dir}/lights.webp`), level: lampsFor('day', sun) } : null,
    venus: variant === 'christmas' ? null : venusFor(day ? 'day' : 'night', sky, sun, venusPosition(now)),
    stars: day ? [] : clear ? [...starsFor(now, sun), ...planetsFor(now, sun)]
        : sky === 'cloudy' ? [...starsFor(now, sun), ...planetsFor(now, sun)].map((s) => ({ ...s, a: s.a * 0.55 })) : [],
});
await writeFile(out, body);
console.log(variant, iso, JSON.stringify(light), things.map((t) => `${t.file}@${t.x},${t.y}`).join(' '));
