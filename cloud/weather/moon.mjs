// Lays one cell of the moon strip on a weather picture. Kept apart from
// index.mjs so sharp (the only dependency) loads only when a moon is made.
import sharp from 'sharp';

export async function stampMoon(picture, strip, cell, { cell: size, x, y }) {
    const moon = await sharp(strip)
        .extract({ left: cell * size, top: 0, width: size, height: size })
        .png()
        .toBuffer();
    return sharp(picture)
        .composite([{ input: moon, left: x, top: y }])
        .webp({ quality: 82, effort: 6 })
        .toBuffer();
}
