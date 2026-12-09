import { useEffect, useMemo, useRef, useState } from 'react';
import Globe from './scene/Globe';
import { modelKind, modelSpan } from './scene/SatModels';
import SkyPlot from './ui/SkyPlot';
import CitySearch from './ui/CitySearch';
import { useConstellation } from './sat/useConstellation';
import { GROUPS, GROUP_COLORS } from './sat/groups';
import { useLiveData } from './live/useLiveData';
import { I18nProvider, LANGS, useI18n } from './i18n';
import {
  IconSun,
  IconShadow,
  IconClose,
  IconPause,
  IconLocate,
  IconPlus,
  IconMinus,
  IconFly,
  IconBack,
  IconData,
  IconCpu,
  IconLight,
  IconOrbit,
  IconExternal,
  IconSatellite,
} from './ui/icons';
import './App.css';

const SPEEDS = [0, 1, 60, 300, 1000];

const CITIES = [
  { id: 'msk', name: { ru: 'Москва', en: 'Moscow', es: 'Moscú', de: 'Moskau', fr: 'Moscou', pt: 'Moscou', zh: '莫斯科', ja: 'モスクワ' }, lat: 55.7558, lon: 37.6173 },
  { id: 'nyc', name: { ru: 'Нью-Йорк', en: 'New York', es: 'Nueva York', de: 'New York', fr: 'New York', pt: 'Nova York', zh: '纽约', ja: 'ニューヨーク' }, lat: 40.7128, lon: -74.006 },
  { id: 'lon', name: { ru: 'Лондон', en: 'London', es: 'Londres', de: 'London', fr: 'Londres', pt: 'Londres', zh: '伦敦', ja: 'ロンドン' }, lat: 51.5074, lon: -0.1278 },
  { id: 'dxb', name: { ru: 'Дубай', en: 'Dubai', es: 'Dubái', de: 'Dubai', fr: 'Dubaï', pt: 'Dubai', zh: '迪拜', ja: 'ドバイ' }, lat: 25.2048, lon: 55.2708 },
  { id: 'tyo', name: { ru: 'Токио', en: 'Tokyo', es: 'Tokio', de: 'Tokio', fr: 'Tokyo', pt: 'Tóquio', zh: '东京', ja: '東京' }, lat: 35.6762, lon: 139.6503 },
  { id: 'sao', name: { ru: 'Сан-Паулу', en: 'São Paulo', es: 'São Paulo', de: 'São Paulo', fr: 'São Paulo', pt: 'São Paulo', zh: '圣保罗', ja: 'サンパウロ' }, lat: -23.5505, lon: -46.6333 },
  { id: 'syd', name: { ru: 'Сидней', en: 'Sydney', es: 'Sídney', de: 'Sydney', fr: 'Sydney', pt: 'Sydney', zh: '悉尼', ja: 'シドニー' }, lat: -33.8688, lon: 151.2093 },
];
// стартовый город — по языку посетителя
const CITY_BY_LANG = { ru: 'msk', en: 'nyc', es: 'sao', pt: 'sao', de: 'lon', fr: 'lon', zh: 'tyo', ja: 'tyo' };

function useCountUp(target, ms = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!target) return undefined;
    let raf;
    const start = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - start) / ms);
      setV(target * (1 - Math.pow(1 - k, 4)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function useTicker(fn, ms) {
  const [v, setV] = useState(fn);
  useEffect(() => {
    const id = setInterval(() => setV(fn()), ms);
    return () => clearInterval(id);
  }, [fn, ms]);
  return v;
}

function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('in')),
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
    return () => io.disconnect();
  });
}

// Ссылки вида ?sat=25544&lat=..&lon=..&place=.. — можно поделиться спутником или городом
function setParams(obj) {
  const u = new URL(window.location.href);
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined || v === '') u.searchParams.delete(k);
    else u.searchParams.set(k, v);
  }
  window.history.replaceState(null, '', u.toString());
}
const getParam = (k) => new URLSearchParams(window.location.search).get(k);

const utc = (ms) => new Date(ms).toISOString().slice(11, 19);
const nowMs = () => Date.now();

/* ---------------- Переключатель языка ---------------- */
function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const cur = LANGS.find((l) => l.code === lang);
  return (
    <div className="lang" ref={ref}>
      <button className="lang__btn" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} aria-label={t('nav.lang')}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
        </svg>
        {cur.short}
      </button>
      {open && (
        <ul className="lang__list" role="listbox">
          {LANGS.map((l) => (
            <li key={l.code}>
              <button
                role="option"
                aria-selected={l.code === lang}
                className={l.code === lang ? 'on' : ''}
                onClick={() => {
                  setLang(l.code);
                  setOpen(false);
                }}
              >
                <span>{l.label}</span>
                <span className="mono">{l.code.toUpperCase()}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Шапка ---------------- */
function Nav({ simTime, live }) {
  const { t } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <nav className={`nav ${scrolled ? 'nav--solid' : ''}`}>
      <a href="#top" className="wordmark" aria-label={t('nav.home')}>
        <IconOrbit size={20} className="wordmark__icon" />
        ORBITAL<span className="wordmark__thin">/</span>LIVE
      </a>
      <div className="nav__links">
        <a href="#top">{t('nav.tracker')}</a>
        <a href="#sky">{t('nav.sky')}</a>
        <a href="#stats">{t('nav.stats')}</a>
        <a href="#live">{t('nav.live')}</a>
        <a href="#how">{t('nav.how')}</a>
      </div>
      <div className="nav__right">
        <LangSwitch />
        <div className={`live ${live ? '' : 'live--sim'}`}>
          <span className="live__dot" />
          {live ? 'LIVE' : 'SIM'} <span className="mono">{utc(simTime)} UTC</span>
        </div>
      </div>
    </nav>
  );
}

/* ---------------- Поиск ---------------- */
function Search({ meta, onPick }) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const names = meta?.names;
  const results = useMemo(() => {
    const s = q.trim().toUpperCase();
    if (!s || !names) return [];
    // порядок: точный NORAD → начало имени → вхождение
    const exact = [];
    const starts = [];
    const inc = [];
    for (let i = 0; i < names.length; i++) {
      const n = names[i].toUpperCase();
      if (meta.norads?.[i] === s) exact.push(i);
      else if (n.startsWith(s)) starts.length < 8 && starts.push(i);
      else if (inc.length < 8 && n.includes(s)) inc.push(i);
    }
    return [...exact, ...starts, ...inc].slice(0, 8);
  }, [q, names, meta]);
  return (
    <div className="search">
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={t('hero.search')}
        aria-label={t('hero.search')}
      />
      {open && results.length > 0 && (
        <ul className="search__list">
          {results.map((i) => (
            <li key={i}>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(i);
                  setQ(names[i]);
                  setOpen(false);
                }}
              >
                <i className="gdot" style={{ '--c': GROUP_COLORS[meta.groups?.[i] ?? 7] }} /> {names[i]}
                <small className="mono">{meta.norads?.[i]}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Карточка спутника ---------------- */
function SatCard({ info, onClose, follow, onFollow }) {
  const { t, fmt } = useI18n();
  const [copied, setCopied] = useState(false);
  if (!info) return null;
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (e) {
      /* нет доступа к буферу */
    }
  };
  const g = info.group ?? 7;
  return (
    <div className="satcard" role="dialog" aria-label={info.name}>
      <div className="satcard__head">
        <div>
          <div className="eyebrow">
            <i className="gdot" style={{ '--c': GROUP_COLORS[g] }} /> {t(`g.${GROUPS[g]}`).split(':')[0]} · NORAD {info.norad}
          </div>
          <div className="satcard__name">{info.name}</div>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label={t('card.close')}>
          <IconClose size={16} />
        </button>
      </div>
      <div className="satcard__pills">
        <div className={`pill ${info.sunlit ? 'pill--lit' : 'pill--dark'}`}>
          {info.sunlit ? <IconSun size={13} /> : <IconShadow size={13} />}
          {info.sunlit ? t('card.lit') : t('card.dark')}
        </div>
        <button className="pill pill--btn" onClick={share}>
          <IconExternal size={12} /> {copied ? t('card.copied') : t('card.share')}
        </button>
      </div>
      {g === 6 && <div className="satcard__note">{t('card.orbitGeo')}</div>}
      <dl className="telemetry">
        <div>
          <dt>{t('card.altitude')}</dt>
          <dd>
            {fmt(info.alt)} <small>{t('u.km')}</small>
          </dd>
        </div>
        <div>
          <dt>{t('card.speed')}</dt>
          <dd>
            {fmt(info.speed * 3600)} <small>{t('u.kmh')}</small>
          </dd>
        </div>
        <div>
          <dt>{t('card.lat')}</dt>
          <dd>{fmt(info.lat, 2)}°</dd>
        </div>
        <div>
          <dt>{t('card.lon')}</dt>
          <dd>{fmt(info.lon, 2)}°</dd>
        </div>
        <div>
          <dt>{t('card.period')}</dt>
          <dd>
            {fmt(info.period, 1)} <small>{t('u.min')}</small>
          </dd>
        </div>
        <div>
          <dt>{t('card.incl')}</dt>
          <dd>{fmt(info.incl, 1)}°</dd>
        </div>
      </dl>
      <button className={`btn btn--sm btn--block ${follow ? 'btn--ghost' : 'btn--primary'}`} onClick={onFollow}>
        {follow ? <IconBack size={16} /> : <IconFly size={16} />}
        {follow ? t('card.back') : t('card.fly')}
      </button>
      <div className="satcard__foot">{t('card.foot', { y: info.year || '—', n: fmt(1440 / info.period, 1) })}</div>
    </div>
  );
}

/* ---------------- Фильтр созвездий ---------------- */
function GroupFilter({ c }) {
  const { t, fmt } = useI18n();
  const counts = c.meta?.stats?.groups;
  if (!counts) return null;
  const all = c.mask.every(Boolean);
  const toggle = (i, e) => {
    // Shift/Alt-клик или клик при «все включены» — показываем только эту группу
    if (e.shiftKey || e.altKey) return c.setMask(GROUPS.map((_, k) => k === i));
    c.setMask(c.mask.map((m, k) => (k === i ? !m : m)));
  };
  const iss = () => {
    const i = c.meta.norads.indexOf('25544');
    if (i < 0) return;
    if (!c.mask[5]) c.setMask(c.mask.map((m, k) => (k === 5 ? true : m)));
    c.setSelected(i);
  };
  return (
    <div className="groups">
      <div className="groups__head">
        <span className="eyebrow">{t('g.title')}</span>
        {!all && (
          <button className="link groups__all" onClick={() => c.setMask(GROUPS.map(() => true))}>
            {t('g.all')}
          </button>
        )}
      </div>
      {GROUPS.map((g, i) =>
        counts[i] ? (
          <button
            key={g}
            className={`grow ${c.mask[i] ? '' : 'grow--off'}`}
            onClick={(e) => toggle(i, e)}
            aria-pressed={c.mask[i]}
            title={t('g.note')}
          >
            <i className="gdot" style={{ '--c': GROUP_COLORS[i] }} />
            <span className="grow__name">{t(`g.${g}`)}</span>
            <span className="mono">{fmt(counts[i])}</span>
          </button>
        ) : null
      )}
      {c.meta.norads?.includes('25544') && (
        <button className="btn btn--ghost btn--sm btn--block groups__iss" onClick={iss}>
          <IconSatellite size={15} /> {t('g.issBtn')}
        </button>
      )}
    </div>
  );
}

/* ---------------- Hero / трекер ---------------- */
function Hero({ c, simTime, globeRef, follow, setFollow, layer, setLayer, onTileStatus }) {
  const { t, fmt, locale } = useI18n();
  const count = c.meta?.names?.length || 0;
  const shown = useCountUp(count);
  const live = c.speed === 1 && Math.abs(simTime - Date.now()) < 5000;
  return (
    <section className={`hero ${follow ? 'hero--follow' : ''}`} id="top">
      <div className="hero__globe">
        <Globe ref={globeRef} c={c} follow={follow} layer={layer} onTileStatus={onTileStatus} />
      </div>
      <div className={`hero__shade ${follow ? 'hero__shade--follow' : ''}`} />

      <div className={`hero__copy ${follow ? 'hero__copy--hidden' : ''}`}>
        <div className="eyebrow eyebrow--live">
          <span className="live__dot" /> {t('hero.eyebrow')}
        </div>
        <h1>
          <span className="h1__num">{count ? fmt(Math.round(shown)) : '·····'}</span>
          <span className="h1__text">{t('hero.title')}</span>
        </h1>
        <p className="lead">{t('hero.lead')}</p>
        <div className="cta">
          <a href="#sky" className="btn btn--primary">
            {t('hero.cta1')}
          </a>
          <a href="#how" className="btn btn--ghost">
            {t('hero.cta2')}
          </a>
        </div>
      </div>

      <aside className="hero__panel">
        <Search meta={c.meta} onPick={c.setSelected} />
        <SatCard
          info={c.selected >= 0 ? c.selectedInfo : null}
          onClose={() => {
            setFollow(false);
            c.setSelected(-1);
          }}
          follow={follow}
          onFollow={() => setFollow(!follow)}
        />
        {c.selected < 0 && <GroupFilter c={c} />}
        {c.selected < 0 && (
          <div className="hint">
            <span className="legend legend--lit" /> {t('hero.lit')}
            <span className="legend legend--dark" /> {t('hero.dark')}
            <span className="hint__tip">{t('hero.tip')}</span>
          </div>
        )}
        {follow && c.selected >= 0 && (
          <div className="hint">
            {(() => {
              const i = c.selected;
              const kind = modelKind(c.meta?.names?.[i], c.meta?.norads?.[i], c.meta?.groups?.[i]);
              return t('hero.followNote', { m: t(`model.${kind}`), s: modelSpan(kind) });
            })()}
          </div>
        )}
      </aside>

      <div className="timebar">
        <div className="timebar__group" role="group" aria-label={t('hero.speed')}>
          {SPEEDS.map((v) => (
            <button
              key={v}
              className={`chip ${c.speed === v ? 'chip--on' : ''}`}
              onClick={() => c.setSpeed(v)}
              aria-pressed={c.speed === v}
              aria-label={v === 0 ? t('hero.pause') : `${v}×`}
            >
              {v === 0 ? <IconPause size={14} /> : `${v}×`}
            </button>
          ))}
          <button className={`chip chip--now ${live ? 'chip--on' : ''}`} onClick={c.resetToNow}>
            {t('hero.now')}
          </button>
        </div>
        <div className="timebar__clock mono">
          {new Date(simTime).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })} ·{' '}
          {utc(simTime)} UTC
        </div>
        <div className="timebar__group">
          <div className="seg" role="group" aria-label={t('layer.label')}>
            {['detail', 'today', 'base'].map((l) => (
              <button key={l} className={`chip ${layer === l ? 'chip--on' : ''}`} onClick={() => setLayer(l)} aria-pressed={layer === l}>
                {t(`layer.${l}`)}
              </button>
            ))}
          </div>
          <button className="chip" onClick={() => globeRef.current?.zoom(0.55)} aria-label={t('hero.zoomIn')}>
            <IconPlus size={15} />
          </button>
          <button className="chip" onClick={() => globeRef.current?.zoom(1.8)} aria-label={t('hero.zoomOut')}>
            <IconMinus size={15} />
          </button>
        </div>
      </div>
      {layer === 'detail' && <div className="attrib mono">Imagery © Esri, Maxar, Earthstar Geographics · NASA Blue/Black Marble</div>}
      {layer === 'today' && <div className="attrib mono">Imagery: NASA GIBS / EOSDIS · VIIRS NOAA-20</div>}

      {c.status === 'loading' && <div className="loader mono">{t('hero.loading')}</div>}
      {c.status === 'error' && <div className="loader mono">{t('hero.error')}</div>}
    </section>
  );
}

/* ---------------- Бегущая строка ---------------- */
function Ticker({ stats }) {
  const { t, fmt } = useI18n();
  const items = [
    t('ticker.count', { n: fmt(stats?.total) }),
    t('ticker.alt', { n: fmt(stats?.avgAlt) }),
    t('ticker.speed'),
    t('ticker.orbit'),
    t('ticker.sunrise'),
    t('ticker.update'),
  ];
  const row = (
    <div className="ticker__row">
      {items.map((s) => (
        <span key={s}>
          {s}
          <i>✦</i>
        </span>
      ))}
    </div>
  );
  return (
    <div className="ticker" id="ticker" aria-hidden="true">
      {row}
      {row}
    </div>
  );
}

/* ---------------- Над вами ---------------- */
function SkySection({ c, globeRef, setFollow }) {
  const { t, fmt, lang } = useI18n();
  const [place, setPlace] = useState(null); // id города или 'me'
  const [geoErr, setGeoErr] = useState('');
  const [customName, setCustomName] = useState('');
  const { setObserver, observer, simNow } = c;
  const compass = t('compass').split(',');

  useEffect(() => {
    if (observer) return;
    const lat = parseFloat(getParam('lat'));
    const lon = parseFloat(getParam('lon'));
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      setPlace('custom');
      setCustomName(getParam('place') || `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`);
      setObserver({ lat, lon });
      return;
    }
    const city = CITIES.find((x) => x.id === CITY_BY_LANG[lang]) || CITIES[0];
    setPlace(city.id);
    setObserver({ lat: city.lat, lon: city.lon });
  }, [observer, setObserver, lang]);

  const choose = (city) => {
    setParams({ lat: city.lat, lon: city.lon, place: city.name[lang] });
    setPlace(city.id);
    setGeoErr('');
    setObserver({ lat: city.lat, lon: city.lon });
    globeRef.current?.lookAt(city.lat, city.lon, simNow());
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setGeoErr('sky.noGeo');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setParams({ lat: null, lon: null, place: null }); // свою геопозицию в ссылку не пишем
        setPlace('me');
        setGeoErr('');
        setObserver({ lat: p.coords.latitude, lon: p.coords.longitude, h: p.coords.altitude || 0 });
        globeRef.current?.lookAt(p.coords.latitude, p.coords.longitude, simNow());
      },
      () => setGeoErr('sky.geoDenied')
    );
  };

  const sky = c.sky;
  const top = sky ? sky.list.slice(0, 6) : [];
  const pick = (i) => {
    c.setSelected(i);
    setFollow(false);
    document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' });
  };
  const pickCity = (r) => {
    setParams({ lat: r.lat.toFixed(4), lon: r.lon.toFixed(4), place: r.name });
    setPlace('custom');
    setCustomName(r.name);
    setGeoErr('');
    setObserver({ lat: r.lat, lon: r.lon, h: r.h });
    globeRef.current?.lookAt(r.lat, r.lon, simNow());
  };
  const placeName =
    place === 'me' ? t('sky.you') : place === 'custom' ? customName : CITIES.find((x) => x.id === place)?.name[lang] || '';

  return (
    <section className="section sky" id="sky">
      <div className="section__intro reveal">
        <div className="eyebrow">{t('sky.eyebrow')}</div>
        <h2>{t('sky.title')}</h2>
        <p className="lead">{t('sky.lead', { p: placeName, n: sky ? fmt(sky.above) : '…' })}</p>
        <div className="places places--search">
          <CitySearch onPick={pickCity} />
        </div>
        <div className="places">
          <button className="btn btn--primary btn--sm" onClick={locate}>
            <IconLocate size={16} /> {t('sky.locate')}
          </button>
          {CITIES.map((city) => (
            <button key={city.id} className={`chip ${place === city.id ? 'chip--on' : ''}`} onClick={() => choose(city)}>
              {city.name[lang]}
            </button>
          ))}
        </div>
        {geoErr && <div className="note">{t(geoErr)}</div>}
      </div>

      <div className="sky__grid reveal">
        <div className="sky__plot">
          <SkyPlot
            sky={sky}
            selected={c.selected}
            onPick={pick}
            labels={[compass[0], compass[2], compass[4], compass[6]]}
            ariaLabel={t('sky.caption')}
          />
          <div className="sky__caption mono">{t('sky.caption')}</div>
        </div>
        <div className="sky__side">
          <div className="kpis">
            <div className="kpi">
              <div className="kpi__v">{sky ? fmt(sky.above) : '—'}</div>
              <div className="kpi__l">{t('sky.above')}</div>
            </div>
            <div className="kpi kpi--accent">
              <div className="kpi__v">{sky ? fmt(sky.nakedEye) : '—'}</div>
              <div className="kpi__l">{t('sky.eye')}</div>
            </div>
            <div className="kpi">
              <div className="kpi__v">{sky ? `${fmt(sky.sunEl, 0)}°` : '—'}</div>
              <div className="kpi__l">{t('sky.sun')}</div>
            </div>
          </div>
          {sky && !sky.dark && <div className="note">{t('sky.bright')}</div>}
          <div className="passlist">
            <div className="passlist__head mono">
              <span>{t('sky.colSat')}</span>
              <span>{t('sky.colEl')}</span>
              <span>{t('sky.colAz')}</span>
              <span>{t('sky.colRange')}</span>
            </div>
            {top.map((s) => (
              <button key={s.i} className={`passrow ${s.eye ? 'passrow--eye' : ''}`} onClick={() => pick(s.i)}>
                <span className="passrow__name">
                  <i className={s.lit ? 'dot dot--lit' : 'dot'} style={{ '--c': GROUP_COLORS[s.group ?? 7] }} />
                  {s.name}
                </span>
                <span className="mono">{fmt(s.el, 0)}°</span>
                <span className="mono">
                  {fmt(s.az, 0)}° {compass[Math.round(s.az / 45) % 8]}
                </span>
                <span className="mono">
                  {fmt(s.range)} {t('u.km')}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Цифры ---------------- */
function Bars({ data, labelFmt }) {
  const { fmt } = useI18n();
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <div className="bars">
      {data.map((d) => (
        <div className="bars__col" key={d.k} title={`${d.k}: ${fmt(d.v)}`}>
          <div className="bars__val mono">{d.v ? fmt(d.v) : ''}</div>
          <div className="bars__bar" style={{ '--h': `${(d.v / max) * 100}%` }} />
          <div className="bars__lab mono">{labelFmt ? labelFmt(d.k) : d.k}</div>
        </div>
      ))}
    </div>
  );
}

function StatsSection({ stats, meta }) {
  const { t, fmt, locale } = useI18n();
  const count = useCountUp(stats?.count || 0, 1800);
  if (!stats) return null;
  const years = Object.keys(stats.byYear)
    .map(Number)
    .filter((y) => y >= 2018)
    .sort()
    .map((y) => ({ k: y, v: stats.byYear[y] }));
  const shells = Object.entries(stats.shells)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ k, v }));
  const shellMax = Math.max(...shells.map((s) => s.v));
  const alt = stats.altBins.map((v, i) => ({ k: 250 + i * 50, v }));
  const lastYear = years.length ? years[years.length - 1].k : null;

  return (
    <section className="section stats" id="stats">
      <div className="section__intro reveal">
        <div className="eyebrow">{t('stats.eyebrow')}</div>
        <h2>{t('stats.title')}</h2>
        <p className="lead">{t('stats.lead')}</p>
      </div>

      <div className="card groupsbar reveal">
        <h3>{t('stats.groups')}</h3>
        <p className="muted">{t('stats.groupsNote')}</p>
        <div className="gbar" role="img" aria-label={t('stats.groups')}>
          {GROUPS.map((g, i) =>
            stats.groups?.[i] ? (
              <span
                key={g}
                style={{ '--c': GROUP_COLORS[i], flexGrow: stats.groups[i] }}
                title={`${t(`g.${g}`)}: ${fmt(stats.groups[i])}`}
              />
            ) : null
          )}
        </div>
        <div className="glegend">
          {GROUPS.map((g, i) =>
            stats.groups?.[i] ? (
              <div key={g}>
                <i className="gdot" style={{ '--c': GROUP_COLORS[i] }} />
                <span>{t(`g.${g}`)}</span>
                <span className="mono">{fmt(stats.groups[i])}</span>
                <span className="mono glegend__pct">{(stats.groups[i] / stats.total) * 100 < 0.1 ? '<0.1' : fmt((stats.groups[i] / stats.total) * 100, 1)}%</span>
              </div>
            ) : null
          )}
        </div>
        <p className="muted">{t('stats.starlinkNote')}</p>
      </div>

      <div className="bigstats reveal">
        <div>
          <div className="big mono">{fmt(stats.total || 0)}</div>
          <div className="kpi__l">{t('stats.total')}</div>
        </div>
        <div>
          <div className="big mono">{fmt(Math.round(count))}</div>
          <div className="kpi__l">Starlink</div>
        </div>
        <div>
          <div className="big mono">{fmt(stats.avgAlt)}</div>
          <div className="kpi__l">{t('stats.alt')}</div>
        </div>
        <div>
          <div className="big mono">{lastYear ? lastYear - 2019 + 1 : '—'}</div>
          <div className="kpi__l">{t('stats.years')}</div>
        </div>
      </div>

      <div className="charts">
        <div className="card reveal">
          <h3>{t('stats.byYear')}</h3>
          <p className="muted">{t('stats.byYearNote')}</p>
          <Bars data={years} labelFmt={(y) => `’${String(y).slice(2)}`} />
        </div>
        <div className="card reveal">
          <h3>{t('stats.altTitle')}</h3>
          <p className="muted">{t('stats.altNote')}</p>
          <Bars data={alt} />
          <div className="axis mono">{t('u.km')}</div>
        </div>
        <div className="card reveal">
          <h3>{t('stats.shells')}</h3>
          <p className="muted">{t('stats.shellsNote')}</p>
          <div className="shells">
            {shells.map((s) => (
              <div className="shell" key={s.k}>
                <div className="shell__top">
                  <span>{t(`shell.${s.k}`)}</span>
                  <span className="mono">{fmt(s.v)}</span>
                </div>
                <div className="shell__track">
                  <div className="shell__fill" style={{ '--w': `${(s.v / shellMax) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {meta && (
        <div className="source mono">
          {t('stats.source')}:{' '}
          <a href={meta.link} target="_blank" rel="noreferrer" className="link">
            {meta.source === 'snapshot' ? `CelesTrak (${t('src.fallback')})` : meta.source} <IconExternal size={12} />
          </a>
          {stats.newestEpoch
            ? ` · ${t('stats.epoch')}: ${new Date(stats.newestEpoch).toLocaleString(locale, { timeZone: 'UTC' })} UTC`
            : ''}
        </div>
      )}
    </section>
  );
}

/* ---------------- Прямой эфир ---------------- */
function Countdown({ to }) {
  const { t } = useI18n();
  const now = useTicker(nowMs, 1000);
  let s = Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000));
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  const parts = [
    [d, t('live.d')],
    [h, t('live.h')],
    [m, t('live.m')],
    [s, t('live.s')],
  ];
  return (
    <div className="countdown mono">
      {parts.map(([v, u]) => (
        <div key={u}>
          <span>{String(v).padStart(2, '0')}</span>
          <small>{u}</small>
        </div>
      ))}
    </div>
  );
}

function KpGauge({ kp }) {
  const { t, fmt } = useI18n();
  if (!kp) return <div className="kp__v mono">—</div>;
  const v = kp.value;
  const level = v >= 5 ? 'storm' : v >= 4 ? 'active' : 'quiet';
  const g = v >= 5 ? ` · G${Math.min(5, Math.floor(v) - 4)}` : '';
  return (
    <div className={`kp kp--${level}`}>
      <div className="kp__top">
        <div className="kp__v mono">{fmt(v, 2)}</div>
        <div className="kp__lvl">
          {t(`kp.${level}`)}
          {g}
        </div>
      </div>
      <div className="kp__bars">
        {kp.series.map((p) => (
          <i
            key={p.time_tag}
            style={{ '--h': `${(Math.max(0.3, p.Kp) / 9) * 100}%` }}
            className={p.Kp >= 5 ? 'hi' : p.Kp >= 4 ? 'mid' : ''}
            title={`${p.time_tag} UTC · Kp ${p.Kp}`}
          />
        ))}
      </div>
      <div className="kp__scale mono">
        <span>−72 h</span>
        <span>{kp.time?.slice(0, 16).replace('T', ' ')} UTC</span>
      </div>
    </div>
  );
}

function SourceRow({ label, name, href, state, extra }) {
  const { t } = useI18n();
  return (
    <a className="src" href={href} target="_blank" rel="noreferrer">
      <i className={`src__dot src__dot--${state}`} />
      <span className="src__label">{label}</span>
      <span className="src__name mono">{name}</span>
      <span className={`src__state src__state--${state}`}>
        {extra || t(state === 'ok' ? 'src.ok' : state === 'error' ? 'src.err' : 'src.wait')}
      </span>
      <IconExternal size={13} />
    </a>
  );
}

function LiveSection({ c, liveData, tiles, setLayer, onTileStatus }) {
  const { t, locale } = useI18n();
  const { next, prev, kp, status } = liveData;
  const gibsDate = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const tleState = c.status === 'error' ? 'error' : c.meta?.source ? (c.meta.source === 'snapshot' ? 'fallback' : 'ok') : 'wait';
  const when = (iso) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return (
    <section className="section livesec" id="live">
      <div className="section__intro reveal">
        <div className="eyebrow">{t('live.eyebrow')}</div>
        <h2>{t('live.title')}</h2>
        <p className="lead">{t('live.lead')}</p>
      </div>

      <div className="livegrid">
        <div className="card card--launch reveal">
          <div className="card__eyebrow">
            <span className="live__dot" /> {t('live.next')}
          </div>
          {next ? (
            <>
              <h3 className="launch__name">{next.name.split('|').pop().trim()}</h3>
              <div className="muted launch__meta">
                {next.name.split('|')[0].trim()}
                {next.location || next.pad ? ` · ${next.location || next.pad}` : ''} · {when(next.net)}
              </div>
              <Countdown to={next.net} />
              <div className="launch__status">
                <span className="pill pill--lit">{next.statusName || next.status}</span>
              </div>
            </>
          ) : (
            <div className="muted">{status.launch === 'error' ? t('src.err') : t('src.wait')}</div>
          )}
          {prev && (
            <div className="launch__prev">
              <span className="muted">{t('live.prev')}:</span> {prev.name.split('|').pop().trim()} · {when(prev.net)}
              {prev.status ? ` · ${prev.status}` : ''}
            </div>
          )}
        </div>

        <div className="card reveal">
          <div className="card__eyebrow">{t('live.kp')}</div>
          <KpGauge kp={kp} />
          <p className="muted small">{t('live.kpNote')}</p>
        </div>

        <div className="card reveal">
          <div className="card__eyebrow">{t('live.imagery')}</div>
          <img
            className="imagery"
            alt="NASA VIIRS NOAA-20"
            src={`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${gibsDate}/GoogleMapsCompatible_Level9/2/1/2.jpg`}
            loading="lazy"
            onLoad={() => onTileStatus('today', 'ok')}
            onError={() => onTileStatus('today', 'error')}
          />
          <p className="muted small">{t('live.imageryNote', { d: gibsDate })}</p>
          <a href="#top" className="btn btn--sm btn--ghost" onClick={() => setLayer('today')}>
            {t('live.showToday')}
          </a>
        </div>
      </div>

      <div className="sources reveal">
        <h3>{t('live.sources')}</h3>
        <SourceRow
          label={t('src.tle')}
          name={c.meta?.source === 'snapshot' ? 'CelesTrak GP + SupGP' : c.meta?.source || 'CelesTrak'}
          href={c.meta?.link || 'https://celestrak.org/'}
          state={tleState === 'fallback' ? 'warn' : tleState}
          extra={tleState === 'fallback' ? t('src.fallback') : undefined}
        />
        <SourceRow label={t('src.launch')} name="Launch Library 2 · The Space Devs" href="https://thespacedevs.com/llapi" state={status.launch} />
        <SourceRow label={t('src.kp')} name="NOAA SWPC" href="https://www.swpc.noaa.gov/products/planetary-k-index" state={status.kp} />
        <SourceRow label={t('src.gibs')} name="NASA GIBS · VIIRS NOAA-20" href="https://nasa-gibs.github.io/gibs-api-docs/" state={tiles.today || 'wait'} />
        <SourceRow
          label={t('src.esri')}
          name="Esri World Imagery"
          href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9"
          state={tiles.detail || 'wait'}
        />
      </div>
    </section>
  );
}

/* ---------------- Как это работает ---------------- */
function HowSection() {
  const { t } = useI18n();
  const steps = [
    { n: '01', icon: <IconData size={26} />, k: '1' },
    { n: '02', icon: <IconCpu size={26} />, k: '2' },
    { n: '03', icon: <IconLight size={26} />, k: '3' },
  ];
  return (
    <section className="section how" id="how">
      <div className="section__intro reveal">
        <div className="eyebrow">{t('how.eyebrow')}</div>
        <h2>{t('how.title')}</h2>
      </div>
      <div className="steps">
        {steps.map((s) => (
          <div className="step reveal" key={s.n}>
            <div className="step__top">
              <span className="step__icon">{s.icon}</span>
              <span className="step__n mono">{s.n}</span>
            </div>
            <h3>{t(`how.${s.k}t`)}</h3>
            <p>{t(`how.${s.k}d`)}</p>
          </div>
        ))}
      </div>
      <div className="stack reveal">
        {['React 19', 'React Three Fiber', 'Three.js · GLSL', 'satellite.js · SGP4', 'Web Workers', 'CelesTrak', 'NASA GIBS', 'NOAA SWPC', 'Launch Library 2'].map((s) => (
          <span key={s} className="tag mono">
            {s}
          </span>
        ))}
      </div>
    </section>
  );
}

function AnyxBanner() {
  const { t } = useI18n();
  return (
    <div className="anyx-wrap">
      <a className="anyx reveal" href="https://anyx.win" target="_blank" rel="noreferrer">
        <span className="anyx__glow" aria-hidden="true" />
        <span className="anyx__text">{t('banner.text')}</span>
        <span className="anyx__brand">
          Anyx<span>.win</span>
        </span>
        <span className="anyx__arrow" aria-hidden="true">
          <IconExternal size={18} />
        </span>
      </a>
    </div>
  );
}

function Footer() {
  const { t } = useI18n();
  return (
    <footer className="footer">
      <div className="wordmark">
        <IconOrbit size={20} className="wordmark__icon" />
        ORBITAL<span className="wordmark__thin">/</span>LIVE
      </div>
      <p className="muted">{t('footer.note')} Data: CelesTrak, NASA GIBS, NOAA SWPC, The Space Devs, Esri.</p>
    </footer>
  );
}

function Page() {
  const c = useConstellation();
  const liveData = useLiveData();
  const globeRef = useRef();
  const simTime = useTicker(c.simNow, 250);
  const [follow, setFollow] = useState(false);
  const [layer, setLayer] = useState('detail');
  const [tiles, setTiles] = useState({});
  const onTileStatus = useMemo(() => (id, st) => setTiles((x) => (x[id] === st ? x : { ...x, [id]: st })), []);
  const live = c.speed === 1 && Math.abs(simTime - Date.now()) < 5000;
  useEffect(() => {
    if (c.selected < 0) setFollow(false);
  }, [c.selected]);

  // ?sat=NORAD: при загрузке выбираем спутник, при выборе — обновляем ссылку
  const urlSatDone = useRef(false);
  const { meta, selected, setSelected } = c;
  useEffect(() => {
    if (!meta?.norads) return;
    if (!urlSatDone.current) {
      urlSatDone.current = true;
      const want = getParam('sat');
      const i = want ? meta.norads.indexOf(want) : -1;
      if (i >= 0) setSelected(i);
      return;
    }
    setParams({ sat: selected >= 0 ? meta.norads[selected] : null });
  }, [meta, selected, setSelected]);
  useReveal();

  return (
    <div className="page">
      <Nav simTime={simTime} live={live} />
      <Hero
        c={c}
        simTime={simTime}
        globeRef={globeRef}
        follow={follow}
        setFollow={setFollow}
        layer={layer}
        setLayer={setLayer}
        onTileStatus={onTileStatus}
      />
      <Ticker stats={c.meta?.stats} />
      <SkySection c={c} globeRef={globeRef} setFollow={setFollow} />
      <StatsSection stats={c.meta?.stats} meta={c.meta} />
      <LiveSection c={c} liveData={liveData} tiles={tiles} setLayer={setLayer} onTileStatus={onTileStatus} />
      <HowSection />
      <AnyxBanner />
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <Page />
    </I18nProvider>
  );
}
