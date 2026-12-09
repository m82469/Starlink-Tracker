import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GROUPS } from './groups';

const CACHE_NAME = 'orbital-tle-v3';
const CACHE_URL = '/__orbital/tle.json';
const CACHE_TTL = 2 * 60 * 60 * 1000; // CelesTrak обновляет данные раз в 2 часа и просит не чаще


try {
  localStorage.removeItem('starlink-tle-v2'); // старый кэш прошлой версии
} catch (e) {
  /* ignore */
}

const SRC = {
  active: {
    label: 'CelesTrak GP',
    link: 'https://celestrak.org/NORAD/elements/',
    url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle',
  },
  sup: {
    label: 'CelesTrak SupGP',
    link: 'https://celestrak.org/NORAD/elements/supplemental/',
    url: 'https://celestrak.org/NORAD/elements/supplemental/sup-gp.php?FILE=starlink&FORMAT=tle',
  },
  snapshot: {
    label: 'snapshot',
    link: 'https://celestrak.org/NORAD/elements/',
    url: `${process.env.PUBLIC_URL}/data/satellites-snapshot.tle`,
  },
};

function looksLikeTle(text) {
  if (!text) return false;
  const lines = text.split(/\r?\n/);
  let ok = 0;
  for (let i = 0; i < Math.min(lines.length, 60); i++) if (lines[i].startsWith('1 ')) ok++;
  return ok >= 5;
}

// Кэш в Cache Storage: каталог весит несколько МБ — в localStorage не помещается.
async function readCache() {
  try {
    const cache = await caches.open(CACHE_NAME);
    const r = await cache.match(CACHE_URL);
    if (!r) return null;
    const c = await r.json();
    if (Date.now() - c.at < CACHE_TTL && c.texts?.every(looksLikeTle)) return c;
  } catch (e) {
    /* нет Cache Storage — просто качаем */
  }
  return null;
}

async function writeCache(d) {
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(CACHE_URL, new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } }));
  } catch (e) {
    /* не страшно */
  }
}

async function fetchText(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return null;
    const text = await r.text();
    return looksLikeTle(text) ? text : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Живые данные: полный каталог активных спутников + уточнённые орбиты Starlink от оператора — параллельно. */
async function loadLive() {
  const [active, sup] = await Promise.all([fetchText(SRC.active.url, 20000), fetchText(SRC.sup.url, 12000)]);
  if (!active && !sup) return null;
  const texts = [sup, active].filter(Boolean);
  const source = [active && SRC.active.label, sup && SRC.sup.label].filter(Boolean).join(' + ');
  return { texts, source, link: (active ? SRC.active : SRC.sup).link, at: Date.now(), full: !!active };
}

/**
 * Созвездие: загрузка TLE, воркер с SGP4, «симуляционные часы».
 * Позиции лежат в frameRef (без ре-рендера React), а всё, что нужно интерфейсу, — в state.
 */
export function useConstellation() {
  const workerRef = useRef(null);
  const frameRef = useRef(null); // { t, pos, vel, version }
  const clockRef = useRef({ sim: Date.now(), real: performance.now(), speed: 1 });
  const selectedRef = useRef(-1);
  const namesRef = useRef(null);
  const observerRef = useRef(null);
  const lastSkyRef = useRef(0);
  const lastUiRef = useRef(0);

  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [meta, setMeta] = useState(null); // { names, stats, source, at }
  const [speed, setSpeedState] = useState(1);
  const [selected, setSelectedState] = useState(-1);
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [orbit, setOrbit] = useState(null);
  const [observer, setObserverState] = useState(null);
  const [sky, setSky] = useState(null);
  const [mask, setMaskState] = useState(() => GROUPS.map(() => true));
  const maskRef = useRef(mask);
  const setMask = useCallback((m) => {
    maskRef.current = m;
    lastSkyRef.current = 0;
    setMaskState(m);
  }, []);

  const simNow = useCallback(() => {
    const c = clockRef.current;
    return c.sim + (performance.now() - c.real) * c.speed;
  }, []);

  const setSpeed = useCallback(
    (v) => {
      const now = simNow();
      clockRef.current = { sim: now, real: performance.now(), speed: v };
      setSpeedState(v);
    },
    [simNow]
  );

  const resetToNow = useCallback(() => {
    clockRef.current = { sim: Date.now(), real: performance.now(), speed: 1 };
    setSpeedState(1);
  }, []);

  const requestTick = useCallback(() => {
    const w = workerRef.current;
    if (!w) return;
    const t = simNow();
    const realNow = performance.now();
    const wantSky = !!observerRef.current && realNow - lastSkyRef.current > 900;
    if (wantSky) lastSkyRef.current = realNow;
    w.postMessage({
      type: 'tick',
      t,
      selected: selectedRef.current,
      observer: observerRef.current,
      wantSky,
      mask: maskRef.current,
    });
  }, [simNow]);

  const setSelected = useCallback(
    (i) => {
      selectedRef.current = i;
      setSelectedState(i);
      setOrbit(null);
      if (i < 0) setSelectedInfo(null);
      else workerRef.current?.postMessage({ type: 'orbit', index: i, t: simNow() });
    },
    [simNow]
  );

  const setObserver = useCallback((o) => {
    observerRef.current = o;
    lastSkyRef.current = 0;
    setObserverState(o);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const worker = new Worker(new URL('./constellation.worker.js', import.meta.url));
    workerRef.current = worker;
    let version = 0;
    let loopStarted = false;

    worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') {
        // при подмене данных сохраняем выбранный спутник по имени
        const prevName = namesRef.current && selectedRef.current >= 0 ? namesRef.current[selectedRef.current] : null;
        namesRef.current = m.names;
        if (prevName) {
          const ni = m.names.indexOf(prevName);
          selectedRef.current = ni;
          setSelectedState(ni);
          if (ni < 0) setSelectedInfo(null);
        }
        frameRef.current = null;
        setMeta((prev) => ({ ...prev, names: m.names, norads: m.norads, groups: m.groups, stats: m.stats }));
        setStatus('ready');
        if (!loopStarted) {
          loopStarted = true;
          requestTick();
        }
      } else if (m.type === 'frame') {
        // кадр мог быть посчитан ещё по старому набору данных — такой отбрасываем
        if (namesRef.current && m.pos.length === namesRef.current.length * 3) {
          frameRef.current = { t: m.t, pos: m.pos, vel: m.vel, version: ++version };
        }
        const realNow = performance.now();
        if (m.selected && realNow - lastUiRef.current > 200) {
          lastUiRef.current = realNow;
          setSelectedInfo(m.selected);
        }
        if (m.sky) setSky(m.sky);
        // пинг-понг: как только посчитали — просим следующий кадр (не чаще ~30 раз/с)
        setTimeout(requestTick, 30);
      } else if (m.type === 'orbit') {
        if (m.index === selectedRef.current) setOrbit(m.path);
      }
    };

    // Стратегия: свежий кэш (≤2 ч) → сразу. Иначе мгновенно показываем встроенный снимок,
    // а живые данные CelesTrak грузим параллельно и подменяем, как только придут.
    const apply = (d) => {
      if (cancelled || !d) return;
      setMeta((m) => ({ ...m, source: d.source, link: d.link, at: d.at, cached: !!d.cached }));
      worker.postMessage({ type: 'init', texts: d.texts });
    };
    (async () => {
      const cached = await readCache();
      if (cached) {
        apply({ ...cached, cached: true });
        return;
      }
      let haveLive = false;
      let snapText = null;
      const snap = fetchText(SRC.snapshot.url, 30000).then((text) => {
        snapText = text;
        if (text && !haveLive) apply({ texts: [text], source: 'snapshot', link: SRC.snapshot.link, at: null });
        return text;
      });
      const live = await loadLive();
      if (live) {
        haveLive = true;
        // без полного каталога дополняем живые данные снимком, чтобы не потерять остальные спутники
        if (!live.full) {
          const t = snapText || (await snap);
          if (t) live.texts.push(t);
        } else {
          writeCache({ texts: live.texts, source: live.source, link: live.link, at: live.at });
        }
        apply(live);
      } else if (!(await snap) && !cancelled) setStatus('error');
    })();

    return () => {
      cancelled = true;
      worker.terminate();
      workerRef.current = null;
    };
  }, [requestTick]);

  // орбита «съезжает» при сильном ускорении времени — пересчитываем её периодически
  useEffect(() => {
    if (selected < 0) return undefined;
    const id = setInterval(() => {
      workerRef.current?.postMessage({ type: 'orbit', index: selected, t: simNow() });
    }, 4000);
    return () => clearInterval(id);
  }, [selected, simNow]);

  return useMemo(
    () => ({
      status,
      meta,
      frameRef,
      simNow,
      speed,
      setSpeed,
      resetToNow,
      selected,
      setSelected,
      selectedInfo,
      orbit,
      observer,
      setObserver,
      sky,
      mask,
      setMask,
    }),
    [status, meta, simNow, speed, setSpeed, resetToNow, selected, setSelected, selectedInfo, orbit, observer, setObserver, sky, mask, setMask]
  );
}
