import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIcon, skyFromText, conditionsFrom, candidates, pickVariant, hourSeed, isChristmasNight, seasonOf, altText, run, moonPhase, moonCell, galeSinceOf, christmasPhase } from './app.mjs';

const noonUTC = new Date('2026-07-01T17:00:00Z'); // 1 pm in Smithfield
const obs = (over = {}) => ({
    timestamp: '2026-07-01T16:55:00+00:00',
    textDescription: 'Clear',
    icon: 'https://api.weather.gov/icons/land/day/skc?size=medium',
    temperature: { value: 22 },
    windSpeed: { value: 10 },
    windGust: { value: null },
    ...over,
});

test('parseIcon reads day or night and the first code', () => {
    assert.deepEqual(parseIcon('https://api.weather.gov/icons/land/night/rain,40?size=medium'), {
        period: 'night',
        code: 'rain',
    });
    assert.deepEqual(parseIcon(null), { period: null, code: null });
});

test('skyFromText falls back to the words', () => {
    assert.equal(skyFromText('Thunderstorms and Rain'), 'storm');
    assert.equal(skyFromText('Light Snow'), 'snow');
    assert.equal(skyFromText('Light Drizzle'), 'rain');
    assert.equal(skyFromText('Fog/Mist'), 'fog');
    assert.equal(skyFromText('Mostly Cloudy'), 'cloudy');
    assert.equal(skyFromText('Partly Cloudy'), 'clear');
});

test('conditions: a mild, calm, clear afternoon', () => {
    const c = conditionsFrom(obs(), noonUTC);
    assert.deepEqual([c.time, c.sky, c.temp, c.wind], ['day', 'clear', 'mild', 'calm']);
    assert.equal(c.tempF, 72);
});

test('conditions: cold, windy, snowy night', () => {
    const c = conditionsFrom(
        obs({
            icon: 'https://api.weather.gov/icons/land/night/snow?size=medium',
            temperature: { value: -3 },
            windSpeed: { value: 20 },
            windGust: { value: 52 },
        }),
        noonUTC,
    );
    assert.deepEqual([c.time, c.sky, c.temp, c.wind], ['night', 'snow', 'cold', 'windy']);
});

test('conditions: hot, and a wind_ icon counts as windy', () => {
    const c = conditionsFrom(
        obs({ icon: 'https://api.weather.gov/icons/land/day/wind_bkn', temperature: { value: 32 } }),
        noonUTC,
    );
    assert.deepEqual([c.sky, c.temp, c.wind], ['cloudy', 'hot', 'windy']);
});

test('conditions: no icon, no numbers', () => {
    const c = conditionsFrom(
        obs({ icon: null, textDescription: 'Heavy Rain', temperature: { value: null }, windSpeed: null }),
        new Date('2026-07-01T03:00:00Z'), // 11 pm in Smithfield
    );
    assert.deepEqual([c.time, c.sky, c.temp, c.wind], ['night', 'rain', 'mild', 'calm']);
    assert.equal(c.tempF, null);
});

test('candidates: every intersection first, then fall back', () => {
    assert.deepEqual(candidates({ time: 'night', sky: 'snow', temp: 'cold', wind: 'windy' }), [
        'night-snow-cold-windy',
        'night-snow-cold',
        'night-snow-windy',
        'night-snow',
        'snow-cold-windy',
        'snow-cold',
        'snow',
        'night',
        'default',
    ]);
    assert.deepEqual(candidates({ time: 'day', sky: 'clear', temp: 'mild', wind: 'calm' }), [
        'day-clear',
        'clear',
        'day',
        'default',
    ]);
});

test('pickVariant takes the most specific image that exists', () => {
    const c = { time: 'day', sky: 'clear', temp: 'hot', wind: 'windy' };
    assert.equal(pickVariant(c, new Set(['default', 'day-clear', 'day-clear-windy'])), 'day-clear-windy');
    assert.equal(pickVariant(c, new Set(['default', 'day-clear'])), 'day-clear');
    assert.equal(pickVariant(c, new Set(['default'])), 'default');
    assert.equal(pickVariant(c, new Set()), 'default');
});

test('conditions: the heat tiers', () => {
    const at = (c) => conditionsFrom(obs({ temperature: { value: c } }), noonUTC).temp;
    assert.equal(at(30), 'hot'); // 86°F
    assert.equal(at(33), 'hotter'); // 91°F
    assert.equal(at(36), 'hottest'); // 97°F
});

test('candidates: a heat tier falls back through the cooler tiers', () => {
    assert.deepEqual(candidates({ time: 'day', sky: 'clear', temp: 'hottest', wind: 'calm' }), [
        'day-clear-hottest',
        'day-clear-hotter',
        'day-clear-hot',
        'day-clear',
        'clear-hottest',
        'clear-hotter',
        'clear-hot',
        'clear',
        'day',
        'default',
    ]);
});

test('pickVariant: alternates take turns by the hour, steady within an hour', () => {
    const c = { time: 'day', sky: 'clear', temp: 'mild', wind: 'calm' };
    const set = new Set(['default', 'day-clear', 'day-clear.dogs']);
    const at = (iso) => pickVariant(c, set, new Date(iso));
    assert.equal(at('2026-07-01T17:05:00Z'), at('2026-07-01T17:55:00Z'));
    const seen = new Set();
    for (let h = 0; h < 48; h++) seen.add(at(new Date(Date.UTC(2026, 6, 1, h, 30)).toISOString()));
    assert.deepEqual([...seen].sort(), ['day-clear', 'day-clear.dogs']);
    // an alternate never answers for a different name
    assert.equal(pickVariant({ ...c, sky: 'rain' }, set, new Date('2026-07-01T17:05:00Z')), 'default');
    assert.equal(typeof hourSeed(new Date()), 'number');
});

test('seasonOf: by the calendar, Smithfield time', () => {
    const at = (iso) => seasonOf(new Date(iso));
    assert.equal(at('2026-07-01T12:00:00-04:00'), 'summer');
    assert.equal(at('2026-09-21T23:59:00-04:00'), 'summer');
    assert.equal(at('2026-09-22T00:01:00-04:00'), 'fall');
    assert.equal(at('2026-11-30T12:00:00-05:00'), 'fall');
    assert.equal(at('2026-12-20T23:59:00-05:00'), 'fall');
    assert.equal(at('2026-12-21T00:01:00-05:00'), 'winter');
    assert.equal(at('2027-03-19T12:00:00-04:00'), 'winter');
    assert.equal(at('2027-03-20T12:00:00-04:00'), 'spring');
    assert.equal(at('2027-06-20T12:00:00-04:00'), 'spring');
    assert.equal(at('2027-06-21T12:00:00-04:00'), 'summer');
    // 11 pm Dec 20 in Smithfield is already Dec 21 in UTC: still fall
    assert.equal(at('2026-12-21T04:00:00Z'), 'fall');
});

test('pickVariant: this season\'s folder first, then the shared pictures', () => {
    const set = new Set(['default', 'day-snow', 'summer/day-clear', 'fall/day-clear', 'winter/day-clear']);
    const clear = { time: 'day', sky: 'clear', temp: 'mild', wind: 'calm' };
    const nov = new Date('2026-11-30T17:00:00Z');
    assert.equal(pickVariant(clear, set, new Date('2026-07-01T17:00:00Z')), 'summer/day-clear');
    assert.equal(pickVariant(clear, set, nov), 'fall/day-clear');
    assert.equal(pickVariant({ ...clear, temp: 'cold' }, set, new Date('2027-01-15T17:00:00Z')), 'winter/day-clear');
    // cold in the fall: still the fall tree
    assert.equal(pickVariant({ ...clear, temp: 'cold' }, set, nov), 'fall/day-clear');
    // snow looks the same in any season
    assert.equal(pickVariant({ ...clear, sky: 'snow', temp: 'cold' }, set, nov), 'day-snow');
    // a winter wind has no leaves to blow: the calm picture
    assert.equal(pickVariant({ ...clear, wind: 'windy' }, set, new Date('2027-01-15T17:00:00Z')), 'winter/day-clear');
    // a season with nothing for this weather falls back to the shared pictures
    assert.equal(pickVariant({ ...clear, sky: 'fog' }, set, nov), 'default');
});

test('pickVariant: the dogs stay in when it\'s cold', () => {
    const set = new Set(['fall/day-clear', 'fall/day-clear.dogs', 'fall/day-clear.raked']);
    const seen = (temp) => {
        const out = new Set();
        for (let h = 0; h < 72; h++)
            out.add(pickVariant({ time: 'day', sky: 'clear', temp, wind: 'calm' }, set, new Date(Date.UTC(2026, 10, 1, h, 30))));
        return [...out].sort();
    };
    assert.deepEqual(seen('mild'), ['fall/day-clear', 'fall/day-clear.dogs', 'fall/day-clear.raked']);
    assert.deepEqual(seen('cold'), ['fall/day-clear', 'fall/day-clear.raked']);
});

test('conditions and candidates: a gale falls back to windy', () => {
    const c = conditionsFrom(obs({ windSpeed: { value: 30 }, windGust: { value: 66 } }), noonUTC); // 19 mph, gusts 41
    assert.equal(c.wind, 'gale');
    assert.deepEqual(candidates({ time: 'day', sky: 'storm', temp: 'mild', wind: 'gale' }).slice(0, 5), [
        'day-storm-gale',
        'day-storm-windy',
        'day-storm',
        'storm-gale',
        'storm-windy',
    ]);
});

test('run: a gale sticks while it is still windy, ends when calm', async () => {
    const variants = new Map([['default', 'e0'], ['day-clear', 'e1'], ['day-clear-windy', 'e2'], ['day-clear-gale', 'e3']]);
    const go = (windKmh, prevWind) =>
        run({
            now: noonUTC,
            fetchObservation: async () => obs({ windSpeed: { value: windKmh } }),
            listVariants: async () => variants,
            readState: async () => (prevWind ? { conditions: { wind: prevWind } } : null),
            copyVariant: async () => {},
            writeState: async () => {},
        });
    assert.equal((await go(40, 'gale')).variant, 'day-clear-gale'); // 25 mph: windy, still a gale
    assert.equal((await go(40, null)).variant, 'day-clear-windy');
    assert.equal((await go(10, 'gale')).variant, 'day-clear'); // calm: cushions back
});

test('isChristmasNight: Christmas Eve and Christmas night, Smithfield time', () => {
    // EST is UTC-5
    assert.equal(isChristmasNight(new Date('2026-12-24T22:59:00Z')), false); // 5:59 pm on the 24th
    assert.equal(isChristmasNight(new Date('2026-12-24T23:00:00Z')), true); // 6 pm on the 24th
    assert.equal(isChristmasNight(new Date('2026-12-25T10:59:00Z')), true); // 5:59 am on the 25th
    assert.equal(isChristmasNight(new Date('2026-12-25T11:00:00Z')), false); // 6 am on the 25th
    assert.equal(isChristmasNight(new Date('2026-12-26T01:00:00Z')), true); // 8 pm on the 25th
    assert.equal(isChristmasNight(new Date('2026-12-26T05:00:00Z')), false); // midnight, the 26th
    assert.equal(isChristmasNight(new Date('2026-07-04T02:00:00Z')), false);
});

test('run: Christmas night wins over the weather', async () => {
    const state = await run({
        now: new Date('2026-12-25T02:00:00Z'), // 9 pm Christmas Eve
        fetchObservation: async () => obs({ timestamp: '2026-12-25T01:55:00+00:00' }),
        listVariants: async () => new Map([['default', 'e0'], ['day-clear', 'e1'], ['christmas', 'e9']]),
        readState: async () => null,
        copyVariant: async () => {},
        writeState: async () => {},
    });
    assert.equal(state.variant, 'christmas');
});

test('altText says what it is', () => {
    const c = conditionsFrom(obs({ windSpeed: { value: 40 } }), noonUTC);
    assert.equal(altText(c), 'The weather in Smithfield, NC, right now: 72°F and clear, and windy.');
});

function fakeDeps(over = {}) {
    const calls = { copy: [], write: [] };
    return {
        calls,
        deps: {
            now: noonUTC,
            fetchObservation: async () => obs(),
            listVariants: async () => new Map([['default', '"a"'], ['day-clear', '"b"']]),
            readState: async () => null,
            copyVariant: async (n) => calls.copy.push(n),
            writeState: async (s) => calls.write.push(s),
            ...over,
        },
    };
}

test('run: first time copies and writes', async () => {
    const { calls, deps } = fakeDeps();
    const state = await run(deps);
    assert.equal(state.variant, 'day-clear');
    assert.deepEqual(calls.copy, ['day-clear']);
    assert.equal(calls.write.length, 1);
    assert.equal(calls.write[0].etag, '"b"');
});

test('run: nothing changed, nothing written', async () => {
    const first = fakeDeps();
    const state = await run(first.deps);
    const { calls, deps } = fakeDeps({ readState: async () => ({ ...state, updated: 'earlier' }) });
    await run(deps);
    assert.deepEqual(calls.copy, []);
    assert.deepEqual(calls.write, []);
});

test('run: a replaced image (new etag) is copied again', async () => {
    const first = fakeDeps();
    const state = await run(first.deps);
    const { calls, deps } = fakeDeps({
        readState: async () => state,
        listVariants: async () => new Map([['default', '"a"'], ['day-clear', '"new"']]),
    });
    await run(deps);
    assert.deepEqual(calls.copy, ['day-clear']);
});

test('run: a stale observation leaves everything alone', async () => {
    const { calls, deps } = fakeDeps({
        fetchObservation: async () => obs({ timestamp: '2026-07-01T09:00:00+00:00' }),
    });
    assert.deepEqual(await run(deps), { skipped: 'stale' });
    assert.deepEqual(calls.copy, []);
});

test('moonPhase: eighths of the month, from the date', () => {
    assert.equal(moonPhase(new Date('2024-04-08T18:21:00Z')), 0); // the eclipse: new moon
    assert.equal(moonPhase(new Date('2024-09-18T02:44:00Z')), 4); // full
    assert.equal(moonPhase(new Date('2024-10-17T11:26:00Z')), 4); // full
});

test('moonCell: clear nights only; a full moon in October is the harvest moon', () => {
    const night = { time: 'night', sky: 'clear' };
    const sept = new Date('2024-09-18T02:44:00Z');
    const oct = new Date('2024-10-18T02:00:00Z'); // 10 pm Oct 17 in Smithfield
    assert.equal(moonCell(night, sept), 4);
    assert.equal(moonCell(night, oct), 8);
    assert.equal(moonCell({ ...night, sky: 'cloudy' }, oct), null);
    assert.equal(moonCell({ ...night, time: 'day' }, oct), null);
});

function drawDeps(over = {}) {
    const calls = { copy: [], draw: [], write: [] };
    const entry = { chairs: 'cushions', tint: 'night', grade: [] };
    return {
        calls,
        deps: {
            now: new Date('2024-10-18T02:00:00Z'), // a full moon in October, 10 pm
            fetchObservation: async () =>
                obs({ timestamp: '2024-10-18T01:55:00+00:00', icon: 'https://api.weather.gov/icons/land/night/skc?size=medium' }),
            listVariants: async () => new Map([['default', '"a"'], ['fall/night-clear', '"b1"'], ['fall/night-cloudy', '"c1"']]),
            readManifest: async () => ({ 'fall/night-clear': entry, 'fall/night-cloudy': entry, default: entry }),
            draw: async (d) => calls.draw.push(d),
            readState: async () => null,
            copyVariant: async (n) => calls.copy.push(n),
            writeState: async (s) => calls.write.push(s),
            ...over,
        },
    };
}

test('run: a clear night is drawn with the moon and the chairs', async () => {
    const { calls, deps } = drawDeps();
    const state = await run(deps);
    assert.equal(state.variant, 'fall/night-clear');
    assert.equal(state.moon, 'harvest moon');
    assert.match(state.alt, /under a harvest moon\.$/);
    assert.equal(calls.draw.length, 1);
    assert.equal(calls.draw[0].moon, 8);
    assert.deepEqual(calls.draw[0].things.map((t) => t.file), state.things);
    assert.deepEqual(state.things.filter((f) => f.startsWith('chair')).sort(), ['chair-l-night', 'chair-r-night']);
    assert.equal(calls.draw[0].shadow, null); // no shadows at night
    assert.deepEqual(calls.copy, []);

    // the same drawing next run: nothing drawn, nothing written
    const again = drawDeps({ readState: async () => ({ ...state, updated: 'earlier' }) });
    await run(again.deps);
    assert.deepEqual(again.calls.draw, []);
    assert.deepEqual(again.calls.write, []);
});

test('run: no moon behind clouds or on Christmas; the plain picture if drawing fails', async () => {
    const cloudy = drawDeps({
        fetchObservation: async () =>
            obs({ timestamp: '2024-10-18T01:55:00+00:00', icon: 'https://api.weather.gov/icons/land/night/ovc?size=medium' }),
    });
    const s1 = await run(cloudy.deps);
    assert.equal(s1.variant, 'fall/night-cloudy');
    assert.equal(s1.moon, null);
    assert.equal(cloudy.calls.draw[0].moon, null);

    const broken = drawDeps({ draw: async () => { throw new Error('no sharp'); } });
    const s2 = await run(broken.deps);
    assert.equal(s2.drawn, null);
    assert.equal(s2.moon, null);
    assert.doesNotMatch(s2.alt, /moon/);
    assert.deepEqual(broken.calls.copy, ['fall/night-clear']);

    const xmas = drawDeps({
        now: new Date('2026-12-25T02:00:00Z'),
        fetchObservation: async () =>
            obs({ timestamp: '2026-12-25T01:55:00+00:00', icon: 'https://api.weather.gov/icons/land/night/skc?size=medium' }),
        listVariants: async () => new Map([['default', '"a"'], ['christmas', '"x"'], ['winter/night-clear', '"w"']]),
        readManifest: async () => ({ christmas: { chairs: 'cushions', tint: 'snownight', grade: [] } }),
    });
    const s3 = await run(xmas.deps);
    assert.equal(s3.variant, 'christmas');
    assert.equal(xmas.calls.draw[0].moon, null);
});

test('run: clear days get the sun\'s shadows; the chairs move once a day', async () => {
    const day = (iso) =>
        drawDeps({
            now: new Date(iso),
            fetchObservation: async () =>
                obs({ timestamp: iso, icon: 'https://api.weather.gov/icons/land/day/skc?size=medium' }),
            listVariants: async () => new Map([['default', '"a"'], ['fall/day-clear', '"d"']]),
            readManifest: async () => ({ 'fall/day-clear': { chairs: 'cushions', tint: 'day', grade: [] } }),
        });
    const morning = day('2026-10-10T13:00:00Z'); // 9 am
    const afternoon = day('2026-10-10T20:00:00Z'); // 4 pm
    const tomorrow = day('2026-10-11T20:00:00Z');
    await run(morning.deps);
    await run(afternoon.deps);
    await run(tomorrow.deps);
    const [m, a, t] = [morning, afternoon, tomorrow].map((x) => x.calls.draw[0]);
    assert.ok(m.shadow.dx < 0 && a.shadow.dx > 0, 'morning shadows lean left, afternoon right');
    const chairs = (d) => d.things.filter((x) => x.file.startsWith('chair'));
    assert.deepEqual(chairs(m), chairs(a)); // same day, same spots
    assert.notDeepEqual(chairs(a), chairs(t));
});

test('galeSinceOf: a gale keeps the time it started', () => {
    const now = new Date('2026-03-01T12:00:00Z');
    assert.equal(galeSinceOf({ wind: 'calm' }, null, now), null);
    assert.equal(galeSinceOf({ wind: 'gale' }, null, now), now.toISOString());
    const prev = { conditions: { wind: 'gale' }, galeSince: '2026-03-01T09:00:00.000Z' };
    assert.equal(galeSinceOf({ wind: 'gale' }, prev, now), '2026-03-01T09:00:00.000Z');
});

test('christmasPhase: flying Christmas Eve evening, parked till 6 am', () => {
    assert.equal(christmasPhase(new Date('2026-12-24T22:00:00Z')), null); // 5 pm
    const eve = christmasPhase(new Date('2026-12-25T02:00:00Z')); // 9 pm
    assert.equal(eve.phase, 'flying');
    assert.ok(eve.progress > 0.4 && eve.progress < 0.6);
    assert.equal(christmasPhase(new Date('2026-12-25T07:00:00Z')).phase, 'parked'); // 2 am
    assert.equal(christmasPhase(new Date('2026-12-25T12:00:00Z')), null); // 7 am
});

test('fireworksNight: the Fourth from 9 pm, New Year\'s Eve 11 pm to 1 am', async () => {
    const { fireworksNight } = await import('./app.mjs');
    assert.equal(fireworksNight(new Date('2026-07-05T01:30:00Z')), 'july4'); // 9:30 pm EDT
    assert.equal(fireworksNight(new Date('2026-07-05T00:30:00Z')), null); // 8:30 pm
    assert.equal(fireworksNight(new Date('2027-01-01T04:30:00Z')), 'newyear'); // 11:30 pm EST
    assert.equal(fireworksNight(new Date('2027-01-01T05:30:00Z')), 'newyear'); // 12:30 am
    assert.equal(fireworksNight(new Date('2027-01-01T06:30:00Z')), null);
});

test('weekdayOf: Smithfield time', async () => {
    const { weekdayOf } = await import('./app.mjs');
    assert.equal(weekdayOf(new Date('2026-12-04T13:00:00Z')), 5); // Friday 8 am EST
    assert.equal(weekdayOf(new Date('2026-12-05T03:00:00Z')), 5); // still Friday, 10 pm
});
