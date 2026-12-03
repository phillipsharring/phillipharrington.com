// The real stars over Smithfield, for clear nights: the brighter stars of
// the northern sky (and the bright ones that rise and set around it), placed
// for the date and time. Pure logic; render.mjs draws the dots.
//
// The catalog is J2000 (right ascension in hours, declination in degrees,
// visual magnitude). Precession moves it about a degree every 72 years; that's
// going a bit too far. The picture looks northeast (azimuth VIEW_AZ); see
// project() for the layout. The Big Dipper wheels around the pole through the
// night and the year, and stars near the horizon slip behind the trees (the
// sky mask hides them).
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
    // the rest of the Pleiades, Taurus
    ['Electra', 3.747, 24.11, 3.7], ['Atlas', 3.819, 24.05, 3.6], ['Maia', 3.764, 24.37, 3.9],
    ['Merope', 3.772, 23.95, 4.1], ['Taygeta', 3.753, 24.47, 4.3], ['Aldebaran', 4.599, 16.51, 0.9],
    ['zeta Tau', 5.627, 21.14, 3.0], ['Ain', 4.477, 19.18, 3.5], ['theta2 Tau', 4.478, 15.87, 3.4],
    ['gamma Tau', 4.33, 15.63, 3.6], ['lambda Tau', 4.011, 12.49, 3.4],
    // Orion, the Dogs, Hydra
    ['Betelgeuse', 5.919, 7.41, 0.5], ['Rigel', 5.242, -8.2, 0.1], ['Bellatrix', 5.419, 6.35, 1.6],
    ['Mintaka', 5.533, -0.3, 2.2], ['Alnilam', 5.603, -1.2, 1.7], ['Alnitak', 5.679, -1.94, 1.8],
    ['Saiph', 5.796, -9.67, 2.1], ['Meissa', 5.585, 9.93, 3.4], ['Procyon', 7.655, 5.22, 0.4],
    ['Gomeisa', 7.453, 8.29, 2.9], ['Sirius', 6.752, -16.72, -1.5], ['Alphard', 9.46, -8.66, 2.0],
    // Gemini, Cancer
    ['Alhena', 6.629, 16.4, 1.9], ['Mebsuta', 6.383, 25.13, 3.0], ['Tejat', 6.383, 22.51, 2.9],
    ['Propus', 6.248, 22.51, 3.3], ['Wasat', 7.335, 21.98, 3.5], ['Mekbuda', 7.068, 20.57, 3.8],
    ['kappa Gem', 7.741, 24.4, 3.6], ['Alzirr', 6.755, 12.9, 3.4], ['Al Tarf', 8.275, 9.19, 3.5],
    ['Asellus Australis', 8.745, 18.15, 3.9],
    // Leo, Virgo, Coma
    ['Regulus', 10.14, 11.97, 1.4], ['Denebola', 11.818, 14.57, 2.1], ['Algieba', 10.333, 19.84, 2.0],
    ['Zosma', 11.235, 20.52, 2.6], ['Chertan', 11.237, 15.43, 3.3], ['Adhafera', 10.278, 23.42, 3.4],
    ['epsilon Leo', 9.764, 23.77, 3.0], ['Rasalas', 9.879, 26.01, 3.9], ['eta Leo', 10.122, 16.76, 3.5],
    ['Spica', 13.42, -11.16, 1.0], ['Vindemiatrix', 13.036, 10.96, 2.8], ['Porrima', 12.694, -1.45, 2.7],
    ['Minelauva', 12.927, 3.4, 3.4], ['beta Com', 13.198, 27.88, 4.3],
    // Pegasus, Andromeda, Aries, Triangulum, Cetus
    ['Markab', 23.079, 15.21, 2.5], ['Algenib', 0.22, 15.18, 2.8], ['Enif', 21.736, 9.88, 2.4],
    ['Homam', 22.691, 10.83, 3.4], ['Matar', 22.717, 30.22, 2.9], ['Sadalbari', 22.833, 24.6, 3.5],
    ['Biham', 22.17, 6.2, 3.5], ['delta And', 0.655, 30.86, 3.3], ['Hamal', 2.12, 23.46, 2.0],
    ['Sheratan', 1.911, 20.81, 2.6], ['Mesarthim', 1.892, 19.29, 3.9], ['beta Tri', 2.159, 34.99, 3.0],
    ['Mothallah', 1.885, 29.58, 3.4], ['Menkar', 3.038, 4.09, 2.5], ['Diphda', 0.727, -17.99, 2.0],
    // Aquila, Delphinus, Sagitta, Ophiuchus, Serpens, more Hercules
    ['Altair', 19.846, 8.87, 0.8], ['Tarazed', 19.771, 10.61, 2.7], ['Alshain', 19.922, 6.41, 3.7],
    ['zeta Aql', 19.09, 13.86, 3.0], ['delta Aql', 19.425, 3.11, 3.4], ['lambda Aql', 19.104, -4.88, 3.4],
    ['Rotanev', 20.626, 14.6, 3.6], ['Sualocin', 20.661, 15.91, 3.8], ['gamma Sge', 19.979, 19.49, 3.5],
    ['Rasalhague', 17.582, 12.56, 2.1], ['Cebalrai', 17.724, 4.57, 2.8], ['Yed Prior', 16.239, -3.69, 2.7],
    ['zeta Oph', 16.619, -10.57, 2.6], ['eta Oph', 17.173, -15.72, 2.4], ['kappa Oph', 16.961, 9.38, 3.2],
    ['Unukalhai', 15.738, 6.43, 2.6], ['Rasalgethi', 17.244, 14.39, 3.1], ['delta Her', 17.251, 24.84, 3.1],
    ['mu Her', 17.774, 27.72, 3.4], ['epsilon Her', 17.005, 30.93, 3.9],
    // a few more in the north
    ['zeta Cyg', 21.216, 30.23, 3.2], ['iota Cyg', 19.495, 51.73, 3.8], ['kappa Cyg', 19.285, 53.37, 3.8],
    ['alpha Lac', 22.521, 50.28, 3.8], ['beta Cam', 5.057, 60.44, 4.0], ['alpha Cam', 4.901, 66.34, 4.3],
    ['38 Lyn', 9.314, 36.8, 3.8], ['rho Boo', 14.53, 30.37, 3.6], ['beta CrB', 15.464, 29.11, 3.7],
    ['Chara', 12.562, 41.36, 4.3],
    // low in the south, for the picture's far edges (south-southeast and
    // south-southwest): Lepus, Eridanus, Cetus, Canis Major, Corvus, Libra,
    // Scorpius, Sagittarius, Capricornus, Aquarius, Fomalhaut
    ['Arneb', 5.546, -17.82, 2.6], ['Nihal', 5.471, -20.76, 2.8], ['Cursa', 5.131, -5.09, 2.8],
    ['Zaurak', 3.967, -13.51, 2.9], ['Rana', 3.721, -9.76, 3.5], ['Baten Kaitos', 1.858, -10.33, 3.7],
    ['eta Cet', 1.143, -10.18, 3.5], ['Mira', 2.322, -2.98, 3.0], ['gamma Cet', 2.722, 3.24, 3.5],
    ['Mirzam', 6.378, -17.96, 2.0], ['Adhara', 6.977, -28.97, 1.5], ['Wezen', 7.14, -26.39, 1.8],
    ['Aludra', 7.402, -29.3, 2.4], ['Gienah Crv', 12.263, -17.54, 2.6], ['Kraz', 12.573, -23.4, 2.7],
    ['Algorab', 12.498, -16.52, 2.9], ['Zubeneschamali', 15.283, -9.38, 2.6], ['Zubenelgenubi', 14.848, -16.04, 2.8],
    ['Antares', 16.49, -26.43, 1.0], ['Dschubba', 16.006, -22.62, 2.3], ['Acrab', 16.091, -19.81, 2.6],
    ['Kaus Australis', 18.403, -34.38, 1.8], ['Nunki', 18.921, -26.3, 2.0], ['Kaus Borealis', 18.466, -25.42, 2.8],
    ['Deneb Algedi', 21.784, -16.13, 2.9], ['Dabih', 20.35, -14.78, 3.1], ['Sadalsuud', 21.526, -5.57, 2.9],
    ['Sadalmelik', 22.096, -0.32, 3.0], ['Fomalhaut', 22.961, -29.62, 1.2],
    // fainter ones, to fill in the shapes
    ['eta Cyg', 19.938, 35.08, 3.9], ['pi And', 0.614, 33.72, 4.4], ['mu And', 0.946, 38.5, 3.9],
    ['eta Cas', 0.818, 57.82, 3.4], ['lambda Gem', 7.301, 16.54, 3.6], ['iota Gem', 7.429, 27.8, 3.8],
    ['upsilon Gem', 7.598, 26.9, 4.1], ['iota Leo', 11.398, 10.53, 4.0], ['delta Boo', 15.258, 33.31, 3.5],
    ['lambda Her', 17.513, 26.11, 4.4], ['theta Her', 17.938, 37.25, 3.9], ['iota Her', 17.657, 46.01, 3.8],
    ['tau Her', 16.33, 46.31, 3.9], ['sigma Her', 16.568, 42.44, 4.2], ['delta2 Lyr', 18.908, 36.9, 4.3],
    ['zeta Lyr', 18.746, 37.61, 4.3], ['theta Aql', 20.188, -0.82, 3.2], ['eta Aql', 19.874, 1.01, 3.9],
    ['theta Dra', 16.032, 58.56, 4.0], ['eta Cep', 20.755, 61.84, 3.4], ['epsilon Cep', 22.25, 57.04, 4.2],
    ['Saclateni', 5.041, 41.08, 3.7], ['31 Lyn', 8.381, 43.19, 4.3],
    // more of the southern sky, for the right side (the picture looks northeast)
    ['Deneb Kaitos', 0.727, -17.99, 2.0], ['iota Cet', 0.324, -8.82, 3.6], ['eta Cet', 1.143, -10.18, 3.4],
    ['tau Cet', 1.734, -15.94, 3.5], ['Zaurak', 3.967, -13.51, 2.9], ['Phact', 5.661, -34.07, 2.6],
    ['Furud', 6.338, -30.06, 3.0], ['Muliphein', 7.062, -15.63, 4.1], ['Wasat', 7.335, 21.98, 3.5],
    ['Alkes', 10.996, -18.30, 4.1], ['Alchiba', 12.140, -24.73, 4.0], ['Minkar', 12.169, -22.62, 3.0],
    ['Zaniah', 12.332, -0.67, 3.9], ['Heze', 13.578, -0.60, 3.4], ['Fang', 15.981, -26.11, 2.9],
    ['Alniyat', 16.353, -25.59, 2.9], ['Paikauhale', 16.598, -28.22, 2.8], ['Larawag', 16.836, -34.29, 2.3],
    ['Sabik', 17.173, -15.72, 2.4], ['theta Oph', 17.367, -25.00, 3.3], ['Shaula', 17.560, -37.10, 1.6],
    ['Alnasl', 18.097, -30.42, 3.0], ['Kaus Media', 18.350, -29.83, 2.7], ['Ascella', 19.044, -29.88, 2.6],
    ['tau Sgr', 19.116, -27.67, 3.3], ['Algiedi', 20.300, -12.54, 3.6], ['Nashira', 21.668, -16.66, 3.7],
    ['Skat', 22.911, -15.82, 3.3],
];

// A little color for the stars that have it (most are white enough):
// orange giants, yellow ones, and the blue-white ones.
const COLORS = {
    Arcturus: 'rgb(255,214,170)', Aldebaran: 'rgb(255,200,160)', Betelgeuse: 'rgb(255,190,150)',
    Antares: 'rgb(255,180,150)', Pollux: 'rgb(255,226,180)', Capella: 'rgb(255,240,200)',
    Kochab: 'rgb(255,215,175)', Dubhe: 'rgb(255,228,190)', Schedar: 'rgb(255,222,185)', Mirach: 'rgb(255,205,170)',
    Rigel: 'rgb(210,225,255)', Vega: 'rgb(220,232,255)', Deneb: 'rgb(230,238,255)', Sirius: 'rgb(220,232,255)',
    Spica: 'rgb(210,225,255)', Regulus: 'rgb(220,230,255)', Altair: 'rgb(235,240,255)',
};
const WHITE = 'rgb(255,252,236)';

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

// The sky's layout in the picture: a Mercator projection, so the horizon is
// flat along the treeline (HORIZON) and shapes keep their look. Azimuth runs
// left to right, north (well, VIEW_AZ) in the middle; K sets the scale so
// Polaris, 35° up, sits about a third of the way down. The picture is very
// wide for how high the pole is, so it takes in most of the horizon: the
// edges look out to the south-southwest and south-southeast. It's a
// storybook.
export const CENTER_X = 1086;
export const HORIZON = 400;
export const K = 408;
export function project({ alt, az }) {
    const rad = Math.PI / 180;
    if (alt < 0 || alt > 85) return null;
    const dz = ((((az - VIEW_AZ) % 360) + 540) % 360 - 180) * rad;
    return {
        x: CENTER_X + K * dz,
        y: HORIZON - K * Math.log(Math.tan(Math.PI / 4 + (alt * rad) / 2)),
    };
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
    for (const [name, ra, dec, mag] of STARS) {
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
            c: COLORS[name] || WHITE,
        });
    }
    return out;
}

// ---------------------------------------------------------------- the planets

// Mars, Jupiter and Saturn, where they really are: each orbit (and the
// Earth's) from its J2000 elements, Kepler's equation solved, the ecliptic
// longitude seen from here, then placed like a star. Good to a degree or so
// (their tilts out of the ecliptic are left out). Venus is set apart (in
// things.mjs, a storybook evening and morning star); Mercury hugs the sun.
// [name, a (AU), e, L0, L per century, perihelion longitude, its rate, color,
// size, brightness]
const PLANETS = [
    ['Mars', 1.52368, 0.0934, -4.5534, 19140.3027, -23.9436, 0.4444, 'rgb(255,140,95)', 4.2, 1],
    ['Jupiter', 5.2026, 0.04849, 34.3965, 3034.7461, 14.7285, 0.2125, 'rgb(255,246,222)', 5.4, 1],
    ['Saturn', 9.55491, 0.05551, 49.9554, 1222.4936, 92.5989, -0.4189, 'rgb(255,228,165)', 4.4, 1],
];
const EARTH = [1.0, 0.01671, 100.4646, 35999.3724, 102.9377, 0.3236];

// heliocentric ecliptic x, y (AU) of an orbit at T (Julian centuries)
function orbit([a, e, L0, Lr, w0, wr], T) {
    const rad = Math.PI / 180;
    const w = (w0 + wr * T) * rad;
    const M = ((((L0 + Lr * T) * rad - w) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    let E = M;
    for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const v = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
    const r = a * (1 - e * Math.cos(E));
    return [r * Math.cos(v + w), r * Math.sin(v + w)];
}

// Each planet's place in the sky: altitude, azimuth and the right ascension
// and declination it's at (from its ecliptic longitude).
export function planetPositions(now) {
    const rad = Math.PI / 180;
    const T = (now / 86400000 + 2440587.5 - 2451545.0) / 36525;
    const [ex, ey] = orbit(EARTH, T);
    const eps = 23.439 * rad;
    return PLANETS.map(([name, a, e, L0, Lr, w0, wr, color, size, bright]) => {
        const [px, py] = orbit([a, e, L0, Lr, w0, wr], T);
        const lon = Math.atan2(py - ey, px - ex);
        const ra = Math.atan2(Math.cos(eps) * Math.sin(lon), Math.cos(lon));
        const dec = Math.asin(Math.sin(eps) * Math.sin(lon));
        const raHours = ((((ra / rad) % 360) + 360) % 360) / 15;
        return { name, color, size, bright, raHours, dec: dec / rad, ...starPosition(raHours, dec / rad, now) };
    });
}

// The planets to draw (with the stars), once it's dark enough (they're
// bright: from the sun 4° down), when they're up. Where the real one lands
// in the picture, there; most of the time it's high in the south, out of
// frame (we look north), so, like Venus, it's set in the open sky on its side
// (east on the right, west on the left), as high as it really is, and off
// the moon. { x, y, r, a, c, planet }.
const SIDE = { east: [1530, 1640, 1750], west: [650, 740, 830] };
export function planetsFor(now, sun) {
    if (sun && sun.alt > -4) return [];
    const out = [];
    const used = { east: 0, west: 0 };
    for (const p of planetPositions(now)) {
        if (p.alt < 3) continue;
        // the real spot, if it's open sky: right of the tree, over the
        // treeline, not up against the top, off the moon
        let q = project(p);
        const open = (o) => o && o.x > 470 && o.x < 2150 && o.y > 30 && o.y < 255 && !(o.x > 1760 && o.x < 1990 && o.y < 220);
        if (!open(q)) {
            const side = p.az < 180 ? 'east' : 'west';
            const y = 250 - (Math.min(p.alt, 80) / 80) * 190;
            const x = SIDE[side][used[side]++ % 3];
            q = { x, y };
        }
        out.push({ x: Math.round(q.x), y: Math.round(q.y), r: p.size, a: p.bright, c: p.color, planet: p.name });
    }
    return out;
}
