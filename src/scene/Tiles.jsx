// Подгружаемые тайлы спутниковой съёмки на сфере (как в Google Earth):
// квадродерево Web Mercator, детализация растёт по мере приближения камеры.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export const LAYERS = {
  detail: {
    id: 'detail',
    maxZ: 18,
    minZ: 3,
    url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    attribution: 'Esri, Maxar, Earthstar Geographics',
    showBelow: 2.6, // включаем, когда камера ближе этого расстояния (в радиусах Земли)
  },
  today: {
    id: 'today',
    maxZ: 8,
    minZ: 2,
    url: (z, x, y, date) =>
      `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${date}/GoogleMapsCompatible_Level9/${z}/${y}/${x}.jpg`,
    attribution: 'NASA GIBS · VIIRS NOAA-20',
    showBelow: 100,
  },
};

const R_TILE = 1.00002;
const DEG = Math.PI / 180;

function tileLon(x, n) {
  return (x / n) * 360 - 180;
}
function tileLat(y, n) {
  return Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / DEG;
}
function local(lat, lon, r, out) {
  const la = lat * DEG;
  const lo = lon * DEG;
  return out.set(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo));
}

const geomCache = new Map();
function tileGeometry(z, x, y) {
  const key = `${z}/${x}/${y}`;
  let g = geomCache.get(key);
  if (g) return g;
  const S = z < 4 ? 32 : z < 8 ? 16 : 8;
  const n = 2 ** z;
  const pos = new Float32Array((S + 1) * (S + 1) * 3);
  const uv = new Float32Array((S + 1) * (S + 1) * 2);
  const v = new THREE.Vector3();
  let k = 0;
  for (let j = 0; j <= S; j++) {
    for (let i = 0; i <= S; i++) {
      local(tileLat(y + j / S, n), tileLon(x + i / S, n), R_TILE, v);
      pos[k * 3] = v.x;
      pos[k * 3 + 1] = v.y;
      pos[k * 3 + 2] = v.z;
      uv[k * 2] = i / S;
      uv[k * 2 + 1] = 1 - j / S;
      k++;
    }
  }
  const idx = [];
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const a = j * (S + 1) + i;
      const b = a + 1;
      const c = a + S + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  geomCache.set(key, g);
  if (geomCache.size > 1500) {
    const first = geomCache.keys().next().value;
    geomCache.get(first).dispose();
    geomCache.delete(first);
  }
  return g;
}

const tileVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vLocal;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vLocal = normalize(position);
    vN = normalize(mat3(modelMatrix) * vLocal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const tileFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uBase;
  uniform sampler2D uNight;
  uniform sampler2D uClouds;
  uniform vec3 uSun;
  uniform float uCloudAmt;
  uniform float uTime;
  uniform float uFade;
  uniform float uBoost;
  uniform float uHoleFill;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vLocal;
  varying vec3 vPos;
  void main() {
    vec3 n = normalize(vN);
    vec3 V = normalize(cameraPosition - vPos);
    vec2 g = vec2(atan(-vLocal.z, vLocal.x) / 6.2831853 + 0.5, asin(clamp(vLocal.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    vec3 day = texture2D(uMap, vUv).rgb;
    // в суточной съёмке NASA есть полосы без данных — подставляем базовую карту
    float hole = uHoleFill * (1.0 - smoothstep(0.0005, 0.004, day.r + day.g + day.b));
    day = mix(day, texture2D(uBase, g).rgb, hole);

    float d = dot(n, uSun);
    float dayMix = smoothstep(-0.12, 0.22, d);
    float lambert = clamp(d * 1.1 + 0.08, 0.0, 1.0);
    vec4 cTex = texture2D(uClouds, g + vec2(uTime * 0.0006, 0.0));
    float cloud = smoothstep(0.08, 0.9, clamp(cTex.r * cTex.a, 0.0, 1.0)) * uCloudAmt;
    vec3 dayCol = mix(day * lambert * 1.3, vec3(clamp(d * 1.1 + 0.1, 0.0, 1.0) * 1.15), cloud * 0.95);
    vec3 lights = texture2D(uNight, g).rgb;
    vec3 nightCol = lights * vec3(1.0, 0.78, 0.48) * 2.2 * (1.0 - cloud * 0.85) + vec3(0.008, 0.012, 0.03);
    vec3 col = mix(nightCol, dayCol, dayMix);
    // вблизи — мягкая «подсветка», чтобы город был виден и в сумерках/ночью (огни остаются поверх)
    col = max(col, day * mix(0.22, 0.75, dayMix) * uBoost + nightCol * 0.6);
    float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    col += vec3(0.30, 0.58, 1.0) * fres * smoothstep(-0.35, 0.45, d) * 1.3;
    gl_FragColor = vec4(col, uFade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function yesterdayUtc() {
  const d = new Date(Date.now() - 24 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

/**
 * Слой тайлов. Живёт внутри группы Земли (вращается вместе с ней).
 * shared: { base, night, clouds, sunRef } — общие текстуры и направление на Солнце.
 */
export default function Tiles({ layerId, earthRef, shared, onStatus }) {
  const layer = LAYERS[layerId];
  const { camera, gl } = useThree();
  const group = useMemo(() => new THREE.Group(), []);
  const date = useMemo(() => yesterdayUtc(), []);
  const state = useRef({
    cache: new Map(), // key -> { tex, status: 'loading'|'ok'|'error', used }
    meshes: new Map(), // key -> mesh
    queue: [],
    active: 0,
    last: 0,
    reported: false,
  });
  const loader = useMemo(() => {
    const l = new THREE.TextureLoader();
    l.setCrossOrigin('anonymous');
    return l;
  }, []);

  const uniformsBase = useMemo(
    () => ({
      uSun: { value: new THREE.Vector3(1, 0, 0) },
      uCloudAmt: { value: 1 },
      uTime: { value: 0 },
      uBoost: { value: 0 },
    }),
    []
  );

  // смена слоя — чистим всё
  useEffect(() => {
    const st = state.current;
    return () => {
      st.meshes.forEach((m) => {
        group.remove(m);
        m.material.dispose();
      });
      st.meshes.clear();
      st.cache.forEach((c) => c.tex && c.tex.dispose());
      st.cache.clear();
      st.queue = [];
      st.reported = false;
    };
  }, [layerId, group]);

  const pump = () => {
    const st = state.current;
    while (st.active < 12 && st.queue.length) {
      const { key, z, x, y } = st.queue.shift();
      const entry = st.cache.get(key);
      if (!entry || entry.status !== 'queued') continue;
      entry.status = 'loading';
      st.active++;
      loader.load(
        layer.url(z, x, y, date),
        (tex) => {
          st.active--;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
          tex.generateMipmaps = true;
          entry.tex = tex;
          entry.status = 'ok';
          if (!st.reported) {
            st.reported = true;
            onStatus?.(layerId, 'ok', date);
          }
          pump();
        },
        undefined,
        () => {
          st.active--;
          entry.status = 'error';
          if (!st.reported && z <= 4) onStatus?.(layerId, 'error', date);
          pump();
        }
      );
    }
  };

  const camLocal = useMemo(() => new THREE.Vector3(), []);
  const center = useMemo(() => new THREE.Vector3(), []);
  const frustum = useMemo(() => new THREE.Frustum(), []);
  const projView = useMemo(() => new THREE.Matrix4(), []);
  const sphere = useMemo(() => new THREE.Sphere(), []);

  useFrame(({ clock }) => {
    const earth = earthRef.current;
    if (!earth) return;
    uniformsBase.uSun.value.copy(shared.sunRef.current);
    uniformsBase.uTime.value = clock.getElapsedTime();
    const dist = camera.position.length();
    const alt = dist - 1;
    uniformsBase.uCloudAmt.value = THREE.MathUtils.smoothstep(alt, 0.015, 0.25);
    uniformsBase.uBoost.value = 1 - THREE.MathUtils.smoothstep(alt, 0.004, 0.08);
    const st = state.current;
    const now = performance.now();
    group.visible = dist < layer.showBelow;
    if (!group.visible || now - st.last < 120) return;
    st.last = now;

    earth.updateMatrixWorld();
    camLocal.copy(camera.position);
    earth.worldToLocal(camLocal);
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);

    // выбор листьев квадродерева
    const leaves = [];
    const visit = (z, x, y) => {
      const n = 2 ** z;
      const latC = tileLat(y + 0.5, n);
      const lonC = tileLon(x + 0.5, n);
      local(latC, lonC, 1, center);
      const size = ((2 * Math.PI) / n) * Math.max(0.05, Math.cos(latC * DEG)) * 1.0;
      const toCam = camLocal.clone().sub(center);
      const d = toCam.length();
      // за горизонтом?
      if (z >= 3 && center.dot(toCam) / d < -size * 1.2 - 0.05) return;
      // вне кадра?
      sphere.center.copy(center).applyMatrix4(earth.matrixWorld);
      sphere.radius = size * 0.9 + 0.002;
      if (z >= 2 && !frustum.intersectsSphere(sphere)) return;
      const screen = size / d;
      if (z < layer.maxZ && (z < layer.minZ || screen > 0.3) && leaves.length < 360) {
        // сначала ближние дети — чтобы лимит не «съели» дальние тайлы
        const kids = [
          [x * 2, y * 2],
          [x * 2 + 1, y * 2],
          [x * 2, y * 2 + 1],
          [x * 2 + 1, y * 2 + 1],
        ].map(([cx, cy]) => {
          const nn = 2 ** (z + 1);
          local(tileLat(cy + 0.5, nn), tileLon(cx + 0.5, nn), 1, center);
          return [cx, cy, center.distanceToSquared(camLocal)];
        });
        kids.sort((a, b) => a[2] - b[2]);
        for (const [cx, cy] of kids) visit(z + 1, cx, cy);
      } else {
        leaves.push({ z, x, y, d });
      }
    };
    visit(0, 0, 0);
    leaves.sort((a, b) => a.d - b.d);
    const leafKeys = new Set(leaves.map((t) => `${t.z}/${t.x}/${t.y}`));
    st.queue = st.queue.filter((q) => {
      if (leafKeys.has(q.key)) return true;
      const e = st.cache.get(q.key);
      if (e && e.status === 'queued') st.cache.delete(q.key);
      return false;
    });

    // что рисовать: сам лист, если загружен, иначе ближайший загруженный предок
    const draw = new Map();
    for (const t of leaves) {
      const key = `${t.z}/${t.x}/${t.y}`;
      let e = st.cache.get(key);
      if (!e) {
        e = { status: 'queued', used: now };
        st.cache.set(key, e);
        st.queue.push({ key, ...t });
      }
      e.used = now;
      if (e.status === 'ok') {
        draw.set(key, t);
        continue;
      }
      let { z, x, y } = t;
      while (z > 0) {
        z--;
        x >>= 1;
        y >>= 1;
        const pk = `${z}/${x}/${y}`;
        const pe = st.cache.get(pk);
        if (pe && pe.status === 'ok') {
          pe.used = now;
          draw.set(pk, { z, x, y });
          break;
        }
      }
    }
    // ближние тайлы — первыми в очередь
    st.queue.sort((a, b) => a.d - b.d);
    pump();

    // синхронизация мешей
    st.meshes.forEach((m, key) => {
      if (!draw.has(key)) {
        group.remove(m);
        m.material.dispose();
        st.meshes.delete(key);
      }
    });
    draw.forEach((t, key) => {
      if (st.meshes.has(key)) return;
      const e = st.cache.get(key);
      const mat = new THREE.ShaderMaterial({
        vertexShader: tileVertex,
        fragmentShader: tileFragment,
        uniforms: {
          ...uniformsBase,
          uMap: { value: e.tex },
          uBase: { value: shared.base },
          uNight: { value: shared.night },
          uClouds: { value: shared.clouds },
          uFade: { value: 1 },
          uHoleFill: { value: layer.id === 'today' ? 1 : 0 },
        },
        polygonOffset: true,
        polygonOffsetFactor: -1 - t.z,
        polygonOffsetUnits: -4 - t.z * 4,
      });
      const m = new THREE.Mesh(tileGeometry(t.z, t.x, t.y), mat);
      m.renderOrder = 1 + t.z;
      st.meshes.set(key, m);
      group.add(m);
    });

    // LRU: выкидываем давно не нужные текстуры
    if (st.cache.size > 420) {
      const arr = [...st.cache.entries()].filter(([k]) => !st.meshes.has(k)).sort((a, b) => a[1].used - b[1].used);
      for (let i = 0; i < arr.length - 300; i++) {
        const [k, e] = arr[i];
        if (e.status === 'loading') continue;
        e.tex?.dispose();
        st.cache.delete(k);
      }
      st.queue = st.queue.filter((q) => st.cache.has(q.key));
    }
  });

  return <primitive object={group} />;
}
