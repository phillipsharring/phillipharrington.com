// The real stars over Smithfield, for clear nights: the brighter stars of
// the northern sky (and the bright ones that rise and set around it), placed
// for the date and time. Pure logic; render.mjs draws the dots.
//
// The catalog is J2000 (right ascension in hours, declination in degrees,
// visual magnitude). Precession moves it about a degree every 72 years; that's
// going a bit too far. The picture looks north (azimuth VIEW_AZ), so the sky
// is laid out with a stereographic projection centered a third of the way up
// over Polaris: shapes keep their look, the Big Dipper wheels around the pole
// through the night and the year, and stars near the horizon slip behind the
// trees (the sky mask hides them).
import { LAT, LON, VIEW_AZ } from './things.mjs';

// [name, RA hours, Dec degrees, magnitude]
export const STARS = [
    // Ursa Major
    ['Dubhe', 11.062, 61.75, 1.8], ['Merak', 11.031, 56.38, 2.3], ['Phecda', 11.897, 53.69, 2.4],
    ['Megrez', 12.257, 57.03, 3.3], ['Alioth', 12.9, 55.96, 1.8], ['Mizar', 13.399, 54.93, 2.2],
    ['Alkaid', 13.792, 49.31, 1.9], ['Muscida', 8.504, 60.72, 3.4], ['Talitha', 8.987, 48.04, 3.1],
    ['kappa UMa', 9.06, 47.16, 3.6], ['Tania Borealis', 10.284, 42.91, 3.5], ['Tania Australis', 10.372, 41.5, 3.1],
    ['Alula Borealis', 11.308, 33.09, 3.5], ['Alula Australis', 11.303, 31.53, 3.8], ['psi UMa', 11.161, 44.5, 3.0],
    ['chi UMa', 11.767, 47.78, 3.7], ['theta UMa', 9.548, 51.68, 3.2], ['upsilon UMa', 9.849, 59.04, 3.8],
    ['23 UMa', 9.525, 63.06, 3.7],
    // Ursa Minor
    ['Polaris', 2.53, 89.26, 2.0], ['Kochab', 14.845, 74.16, 2.1], ['Pherkad', 15.345, 71.83, 3.0],
    ['Yildun', 17.537, 86.59, 4.4], ['epsilon UMi', 16.766, 82.04, 4.2], ['zeta UMi', 15.734, 77.79, 4.3],
    ['eta UMi', 16.292, 75.76, 5.0],
    // Cassiopeia
    ['Schedar', 0.675, 56.54, 2.2], ['Caph', 0.153, 59.15, 2.3], ['gamma Cas', 0.945, 60.72, 2.2],
    ['Ruchbah', 1.43, 60.24, 2.7], ['Segin', 1.907, 63.67, 3.4],
    // Cepheus
    ['Alderamin', 21.31, 62.59, 2.5], ['Alfirk', 21.478, 70.56, 3.2], ['Errai', 23.656, 77.63, 3.2],
    ['zeta Cep', 22.181, 58.2, 3.4], ['iota Cep', 22.828, 66.2, 3.5], ['delta Cep', 22.486, 58.42, 4.1],
    // Draco
    ['Eltanin', 17.943, 51.49, 2.2], ['Rastaban', 17.507, 52.3, 2.8], ['Altais', 19.209, 67.66, 3.1],
    ['Aldhibah', 17.146, 65.71, 3.2], ['Athebyne', 16.4, 61.51, 2.7], ['Edasich', 15.415, 58.97, 3.3],
    ['Thuban', 14.073, 64.38, 3.7], ['Giausar', 11.523, 69.33, 3.8], ['kappa Dra', 12.558, 69.79, 3.9],
    ['Grumium', 17.892, 56.87, 3.8], ['chi Dra', 18.351, 72.73, 3.6], ['epsilon Dra', 19.803, 70.27, 3.8],
    // Perseus
    ['Mirfak', 3.405, 49.86, 1.8], ['Algol', 3.136, 40.96, 2.1], ['zeta Per', 3.902, 31.88, 2.9],
    ['epsilon Per', 3.964, 40.01, 2.9], ['gamma Per', 3.08, 53.51, 2.9], ['delta Per', 3.715, 47.79, 3.0],
    ['eta Per', 2.845, 55.9, 3.8],
    // Auriga
    ['Capella', 5.278, 46.0, 0.1], ['Menkalinan', 5.992, 44.95, 1.9], ['Mahasim', 5.995, 37.21, 2.6],
    ['Hassaleh', 4.95, 33.17, 2.7], ['epsilon Aur', 5.033, 43.82, 3.0], ['eta Aur', 5.109, 41.23, 3.2],
    // Lyra, Cygnus
    ['Vega', 18.616, 38.78, 0.0], ['Sheliak', 18.835, 33.36, 3.5], ['Sulafat', 18.982, 32.69, 3.3],
    ['Deneb', 20.69, 45.28, 1.3], ['Sadr', 20.37, 40.26, 2.2], ['Gienah', 20.77, 33.97, 2.5],
    ['delta Cyg', 19.75, 45.13, 2.9], ['Albireo', 19.512, 27.96, 3.1],
    // Bootes, Corona Borealis, Hercules
    ['Arcturus', 14.261, 19.18, 0.0], ['Izar', 14.75, 27.07, 2.4], ['Seginus', 14.535, 38.31, 3.0],
    ['Nekkar', 15.032, 40.39, 3.5], ['Muphrid', 13.911, 18.4, 2.7], ['Alphecca', 15.578, 26.71, 2.2],
    ['Kornephoros', 16.504, 21.49, 2.8], ['zeta Her', 16.688, 31.6, 2.8], ['pi Her', 17.251, 36.81, 3.2],
    ['eta Her', 16.715, 38.92, 3.5],
    // Andromeda, Pegasus
    ['Alpheratz', 0.14, 29.09, 2.1], ['Mirach', 1.162, 35.62, 2.1], ['Almach', 2.065, 42.33, 2.1],
    ['Scheat', 23.063, 28.08, 2.4],
    // Gemini, Taurus, Lynx, Canes Venatici
    ['Castor', 7.577, 31.89, 1.6], ['Pollux', 7.755, 28.03, 1.2], ['Elnath', 5.438, 28.61, 1.7],
    ['Alcyone', 3.791, 24.11, 2.9], ['alpha Lyn', 9.351, 34.39, 3.1], ['Cor Caroli', 12.934, 38.32, 2.9],
];

// A star's altitude and azimuth (degrees) at a moment.
export function starPosition(raHours, decDeg, now, lat = LAT, lon = LON) {
    const rad = Math.PI / 180;
    const d = now / 86400000 + 2440587.5 - 2451545.0;
    const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
    const ha = (gmst * 15 + lon - raHours * 15) * rad;
    const dec = decDeg * rad;
    const phi = lat * rad;
    const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
    const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha));
    return { alt: alt / rad, az: ((az / rad) % 360 + 360) % 360 };
}

// The sky's layout in the picture: the center of the projection (looking
// north, 32° up) lands at CENTER; F sets the scale so the horizon straight
// ahead falls behind the treeline.
export const CENTER = { x: 1086, y: 150, alt: 32 };
export const F = 429;
export function project({ alt, az }) {
    const rad = Math.PI / 180;
    const a = alt * rad;
    const a0 = CENTER.alt * rad;
    const dz = ((((az - VIEW_AZ) % 360) + 540) % 360 - 180) * rad;
    const cosc = Math.sin(a0) * Math.sin(a) + Math.cos(a0) * Math.cos(a) * Math.cos(dz);
    if (cosc < -0.2) return null; // behind us
    const k = 2 / (1 + cosc);
    const x = CENTER.x + F * k * Math.cos(a) * Math.sin(dz);
    const y = CENTER.y - F * k * (Math.cos(a0) * Math.sin(a) - Math.sin(a0) * Math.cos(a) * Math.cos(dz));
    return { x, y };
}

// The stars to draw: above the horizon, inside the picture, and bright enough
// to show for how dark it is (all of these once the sun is 12° down; only the
// brightest in early twilight). Each is { x, y, r, a }: a dot's radius and
// brightness from its magnitude. Rounded so the picture only changes when a
// star moves a pixel or two.
export function starsFor(now, sun) {
    const limit = !sun || sun.alt < -12 ? 5 : sun.alt < -9 ? 3.5 : sun.alt < -6 ? 2.2 : null;
    if (limit === null) return [];
    const out = [];
    for (const [, ra, dec, mag] of STARS) {
        if (mag > limit) continue;
        const pos = starPosition(ra, dec, now);
        if (pos.alt < 0) continue;
        const p = project(pos);
        if (!p || p.x < -5 || p.x > 2177 || p.y < -5 || p.y > 420) continue;
        out.push({
            x: Math.round(p.x),
            y: Math.round(p.y),
            r: Math.round(Math.max(1.4, 4.4 - 0.6 * mag) * 10) / 10,
            a: Math.round(Math.min(1, Math.max(0.5, 1.1 - 0.11 * mag)) * 100) / 100,
        });
    }
    return out;
}
