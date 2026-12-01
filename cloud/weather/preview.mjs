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
import { layout, shadowVector, sunPosition } from './things.mjs';
import { MOON, moonPhase } from './app.mjs';
import { render } from './render.mjs';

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
const things = layout(entry, { now, galeSince });
const cell = !day && clear ? moonPhase(now) : null;

const body = await render({
    under: await readFile(`${dir}/${variant}.webp`),
    over: await readFile(`${dir}/over/${variant}.webp`).catch(() => null),
    moon: cell === null ? null : { strip: await readFile(`${dir}/moon-strip.png`), cell, size: MOON.cell, x: MOON.x, y: MOON.y },
    things,
    sprite: (file) => readFile(`${dir}/things/${file}.png`),
    grade: entry?.grade || [],
    shadow: day && clear ? shadowVector(sunPosition(now)) : null,
    daylight: day,
});
await writeFile(out, body);
console.log(variant, iso, things.map((t) => `${t.file}@${t.x},${t.y}`).join(' '));
