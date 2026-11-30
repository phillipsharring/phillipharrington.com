import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIcon, skyFromText, conditionsFrom, candidates, pickVariant, hourSeed, isChristmasNight, seasonOf, altText, run } from './app.mjs';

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
    assert.equal(at('2027-03-20T12:00:00-04:00'), 'summer');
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
