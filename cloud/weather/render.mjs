// Draws the weather picture: the under, the moon, the yard things (graded
// like the rest of the picture, with their shadows), then the over. Kept
// apart from index.mjs so sharp loads only when a picture is drawn.
import sharp from 'sharp';
import { shadowMask } from './shadow.mjs';

// spec: {
//   under, over: picture layers (webp buffers; over may be null)
//   moon: { strip, cell, size, x, y } or null
//   things: from layout() in things.mjs
//   sprite(file): a thing's PNG buffer
//   grade: [[brightness, saturation], ...] in percent, as in manifest.json
//   shadow: { dx, dy } from shadowVector(), or null (night, clouds)
//   daylight: true by day (the airborne cushions get a soft shadow below)
//   light: { side, glow, warm, dusk } from lightFor() in things.mjs, or null
//   skyMask: the picture's sky mask (PNG, white is sky), for the glow
//   lamps: { image, level }: the house's lights (on black) and how far on
//   venus: { x, y } or null
//   stars: [{ x, y, r, a }] from starsFor() in stars.mjs
// }
export async function render({
    under, over = null, moon = null, things = [], sprite, grade = [], shadow = null, daylight = false,
    light = null, skyMask = null, lamps = null, venus = null, stars = [],
}) {
    const layers = [];
    if (stars?.length) layers.push(await starfield(stars, skyMask));
    if (light?.glow && skyMask) layers.push(await glow(light, skyMask));
    if (venus) layers.push(await star(venus, skyMask));
    if (lamps?.level) {
        // dimmer is weaker: screen adds only what's brighter than black
        const input = await sharp(lamps.image).linear(lamps.level * 0.85, 0).png().toBuffer();
        layers.push({ input, left: 0, top: 0, blend: 'screen' });
    }
    if (moon) {
        const cell = await sharp(moon.strip)
            .extract({ left: moon.cell * moon.size, top: 0, width: moon.size, height: moon.size })
            .png()
            .toBuffer();
        layers.push({ input: cell, left: moon.x, top: moon.y });
    }
    const { width: W, height: H } = await sharp(under).metadata();
    // a sprite hanging off the picture's edge is cut to fit (the trash carts
    // stand with their bottoms off the bottom)
    const clip = async (input, left, top) => {
        const m = await sharp(input).metadata();
        const x0 = Math.max(0, left);
        const y0 = Math.max(0, top);
        const w = Math.min(W, left + m.width) - x0;
        const h = Math.min(H, top + m.height) - y0;
        if (w <= 0 || h <= 0) return null;
        if (x0 === left && y0 === top && w === m.width && h === m.height) return { input, left, top };
        return { input: await sharp(input).extract({ left: x0 - left, top: y0 - top, width: w, height: h }).png().toBuffer(), left: x0, top: y0 };
    };
    const brightness = grade.reduce((m, [b]) => (m * b) / 100, 1);
    const saturation = grade.reduce((m, [, s]) => (m * s) / 100, 1);
    // things marked front go after the over (lightning, blowing leaves); sky
    // ones are kept to the sky
    const front = [];
    for (const t of things) {
        const into = t.front ? front : layers;
        // a thing whose sprite isn't there yet is skipped, not fatal
        const bytes = await Promise.resolve(sprite(t.file)).catch(() => null);
        if (!bytes) continue;
        let img = sharp(bytes).resize(t.w, t.h, { fit: t.fit ? 'inside' : 'cover' });
        if (t.flop) img = img.flop();
        if (t.rotate) img = sharp(await img.png().toBuffer()).rotate(t.rotate, { background: { r: 0, g: 0, b: 0, alpha: 0 } });
        if (brightness !== 1 || saturation !== 1) img = img.modulate({ brightness, saturation });
        const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const png = await sharp(data, { raw: info }).png().toBuffer();
        const left = Math.round(t.x - (info.width - t.w) / 2);
        const top = Math.round(t.y - info.height + (info.height - t.h) / 2);
        if (t.flash && skyMask) into.push(await flash(skyMask));
        if (t.sky && skyMask) {
            into.push({ ...(await toSky(data, info, left, top, skyMask)), ...(t.blend ? { blend: t.blend } : {}) });
            continue;
        }
        if (t.airborne && daylight) {
            layers.push(await blob(info.width, left, t.y));
        } else if (shadow && !t.airborne && !t.still) {
            const alpha = new Uint8Array(info.width * info.height);
            for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
            const s = shadowMask(alpha, info.width, info.height, shadow.dx, shadow.dy);
            const input = await sharp(Buffer.from(s.data), { raw: { width: s.width, height: s.height, channels: 4 } })
                .blur(1.6)
                .png()
                .toBuffer();
            layers.push({ input, left: left + s.left, top: top + s.top });
        }
        const placed = await clip(png, left, top);
        if (placed) into.push(placed);
    }
    if (over) layers.push({ input: over, left: 0, top: 0 });
    layers.push(...front);
    const drawn = sharp(under).composite(layers);
    if (!light?.warm) return drawn.webp({ quality: 82, effort: 4 }).toBuffer();
    // golden hour: the ground, the house and the yard a little warmer (more
    // red, less blue); not the sky, which the glow takes care of
    const w = light.warm;
    const flat = await drawn.png().toBuffer();
    const { data, info } = await sharp(flat)
        .recomb([
            [1 + 0.1 * w, 0, 0],
            [0, 1 + 0.01 * w, 0],
            [0, 0, 1 - 0.22 * w],
        ])
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
    if (skyMask) {
        const sky = await sharp(skyMask).resize(info.width, info.height).extractChannel(0).raw().toBuffer();
        for (let i = 0; i < sky.length; i++) data[i * 4 + 3] = 255 - sky[i];
    }
    const warmed = await sharp(data, { raw: info }).png().toBuffer();
    return sharp(flat).composite([{ input: warmed }]).webp({ quality: 82, effort: 4 }).toBuffer();
}

// The stars: soft-edged dots, the brightest a touch bigger, kept to the sky.
async function starfield(stars, skyMask) {
    const { width, height } = await sharp(skyMask).metadata();
    const dots = stars
        .map(({ x, y, r, a, c = 'rgb(255,252,236)', planet }) =>
            (planet ? `<circle cx="${x}" cy="${y}" r="${r * 2.4}" fill="${c}" fill-opacity="0.3"/>` : '') +
            `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity="${a}"/>`)
        .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <filter id="s"><feGaussianBlur stdDeviation="0.6"/></filter><g filter="url(#s)">${dots}</g></svg>`;
    const { data } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const sky = await sharp(skyMask).resize(width, height).extractChannel(0).raw().toBuffer();
    for (let i = 0; i < sky.length; i++) data[i * 4 + 3] = Math.round((data[i * 4 + 3] * sky[i]) / 255);
    return { input: await sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer(), left: 0, top: 0 };
}

// A sprite kept to the sky (behind the trees and the house).
async function toSky(data, info, left, top, skyMask) {
    const { width, height } = await sharp(skyMask).metadata();
    const x0 = Math.max(0, left);
    const y0 = Math.max(0, top);
    const w = Math.min(width, left + info.width) - x0;
    const h = Math.min(height, top + info.height) - y0;
    const sky = await sharp(skyMask).extract({ left: x0, top: y0, width: w, height: h }).extractChannel(0).raw().toBuffer();
    const out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const s = ((y + y0 - top) * info.width + (x + x0 - left)) * 4;
            const d = (y * w + x) * 4;
            out[d] = data[s];
            out[d + 1] = data[s + 1];
            out[d + 2] = data[s + 2];
            out[d + 3] = Math.round((data[s + 3] * sky[y * w + x]) / 255);
        }
    }
    return { input: await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer(), left: x0, top: y0 };
}

// A lightning flash: the sky a little brighter for the moment.
async function flash(skyMask) {
    const { width, height } = await sharp(skyMask).metadata();
    const sky = await sharp(skyMask).extractChannel(0).raw().toBuffer();
    const out = Buffer.alloc(width * height * 4);
    for (let i = 0; i < sky.length; i++) {
        out[i * 4] = 235;
        out[i * 4 + 1] = 235;
        out[i * 4 + 2] = 255;
        out[i * 4 + 3] = Math.round(sky[i] * 0.16);
    }
    return { input: await sharp(out, { raw: { width, height, channels: 4 } }).png().toBuffer(), left: 0, top: 0, blend: 'screen' };
}

// Venus: a bright point with a soft halo, the brightest thing in the sky
// after the moon.
// Kept to the sky, so the trees stand in front of it.
async function star({ x, y }, skyMask) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">
        <filter id="b"><feGaussianBlur stdDeviation="5"/></filter>
        <circle cx="20" cy="20" r="9" fill="rgb(255,250,225)" fill-opacity="0.55" filter="url(#b)"/>
        <circle cx="20" cy="20" r="3.4" fill="rgb(255,253,240)"/></svg>`;
    const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (skyMask) {
        const sky = await sharp(skyMask).extract({ left: x - 20, top: y - 20, width: 40, height: 40 }).extractChannel(0).raw().toBuffer();
        for (let i = 0; i < sky.length; i++) data[i * 4 + 3] = Math.round((data[i * 4 + 3] * sky[i]) / 255);
    }
    return { input: await sharp(data, { raw: info }).png().toBuffer(), left: x - 20, top: y - 20 };
}

// The sunrise or sunset glow: a wide, low radial gradient centered off the
// picture's edge on the sun's side, kept to the sky by the mask. By day it's
// laid over the sky (gold to pink); after sunset it's added to the night sky
// (orange to rose), so the stars still show above it.
async function glow(light, skyMask) {
    const { width, height } = await sharp(skyMask).metadata();
    const cx = light.side === 'left' ? -200 : width + 200;
    const cy = Math.round(height * 0.5); // the treeline: the sky's bottom edge
    const [inner, outer] = light.dusk ? ['rgb(255,138,64)', 'rgb(196,78,120)'] : ['rgb(255,176,96)', 'rgb(255,128,150)'];
    const a = light.dusk ? [1, 0.75] : [0.85, 0.45];
    const band = (light.dusk ? 0.55 : 0.35) * light.glow;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="1700"
            gradientTransform="translate(${cx} ${cy}) scale(1 0.32) translate(${-cx} ${-cy})">
            <stop offset="0" stop-color="${inner}" stop-opacity="${(a[0] * light.glow).toFixed(3)}"/>
            <stop offset="0.45" stop-color="${outer}" stop-opacity="${(a[1] * light.glow).toFixed(3)}"/>
            <stop offset="1" stop-color="${outer}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="h" x1="0" y1="0" x2="0" y2="${cy}" gradientUnits="userSpaceOnUse">
            <stop offset="0.35" stop-color="${outer}" stop-opacity="0"/>
            <stop offset="1" stop-color="${inner}" stop-opacity="${band.toFixed(3)}"/>
        </linearGradient></defs>
        <rect width="100%" height="100%" fill="url(#h)"/>
        <rect width="100%" height="100%" fill="url(#g)"/></svg>`;
    const { data } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const mask = await sharp(skyMask).resize(width, height).extractChannel(0).raw().toBuffer();
    for (let i = 0; i < mask.length; i++) data[i * 4 + 3] = Math.round((data[i * 4 + 3] * mask[i]) / 255);
    const input = await sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
    return { input, left: 0, top: 0, blend: light.dusk ? 'screen' : 'over' };
}

// a soft shadow on the grass below something in the air
async function blob(width, left, y) {
    const w = width + 20;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="24">
        <filter id="b"><feGaussianBlur stdDeviation="3"/></filter>
        <ellipse cx="${w / 2}" cy="12" rx="${width / 2 - 4}" ry="5" fill="black" fill-opacity="0.35" filter="url(#b)"/></svg>`;
    return { input: Buffer.from(svg), left: left - 10, top: y - 12 };
}
