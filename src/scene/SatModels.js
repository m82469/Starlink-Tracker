// Процедурные 3D-модели аппаратов разных типов.
// Схематичные, но с реальными пропорциями и узнаваемым силуэтом: МКС, Тяньгун, Хаббл,
// навигационный, геостационарный, OneWeb, Kuiper, Qianfan, кубсат и «обычный» спутник.
// Размеры заданы в метрах. Оси корпуса: z — на Землю (надир), y — нормаль к плоскости орбиты,
// x — примерно по направлению полёта. Солнечные панели крутятся вокруг y и ловят Солнце,
// как на настоящих аппаратах.
import * as THREE from 'three';

/** Какую модель показывать для спутника. */
export function modelKind(name = '', norad = '', group = 7) {
  if (group === 0) return 'starlink';
  if (norad === '25544' || /^ISS\b/.test(name)) return 'iss';
  if (norad === '48274' || /TIANHE|TIANGONG|^CSS\b/.test(name)) return 'css';
  if (norad === '20580' || name === 'HST') return 'hubble';
  if (group === 4) return 'gnss';
  if (group === 6) return 'geo';
  if (group === 1) return 'oneweb';
  if (group === 2) return 'kuiper';
  if (group === 3) return 'china';
  if (/FLOCK|LEMUR|DOVE|CUBESAT|ASTROCAST|SPIRE|PELICAN/.test(name)) return 'cubesat';
  return 'generic';
}

// Реальный размах (м) — для масштаба. Starlink V2 mini ≈ 30 м с панелями.
const SPAN = {
  starlink: 30,
  iss: 109,
  css: 58,
  hubble: 13,
  gnss: 20,
  geo: 40,
  oneweb: 10,
  kuiper: 18,
  china: 16,
  cubesat: 1,
  generic: 8,
};

/** Во сколько раз модель (и дистанция подлёта) больше/меньше Starlink. Сжато корнем, чтобы всё было видно. */
export function modelScale(kind) {
  return THREE.MathUtils.clamp(Math.sqrt((SPAN[kind] || 8) / SPAN.starlink), 0.32, 2.2);
}
export const modelSpan = (kind) => SPAN[kind] || 8;

/* ---------------- материалы ---------------- */
let MAT = null;
function cellTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8f9bb0'; // светлая рамка между ячейками
  g.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? '#2a4f9e' : '#244791';
      g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14);
    }
  g.strokeStyle = 'rgba(220,226,236,0.7)';
  g.lineWidth = 1;
  for (let y = 0; y <= 256; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(128, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function mats() {
  if (MAT) return MAT;
  const cells = cellTexture();
  MAT = {
    panel: new THREE.MeshStandardMaterial({
      map: cells,
      metalness: 0.6,
      roughness: 0.22, // стекло ячеек даёт яркий блик от Солнца
      emissive: '#0e1d3d',
      side: THREE.DoubleSide,
    }),
    gold: new THREE.MeshStandardMaterial({ color: '#d4a74a', metalness: 0.9, roughness: 0.32, emissive: '#1a1204' }),
    foil: new THREE.MeshStandardMaterial({ color: '#c9ccd2', metalness: 0.85, roughness: 0.25 }),
    white: new THREE.MeshStandardMaterial({ color: '#eef0f2', metalness: 0.1, roughness: 0.6 }),
    truss: new THREE.MeshStandardMaterial({ color: '#9aa1ab', metalness: 0.7, roughness: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2a2e35', metalness: 0.4, roughness: 0.6 }),
    dish: new THREE.MeshStandardMaterial({ color: '#e9ebee', metalness: 0.2, roughness: 0.5, side: THREE.DoubleSide }),
  };
  return MAT;
}

/* ---------------- детали ---------------- */
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
function cyl(r, len, m, axis = 'y', seg = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  return mesh;
}
function at(obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z);
  return obj;
}
/** Солнечная панель: длина вдоль `along` ('y' или 'z'), ширина w, нормаль — оставшаяся ось. */
function panel(len, w, along = 'y') {
  const m = mats().panel;
  return along === 'y' ? box(w, len, 0.06, m) : box(0.06, w, len, m);
}
/**
 * Крыло вдоль ±y от корпуса: штанга + панель. Возвращает шарнир (вращается к Солнцу).
 * n0 — нормаль панели в покое (ось z).
 */
function wing(arrays, side, root, len, w, boom = 0.6) {
  const M = mats();
  const pivot = new THREE.Group();
  pivot.position.set(0, side * root, 0);
  pivot.add(at(cyl(0.05, boom, M.truss), 0, (side * boom) / 2, 0));
  pivot.add(at(panel(len, w, 'y'), 0, side * (boom + len / 2), 0));
  pivot.userData.n0 = new THREE.Vector3(0, 0, 1);
  arrays.push(pivot);
  return pivot;
}
function dish(r, depth = 0.35) {
  const M = mats();
  const g = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r / Math.sin(depth * Math.PI), 32, 10, 0, Math.PI * 2, 0, depth * Math.PI), M.dish);
  cap.rotation.x = -Math.PI / 2; // вогнутой стороной к Земле (+z)
  g.add(cap);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, r * 0.5, 12), M.dark);
  horn.rotation.x = -Math.PI / 2;
  horn.position.z = r * 0.55;
  g.add(horn);
  return g;
}

/* ---------------- аппараты ---------------- */
function buildISS(arrays) {
  const M = mats();
  const g = new THREE.Group();
  // главная ферма поперёк орбиты
  g.add(box(1.6, 100, 1.6, M.truss));
  // 4 пары огромных панелей (по 35 × 12 м) на «альфа-шарнирах»
  for (const y of [-44, -32, 32, 44]) {
    const p = new THREE.Group();
    p.position.y = y;
    p.add(at(panel(34, 11.5, 'z'), 0, 0, 19));
    p.add(at(panel(34, 11.5, 'z'), 0, 0, -19));
    p.add(box(0.5, 0.8, 4, M.truss));
    p.userData.n0 = new THREE.Vector3(1, 0, 0);
    arrays.push(p);
  }
  // радиаторы (белые)
  for (const y of [-14, 14]) g.add(at(box(13, 3.2, 0.12, M.white), 6, y, -0.5));
  // гермомодули вдоль полёта, под фермой (к Земле)
  g.add(at(cyl(2.1, 54, M.white, 'x'), -2, 0, 4.2));
  // Кибо и Коламбус поперёк
  g.add(at(cyl(2.2, 22, M.white, 'y'), 18, 0, 4.2));
  // российский сегмент: свои небольшие панели
  const rs = new THREE.Group();
  rs.position.set(-27, 0, 4.2);
  rs.add(cyl(1.5, 8, M.foil, 'x'));
  rs.add(at(panel(10, 3, 'y'), 0, 7.5, 0));
  rs.add(at(panel(10, 3, 'y'), 0, -7.5, 0));
  g.add(rs);
  for (const a of arrays) g.add(a);
  return g;
}

function buildCSS(arrays) {
  const M = mats();
  const g = new THREE.Group();
  // Тяньхэ вдоль полёта, Вэньтянь и Мэнтянь — поперёк (буква Т)
  g.add(at(cyl(2.1, 17, M.white, 'x'), -4, 0, 0));
  g.add(at(cyl(2.1, 36, M.white, 'y'), 6, 0, 0));
  g.add(at(cyl(2.6, 3, M.foil, 'x'), 4.5, 0, 0));
  for (const y of [-17, 17]) {
    const p = new THREE.Group();
    p.position.set(6, y, 0);
    p.add(at(panel(27, 4.6, 'z'), 0, 0, 15.5));
    p.add(at(panel(27, 4.6, 'z'), 0, 0, -15.5));
    p.userData.n0 = new THREE.Vector3(1, 0, 0);
    arrays.push(p);
  }
  const core = new THREE.Group();
  core.position.set(-9, 0, 0);
  wing(arrays, 1, 2.2, 7, 2.4, 0.3);
  wing(arrays, -1, 2.2, 7, 2.4, 0.3);
  core.add(arrays[arrays.length - 1], arrays[arrays.length - 2]);
  g.add(core);
  for (const a of arrays.slice(0, 2)) g.add(a);
  return g;
}

function buildHubble(arrays) {
  const M = mats();
  const g = new THREE.Group();
  g.add(cyl(2.1, 13, M.foil, 'x', 32));
  g.add(at(cyl(2.15, 1.2, M.dark, 'x', 32), 6.8, 0, 0)); // бленда
  g.add(at(box(0.15, 3.6, 3.6, M.foil), 7.5, 0, 1.5)); // крышка апертуры
  wing(arrays, 1, 2.1, 7.1, 2.6, 0.5);
  wing(arrays, -1, 2.1, 7.1, 2.6, 0.5);
  for (const a of arrays) g.add(a);
  return g;
}

function buildGNSS(arrays) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(2.5, 2.5, 3.2, M.gold));
  // антенная решётка на Землю
  const plate = at(box(2.2, 2.2, 0.12, M.white), 0, 0, 1.66);
  g.add(plate);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(at(cyl(0.12, 0.5, M.white, 'z', 10), Math.cos(a) * 0.8, Math.sin(a) * 0.8, 1.95));
  }
  wing(arrays, 1, 1.25, 7.5, 2.1, 1.1);
  wing(arrays, -1, 1.25, 7.5, 2.1, 1.1);
  for (const a of arrays) g.add(a);
  return g;
}

function buildGEO(arrays) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(3, 3, 4.5, M.gold));
  g.add(at(box(3.05, 3.05, 1.2, M.white), 0, 0, -2.6)); // радиаторы
  for (const s of [-1, 1]) {
    const d = dish(1.6);
    d.position.set(s * 2.6, 0, 1.2);
    d.rotation.y = s * 0.35;
    g.add(d);
  }
  g.add(at(dish(0.7), 0, 0, 2.6));
  wing(arrays, 1, 1.5, 16, 2.5, 2.2);
  wing(arrays, -1, 1.5, 16, 2.5, 2.2);
  for (const a of arrays) g.add(a);
  return g;
}

function buildOneWeb(arrays) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(1, 1, 1.3, M.gold));
  g.add(at(box(0.9, 0.9, 0.08, M.white), 0, 0, 0.7));
  wing(arrays, 1, 0.5, 3.4, 1.1, 0.35);
  wing(arrays, -1, 0.5, 3.4, 1.1, 0.35);
  for (const a of arrays) g.add(a);
  return g;
}

function buildKuiper(arrays) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(3, 1.6, 0.45, M.foil));
  g.add(at(box(2.8, 1.4, 0.05, M.dark), 0, 0, 0.26)); // фазированные антенны
  wing(arrays, 1, 0.8, 13, 2.6, 0.6);
  for (const a of arrays) g.add(a);
  return g;
}

function buildChina(arrays) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(2.4, 1.4, 0.55, M.gold));
  g.add(at(box(2.2, 1.2, 0.05, M.white), 0, 0, 0.3));
  wing(arrays, 1, 0.7, 6.4, 1.8, 0.4);
  wing(arrays, -1, 0.7, 6.4, 1.8, 0.4);
  for (const a of arrays) g.add(a);
  return g;
}

function buildCubeSat(arrays) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(0.1, 0.1, 0.34, M.foil));
  g.add(at(box(0.09, 0.09, 0.005, M.dark), 0, 0, 0.172)); // объектив
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.y = s * 0.05;
    p.add(at(panel(0.3, 0.1, 'y'), 0, s * 0.16, 0));
    p.userData.n0 = new THREE.Vector3(0, 0, 1);
    arrays.push(p);
  }
  for (const a of arrays) g.add(a);
  return g;
}

function buildGeneric(arrays) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(1.6, 1.6, 1.9, M.gold));
  g.add(at(dish(0.45), 0, 0, 1.05));
  wing(arrays, 1, 0.8, 2.6, 1.2, 0.4);
  wing(arrays, -1, 0.8, 2.6, 1.2, 0.4);
  for (const a of arrays) g.add(a);
  return g;
}

const BUILD = {
  iss: buildISS,
  css: buildCSS,
  hubble: buildHubble,
  gnss: buildGNSS,
  geo: buildGEO,
  oneweb: buildOneWeb,
  kuiper: buildKuiper,
  china: buildChina,
  cubesat: buildCubeSat,
  generic: buildGeneric,
};

/** Модель в метрах, центрированная; arrays — шарниры панелей для слежения за Солнцем. */
export function buildModel(kind) {
  const arrays = [];
  const make = BUILD[kind] || buildGeneric;
  const group = make(arrays);
  const b = new THREE.Box3().setFromObject(group);
  const c = b.getCenter(new THREE.Vector3());
  group.children.forEach((ch) => ch.position.sub(c));
  return { group, arrays };
}

const _s = new THREE.Vector3();
/** Поворачивает панели вокруг оси y так, чтобы они смотрели на Солнце (sunLocal — в осях корпуса). */
export function trackSun(arrays, sunLocal) {
  _s.copy(sunLocal);
  const phiS = Math.atan2(_s.x, _s.z);
  for (const p of arrays) {
    const n = p.userData.n0;
    if (!n) continue;
    const phi0 = Math.atan2(n.x, n.z);
    const want = phiS - phi0;
    // плавно, как приводы на настоящих аппаратах
    let d = want - p.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    p.rotation.y += d * 0.08;
  }
}
