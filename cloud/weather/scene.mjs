// Draws a picture's background from its steps (the manifest's "steps",
// recorded by scripts/weather-images.sh as it builds), out of the parts in
// img/weather/parts/: the under (everything behind the yard things) and the
// over (in front of them). The same picture the build makes, made here, so
// the build's prebuilt pictures are only a fallback.
//
// Steps:
//   ["base", part]                       start the under from a base
//   ["sky", top, bottom, mask, [b, s]]   a gradient through a sky mask, then
//                                        the whole under modulated
//   ["modulate", [b, s]]                 the under modulated (HSL, percent)
//   ["over", part, "under"|"front"]      a full-frame layer over one of the two
//   ["sprite", part, x, y]               a sprite on the under, top-left at x, y
//   ["screen", part]                     a layer added as light, on the under
import sharp from 'sharp';

export const WIDTH = 2172;
export const HEIGHT = 724;
const RAW = { width: WIDTH, height: HEIGHT, channels: 4 };

const raw = async (img) => (await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;

// ImageMagick's -modulate B,S (HSL lightness and saturation, in percent), in
// place on RGBA pixels.
export function modulate(data, b, s) {
    const kb = b / 100;
    const ks = s / 100;
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255;
        const g = data[i + 1] / 255;
        const bl = data[i + 2] / 255;
        const max = Math.max(r, g, bl);
        const min = Math.min(r, g, bl);
        let h = 0;
        let sat = 0;
        let l = (max + min) / 2;
        const d = max - min;
        if (d > 0) {
            sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) h = (g - bl) / d + (g < bl ? 6 : 0);
            else if (max === g) h = (bl - r) / d + 2;
            else h = (r - g) / d + 4;
            h /= 6;
        }
        l = Math.min(1, l * kb);
        sat = Math.min(1, sat * ks);
        if (sat === 0) {
            data[i] = data[i + 1] = data[i + 2] = Math.round(l * 255);
            continue;
        }
        const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
        const p = 2 * l - q;
        const hue = (t) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1 / 6) return p + (q - p) * 6 * t;
            if (t < 1 / 2) return q;
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
            return p;
        };
        data[i] = Math.round(hue(h + 1 / 3) * 255);
        data[i + 1] = Math.round(hue(h) * 255);
        data[i + 2] = Math.round(hue(h - 1 / 3) * 255);
    }
    return data;
}

// part(name) -> PNG/WebP bytes; mask(name) -> the sky mask's bytes.
// Returns { under, over } as PNG buffers.
export async function drawBackground(steps, { part, mask }) {
    let under = null;
    let over = await raw(sharp({ create: { ...RAW, background: { r: 0, g: 0, b: 0, alpha: 0 } } }));
    const lay = async (buf, input, left = 0, top = 0) =>
        raw(sharp(buf, { raw: RAW }).composite([{ input, left, top }]));
    for (const [op, ...args] of steps) {
        if (op === 'base') {
            under = await raw(sharp(await part(args[0])).resize(WIDTH, HEIGHT));
        } else if (op === 'over') {
            const [name, where] = args;
            if (where === 'front') over = await lay(over, await part(name));
            else under = await lay(under, await part(name));
        } else if (op === 'screen') {
            under = await raw(sharp(under, { raw: RAW }).composite([{ input: await part(args[0]), blend: 'screen' }]));
        } else if (op === 'sprite') {
            const [name, x, y] = args;
            under = await lay(under, await part(name), x, y);
        } else if (op === 'sky') {
            const [top, bottom, maskName, [b, s]] = args;
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
                </linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
            const grad = await raw(sharp(Buffer.from(svg)));
            const m = await sharp(await mask(maskName)).resize(WIDTH, HEIGHT).blur(1).extractChannel(0).raw().toBuffer();
            for (let i = 0; i < m.length; i++) {
                const a = m[i] / 255;
                for (let c = 0; c < 3; c++) under[i * 4 + c] = Math.round(grad[i * 4 + c] * a + under[i * 4 + c] * (1 - a));
            }
            modulate(under, b, s);
        } else if (op === 'modulate') {
            const [[b, s]] = args;
            modulate(under, b, s);
        } else {
            throw new Error(`unknown step ${op}`);
        }
    }
    const png = (buf) => sharp(buf, { raw: RAW }).png({ compressionLevel: 1 }).toBuffer();
    return { under: await png(under), over: await png(over) };
}
