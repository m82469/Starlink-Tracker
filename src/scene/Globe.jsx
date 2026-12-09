import { Suspense, forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { gmst, sunEci, moonEci, eciToThree, latLonToLocal } from '../sat/astro';
import Tiles from './Tiles';
import { GROUP_COLORS } from '../sat/groups';
import { buildModel, modelKind, modelScale, modelSpan, trackSun } from './SatModels';
import {
  earthVertex,
  earthFragment,
  atmosphereVertex,
  atmosphereFragment,
  satVertex,
  satFragment,
} from './shaders';

const TEX = 'https://threejs.org/examples/textures/planets/';
// 4K-снимки NASA Blue Marble / Black Marble и облака (через CDN jsDelivr)
const HI = 'https://cdn.jsdelivr.net/npm/three-globe@2.41.12/example/img/';
const CLOUDS = 'https://cdn.jsdelivr.net/npm/globe.gl@2.41.4/example/clouds/clouds.png';
const MODEL = `${process.env.PUBLIC_URL}/models/starlink.glb`;

function useSun(simNow) {
  const ref = useRef(new THREE.Vector3(1, 0, 0));
  useFrame(() => {
    const s = eciToThree(sunEci(simNow()));
    ref.current.set(s[0], s[1], s[2]).normalize();
  }, -10);
  return ref;
}

function Earth({ simNow, sunRef, observer, layer, onTileStatus }) {
  const group = useRef();
  const [day, night, spec, clouds, normal] = useLoader(THREE.TextureLoader, [
    `${HI}earth-blue-marble.jpg`,
    `${HI}earth-night.jpg`,
    `${TEX}earth_specular_2048.jpg`,
    CLOUDS,
    `${TEX}earth_normal_2048.jpg`,
  ]);
  const { gl } = useThree();

  useMemo(() => {
    day.colorSpace = THREE.SRGBColorSpace;
    night.colorSpace = THREE.SRGBColorSpace;
    const aniso = gl.capabilities.getMaxAnisotropy();
    [day, night, spec, clouds, normal].forEach((t) => {
      t.anisotropy = aniso;
      t.wrapS = THREE.RepeatWrapping;
    });
  }, [day, night, spec, clouds, normal, gl]);

  const earthMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: earthVertex,
        fragmentShader: earthFragment,
        uniforms: {
          uDay: { value: day },
          uNight: { value: night },
          uSpec: { value: spec },
          uClouds: { value: clouds },
          uNormal: { value: normal },
          uSun: { value: new THREE.Vector3(1, 0, 0) },
          uTime: { value: 0 },
        },
      }),
    [day, night, spec, clouds, normal]
  );

  const atmMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: atmosphereVertex,
        fragmentShader: atmosphereFragment,
        uniforms: { uSun: { value: new THREE.Vector3(1, 0, 0) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useFrame(({ clock }) => {
    group.current.rotation.y = gmst(simNow());
    earthMat.uniforms.uSun.value.copy(sunRef.current);
    earthMat.uniforms.uTime.value = clock.getElapsedTime();
    atmMat.uniforms.uSun.value.copy(sunRef.current);
  });

  return (
    <>
      <group ref={group}>
        <mesh material={earthMat}>
          <sphereGeometry args={[1, 192, 192]} />
        </mesh>
        {observer && <ObserverMarker lat={observer.lat} lon={observer.lon} />}
        {layer && layer !== 'base' && (
          <Tiles
            key={layer}
            layerId={layer}
            earthRef={group}
            shared={{ base: day, night, clouds, sunRef }}
            onStatus={onTileStatus}
          />
        )}
      </group>
      <mesh material={atmMat} scale={1.075} renderOrder={2}>
        <sphereGeometry args={[1, 96, 96]} />
      </mesh>
    </>
  );
}

function ObserverMarker({ lat, lon }) {
  const ring = useRef();
  const holder = useRef();
  const { camera } = useThree();
  const p = latLonToLocal(lat, lon, 1.001);
  const up = new THREE.Vector3(...p).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
  useFrame(({ clock }) => {
    const k = (clock.getElapsedTime() % 2) / 2;
    ring.current.scale.setScalar(0.4 + k * 2.2);
    ring.current.material.opacity = 1 - k;
    const alt = camera.position.length() - 1;
    holder.current.scale.setScalar(THREE.MathUtils.clamp(alt / 1.5, 0.004, 1));
  });
  return (
    <group ref={holder} position={p} quaternion={q}>
      <mesh>
        <circleGeometry args={[0.008, 24]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.012, 0.016, 48]} />
        <meshBasicMaterial color="#7fd4ff" transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
}


function Satellites({ frameRef, count, simNow, sunRef, groups, mask }) {
  const { gl } = useThree();
  const versionRef = useRef(-1);
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aVel', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aGroup', new THREE.BufferAttribute(new Float32Array(count), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
    return g;
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: satVertex,
        fragmentShader: satFragment,
        uniforms: {
          uDt: { value: 0 },
          uSize: { value: 2.3 },
          uPR: { value: gl.getPixelRatio() },
          uSun: { value: new THREE.Vector3(1, 0, 0) },
          uTime: { value: 0 },
          uColors: { value: GROUP_COLORS.map((h) => new THREE.Color(h)) },
          uMask: { value: new Array(8).fill(1) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [gl]
  );

  useEffect(() => {
    if (!groups || groups.length !== count) return;
    geom.attributes.aGroup.array.set(groups);
    geom.attributes.aGroup.needsUpdate = true;
  }, [geom, groups, count]);

  useEffect(() => {
    mat.uniforms.uMask.value = mask.map((m) => (m ? 1 : 0));
  }, [mat, mask]);

  useFrame(() => {
    const f = frameRef.current;
    if (!f) return;
    if (f.version !== versionRef.current && f.pos.length === count * 3) {
      versionRef.current = f.version;
      geom.attributes.position.array.set(f.pos);
      geom.attributes.aVel.array.set(f.vel);
      geom.attributes.position.needsUpdate = true;
      geom.attributes.aVel.needsUpdate = true;
    }
    mat.uniforms.uDt.value = (simNow() - f.t) / 1000;
    mat.uniforms.uSun.value.copy(sunRef.current);
    mat.uniforms.uTime.value = performance.now() / 1000;
  });

  return <points geometry={geom} material={mat} frustumCulled={false} renderOrder={3} />;
}

function satPosition(frame, i, simNow, out) {
  const k = i * 3;
  const dt = (simNow() - frame.t) / 1000;
  return out.set(
    frame.pos[k] + frame.vel[k] * dt,
    frame.pos[k + 1] + frame.vel[k + 1] * dt,
    frame.pos[k + 2] + frame.vel[k + 2] * dt
  );
}

function SelectedMarker({ frameRef, index, simNow }) {
  const g = useRef();
  const ring = useRef();
  const v = useMemo(() => new THREE.Vector3(), []);
  const { camera } = useThree();
  useFrame(({ clock }) => {
    const f = frameRef.current;
    if (!f || !g.current) return;
    satPosition(f, index, simNow, v);
    g.current.position.copy(v);
    g.current.quaternion.copy(camera.quaternion);
    const dist = camera.position.distanceTo(v);
    g.current.scale.setScalar(dist * 0.03);
    const k = (clock.getElapsedTime() % 1.6) / 1.6;
    ring.current.scale.setScalar(1 + k * 1.4);
    ring.current.material.opacity = 0.9 * (1 - k);
  });
  return (
    <group ref={g} renderOrder={5}>
      <mesh>
        <ringGeometry args={[0.42, 0.5, 48]} />
        <meshBasicMaterial color="#ffffff" transparent depthTest={false} toneMapped={false} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.46, 0.5, 48]} />
        <meshBasicMaterial color="#7fd4ff" transparent depthTest={false} toneMapped={false} />
      </mesh>
      <mesh>
        <circleGeometry args={[0.12, 24]} />
        <meshBasicMaterial color="#ffffff" depthTest={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function OrbitPath({ path }) {
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(path, 3));
    const n = path.length / 3;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // затухание к краям — «хвост» и «будущее» орбиты
      const a = Math.sin((i / (n - 1)) * Math.PI);
      colors[i * 3] = 0.5 * a;
      colors[i * 3 + 1] = 0.83 * a;
      colors[i * 3 + 2] = 1.0 * a;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const m = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Line(g, m);
  }, [path]);
  useEffect(() => () => line.geometry.dispose(), [line]);
  return <primitive object={line} renderOrder={4} />;
}

function SunAndMoon({ simNow, sunRef }) {
  const sun = useRef();
  const moon = useRef();
  const light = useRef();
  const moonTex = useLoader(THREE.TextureLoader, `${TEX}moon_1024.jpg`);
  moonTex.colorSpace = THREE.SRGBColorSpace;

  const glowTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.08, 'rgba(255,246,220,0.95)');
    g.addColorStop(0.25, 'rgba(255,200,120,0.25)');
    g.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useFrame(() => {
    const s = sunRef.current;
    sun.current.position.copy(s).multiplyScalar(60);
    light.current.position.copy(s).multiplyScalar(10);
    const m = eciToThree(moonEci(simNow()));
    moon.current.position.set(m[0], m[1], m[2]).normalize().multiplyScalar(22);
  });

  return (
    <>
      <sprite ref={sun} scale={14}>
        <spriteMaterial map={glowTex} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <directionalLight ref={light} intensity={2.2} />
      <ambientLight intensity={0.03} />
      <mesh ref={moon}>
        <sphereGeometry args={[0.27, 48, 48]} />
        <meshStandardMaterial map={moonTex} roughness={1} />
      </mesh>
    </>
  );
}

// Клик по спутнику: проецируем все точки на экран и берём ближайшую видимую.
function Picker({ frameRef, simNow, onPick, groups, mask }) {
  const { gl, camera } = useThree();
  const filt = useRef({ groups, mask });
  filt.current = { groups, mask };
  useEffect(() => {
    const el = gl.domElement;
    let down = null;
    const v = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const onDown = (e) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const f = frameRef.current;
      if (!f) return;
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      camPos.copy(camera.position);
      const n = f.pos.length / 3;
      let best = -1;
      let bestD = 14 * 14;
      const { groups: gr, mask: mk } = filt.current;
      for (let i = 0; i < n; i++) {
        if (gr && mk && !mk[gr[i]]) continue;
        satPosition(f, i, simNow, v);
        if (v.lengthSq() < 0.25) continue;
        // закрыт Землёй?
        const dx = v.x - camPos.x, dy = v.y - camPos.y, dz = v.z - camPos.z;
        const len = Math.hypot(dx, dy, dz);
        const ux = dx / len, uy = dy / len, uz = dz / len;
        const b = camPos.x * ux + camPos.y * uy + camPos.z * uz;
        const c = camPos.lengthSq() - 1;
        const disc = b * b - c;
        if (disc > 0) {
          const tHit = -b - Math.sqrt(disc);
          if (tHit > 0 && tHit < len) continue;
        }
        v.project(camera);
        if (v.z > 1) continue;
        const sx = ((v.x + 1) / 2) * rect.width;
        const sy = ((1 - v.y) / 2) * rect.height;
        const d = (sx - mx) ** 2 + (sy - my) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      onPick(best);
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    };
  }, [gl, camera, frameRef, simNow, onPick]);
  return null;
}

function MilkyWay() {
  const tex = useLoader(THREE.TextureLoader, `${HI}night-sky.png`);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (
    <mesh scale={200} renderOrder={-1}>
      <sphereGeometry args={[1, 64, 32]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} color="#8a93a8" toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

// Настоящая 3D-модель спутника — грузится только когда «подлетаем» (файл тяжёлый).
const MODEL_SIZE = 0.0042; // в радиусах Земли: модель сильно увеличена, иначе её не разглядеть

// Ориентация как у настоящих аппаратов: z — на Землю, y — поперёк плоскости орбиты.
function useAttitude(holder, frameRef, index, simNow, onFrame) {
  const tmp = useMemo(
    () => ({ v: new THREE.Vector3(), vel: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m4: new THREE.Matrix4(), q: new THREE.Quaternion() }),
    []
  );
  useFrame(() => {
    const f = frameRef.current;
    if (!f || !holder.current) return;
    const { v, vel, x, y, z, m4 } = tmp;
    satPosition(f, index, simNow, v);
    const k = index * 3;
    vel.set(f.vel[k], f.vel[k + 1], f.vel[k + 2]);
    z.copy(v).negate().normalize();
    y.copy(v).cross(vel).normalize();
    x.copy(y).cross(z).normalize();
    m4.makeBasis(x, y, z);
    holder.current.quaternion.setFromRotationMatrix(m4);
    holder.current.position.copy(v);
    if (onFrame) onFrame(tmp.q.copy(holder.current.quaternion).invert());
  });
}

function GltfSatellite({ frameRef, index, simNow }) {
  const { scene } = useGLTF(MODEL);
  const holder = useRef();
  const model = useMemo(() => {
    const m = scene.clone(true);
    const box = new THREE.Box3().setFromObject(m);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    m.position.sub(center);
    const wrap = new THREE.Group();
    wrap.add(m);
    wrap.scale.setScalar(MODEL_SIZE / Math.max(size.x, size.y, size.z));
    m.traverse((o) => {
      if (o.isMesh) {
        const old = o.material;
        const mat = new THREE.MeshStandardMaterial({
          map: old.map || null,
          color: old.color ? old.color.clone() : new THREE.Color('#d9dde3'),
          metalness: 0.35,
          roughness: 0.42,
          emissive: new THREE.Color('#0a0f1a'),
          side: THREE.DoubleSide,
        });
        if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
        o.material = mat;
      }
    });
    return wrap;
  }, [scene]);
  useAttitude(holder, frameRef, index, simNow);
  return (
    <group ref={holder}>
      <primitive object={model} />
    </group>
  );
}

// Остальные типы — процедурные модели: свой силуэт, панели поворачиваются к Солнцу.
function ProceduralSatellite({ frameRef, index, simNow, kind, sunRef }) {
  const holder = useRef();
  const built = useMemo(() => {
    const { group, arrays } = buildModel(kind);
    const wrap = new THREE.Group();
    wrap.add(group);
    wrap.scale.setScalar((MODEL_SIZE * modelScale(kind)) / modelSpan(kind));
    return { wrap, arrays };
  }, [kind]);
  const sunLocal = useMemo(() => new THREE.Vector3(), []);
  useAttitude(holder, frameRef, index, simNow, (qInv) => {
    sunLocal.copy(sunRef.current).applyQuaternion(qInv);
    trackSun(built.arrays, sunLocal);
  });
  return (
    <group ref={holder}>
      <primitive object={built.wrap} />
    </group>
  );
}

function SatelliteModel({ c, sunRef }) {
  const i = c.selected;
  const kind = modelKind(c.meta?.names?.[i], c.meta?.norads?.[i], c.meta?.groups?.[i]);
  if (kind === 'starlink') return <GltfSatellite frameRef={c.frameRef} index={i} simNow={c.simNow} />;
  return <ProceduralSatellite frameRef={c.frameRef} index={i} simNow={c.simNow} kind={kind} sunRef={sunRef} />;
}

// Камера «подлетает» к выбранному спутнику и летит вместе с ним.
const FOLLOW_DIST = 0.014;
function Follow({ c, controlsRef, active }) {
  const { camera } = useThree();
  const sel = c.selected;
  const followDist =
    FOLLOW_DIST * modelScale(modelKind(c.meta?.names?.[sel], c.meta?.norads?.[sel], c.meta?.groups?.[sel]));
  const anim = useRef(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const ctl = controlsRef.current;
    if (!ctl) return;
    anim.current = {
      start: performance.now(),
      fromTarget: ctl.target.clone(),
      fromCam: camera.position.clone(),
      active,
    };
    ctl.minDistance = active ? 0.0008 : 1.0004;
    ctl.maxDistance = active ? 0.6 : 14;
    if (active) {
      camera.near = 0.0004;
      camera.updateProjectionMatrix();
    }
  }, [active, camera, controlsRef, sel]);

  useFrame(() => {
    const ctl = controlsRef.current;
    const a = anim.current;
    const f = c.frameRef.current;
    if (!ctl || !a) return;
    const k = Math.min(1, (performance.now() - a.start) / 2200);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

    if (a.active && f && c.selected >= 0) {
      satPosition(f, c.selected, c.simNow, v);
      if (k < 1) {
        // полёт: цель плавно едет к спутнику, камера заходит сверху-сзади
        const target = tmp.copy(a.fromTarget).lerp(v, e);
        // финальный ракурс: сзади по ходу движения и чуть выше — в кадре горизонт Земли и космос
        const k3 = c.selected * 3;
        const fwd = new THREE.Vector3(f.vel[k3], f.vel[k3 + 1], f.vel[k3 + 2]).normalize();
        const up = v.clone().normalize();
        const side = new THREE.Vector3().crossVectors(fwd, up).normalize();
        // панели лежат в плоскостях вдоль оси поперёк орбиты — смотрим сверху-сзади, а не сбоку, иначе видно только ребро
        const dirEnd = fwd.clone().negate().addScaledVector(up, 0.5).addScaledVector(side, 0.22).normalize();
        const dirStart = a.fromCam.clone().sub(a.fromTarget).normalize();
        const dir = dirStart.lerp(dirEnd, e).normalize();
        const distStart = a.fromCam.distanceTo(a.fromTarget);
        const dist = THREE.MathUtils.lerp(distStart, followDist, e);
        camera.position.copy(target).addScaledVector(dir, dist);
        ctl.target.copy(target);
      } else {
        const delta = tmp.copy(v).sub(ctl.target);
        camera.position.add(delta);
        ctl.target.copy(v);
      }
    } else if (!a.active && k >= 1 && ctl.target.lengthSq() > 0) {
      ctl.target.set(0, 0, 0);
    } else if (!a.active && k < 1) {
      const target = tmp.copy(a.fromTarget).lerp(new THREE.Vector3(), e);
      const dir = a.fromCam.clone().sub(a.fromTarget).normalize();
      const dist = THREE.MathUtils.lerp(a.fromCam.distanceTo(a.fromTarget), 5.2, e);
      camera.position.copy(target).addScaledVector(dir, dist);
      ctl.target.copy(target);

    }
  });
  return null;
}

function Scene({ c, controlsRef, autoRotate, follow, layer, onTileStatus }) {
  const sunRef = useSun(c.simNow);
  const count = c.meta?.names?.length || 0;
  return (
    <>
      <Suspense fallback={null}>
        <MilkyWay />
      </Suspense>
      <Stars radius={120} depth={60} count={6000} factor={2.6} saturation={0} fade speed={0.4} />
      <SunAndMoon simNow={c.simNow} sunRef={sunRef} />
      <hemisphereLight args={['#9cc4ff', '#0b1020', 0.25]} />
      <Earth simNow={c.simNow} sunRef={sunRef} observer={c.observer} layer={layer} onTileStatus={onTileStatus} />
      {count > 0 && (
        <Satellites
          frameRef={c.frameRef}
          count={count}
          simNow={c.simNow}
          sunRef={sunRef}
          groups={c.meta?.groups}
          mask={c.mask}
        />
      )}
      {c.selected >= 0 && !follow && <SelectedMarker frameRef={c.frameRef} index={c.selected} simNow={c.simNow} />}
      {c.selected >= 0 && follow && (
        <Suspense fallback={null}>
          <SatelliteModel c={c} sunRef={sunRef} />
        </Suspense>
      )}
      {c.orbit && !follow && <OrbitPath path={c.orbit} />}
      <Picker frameRef={c.frameRef} simNow={c.simNow} onPick={c.setSelected} groups={c.meta?.groups} mask={c.mask} />
      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.06}
        rotateSpeed={0.5}
        autoRotate={autoRotate}
        autoRotateSpeed={0.25}
        minDistance={1.0004}
        maxDistance={14}
      />
      <Follow c={c} controlsRef={controlsRef} active={follow && c.selected >= 0} />
      <WheelZoom controlsRef={controlsRef} />
      <ViewShift follow={follow && c.selected >= 0} />
      <AdaptiveCamera controlsRef={controlsRef} follow={follow && c.selected >= 0} simNow={c.simNow} />
    </>
  );
}

// В режиме глобуса зумим по высоте над поверхностью — так можно плавно долететь до улиц.
function zoomControls(ctl, f) {
  const cam = ctl.object;
  const off = cam.position.clone().sub(ctl.target);
  const globe = ctl.target.lengthSq() < 1e-9;
  let d = off.length();
  d = globe ? 1 + (d - 1) * f : d * f;
  d = THREE.MathUtils.clamp(d, ctl.minDistance, ctl.maxDistance);
  cam.position.copy(ctl.target).add(off.setLength(d));
  ctl.update();
}

// Колесо мыши/щипок тачпада с Ctrl (⌘) зумит глобус, обычное колесо — листает страницу.
function WheelZoom({ controlsRef }) {
  const { gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const onWheel = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const ctl = controlsRef.current;
      if (ctl) zoomControls(ctl, Math.exp(e.deltaY * 0.004));
    };
    const onDbl = () => controlsRef.current && zoomControls(controlsRef.current, 0.4);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('dblclick', onDbl);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('dblclick', onDbl);
    };
  }, [gl, controlsRef]);
  return null;
}

// Глобус смещён вправо (место под текст слева) — через смещение кадра камеры, а не холста.
// При приближении и в режиме подлёта смещение плавно уходит в ноль.
function ViewShift({ follow }) {
  const { camera, size } = useThree();
  const cur = useRef(0);
  useFrame(() => {
    const alt = camera.position.length() - 1;
    const want = size.width > 860 && !follow ? 0.15 * THREE.MathUtils.smoothstep(alt, 0.4, 1.8) : 0;
    cur.current += (want - cur.current) * 0.08;
    const w = size.width;
    const h = size.height;
    if (Math.abs(cur.current) < 1e-4) {
      if (camera.view && camera.view.enabled) {
        camera.clearViewOffset();
      }
      return;
    }
    camera.setViewOffset(w, h, -cur.current * w, 0, w, h);
  });
  return null;
}

// Ближняя плоскость и скорость вращения подстраиваются под высоту камеры.
const Y_AXIS = new THREE.Vector3(0, 1, 0);
function AdaptiveCamera({ controlsRef, follow, simNow }) {
  const { camera } = useThree();
  const lastG = useRef(null);
  useFrame(() => {
    const ctl = controlsRef.current;
    const g = gmst(simNow());
    const prevG = lastG.current;
    lastG.current = g;
    if (!ctl || follow) return;
    if (ctl.target.lengthSq() > 1e-6) return; // ещё летим обратно
    const alt = Math.max(1e-5, camera.position.length() - 1);
    // вблизи камера «привязана» к Земле и вращается вместе с ней — иначе город уезжает из кадра
    if (prevG !== null) {
      let dg = g - prevG;
      if (dg > Math.PI) dg -= 2 * Math.PI;
      if (dg < -Math.PI) dg += 2 * Math.PI;
      const lock = 1 - THREE.MathUtils.smoothstep(alt, 0.3, 1.5);
      if (lock > 0 && Math.abs(dg) < 0.5) camera.position.applyAxisAngle(Y_AXIS, dg * lock);
    }
    const near = THREE.MathUtils.clamp(alt * 0.25, 2e-6, 0.01);
    if (Math.abs(camera.near - near) / near > 0.05) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    ctl.rotateSpeed = 0.5 * THREE.MathUtils.clamp(alt / 1.2, 0.0004, 1);
    ctl.autoRotate = ctl.autoRotate && alt > 1.0;
  });
  return null;
}

const Globe = forwardRef(function Globe(
  { c, follow = false, autoRotate = true, layer = 'detail', onTileStatus, cameraPosition = [1.2, 1.55, 4.8] },
  ref
) {
  const controlsRef = useRef();
  useImperativeHandle(ref, () => ({
    zoom(f) {
      const ctl = controlsRef.current;
      if (!ctl) return;
      zoomControls(ctl, f);
    },
    lookAt(lat, lon, simMs, dist = 2.6) {
      const ctl = controlsRef.current;
      if (!ctl) return;
      const p = new THREE.Vector3(...latLonToLocal(lat, lon, 1));
      p.applyAxisAngle(new THREE.Vector3(0, 1, 0), gmst(simMs));
      ctl.target.set(0, 0, 0);
      ctl.object.position.copy(p.setLength(dist));
      ctl.update();
    },
  }));

  return (
    <Canvas
      camera={{ position: cameraPosition, fov: 42, near: 0.01, far: 500 }}
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#000000']} />
      <Suspense fallback={null}>
        <Scene
          c={c}
          controlsRef={controlsRef}
          autoRotate={autoRotate && c.selected < 0}
          follow={follow}
          layer={layer}
          onTileStatus={onTileStatus}
        />
      </Suspense>
    </Canvas>
  );
});

export default Globe;
