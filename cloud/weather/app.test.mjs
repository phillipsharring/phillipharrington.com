import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIcon, skyFromText, conditionsFrom, candidates, pickVariant, altText, run } from './app.mjs';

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
