import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, sunPosition, shadowVector, fenceTop, CHAIR_ZONES, rng, lightFor, lampsFor, venusFor, venusPosition, smokeFor, santaFor } from './things.mjs';
import { shadowMask } from './shadow.mjs';

test('sunPosition: about right for Smithfield', () => {
    const noon = sunPosition(new Date('2026-06-21T17:15:00Z')); // solar noon, summer solstice
    assert.ok(noon.alt > 75 && noon.alt < 80, `alt ${noon.alt}`);
    assert.ok(noon.az > 170 && noon.az < 190, `az ${noon.az}`);
    const rise = sunPosition(new Date('2026-06-21T10:30:00Z')); // just after sunrise: east-northeast
    assert.ok(rise.az > 55 && rise.az < 75, `az ${rise.az}`);
    assert.ok(sunPosition(new Date('2026-06-21T05:00:00Z')).alt < 0); // 1 am
});

test('shadowVector: away and left at noon (we look northeast), down-left in the morning, right in the afternoon', () => {
    const noon = shadowVector({ alt: 60, az: 180 });
    assert.ok(noon.dy < 0 && noon.dx < 0); // away, and to the left
    const morning = shadowVector({ alt: 15, az: 70 });
    assert.ok(morning.dx < 0 && morning.dy > 0); // down and to the left
    const afternoon = shadowVector({ alt: 20, az: 260 });
    assert.ok(afternoon.dx > 0); // to the right
    assert.equal(shadowVector({ alt: 2, az: 100 }), null);
});

test('layout: chairs where they make sense, dogs above the fence, the same all day', () => {
    const entry = { chairs: 'cushions', tint: 'day', dogs: 'run' };
    for (let d = 1; d <= 60; d++) {
        const now = new Date(Date.UTC(2026, 6, d % 28 + 1, 15 + (d % 6)));
        const things = layout(entry, { now });
        const chairs = things.filter((t) => t.file.startsWith('chair'));
        assert.equal(chairs.length, 2);
        for (const c of chairs) {
            assert.ok(c.x >= 640 && c.x + c.w <= 1500, `chair x ${c.x}`);
            assert.ok(c.y >= 440 && c.y <= 505, `chair y ${c.y}`);
        }
        const l = chairs.find((t) => t.file.startsWith('chair-l'));
        const r = chairs.find((t) => t.file.startsWith('chair-r'));
        assert.ok(l.x < r.x, 'left chair on the left');
        const dogs = things.find((t) => t.file === 'dogs-run');
        assert.ok(dogs.y <= fenceTop(dogs.x + dogs.w), 'dogs behind the fence');
    }
    const a = layout(entry, { now: new Date('2026-07-04T13:05:00Z') });
    const b = layout(entry, { now: new Date('2026-07-04T13:55:00Z') });
    assert.deepEqual(a, b);
});

test('layout: the cushions stay put for the whole gale', () => {
    const entry = { chairs: 'bare', tint: 'day', blown: 'day' };
    const galeSince = '2026-03-01T09:00:00.000Z';
    const a = layout(entry, { now: new Date('2026-03-01T10:00:00Z'), galeSince });
    const b = layout(entry, { now: new Date('2026-03-01T15:00:00Z'), galeSince });
    const cushions = (x) => x.filter((t) => t.file.startsWith('cushion'));
    assert.deepEqual(cushions(a), cushions(b));
    assert.equal(cushions(a).length, 2);
    assert.ok(cushions(a).every((c) => c.airborne && Math.abs(c.rotate) <= 15));
});

test('shadowMask: a post with the shadow straight up lands above its foot', () => {
    const w = 2, h = 10;
    const alpha = new Uint8Array(w * h).fill(255);
    const s = shadowMask(alpha, w, h, 0, -0.5, { pad: 0, depth: 0.1 });
    assert.equal(s.left, 0);
    assert.equal(s.top, 9 - 5 - 1); // reaches half the height up, plus the depth smear
    assert.ok(s.data.some((v, i) => i % 4 === 3 && v > 0));
    assert.ok(typeof rng(1)() === 'number' && CHAIR_ZONES.left);
});

test('layout: the chairs stay off the raked pile', () => {
    for (let d = 1; d <= 40; d++) {
        const things = layout({ chairs: 'cushions', tint: 'day', pile: true }, { now: new Date(Date.UTC(2026, 9, d % 28 + 1, 15)) });
        for (const c of things) assert.ok(c.x + c.w <= 760 || c.x >= 1056, `chair at ${c.x}`);
    }
});

test('lightFor: golden hour by day, twilight by night, on the sun\'s side', () => {
    assert.equal(lightFor('day', 'clear', { alt: 40, az: 180 }), null);
    const evening = lightFor('day', 'clear', { alt: 3, az: 245 });
    assert.equal(evening.side, 'left');
    assert.ok(evening.glow > 0.7 && evening.warm === evening.glow && !evening.dusk);
    const morning = lightFor('day', 'clear', { alt: 6, az: 115 });
    assert.equal(morning.side, 'right');
    const dusk = lightFor('night', 'clear', { alt: -3, az: 250 });
    assert.ok(dusk.dusk && dusk.warm === 0 && dusk.glow > 0.6);
    assert.equal(lightFor('night', 'clear', { alt: -12, az: 270 }), null);
    assert.equal(lightFor('day', 'rain', { alt: 3, az: 245 }), null);
    assert.ok(lightFor('day', 'cloudy', { alt: 3, az: 245 }).glow <= 0.5);
});

test('lampsFor: the lights come on at dusk, day pictures only', () => {
    assert.equal(lampsFor('day', { alt: 30 }), 0);
    assert.equal(lampsFor('day', { alt: 1 }), 0.5);
    assert.equal(lampsFor('day', { alt: -3 }), 1);
    assert.equal(lampsFor('night', { alt: -3 }), 0);
});

test('venus: the morning star in December 2026, the evening star in June', () => {
    const dec = new Date('2026-12-02T11:40:00Z'); // 6:40 am
    const v = venusPosition(dec);
    assert.ok(!v.east && v.elongation < -30, `elongation ${v.elongation}`);
    assert.equal(venusFor('night', 'clear', sunPosition(dec), v).x, 1985); // the east, on the right
    const jun = new Date('2026-06-10T01:30:00Z'); // 9:30 pm
    assert.equal(venusFor('night', 'clear', sunPosition(jun), venusPosition(jun)).x, 560);
    assert.equal(venusFor('night', 'cloudy', sunPosition(jun), venusPosition(jun)), null);
    assert.equal(venusFor('day', 'clear', { alt: 20 }, v), null);
});

test('smokeFor: cold or snow; leans downwind; flat in a gale', () => {
    const c = { temp: 'cold', sky: 'clear', wind: 'calm', windMph: 2, windDir: 270, time: 'day' };
    assert.equal(smokeFor({ ...c, temp: 'mild' }), null);
    assert.equal(smokeFor(c).file, 'smoke-0-day');
    const west = smokeFor({ ...c, windMph: 12, windDir: 270 });
    const east = smokeFor({ ...c, windMph: 12, windDir: 90 });
    assert.equal(west.flop, false);
    assert.equal(east.flop, true);
    assert.ok(east.x < west.x);
    assert.equal(smokeFor({ ...c, wind: 'gale', windMph: 35, time: 'night' }).file, 'smoke-3-night');
    assert.equal(smokeFor({ ...c, temp: 'mild', sky: 'snow' }).file, 'smoke-0-day');
});

test('santaFor: flying across the sky Christmas Eve, parked after midnight', () => {
    const [start] = santaFor('flying', 0);
    const [late] = santaFor('flying', 1);
    assert.ok(start.x > late.x && start.y < 130);
    assert.deepEqual(santaFor('parked').map((t) => t.file), ['santa-reindeer', 'santa-sleigh', 'santa-chimney']);
    assert.deepEqual(santaFor(undefined), []);
});

test('stars: Polaris stays put; the Dipper wheels around it', async () => {
    const { starsFor, starPosition, project, STARS } = await import('./stars.mjs');
    const at = (name, iso) => {
        const [, ra, dec] = STARS.find((s) => s[0] === name);
        return project(starPosition(ra, dec, new Date(iso)));
    };
    const p1 = at('Polaris', '2026-12-02T01:00:00Z');
    const p2 = at('Polaris', '2026-12-02T09:00:00Z');
    assert.ok(Math.abs(p1.x - p2.x) < 15 && Math.abs(p1.y - p2.y) < 15);
    const d1 = at('Dubhe', '2026-12-02T01:00:00Z');
    const d2 = at('Dubhe', '2026-12-02T09:00:00Z');
    assert.ok(d1.y > p1.y && d2.y < p1.y, 'the Dipper below the pole in the evening, above it before dawn');
    assert.ok(starsFor(new Date('2026-12-02T03:00:00Z'), { alt: -40 }).length > 20);
    assert.deepEqual(starsFor(new Date('2026-12-02T03:00:00Z'), { alt: -3 }), []);
});

test('wet: while it rains and three hours after; extras go in after the base', async () => {
    const { isWet, extraSteps } = await import('./things.mjs');
    const now = new Date('2026-07-08T20:00:00Z');
    assert.equal(isWet({ sky: 'rain' }, null, now), true);
    assert.equal(isWet({ sky: 'clear' }, '2026-07-08T18:30:00Z', now), true);
    assert.equal(isWet({ sky: 'clear' }, '2026-07-08T16:00:00Z', now), false);
    assert.equal(isWet({ sky: 'snow' }, '2026-07-08T19:00:00Z', now), false);
    const steps = [['base', 'night-base'], ['over', 'c-interiors-night', 'under'], ['sky', 'a', 'b', 'night', [100, 100]], ['over', 'c-leaves', 'under']];
    const out = extraSteps(steps, { wet: true, highClouds: true, night: true });
    assert.deepEqual(out.slice(3, 8).map((s) => s[1]), ['c-high-clouds-night', 'c-yard-wet-night', 'c-fence-front-night', 'c-front-puddles-night', 'c-glow-night']);
    assert.deepEqual(out.at(-1), ['over', 'c-leaves', 'under']);
    assert.equal(extraSteps(steps, {}), steps);
});

test('frost: 34°F or colder before 10 am, clear or cloudy, not wet', async () => {
    const { isFrost, extraSteps } = await import('./things.mjs');
    assert.equal(isFrost({ sky: 'clear', tempF: 30 }, 7, false), true);
    assert.equal(isFrost({ sky: 'clear', tempF: 30 }, 11, false), false);
    assert.equal(isFrost({ sky: 'clear', tempF: 38 }, 7, false), false);
    assert.equal(isFrost({ sky: 'rain', tempF: 30 }, 7, true), false);
    const out = extraSteps([['base', 'day-base']], { frost: true });
    assert.deepEqual(out.map((s) => s[1]), ['day-base', 'c-yard-frost-day', 'c-fence-front-day']);
});

test('planets: where they are (Jupiter in Leo, Saturn in Pisces, late 2026), and in the open sky', async () => {
    const { planetPositions, planetsFor } = await import('./stars.mjs');
    const at = new Date('2026-12-02T05:00:00Z');
    const p = Object.fromEntries(planetPositions(at).map((x) => [x.name, x]));
    assert.ok(p.Jupiter.raHours > 9 && p.Jupiter.raHours < 11, `Jupiter RA ${p.Jupiter.raHours}`);
    assert.ok(p.Saturn.raHours > 0 && p.Saturn.raHours < 1.5, `Saturn RA ${p.Saturn.raHours}`);
    const drawn = planetsFor(at, { alt: -30 });
    assert.deepEqual(drawn.map((x) => x.planet).sort(), ['Jupiter', 'Mars', 'Saturn']);
    for (const d of drawn) assert.ok(d.x > 470 && d.y > 30 && d.y < 260, `${d.planet} at ${d.x},${d.y}`);
    assert.deepEqual(planetsFor(at, { alt: 2 }), []); // too light out
});

test('front corner: the trash carts on Friday mornings, 7 to 10', async () => {
    const { frontCornerFor } = await import('./things.mjs');
    assert.equal(frontCornerFor({ time: 'day' }, { weekday: 5, hour: 8 })[0].file, 'cans-day');
    assert.deepEqual(frontCornerFor({ time: 'day' }, { weekday: 5, hour: 10 }), []);
    assert.deepEqual(frontCornerFor({ time: 'day' }, { weekday: 4, hour: 8 }), []);
});
