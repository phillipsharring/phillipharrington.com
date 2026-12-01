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
// }
export async function render({ under, over = null, moon = null, things = [], sprite, grade = [], shadow = null, daylight = false }) {
    const layers = [];
    if (moon) {
        const cell = await sharp(moon.strip)
            .extract({ left: moon.cell * moon.size, top: 0, width: moon.size, height: moon.size })
            .png()
            .toBuffer();
        layers.push({ input: cell, left: moon.x, top: moon.y });
    }
    const brightness = grade.reduce((m, [b]) => (m * b) / 100, 1);
    const saturation = grade.reduce((m, [, s]) => (m * s) / 100, 1);
    for (const t of things) {
        let img = sharp(await sprite(t.file)).resize(t.w, t.h);
        if (t.rotate) img = sharp(await img.png().toBuffer()).rotate(t.rotate, { background: { r: 0, g: 0, b: 0, alpha: 0 } });
        if (brightness !== 1 || saturation !== 1) img = img.modulate({ brightness, saturation });
        const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const png = await sharp(data, { raw: info }).png().toBuffer();
        const left = Math.round(t.x - (info.width - t.w) / 2);
        const top = Math.round(t.y - info.height + (info.height - t.h) / 2);
        if (t.airborne && daylight) {
            layers.push(await blob(info.width, left, t.y));
        } else if (shadow && !t.airborne) {
            const alpha = new Uint8Array(info.width * info.height);
            for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
            const s = shadowMask(alpha, info.width, info.height, shadow.dx, shadow.dy);
            const input = await sharp(Buffer.from(s.data), { raw: { width: s.width, height: s.height, channels: 4 } })
                .blur(1.6)
                .png()
                .toBuffer();
            layers.push({ input, left: left + s.left, top: top + s.top });
        }
        layers.push({ input: png, left, top });
    }
    if (over) layers.push({ input: over, left: 0, top: 0 });
    return sharp(under).composite(layers).webp({ quality: 82, effort: 4 }).toBuffer();
}

// a soft shadow on the grass below something in the air
async function blob(width, left, y) {
    const w = width + 20;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="24">
        <filter id="b"><feGaussianBlur stdDeviation="3"/></filter>
        <ellipse cx="${w / 2}" cy="12" rx="${width / 2 - 4}" ry="5" fill="black" fill-opacity="0.35" filter="url(#b)"/></svg>`;
    return { input: Buffer.from(svg), left: left - 10, top: y - 12 };
}
