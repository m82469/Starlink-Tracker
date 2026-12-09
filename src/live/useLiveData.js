import { useEffect, useState } from 'react';

const LL2 = 'https://ll.thespacedevs.com/2.3.0/launches';
const KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json';

async function cachedJson(key, url, ttl) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const c = JSON.parse(raw);
      if (Date.now() - c.at < ttl) return c.data;
    }
  } catch (e) {
    /* нет кэша */
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  const r = await fetch(url, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
  if (!r.ok) throw new Error(String(r.status));
  const data = await r.json();
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch (e) {
    /* не страшно */
  }
  return data;
}

function pickLaunch(l) {
  if (!l) return null;
  return {
    name: l.name,
    net: l.net,
    status: l.status?.abbrev || l.status?.name,
    statusName: l.status?.name,
    pad: l.pad?.name,
    location: l.pad?.location?.name,
    image: l.image?.thumbnail_url || l.image?.image_url,
    url: l.url,
    slug: l.slug,
  };
}

/** Живые данные: ближайший и последний запуск Starlink (Launch Library 2), индекс Kp (NOAA SWPC). */
export function useLiveData() {
  const [next, setNext] = useState(null);
  const [prev, setPrev] = useState(null);
  const [kp, setKp] = useState(null);
  const [status, setStatus] = useState({ launch: 'wait', kp: 'wait' });

  useEffect(() => {
    let alive = true;
    // LL2 бесплатно отдаёт ~15 запросов в час — кэшируем на 30 минут
    Promise.all([
      cachedJson('ll2-next', `${LL2}/upcoming/?search=starlink&limit=1&mode=normal`, 30 * 60 * 1000),
      cachedJson('ll2-prev', `${LL2}/previous/?search=starlink&limit=1&mode=normal`, 30 * 60 * 1000),
    ])
      .then(([u, p]) => {
        if (!alive) return;
        setNext(pickLaunch(u.results?.[0]));
        setPrev(pickLaunch(p.results?.[0]));
        setStatus((s) => ({ ...s, launch: 'ok' }));
      })
      .catch(() => alive && setStatus((s) => ({ ...s, launch: 'error' })));

    const loadKp = () =>
      fetch(KP_URL)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((rows) => {
          if (!alive) return;
          // формат: [{ time_tag, Kp, ... }] (старый вариант — массив массивов с заголовком)
          const list = rows
            .map((r) => (Array.isArray(r) ? { time_tag: r[0], Kp: parseFloat(r[1]) } : { ...r, Kp: parseFloat(r.Kp) }))
            .filter((r) => Number.isFinite(r.Kp));
          const last = list[list.length - 1];
          setKp({ value: last.Kp, time: last.time_tag, series: list.slice(-24) });
          setStatus((s) => ({ ...s, kp: 'ok' }));
        })
        .catch(() => alive && setStatus((s) => ({ ...s, kp: 'error' })));
    loadKp();
    const id = setInterval(loadKp, 15 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return { next, prev, kp, status };
}
