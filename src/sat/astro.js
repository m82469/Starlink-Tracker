// Небольшая астрономия: направления на Солнце и Луну в инерциальной системе (ECI, J2000-ish)
// и перевод в систему координат сцены three.js.
//
// Сцена: ось Y — на северный полюс, Земля радиусом 1. ECI (x, y, z) -> three (x, z, -y).

export const EARTH_RADIUS_KM = 6371;
const DEG = Math.PI / 180;

export function julianDate(ms) {
  return ms / 86400000 + 2440587.5;
}

// Единичный вектор на Солнце в ECI (низкоточная формула Astronomical Almanac, ~0.01°)
export function sunEci(ms) {
  const n = julianDate(ms) - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * DEG;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const eps = (23.439 - 0.0000004 * n) * DEG;
  return [Math.cos(lambda), Math.cos(eps) * Math.sin(lambda), Math.sin(eps) * Math.sin(lambda)];
}

// Единичный вектор на Луну в ECI (упрощённая теория, точность ~1°, для картинки достаточно)
export function moonEci(ms) {
  const T = (julianDate(ms) - 2451545.0) / 36525;
  const L = 218.3164591 + 481267.88134236 * T;
  const M = (134.9634114 + 477198.8676313 * T) * DEG;
  const F = (93.2720993 + 483202.0175273 * T) * DEG;
  const D = (297.8502042 + 445267.1115168 * T) * DEG;
  const lon = (L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D)) * DEG;
  const lat = 5.128 * Math.sin(F) * DEG;
  const eps = 23.439 * DEG;
  // эклиптика -> экватор
  const xe = Math.cos(lat) * Math.cos(lon);
  const ye = Math.cos(lat) * Math.sin(lon);
  const ze = Math.sin(lat);
  return [xe, ye * Math.cos(eps) - ze * Math.sin(eps), ye * Math.sin(eps) + ze * Math.cos(eps)];
}

// Звёздное время по Гринвичу (рад) — угол поворота Земли
export function gmst(ms) {
  const T = (julianDate(ms) - 2451545.0) / 36525;
  let g =
    280.46061837 +
    360.98564736629 * (julianDate(ms) - 2451545.0) +
    0.000387933 * T * T -
    (T * T * T) / 38710000;
  g = ((g % 360) + 360) % 360;
  return g * DEG;
}

export function eciToThree(v, scale = 1) {
  return [v[0] * scale, v[2] * scale, -v[1] * scale];
}

// Точка на поверхности (широта/долгота в градусах) в системе Земли (до её поворота)
export function latLonToLocal(lat, lon, r = 1) {
  const la = lat * DEG;
  const lo = lon * DEG;
  return [r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo)];
}
