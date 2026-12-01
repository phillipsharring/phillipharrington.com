// A thing's shadow on the grass, from its outline. Pure pixel math, no sharp,
// so it can be tested; render.mjs blurs it and lays it under the thing.
//
// alpha: the thing's alpha channel (w x h, one byte a pixel). dx, dy: where
// the top of the thing's shadow lands, per pixel of height, from its bottom
// edge (see shadowVector in things.mjs). Each opaque pixel at height t above
// the bottom lands at (x + t dx, bottom + t dy), smeared a little up the hill
// for the thing's depth, so a shadow off to the side isn't a one-pixel line.
// Returns an RGBA buffer (black, at opacity), its size, and its top-left
// corner relative to the thing's top-left.
export function shadowMask(alpha, w, h, dx, dy, { opacity = 0.25, depth = 0.12, pad = 4 } = {}) {
    const bottom = h - 1;
    const reach = bottom;
    const thick = Math.max(1, Math.round(h * depth));
    const minX = Math.floor(Math.min(0, reach * dx)) - pad;
    const maxX = Math.ceil(w - 1 + Math.max(0, reach * dx)) + pad;
    const minY = Math.floor(bottom + Math.min(0, reach * dy)) - thick - pad;
    const maxY = Math.ceil(bottom + Math.max(0, reach * dy)) + pad;
    const W = maxX - minX + 1;
    const H = maxY - minY + 1;
    const out = new Uint8Array(W * H * 4);
    const a = Math.round(255 * opacity);
    for (let y = 0; y < h; y++) {
        const t = bottom - y;
        for (let x = 0; x < w; x++) {
            if (alpha[y * w + x] < 128) continue;
            const X = Math.round(x + t * dx) - minX;
            const Y = Math.round(bottom + t * dy) - minY;
            for (let k = 0; k < thick; k++) {
                const i = ((Y - k) * W + X) * 4 + 3;
                if (i >= 0 && i < out.length) out[i] = a;
            }
        }
    }
    return { data: out, width: W, height: H, left: minX, top: minY };
}
