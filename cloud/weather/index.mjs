// Lambda entry point for the weather image: wires app.mjs to S3 and the
// National Weather Service. Runs on a schedule (every 10 minutes); no request
// comes in, nothing goes out but two S3 writes when something changed. The
// AWS SDK ships with the Lambda Node.js runtime, so there is nothing to bundle.
//
// Environment:
//   BUCKET      the site bucket (phillipharrington.com)
//   STATION     NWS station id, default KJNX (Smithfield, Johnston County Airport)
//   USER_AGENT  NWS asks automated clients to identify themselves
//
// Writes, both with a 5-minute cache so CloudFront and browsers keep up:
//   img/weather.webp   a copy of img/weather/<variant>.webp
//   img/weather.json   what was picked and why, plus alt text for the image

import {
    S3Client,
    ListObjectsV2Command,
    GetObjectCommand,
    PutObjectCommand,
    CopyObjectCommand,
} from '@aws-sdk/client-s3';
import { run } from './app.mjs';

const env = process.env;
const BUCKET = env.BUCKET;
const STATION = env.STATION || 'KJNX';
const USER_AGENT = env.USER_AGENT || 'personal-site-weather';
const PREFIX = 'img/weather/';
const CACHE = 'public, max-age=300';
const s3 = new S3Client({});

async function fetchObservation() {
    const res = await fetch(`https://api.weather.gov/stations/${STATION}/observations/latest`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/geo+json' },
    });
    if (!res.ok) throw new Error(`NWS answered ${res.status}`);
    return (await res.json()).properties;
}

async function listVariants() {
    const variants = new Map();
    let token;
    do {
        const page = await s3.send(
            new ListObjectsV2Command({ Bucket: BUCKET, Prefix: PREFIX, ContinuationToken: token }),
        );
        for (const { Key, ETag } of page.Contents || []) {
            // img/weather/<name>.webp, or img/weather/<season>/<name>.webp
            const m = /^img\/weather\/((?:[a-z]+\/)?[a-z-]+(?:\.[a-z0-9-]+)?)\.webp$/.exec(Key);
            if (m) variants.set(m[1], ETag);
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return variants;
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
    return run({
        now: new Date(),
        fetchObservation,
        listVariants,
        readState,
        copyVariant,
        writeState,
        log: console.log,
    });
}
