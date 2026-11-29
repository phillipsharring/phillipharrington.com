// The weather image: pure logic, no AWS. index.mjs wires it to S3 and the
// National Weather Service; app.test.mjs tests it with plain objects.
//
// Every run reads the latest observation from the Smithfield airport station,
// turns it into four dimensions, and picks the most specific image that exists:
//
//   time  day | night
//   sky   clear | cloudy | rain | storm | snow | fog
//   temp  cold (under 40°F) | hot (over 85°F) | (mild: left out of the name)
//   wind  windy (20 mph, or gusts of 30) | (calm: left out of the name)
//
// Image names are the dimensions joined with hyphens, mild and calm left out:
// day-clear, night-rain-cold, day-clear-hot-windy, ... Every intersection has a
// name (2 x 6 x 3 x 2 = 72 at most), and any of them can be added at any time:
// a missing one falls back to the next most specific (see candidates()).

export const SKIES = ['clear', 'cloudy', 'rain', 'storm', 'snow', 'fog'];
export const COLD_BELOW_F = 40;
export const HOT_ABOVE_F = 85;
export const WINDY_MPH = 20;
export const GUSTY_MPH = 30;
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
    const temp = tempF === null ? 'mild' : tempF < COLD_BELOW_F ? 'cold' : tempF > HOT_ABOVE_F ? 'hot' : 'mild';

    const kmh = value(obs.windSpeed);
    const gustKmh = value(obs.windGust);
    const windMph = kmh === null ? null : Math.round(kmh * KMH_TO_MPH);
    const gustMph = gustKmh === null ? null : Math.round(gustKmh * KMH_TO_MPH);
    const windy =
        (code || '').startsWith('wind_') || (windMph ?? 0) >= WINDY_MPH || (gustMph ?? 0) >= GUSTY_MPH;

    return {
        time,
        sky,
        temp,
        wind: windy ? 'windy' : 'calm',
        tempF,
        windMph,
        gustMph,
        text: obs.textDescription || '',
    };
}

const name = (...parts) => parts.filter(Boolean).join('-');

// Most specific first. Mild and calm aren't in names, so they drop out on
// their own. Wind goes before temperature: a windy cold night falls back to
// the cold night before the windy one.
export function candidates({ time, sky, temp, wind }) {
    const t = temp === 'mild' ? null : temp;
    const w = wind === 'calm' ? null : wind;
    const list = [
        name(time, sky, t, w),
        name(time, sky, t),
        name(time, sky, w),
        name(time, sky),
        name(sky, t, w),
        name(sky, t),
        name(sky),
        name(time),
        'default',
    ];
    return [...new Set(list)];
}

export function pickVariant(conditions, available) {
    return candidates(conditions).find((n) => available.has(n)) || 'default';
}

export function altText(c) {
    const words = c.text ? c.text.toLowerCase() : c.sky;
    const temp = c.tempF === null ? '' : `${c.tempF}°F and `;
    const windy = c.wind === 'windy' ? ', and windy' : '';
    return `The weather in Smithfield, NC, right now: ${temp}${words}${windy}.`;
}

// One run. deps: now, fetchObservation(), listVariants() -> Map(name -> etag),
// readState() -> object|null, copyVariant(name), writeState(object), log().
export async function run(deps) {
    const { now, log = () => {} } = deps;
    const obs = await deps.fetchObservation();
    const observed = obs.timestamp ? new Date(obs.timestamp) : null;
    if (!observed || (now - observed) / 60000 > STALE_AFTER_MINUTES) {
        log('weather: observation missing or stale, leaving the image alone', obs.timestamp);
        return { skipped: 'stale' };
    }

    const conditions = conditionsFrom(obs, now);
    const variants = await deps.listVariants();
    const variant = pickVariant(conditions, new Set(variants.keys()));
    const state = {
        variant,
        etag: variants.get(variant) || null,
        alt: altText(conditions),
        conditions,
        observed: obs.timestamp,
    };

    const prev = await deps.readState();
    const imageChanged = !prev || prev.variant !== state.variant || prev.etag !== state.etag;
    if (imageChanged) await deps.copyVariant(variant);

    const { updated: _ignored, ...prevState } = prev || {};
    if (imageChanged || JSON.stringify(prevState) !== JSON.stringify(state)) {
        await deps.writeState({ ...state, updated: now.toISOString() });
    }
    log('weather:', variant, imageChanged ? '(new image)' : '(same image)', state.alt);
    return state;
}
