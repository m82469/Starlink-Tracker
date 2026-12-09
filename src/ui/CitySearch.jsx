import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { IconSearch } from './icons';

// Поиск любого города мира (геокодер Open-Meteo: бесплатный, без ключа, понимает разные языки).
export default function CitySearch({ onPick }) {
  const { t, lang, fmt } = useI18n();
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const timer = useRef();
  const ctrl = useRef();

  useEffect(() => {
    clearTimeout(timer.current);
    const s = q.trim();
    if (s.length < 2) {
      setList([]);
      return undefined;
    }
    timer.current = setTimeout(async () => {
      ctrl.current?.abort();
      ctrl.current = new AbortController();
      setBusy(true);
      try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(s)}&count=7&language=${lang}&format=json`;
        const r = await fetch(url, { signal: ctrl.current.signal });
        const d = await r.json();
        setList(d.results || []);
        setActive(0);
        setOpen(true);
      } catch (e) {
        if (e.name !== 'AbortError') setList([]);
      } finally {
        setBusy(false);
      }
    }, 280);
    return () => clearTimeout(timer.current);
  }, [q, lang]);

  const choose = (r) => {
    onPick({ name: r.name, lat: r.latitude, lon: r.longitude, h: r.elevation || 0 });
    setQ(r.name);
    setOpen(false);
  };

  const onKey = (e) => {
    if (!open || !list.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % list.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + list.length) % list.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(list[active]);
    } else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="citysearch">
      <IconSearch size={17} className="citysearch__icon" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => list.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
        placeholder={t('sky.cityPh')}
        aria-label={t('sky.cityPh')}
        role="combobox"
        aria-expanded={open}
        aria-controls="citysearch-list"
        aria-autocomplete="list"
      />
      {busy && <span className="citysearch__spin" aria-hidden="true" />}
      {open && (
        <ul id="citysearch-list" className="citysearch__list" role="listbox">
          {list.length === 0 && <li className="citysearch__empty">{t('sky.cityNone')}</li>}
          {list.map((r, i) => (
            <li key={r.id}>
              <button
                role="option"
                aria-selected={i === active}
                className={i === active ? 'on' : ''}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(r)}
              >
                {r.country_code && (
                  <img
                    className="flag"
                    alt=""
                    src={`https://flagcdn.com/w40/${r.country_code.toLowerCase()}.png`}
                    loading="lazy"
                  />
                )}
                <span className="citysearch__name">
                  {r.name}
                  <small>{[r.admin1, r.country].filter(Boolean).join(', ')}</small>
                </span>
                <span className="mono citysearch__coord">
                  {fmt(r.latitude, 2)}°, {fmt(r.longitude, 2)}°
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
