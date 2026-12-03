// Lambda entry point for the weather image: wires app.mjs to S3 and the
// National Weather Service. Runs on a schedule (every 10 minutes); no request
// comes in, nothing goes out but two S3 writes when something changed.
//
// Environment:
//   BUCKET      the site bucket (phillipharrington.com)
//   STATIONS    NWS station ids, in order, default KJNX (Smithfield, Johnston
//               County Airport), then KHRJ (Harnett County), KGSB (Goldsboro),
//               KRDU (Raleigh-Durham): when one's report is stale, the next
//   USER_AGENT  NWS asks automated clients to identify themselves
//
// Writes, both with a 5-minute cache so CloudFront and browsers keep up:
//   img/weather.webp   the picture, drawn from its layers (img/weather/<variant>.webp
//                      under, img/weather/over/<variant>.webp over, the yard
//                      things from img/weather/things/, the moon from
//                      moon-strip.png; see render.mjs), or a plain copy of the
//                      under if drawing fails
//   img/weather.json   what was picked and why, plus alt text for the image
// Drawing needs sharp, which is bundled (see deploy/weather-zip.sh); the AWS
// SDK ships with the runtime. It draws only when something changed.

import {
    S3Client,
    ListObjectsV2Command,
    GetObjectCommand,
    PutObjectCommand,
    CopyObjectCommand,
} from '@aws-sdk/client-s3';
import { run, MOON, STALE_AFTER_MINUTES } from './app.mjs';

const env = process.env;
const BUCKET = env.BUCKET;
// (the Lambda's STATION, set at provisioning, still goes first)
const STATIONS = env.STATIONS
    ? env.STATIONS.split(',').map((s) => s.trim()).filter(Boolean)
    : [...new Set([env.STATION || 'KJNX', 'KJNX', 'KHRJ', 'KGSB', 'KRDU'])];
const USER_AGENT = env.USER_AGENT || 'personal-site-weather';
const PREFIX = 'img/weather/';
const CACHE = 'public, max-age=300';
const s3 = new S3Client({});

async function fetchFrom(station) {
    const res = await fetch(`https://api.weather.gov/stations/${station}/observations/latest`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/geo+json' },
    });
    if (!res.ok) throw new Error(`NWS answered ${res.status} for ${station}`);
    return { ...(await res.json()).properties, station };
}

// The first station with a fresh report; if none is fresh, the first one's
// (stale) report, and the run leaves the picture alone.
async function fetchObservation() {
    let first = null;
    for (const station of STATIONS) {
        try {
            const obs = await fetchFrom(station);
            first ||= obs;
            const age = (Date.now() - new Date(obs.timestamp)) / 60000;
            if (obs.timestamp && age <= STALE_AFTER_MINUTES) return obs;
            console.log(`weather: ${station} is stale (${Math.round(age)} min), trying the next`);
        } catch (err) {
            console.log('weather:', err.message);
        }
    }
    if (first) return first;
    throw new Error('no station answered');
}

// Everything under img/weather/, listed once per run.
async function listAll() {
    const all = [];
    let token;
    do {
        const page = await s3.send(
            new ListObjectsV2Command({ Bucket: BUCKET, Prefix: PREFIX, ContinuationToken: token }),
        );
        all.push(...(page.Contents || []));
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return all;
}

// The pictures: img/weather/<name>.webp, or img/weather/<season>/<name>.webp
// (not the overs, the things or old moons)
function variantsFrom(all) {
    const variants = new Map();
    for (const { Key, ETag } of all) {
        if (/^img\/weather\/(moon|over|things)\//.test(Key)) continue;
        const m = /^img\/weather\/((?:[a-z]+\/)?[a-z-]+(?:\.[a-z0-9-]+)?)\.webp$/.exec(Key);
        if (m) variants.set(m[1], ETag);
    }
    return variants;
}

async function getBytes(key) {
    const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    return Buffer.from(await res.Body.transformToByteArray());
}
async function getMaybe(key) {
    try {
        return await getBytes(key);
    } catch (err) {
        if (err.name === 'NoSuchKey') return null;
        throw err;
    }
}

async function readManifest() {
    const bytes = await getMaybe(`${PREFIX}manifest.json`);
    return bytes ? JSON.parse(bytes.toString('utf8')) : null;
}

// The things' sprites, the scene's parts and the sky masks, kept between runs
// while the Lambda stays warm.
const kept = new Map();
async function keep(key) {
    if (!kept.has(key)) kept.set(key, await getBytes(key));
    return kept.get(key);
}
const sprite = (file) => keep(`${PREFIX}things/${file}.png`);
const part = (name) => keep(`${PREFIX}parts/${name}.webp`);
const mask = (name) => keep(`${PREFIX}masks/${name}.png`);

// The background: drawn from the scene's steps, or the prebuilt layers if
// there are no steps or drawing them fails.
async function background(drawing) {
    if (drawing.steps) {
        try {
            const { drawBackground } = await import('./scene.mjs');
            return await drawBackground(drawing.steps, { part, mask });
        } catch (err) {
            console.log('weather: scene failed, prebuilt background', err.message);
        }
    }
    const [under, over] = await Promise.all([
        getBytes(`${PREFIX}${drawing.variant}.webp`),
        getMaybe(`${PREFIX}over/${drawing.variant}.webp`),
    ]);
    return { under, over };
}

async function draw(drawing) {
    const { render } = await import('./render.mjs');
    const [{ under, over }, strip, skyMask, lights] = await Promise.all([
        background(drawing),
        drawing.moon === null ? null : getBytes(`${PREFIX}moon-strip.png`),
        (drawing.light || drawing.venus || drawing.stars?.length || drawing.things.some((t) => t.sky)) && drawing.sky ? mask(drawing.sky).catch(() => null) : null,
        drawing.lamps ? getMaybe(`${PREFIX}lights.webp`) : null,
    ]);
    const body = await render({
        under,
        over,
        moon: strip && { strip, cell: drawing.moon, size: MOON.cell, x: MOON.x, y: MOON.y },
        things: drawing.things,
        sprite,
        grade: drawing.grade,
        shadow: drawing.shadow,
        daylight: drawing.daylight,
        light: drawing.light,
        skyMask,
        lamps: lights && { image: lights, level: drawing.lamps },
        venus: drawing.venus,
        stars: drawing.stars,
    });
    await s3.send(
        new PutObjectCommand({
            Bucket: BUCKET,
            Key: 'img/weather.webp',
            Body: body,
            ContentType: 'image/webp',
            CacheControl: CACHE,
        }),
    );
}

async function readState() {
    try {
        const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: 'img/weather.json' }));
        return JSON.parse(await res.Body.transformToString());
    } catch (err) {
        if (err.name === 'NoSuchKey') return null;
        throw err;
    }
}

async function copyVariant(name) {
    await s3.send(
        new CopyObjectCommand({
            Bucket: BUCKET,
            Key: 'img/weather.webp',
            CopySource: `${BUCKET}/${encodeURIComponent(`${PREFIX}${name}.webp`)}`,
            MetadataDirective: 'REPLACE',
            ContentType: 'image/webp',
            CacheControl: CACHE,
        }),
    );
}

async function writeState(state) {
    await s3.send(
        new PutObjectCommand({
            Bucket: BUCKET,
            Key: 'img/weather.json',
            Body: JSON.stringify(state, null, 2),
            ContentType: 'application/json',
            CacheControl: CACHE,
        }),
    );
}

export async function handler() {
    let listing;
    const all = () => (listing ||= listAll());
    return run({
        now: new Date(),
        fetchObservation,
        listVariants: async () => variantsFrom(await all()),
        readManifest,
        draw,
        readState,
        copyVariant,
        writeState,
        log: console.log,
    });
}
