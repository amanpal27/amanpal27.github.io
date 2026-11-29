/* Astronomy for the observatory scene: where things are over IIT Kanpur, now.
   Sidereal time from the IAU GMST polynomial; Sun and Moon from the
   low-precision formulae of the Astronomical Almanac; planets from the JPL
   Keplerian elements (Standish, valid 1800-2050). Precession and refraction
   are ignored, which is fine at the size of this chart. */
(function () {
  "use strict";
  const AP = window.AP;
  const LAT = 26.5123, LON = 80.2329; // IIT Kanpur
  const D = Math.PI / 180;
  const mod = (x, m) => ((x % m) + m) % m;

  const julian = (ms) => ms / 86400000 + 2440587.5;
  const gmst = (jd) => mod(280.46061837 + 360.98564736629 * (jd - 2451545.0), 360);

  function horiz(raDeg, decDeg, lst) {
    const H = (lst - raDeg) * D, d = decDeg * D, p = LAT * D;
    const sa = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(H);
    const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H));
    return [Math.asin(AP.clamp(sa, -1, 1)) / D, mod(az / D, 360)];
  }
  function equatorial(alt, az, lst) {
    const a = alt * D, A = az * D, p = LAT * D;
    const sd = Math.sin(a) * Math.sin(p) + Math.cos(a) * Math.cos(p) * Math.cos(A);
    const H = Math.atan2(-Math.sin(A) * Math.cos(a), Math.sin(a) * Math.cos(p) - Math.cos(a) * Math.sin(p) * Math.cos(A));
    return [mod(lst - H / D, 360), Math.asin(AP.clamp(sd, -1, 1)) / D];
  }

  // ICRS -> Galactic rotation
  const GM = [
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [0.4941094279, -0.44482963, 0.7469822445],
    [-0.867666149, -0.1980763734, 0.4559837762],
  ];
  function toGal(ra, dec) {
    const a = ra * D, d = dec * D;
    const v = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
    const g = GM.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
    return [mod(Math.atan2(g[1], g[0]) / D, 360), Math.asin(AP.clamp(g[2], -1, 1)) / D];
  }
  function fromGal(l, b) {
    const L = l * D, B = b * D;
    const g = [Math.cos(B) * Math.cos(L), Math.cos(B) * Math.sin(L), Math.sin(B)];
    const v = [0, 1, 2].map((i) => GM[0][i] * g[0] + GM[1][i] * g[1] + GM[2][i] * g[2]);
    return [mod(Math.atan2(v[1], v[0]) / D, 360), Math.asin(AP.clamp(v[2], -1, 1)) / D];
  }
  // rough Milky Way DM: plane-parallel disk, deeper toward the inner Galaxy, plus a halo
  function dmMW(l, b) {
    const sb = Math.max(Math.abs(Math.sin(b * D)), 0.02);
    const lw = mod(l + 180, 360) - 180;
    const cap = 300 + 1200 * Math.exp(-Math.pow(lw / 35, 2));
    return Math.min(30 / sb, cap) + 40;
  }

  function sun(jd) {
    const n = jd - 2451545.0;
    const L = mod(280.46 + 0.9856474 * n, 360);
    const g = mod(357.528 + 0.9856003 * n, 360) * D;
    const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D;
    const eps = (23.439 - 4e-7 * n) * D;
    return {
      ra: mod(Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / D, 360),
      dec: Math.asin(Math.sin(eps) * Math.sin(lam)) / D,
      lam: mod(lam / D, 360),
    };
  }
  function moon(jd) {
    const T = (jd - 2451545.0) / 36525;
    const s = (x) => Math.sin(x * D);
    const lam = 218.32 + 481267.881 * T + 6.29 * s(135.0 + 477198.87 * T) - 1.27 * s(259.3 - 413335.36 * T) +
      0.66 * s(235.7 + 890534.22 * T) + 0.21 * s(269.9 + 954397.74 * T) - 0.19 * s(357.5 + 35999.05 * T) -
      0.11 * s(186.5 + 966404.03 * T);
    const bet = 5.13 * s(93.3 + 483202.02 * T) + 0.28 * s(228.2 + 960400.89 * T) - 0.28 * s(318.3 + 6003.15 * T) -
      0.17 * s(217.6 - 407332.21 * T);
    const eps = 23.439 * D, l = lam * D, b = bet * D;
    return {
      ra: mod(Math.atan2(Math.sin(l) * Math.cos(eps) - Math.tan(b) * Math.sin(eps), Math.cos(l)) / D, 360),
      dec: Math.asin(Math.sin(b) * Math.cos(eps) + Math.cos(b) * Math.sin(eps) * Math.sin(l)) / D,
      lam: mod(lam, 360),
      bet,
    };
  }
  // a, e, I, L, long. perihelion, long. node, then rates per Julian century
  const EL = {
    Mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
    Venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
    Earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
    Mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
    Jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
    Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  };
  function helio(el, T) {
    const a = el[0] + el[6] * T, e = el[1] + el[7] * T, I = (el[2] + el[8] * T) * D;
    const L = el[3] + el[9] * T, wb = el[4] + el[10] * T, O = el[5] + el[11] * T;
    const M = mod(L - wb, 360) * D, om = (wb - O) * D, Om = O * D;
    let E = M + e * Math.sin(M);
    for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const co = Math.cos(om), so = Math.sin(om), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(I), sI = Math.sin(I);
    return [
      (co * cO - so * sO * cI) * xp + (-so * cO - co * sO * cI) * yp,
      (co * sO + so * cO * cI) * xp + (-so * sO + co * cO * cI) * yp,
      so * sI * xp + co * sI * yp,
    ];
  }
  function planet(name, jd) {
    const T = (jd - 2451545.0) / 36525;
    const p = helio(EL[name], T), e = helio(EL.Earth, T);
    const x = p[0] - e[0], y = p[1] - e[1], z = p[2] - e[2];
    const eps = 23.43928 * D;
    const Y = y * Math.cos(eps) - z * Math.sin(eps), Z = y * Math.sin(eps) + z * Math.cos(eps);
    return { ra: mod(Math.atan2(Y, x) / D, 360), dec: Math.atan2(Z, Math.hypot(x, Y)) / D, dist: Math.hypot(x, y, z) };
  }
  AP.skyMath = { julian, gmst, horiz, equatorial, toGal, fromGal, sun, moon, planet, dmMW, LAT, LON };

})();
