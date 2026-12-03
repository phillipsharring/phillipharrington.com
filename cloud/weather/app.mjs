// The weather image: pure logic, no AWS. index.mjs wires it to S3 and the
// National Weather Service; app.test.mjs tests it with plain objects.
//
// Every run reads the latest observation from the Smithfield airport station,
// turns it into four dimensions, and picks the most specific image that exists:
//
//   time  day | night
//   sky   clear | cloudy | rain | storm | snow | fog
//   temp  cold (under 40°F) | hot (over 85°F) | hotter (over 90°F) |
//         hottest (over 95°F) | (mild: left out of the name)
//   wind  windy (20 mph, or gusts of 30) | gale (30 mph, or gusts of 40) |
//         (calm: left out of the name)
//
// Image names are the dimensions joined with hyphens, mild and calm left out:
// day-clear, night-rain-cold, day-clear-hot-windy, ... Every intersection has a
// name (2 x 6 x 3 x 2 = 72 at most), and any of them can be added at any time:
// a missing one falls back to the next most specific (see candidates()).
// The heat tiers fall back to each other: hottest, then hotter, then hot; a
// gale falls back to windy. A gale blows the cushions off the chairs, and they
// stay in the yard (the gale sticks) until the wind drops back to calm.
//
// Seasons: the date (not the weather) decides the tree. Each season has a
// folder (summer/, fall/, winter/) of pictures named as above; the picker looks
// in this season's folder first, then in img/weather/ itself, where the
// pictures that look the same in any season live (snow, christmas, default).
// Summer covers spring too, for now. Winter's tree is bare and doesn't blow,
// so winter has no windy pictures; they fall back to the calm ones.
//
// Christmas: on Christmas Eve and Christmas night (6 pm to 6 am in
// Smithfield), christmas.webp, whatever the weather.
//
// Alternates: day-clear.dogs.webp is another picture for day-clear. When a name
// has alternates, the picker rotates through them by the hour (see pickVariant),
// so a picture stays up for a whole hour instead of flipping every run. The
// dogs stay in when it's cold: .dogs alternates are skipped under 40°F.

import { planetsFor, starsFor } from './stars.mjs';
import { extraSteps, fireworksFor, flybysFor, frontCornerFor, isFrost, isWet, flyingLeavesFor, lampsFor, layout, lightFor, lightningFor, santaFor, seedOf, shadowVector, smokeFor, sunPosition, venusFor, venusPosition } from './things.mjs';

export const SKIES = ['clear', 'cloudy', 'rain', 'storm', 'snow', 'fog'];
export const COLD_BELOW_F = 40;
export const HOT_ABOVE_F = 85;
export const HOTTER_ABOVE_F = 90;
export const HOTTEST_ABOVE_F = 95;
export const WINDY_MPH = 20;
export const GUSTY_MPH = 30;
export const GALE_MPH = 30;
export const GALE_GUST_MPH = 40;
export const STALE_AFTER_MINUTES = 180;

const KMH_TO_MPH = 0.621371;

// NWS icon codes (the last part of the observation's icon URL) to our skies.
const ICON_SKY = {
    tsra: 'storm', tsra_sct: 'storm', tsra_hi: 'storm', tornado: 'storm',
    hurricane: 'storm', tropical_storm: 'storm',
    snow: 'snow', rain_snow: 'snow', snow_sleet: 'snow', sleet: 'snow',
    rain_sleet: 'snow', fzra: 'snow', rain_fzra: 'snow', snow_fzra: 'snow', blizzard: 'snow',
    rain: 'rain', rain_showers: 'rain', rain_showers_hi: 'rain',
    fog: 'fog', haze: 'fog', smoke: 'fog', dust: 'fog',
    bkn: 'cloudy', ovc: 'cloudy', wind_bkn: 'cloudy', wind_ovc: 'cloudy',
    skc: 'clear', few: 'clear', sct: 'clear', wind_skc: 'clear', wind_few: 'clear',
    wind_sct: 'clear', hot: 'clear', cold: 'clear',
};

// ".../icons/land/night/rain,40?size=medium" -> { period: 'night', code: 'rain' }
export function parseIcon(url) {
    const m = /\/icons\/land\/(day|night)\/([^?/]+)/.exec(url || '');
    if (!m) return { period: null, code: null };
    return { period: m[1], code: m[2].split(',')[0] };
}

// When there's no icon, read the words instead.
export function skyFromText(text) {
    const t = (text || '').toLowerCase();
    if (/thunder|t-storm|tornado/.test(t)) return 'storm';
    if (/snow|sleet|freezing|ice pellets/.test(t)) return 'snow';
    if (/rain|drizzle|shower/.test(t)) return 'rain';
    if (/fog|mist|haze|smoke|dust/.test(t)) return 'fog';
    if (/mostly cloudy|overcast|^cloudy/.test(t)) return 'cloudy';
    return 'clear';
}

// Hour of day in Smithfield, for when the icon doesn't say day or night.
export function localHour(now) {
    return Number(
        new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(now),
    );
}

const value = (q) => (q && typeof q.value === 'number' ? q.value : null);

// An NWS observation (the "properties" object) -> the four dimensions, plus
// the numbers and words behind them.
export function conditionsFrom(obs, now) {
    const { period, code } = parseIcon(obs.icon);
    const hour = localHour(now);
    const time = period || (hour >= 6 && hour < 18 ? 'day' : 'night');
    const sky = (code && ICON_SKY[code]) || skyFromText(obs.textDescription);

    const c = value(obs.temperature);
    const tempF = c === null ? null : Math.round((c * 9) / 5 + 32);
    const temp =
        tempF === null ? 'mild'
        : tempF < COLD_BELOW_F ? 'cold'
        : tempF > HOTTEST_ABOVE_F ? 'hottest'
        : tempF > HOTTER_ABOVE_F ? 'hotter'
        : tempF > HOT_ABOVE_F ? 'hot'
        : 'mild';

    const kmh = value(obs.windSpeed);
    const gustKmh = value(obs.windGust);
    const windMph = kmh === null ? null : Math.round(kmh * KMH_TO_MPH);
    const gustMph = gustKmh === null ? null : Math.round(gustKmh * KMH_TO_MPH);
    const windy =
        (code || '').startsWith('wind_') || (windMph ?? 0) >= WINDY_MPH || (gustMph ?? 0) >= GUSTY_MPH;

    const gale = (windMph ?? 0) >= GALE_MPH || (gustMph ?? 0) >= GALE_GUST_MPH;
    const windDir = value(obs.windDirection);
    // partly cloudy (a few clouds, scattered): it's clear, with high clouds
    const someClouds =
        ['few', 'sct', 'wind_few', 'wind_sct'].includes(code) || /partly cloudy|mostly clear/i.test(obs.textDescription || '');

    return {
        time,
        sky,
        temp,
        wind: gale ? 'gale' : windy ? 'windy' : 'calm',
        tempF,
        windMph,
        gustMph,
        windDir,
        someClouds,
        text: obs.textDescription || '',
    };
}

const name = (...parts) => parts.filter(Boolean).join('-');

const HEAT = { hottest: ['hottest', 'hotter', 'hot'], hotter: ['hotter', 'hot'] };
const WIND = { gale: ['gale', 'windy'] };

// Most specific first. Mild and calm aren't in names, so they drop out on
// their own. Wind goes before temperature: a windy cold night falls back to
// the cold night before the windy one. A heat tier tries itself, then the
// cooler tiers.
export function candidates({ time, sky, temp, wind }) {
    const temps = temp === 'mild' ? [null] : HEAT[temp] || [temp];
    const winds = wind === 'calm' ? [null] : WIND[wind] || [wind];
    const list = [
        ...temps.flatMap((t) => [...winds.map((w) => name(time, sky, t, w)), name(time, sky, t)]),
        ...winds.map((w) => name(time, sky, w)),
        name(time, sky),
        ...temps.flatMap((t) => [...winds.map((w) => name(sky, t, w)), name(sky, t)]),
        name(sky),
        name(time),
        'default',
    ];
    return [...new Set(list.filter(Boolean))];
}

// Month, day and hour in Smithfield.
function smithfield(now) {
    return Object.fromEntries(
        new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/New_York', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23',
        }).formatToParts(now).map((p) => [p.type, Number(p.value)]),
    );
}

// Santa: flying across the sky Christmas Eve from 6 pm to midnight (progress
// 0 to 1), on the roof from midnight to 6 am, gone home after.
export function christmasPhase(now) {
    const { month, day, hour } = smithfield(now);
    if (month !== 12) return null;
    if (day === 24 && hour >= 18) {
        const minute = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', minute: 'numeric' }).format(now));
        return { phase: 'flying', progress: Math.round((((hour - 18) * 60 + minute) / 360) * 36) / 36 };
    }
    if (day === 25 && hour < 6) return { phase: 'parked' };
    return null;
}

// Day of the week in Smithfield: 0 Sunday ... 5 Friday.
export function weekdayOf(now) {
    const d = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(now);
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(d);
}

// Fireworks nights: the Fourth of July from 9 pm, and New Year's Eve from 11
// pm to 1 am. 'july4' or 'newyear', or null.
export function fireworksNight(now) {
    const { month, day, hour } = smithfield(now);
    if (month === 7 && day === 4 && hour >= 21) return 'july4';
    if ((month === 12 && day === 31 && hour >= 23) || (month === 1 && day === 1 && hour < 1)) return 'newyear';
    return null;
}

// Christmas Eve from 6 pm, through the night, and Christmas night from 6 pm.
export function isChristmasNight(now) {
    const { month, day, hour } = smithfield(now);
    if (month !== 12) return false;
    return (day === 24 && hour >= 18) || (day === 25 && (hour < 6 || hour >= 18));
}

// The season by the calendar: spring from the March equinox, summer from the
// June solstice, fall from the September equinox, winter from the December
// solstice. The dates move by a day some years; these are close enough.
export const SPRING_FROM = 320; // month * 100 + day
export const SUMMER_FROM = 621;
export const FALL_FROM = 922;
export const WINTER_FROM = 1221;
export function seasonOf(now) {
    const { month, day } = smithfield(now);
    const md = month * 100 + day;
    if (md >= WINTER_FROM || md < SPRING_FROM) return 'winter';
    if (md >= FALL_FROM) return 'fall';
    if (md >= SUMMER_FROM) return 'summer';
    return 'spring';
}

// A number that changes once an hour (Smithfield time), the same all hour.
export function hourSeed(now) {
    const key = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    }).format(now);
    let h = 2166136261;
    for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return h;
}

// The most specific name that exists, in this season's folder first, then the
// shared ones; if it has alternates (name.something), one of them or the plain
// one, chosen by the hour. No dogs in the cold.
export function pickVariant(conditions, available, now = new Date()) {
    const names = candidates(conditions);
    const season = seasonOf(now);
    const base =
        names.map((n) => `${season}/${n}`).find((n) => available.has(n)) ||
        names.find((n) => available.has(n)) ||
        'default';
    const alternates = [...available]
        .filter((k) => k.startsWith(`${base}.`))
        .filter((k) => !(conditions.temp === 'cold' && k.endsWith('.dogs')))
        .sort();
    const options = [base, ...alternates];
    return options[hourSeed(now) % options.length];
}

// The moon. Its phase comes from the date: eighths of the month since a known
// new moon (0 new, 2 first quarter, 4 full, 6 last quarter), each eighth
// about three and a half nights. It goes on clear nights only; clouds would be
// in front of it. A full moon in October is the harvest moon. The pictures
// are cells of img/weather/moon-strip.png (built by scripts/weather-images.sh,
// which cuts cells of MOON.cell px; 8 is the harvest moon), laid on the
// picture at MOON.x, MOON.y when the Lambda draws it.
export const MOON = { cell: 172, x: 1790, y: 30 };
export const MOON_NAMES = [
    'new moon', 'waxing crescent moon', 'first quarter moon', 'waxing gibbous moon', 'full moon',
    'waning gibbous moon', 'last quarter moon', 'waning crescent moon', 'harvest moon',
];
const SYNODIC_DAYS = 29.530588853;
const A_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
export function moonPhase(now) {
    const days = (now - A_NEW_MOON) / 86400000;
    const age = ((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS;
    return Math.round((age / SYNODIC_DAYS) * 8) % 8;
}
export function moonCell(conditions, now) {
    if (conditions.time !== 'night' || conditions.sky !== 'clear') return null;
    const phase = moonPhase(now);
    return phase === 4 && smithfield(now).month === 10 ? 8 : phase;
}
export function altText(c, cell = null) {
    const words = c.text ? c.text.toLowerCase() : c.sky;
    const temp = c.tempF === null ? '' : `${c.tempF}°F and `;
    const windy = c.wind === 'gale' ? ', and very windy' : c.wind === 'windy' ? ', and windy' : '';
    const moon = cell === null ? '' : `, under a ${MOON_NAMES[cell]}`;
    return `The weather in Smithfield, NC, right now: ${temp}${words}${windy}${moon}.`;
}

// The galeSince of a run: when this gale started (the cushions land somewhere
// and stay there for the whole gale), or null when there's no gale.
export function galeSinceOf(conditions, prev, now) {
    if (conditions.wind !== 'gale') return null;
    return (prev?.conditions?.wind === 'gale' && prev.galeSince) || now.toISOString();
}

// One run. deps: now, fetchObservation(), listVariants() -> Map(name -> etag),
// readState() -> object|null, readManifest() -> object|null, draw(drawing)
// (draws the picture from its layers and publishes it, see render.mjs),
// copyVariant(name) (the plain under, if drawing fails or there's no
// manifest), writeState(object), log().
export async function run(deps) {
    const { now, log = () => {} } = deps;
    const obs = await deps.fetchObservation();
    const observed = obs.timestamp ? new Date(obs.timestamp) : null;
    if (!observed || (now - observed) / 60000 > STALE_AFTER_MINUTES) {
        log('weather: observation missing or stale, leaving the image alone', obs.timestamp);
        return { skipped: 'stale' };
    }

    const prev = await deps.readState();
    const conditions = conditionsFrom(obs, now);
    // The cushions stay in the yard until the wind settles.
    if (prev?.conditions?.wind === 'gale' && conditions.wind === 'windy') conditions.wind = 'gale';
    const galeSince = galeSinceOf(conditions, prev, now);
    const lastRain = conditions.sky === 'rain' || conditions.sky === 'storm' ? now.toISOString() : prev?.lastRain || null;
    const wet = isWet(conditions, lastRain, now);
    const variants = await deps.listVariants();
    const christmas = isChristmasNight(now) && variants.has('christmas');
    const variant = christmas ? 'christmas' : pickVariant(conditions, new Set(variants.keys()), now);
    const etag = variants.get(variant) || null;

    // What goes on the picture: the moon, the yard things where they are today,
    // graded like the picture, and the sun's shadows on clear days.
    const manifest = deps.readManifest ? await deps.readManifest() : null;
    const entry = manifest?.[variant] || null;
    const day = conditions.time === 'day';
    const sun = sunPosition(now);
    const drawing = entry && {
        variant,
        etag,
        moon: christmas ? null : moonCell(conditions, now),
        things: [
            ...layout(entry, { now, galeSince }),
            ...[lightningFor(conditions, now)].filter(Boolean),
            ...fireworksFor(conditions, fireworksNight(now), now),
            ...(christmas ? [] : flybysFor(conditions, now)),
            ...frontCornerFor(conditions, { weekday: weekdayOf(now), hour: localHour(now) }),
            ...flyingLeavesFor(conditions, seasonOf(now), now),
            // the smoke, then Santa in front of it
            ...(christmas && christmasPhase(now)?.phase === 'parked' ? [] : [smokeFor(conditions)].filter(Boolean)),
            ...(christmas ? santaFor(christmasPhase(now)?.phase, christmasPhase(now)?.progress) : []),
        ],
        grade: entry.grade || [],
        steps: extraSteps(entry.steps || null, {
            wet,
            highClouds: conditions.sky === 'clear' && conditions.someClouds,
            frost: isFrost(conditions, localHour(now), wet),
            night: conditions.time === 'night',
        }),
        shadow: day && conditions.sky === 'clear' ? shadowVector(sun) : null,
        daylight: day,
        light: christmas ? null : lightFor(conditions.time, conditions.sky, sun),
        lamps: entry.sky === 'day' || entry.sky === 'snow-day' ? lampsFor(conditions.time, sun) : 0,
        venus: christmas ? null : venusFor(conditions.time, conditions.sky, sun, venusPosition(now)),
        stars:
            christmas || conditions.time !== 'night' ? []
            : conditions.sky === 'clear' ? [...starsFor(now, sun), ...planetsFor(now, sun)]
            : conditions.sky === 'cloudy' ? [...starsFor(now, sun), ...planetsFor(now, sun)].map((s) => ({ ...s, a: Math.round(s.a * 55) / 100 }))
            : [],
        sky: entry.sky || null,
    };
    const key = drawing ? seedOf(JSON.stringify(drawing)).toString(36) : null;

    let drawn = null;
    let changed;
    if (drawing && deps.draw) {
        changed = !prev || prev.drawn !== key;
        if (!changed) drawn = key;
        else {
            try {
                await deps.draw(drawing);
                drawn = key;
            } catch (err) {
                log('weather: drawing failed, plain picture', err.message);
                await deps.copyVariant(variant);
            }
        }
    } else {
        changed = !prev || prev.variant !== variant || prev.etag !== etag || prev.drawn;
        if (changed) await deps.copyVariant(variant);
    }
    const cell = drawn ? drawing.moon : null;

    const state = {
        variant,
        drawn,
        things: drawn ? drawing.things.map((t) => t.file) : [],
        moon: cell === null ? null : MOON_NAMES[cell],
        etag,
        alt: altText(conditions, cell),
        conditions,
        galeSince,
        lastRain,
        wet,
        station: obs.station || null,
        observed: obs.timestamp,
    };

    const { updated: _ignored, ...prevState } = prev || {};
    if (changed || JSON.stringify(prevState) !== JSON.stringify(state)) {
        await deps.writeState({ ...state, updated: now.toISOString() });
    }
    log('weather:', variant, changed ? '(new image)' : '(same image)', state.alt);
    return state;
}
