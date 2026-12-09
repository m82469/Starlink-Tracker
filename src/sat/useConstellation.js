import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const CACHE_KEY = 'starlink-tle-v2';
const CACHE_TTL = 2 * 60 * 60 * 1000; // Celestrak обновляет данные раз в 2 часа

const SOURCES = [
  {
    id: 'celestrak-sup',
    label: 'CelesTrak SupGP',
    link: 'https://celestrak.org/NORAD/elements/supplemental/',
    url: 'https://celestrak.org/NORAD/elements/supplemental/sup-gp.php?FILE=starlink&FORMAT=tle',
  },
  {
    id: 'celestrak-gp',
    label: 'CelesTrak GP',
    link: 'https://celestrak.org/NORAD/elements/',
    url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle',
  },
  {
    id: 'snapshot',
    label: 'snapshot',
    link: 'https://celestrak.org/NORAD/elements/supplemental/',
    url: `${process.env.PUBLIC_URL}/data/starlink-snapshot.tle`,
  },
];

function looksLikeTle(text) {
  if (!text) return false;
  const lines = text.split(/\r?\n/);
  let ok = 0;
  for (let i = 0; i < Math.min(lines.length, 60); i++) if (lines[i].startsWith('1 ')) ok++;
  return ok >= 5;
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw);
    if (Date.now() - c.at < CACHE_TTL && looksLikeTle(c.text)) return c;
  } catch (e) {
    /* хранилище недоступно — просто качаем заново */
  }
  return null;
}

function writeCache(text, source) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), text, source }));
  } catch (e) {
    /* не влезло — не страшно */
  }
}

async function fetchSource(s, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(s.url, { signal: ctrl.signal });
    if (!r.ok) return null;
    const text = await r.text();
    return looksLikeTle(text) ? text : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Живые источники по очереди (CelesTrak иногда «висит» — ждём не больше 8 секунд на каждый). */
async function loadLive() {
  for (const s of SOURCES) {
    if (s.id === 'snapshot') continue;
    const text = await fetchSource(s, 8000);
    if (text) {
      writeCache(text, s.label);
      return { text, source: s.label, link: s.link, at: Date.now(), cached: false };
    }
  }
  return null;
}

async function loadSnapshot() {
  const s = SOURCES.find((x) => x.id === 'snapshot');
  const text = await fetchSource(s, 30000);
  return text ? { text, source: s.label, link: s.link, at: null, cached: false } : null;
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
        setMeta((prev) => ({ ...prev, names: m.names, stats: m.stats }));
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

    // Стратегия: кэш (≤2 ч) → сразу. Иначе мгновенно показываем встроенный снимок,
    // а свежие данные CelesTrak грузим параллельно и подменяем, как только придут.
    let haveLive = false;
    const apply = (d) => {
      if (cancelled || !d) return;
      setMeta((m) => ({ ...m, source: d.source, link: d.link, at: d.at, cached: d.cached }));
      worker.postMessage({ type: 'init', text: d.text, source: d.source });
    };
    const cached = readCache();
    if (cached) {
      const s = SOURCES.find((x) => x.label === cached.source) || SOURCES[0];
      apply({ text: cached.text, source: s.label, link: s.link, at: cached.at, cached: true });
    } else {
      const live = loadLive().then((d) => {
        if (d) {
          haveLive = true;
          apply(d);
        }
        return d;
      });
      loadSnapshot().then((d) => {
        if (!haveLive) apply(d);
        if (!d) live.then((l) => !l && !cancelled && setStatus('error'));
      });
    }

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
    }),
    [status, meta, simNow, speed, setSpeed, resetToNow, selected, setSelected, selectedInfo, orbit, observer, setObserver, sky]
  );
}
