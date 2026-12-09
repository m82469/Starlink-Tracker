/* eslint-disable no-restricted-globals */
// Весь тяжёлый расчёт (SGP4 для ~10 000 спутников) живёт здесь, чтобы не тормозить анимацию.
import * as satellite from 'satellite.js';
import { sunEci, EARTH_RADIUS_KM } from './astro';

const R = EARTH_RADIUS_KM;
const DEG = 180 / Math.PI;
const MU = 398600.4418; // км³/с²

let sats = []; // { name, norad, satrec, incl, alt, period, year }

function parseTle(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean);
  const out = [];
  for (let i = 0; i < lines.length - 2; ) {
    const name = lines[i];
    const l1 = lines[i + 1];
    const l2 = lines[i + 2];
    if (l1.startsWith('1 ') && l2.startsWith('2 ')) {
      try {
        const satrec = satellite.twoline2satrec(l1, l2);
        if (!satrec.error) {
          const nRadS = satrec.no / 60; // рад/мин -> рад/с
          const a = Math.cbrt(MU / (nRadS * nRadS));
          const yy = parseInt(l1.substring(9, 11), 10);
          out.push({
            name: name.trim(),
            norad: satrec.satnum.trim(),
            satrec,
            incl: satrec.inclo * DEG,
            alt: a - 6378.137,
            period: (2 * Math.PI) / nRadS / 60,
            epoch: (satrec.jdsatepoch - 2440587.5) * 86400000,
            year: Number.isFinite(yy) ? (yy < 57 ? 2000 + yy : 1900 + yy) : null,
          });
        }
      } catch (e) {
        /* битая запись — пропускаем */
      }
      i += 3;
    } else {
      i += 1;
    }
  }
  return out;
}

function buildStats(list) {
  const byYear = {};
  const shells = {};
  let altSum = 0;
  let newest = 0;
  let oldest = Infinity;
  for (const s of list) {
    if (s.year) byYear[s.year] = (byYear[s.year] || 0) + 1;
    // оболочки группируем по наклонению — так их и проектировали
    const inc = s.incl;
    let key;
    if (inc > 95) key = 'sso';
    else if (inc > 65) key = '70';
    else if (inc > 50) key = '53';
    else if (inc > 40) key = '43';
    else key = 'other';
    shells[key] = (shells[key] || 0) + 1;
    altSum += s.alt;
    if (s.epoch > newest) newest = s.epoch;
    if (s.epoch < oldest) oldest = s.epoch;
  }
  const altBins = new Array(12).fill(0); // 250..850 км по 50
  for (const s of list) {
    const b = Math.floor((s.alt - 250) / 50);
    if (b >= 0 && b < altBins.length) altBins[b]++;
  }
  return {
    count: list.length,
    avgAlt: list.length ? altSum / list.length : 0,
    byYear,
    shells,
    altBins,
    newestEpoch: newest,
    oldestEpoch: oldest,
  };
}

function shadowed(p, s) {
  const d = p[0] * s[0] + p[1] * s[1] + p[2] * s[2];
  if (d > 0) return false;
  const px = p[0] - d * s[0];
  const py = p[1] - d * s[1];
  const pz = p[2] - d * s[2];
  return Math.sqrt(px * px + py * py + pz * pz) < R;
}

function tick({ t, observer, selected, wantSky }) {
  const date = new Date(t);
  const g = satellite.gstime(date);
  const n = sats.length;
  const P = new Float32Array(n * 3);
  const V = new Float32Array(n * 3);
  const eci = new Array(n);

  for (let i = 0; i < n; i++) {
    const pv = satellite.propagate(sats[i].satrec, date);
    const p = pv && pv.position;
    const v = pv && pv.velocity;
    const k = i * 3;
    if (!p || !v || Number.isNaN(p.x)) {
      eci[i] = null;
      continue;
    }
    eci[i] = p;
    // ECI -> сцена: (x, z, -y), в радиусах Земли и радиусах/сек
    P[k] = p.x / R;
    P[k + 1] = p.z / R;
    P[k + 2] = -p.y / R;
    V[k] = v.x / R;
    V[k + 1] = v.z / R;
    V[k + 2] = -v.y / R;
  }

  const result = { type: 'frame', t, pos: P, vel: V };

  if (selected >= 0 && selected < n && eci[selected]) {
    const s = sats[selected];
    const p = eci[selected];
    const pv = satellite.propagate(s.satrec, date);
    const v = pv.velocity;
    const gd = satellite.eciToGeodetic(p, g);
    const sun = sunEci(t);
    result.selected = {
      index: selected,
      name: s.name,
      norad: s.norad,
      lat: gd.latitude * DEG,
      lon: gd.longitude * DEG,
      alt: gd.height,
      speed: Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z),
      incl: s.incl,
      period: s.period,
      year: s.year,
      sunlit: !shadowed([p.x, p.y, p.z], sun),
    };
  }

  if (wantSky && observer) {
    const obsGd = {
      latitude: observer.lat / DEG,
      longitude: observer.lon / DEG,
      height: (observer.h || 0) / 1000,
    };
    const sun = sunEci(t);
    // высота Солнца над горизонтом наблюдателя
    const obsEcf = satellite.geodeticToEcf(obsGd);
    const obsEci = satellite.ecfToEci(obsEcf, g);
    const on = Math.hypot(obsEci.x, obsEci.y, obsEci.z);
    const sunEl = Math.asin((obsEci.x * sun[0] + obsEci.y * sun[1] + obsEci.z * sun[2]) / on) * DEG;
    const dark = sunEl < -6;

    const visible = [];
    let above = 0;
    let nakedEye = 0;
    for (let i = 0; i < n; i++) {
      const p = eci[i];
      if (!p) continue;
      const look = satellite.ecfToLookAngles(obsGd, satellite.eciToEcf(p, g));
      if (look.elevation <= 0) continue;
      above++;
      const lit = !shadowed([p.x, p.y, p.z], sun);
      const eye = lit && dark && look.elevation > 10 * (Math.PI / 180);
      if (eye) nakedEye++;
      visible.push({
        i,
        name: sats[i].name,
        az: look.azimuth * DEG,
        el: look.elevation * DEG,
        range: look.rangeSat,
        lit,
        eye,
      });
    }
    visible.sort((a, b) => b.el - a.el);
    result.sky = { above, nakedEye, sunEl, dark, list: visible.slice(0, 400) };
  }

  self.postMessage(result, [P.buffer, V.buffer]);
}

function orbit({ index, t }) {
  const s = sats[index];
  if (!s) return;
  const steps = 180;
  const span = s.period * 60 * 1000;
  const out = new Float32Array((steps + 1) * 3);
  for (let j = 0; j <= steps; j++) {
    const pv = satellite.propagate(s.satrec, new Date(t - span / 2 + (span * j) / steps));
    const p = pv && pv.position;
    if (!p) continue;
    out[j * 3] = p.x / R;
    out[j * 3 + 1] = p.z / R;
    out[j * 3 + 2] = -p.y / R;
  }
  self.postMessage({ type: 'orbit', index, path: out }, [out.buffer]);
}

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    sats = parseTle(msg.text);
    self.postMessage({
      type: 'ready',
      names: sats.map((s) => s.name),
      stats: buildStats(sats),
      source: msg.source,
    });
  } else if (msg.type === 'tick') {
    tick(msg);
  } else if (msg.type === 'orbit') {
    orbit(msg);
  }
};
