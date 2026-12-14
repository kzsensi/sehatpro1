import { useEffect, useId, useRef, useState } from 'react';
import { hospitalCities } from '../data/hospitalPartners';
import delhiFacilities from '../data/delhiFacilities.json';
import legacyFacilities from '../data/legacyFacilities.json';
import './hospital-network.css';
import './hospital-network-locations.css';
import './facility-directory-panel.css';

const originalEntries = hospitalCities.flatMap(city => city.hospitals.map(hospital => ({ city, hospital })));
const regionalEntries = [...legacyFacilities, ...delhiFacilities].map(hospital => ({
  hospital,
  city: { id: hospital.city.toLowerCase(), name: hospital.city, region: hospital.region ?? hospital.state },
}));
const entries = [...originalEntries, ...regionalEntries];
const originalMarks = originalEntries.filter(({ hospital }) => hospital.logo);
const locationFilters = [
  ...hospitalCities.map(({ id, name }) => ({ id, name, matches: city => city.id === id })),
  { id: 'ranchi', name: 'Ranchi', matches: city => city.id === 'ranchi' },
  { id: 'bihar', name: 'Bihar', matches: city => city.region === 'Bihar' },
  { id: 'jharkhand', name: 'Jharkhand', matches: city => city.region === 'Jharkhand' },
  { id: 'delhi-ncr', name: 'Delhi NCR', matches: city => city.region === 'Delhi NCR' },
  { id: 'all', name: 'All cities', matches: () => true },
];
const defaultLocation = locationFilters[0].id;
const facilityTypes = {
  hospital: 'Hospital',
  clinic: 'Clinic',
  diagnostic_center: 'Diagnostic centre',
};
const cycle = 44000;

const iconPaths = {
  hospital: 'M4 21V7h5V3h6v4h5v14M2 21h20M9 21v-4h6v4M8 11h1m6 0h1m-8 3h1m6 0h1',
  pause: 'M9 5v14m6-14v14',
  play: 'm9 5 11 7-11 7V5Z',
  search: 'm20 20-4-4m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  close: 'm6 6 12 12M18 6 6 18',
  next: 'm9 6 6 6-6 6',
};

function Icon({ name }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>;
}

function HospitalMark({ hospital, decorative = false }) {
  const [missing, setMissing] = useState(false);
  const image = hospital.logo ?? (decorative ? undefined : hospital.image);
  return <span className="hospital-network-mark" aria-hidden="true">
    {image && !missing
      ? <img src={image} alt="" width={hospital.size[0]} height={hospital.size[1]} data-facility-photo={!hospital.logo || undefined}
          loading={decorative ? undefined : 'lazy'} decoding="async" onError={() => setMissing(true)} />
      : <span className="hospital-network-mark-symbol"><Icon name="hospital" /></span>}
  </span>;
}

function arcPosition(progress) {
  const angle = progress * Math.PI;
  return {
    x: progress,
    y: 1 - Math.sin(angle),
    tilt: -Math.cos(angle),
    opacity: Math.max(0, Math.min(1, (progress - .06) * 10, (.94 - progress) * 10)),
  };
}

function LogoArc({ paused, reduced, arcEntries, location }) {
  const stage = useRef(null);
  const playback = useRef(null);

  useEffect(() => {
    if (reduced || !stage.current || !arcEntries.length || !Element.prototype.animate) return;
    const element = stage.current;
    const tiles = [...element.children];
    let animations = [];
    let inView = false;
    let phase = 0;

    function refreshPlayback() {
      const shouldPlay = inView && !document.hidden && !element.closest('section').hasAttribute('data-motion-paused');
      for (const animation of animations) {
        if (shouldPlay && animation.playState !== 'running') animation.play();
        if (!shouldPlay && animation.playState === 'running') animation.pause();
      }
    }

    function sizeArc() {
      if (animations.length) phase = Number(animations[0].currentTime || 0) % cycle;
      animations.forEach(animation => animation.cancel());
      const { width, height } = element.getBoundingClientRect();
      const presentation = getComputedStyle(element);
      const tilt = parseFloat(presentation.getPropertyValue('--arc-tilt')) || 0;
      const baseScale = parseFloat(presentation.getPropertyValue('--arc-scale')) || 1;
      const tileWidth = tiles[0].offsetWidth * baseScale;
      const visibleFraction = Math.min(1, width / ((tileWidth + 9) * tiles.length));
      let previous = { x: 0, y: height };
      let distance = 0;
      const samples = Array.from({ length: 65 }, (_, index) => {
        const point = arcPosition(index / 64);
        const x = point.x * width;
        const y = point.y * height;
        distance += Math.hypot(x - previous.x, y - previous.y);
        previous = { x, y };
        const scale = baseScale * (1 - point.y * .15);
        return {
          distance,
          frame: {
            transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${point.tilt * tilt}deg) scale(${scale})`,
            opacity: point.opacity,
          },
        };
      });
      const keyframes = samples.map(sample => ({ ...sample.frame, offset: visibleFraction * sample.distance / distance }));
      if (visibleFraction < 1) keyframes.push({ ...keyframes.at(-1), offset: 1 });
      element.dataset.animated = '';
      animations = tiles.map((tile, index) => {
        const animation = tile.animate(keyframes, {
          duration: cycle,
          delay: -cycle * (index + .5) / tiles.length,
          iterations: Infinity,
        });
        animation.pause();
        animation.currentTime = phase;
        return animation;
      });
      refreshPlayback();
    }

    const resize = new ResizeObserver(sizeArc);
    resize.observe(element);
    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      refreshPlayback();
    });
    intersection.observe(element);
    document.addEventListener('visibilitychange', refreshPlayback);
    playback.current = refreshPlayback;

    return () => {
      playback.current = null;
      resize.disconnect();
      intersection.disconnect();
      document.removeEventListener('visibilitychange', refreshPlayback);
      animations.forEach(animation => animation.cancel());
      delete element.dataset.animated;
    };
  }, [reduced]);

  useEffect(() => playback.current?.(), [paused]);

  return <div className="hospital-network-arc-window" aria-hidden="true">
    <div ref={stage} className="hospital-network-arc">
      {arcEntries.map(({ hospital, city }, index) => {
        const point = arcPosition((index + .5) / arcEntries.length);
        return <span className="hospital-network-tile" key={hospital.id ?? hospital.name}
          data-highlighted={location?.matches(city) ? '' : undefined}
          style={{ '--arc-x': point.x * 100 + '%', '--arc-y': point.y * 100 + '%', '--arc-angle': point.tilt, '--arc-opacity': point.opacity }}>
          <HospitalMark hospital={hospital} decorative />
        </span>;
      })}
    </div>
  </div>;
}

function HospitalEntry({ hospital, city, showCity, inPanel = false }) {
  const place = (showCity || !hospital.area) ? city.name || city.region : '';
  const detail = inPanel && hospital.region && hospital.address
    ? hospital.address
    : [place, hospital.area].filter(Boolean).join(' · ');
  const type = hospital.type ?? 'hospital';
  return <li className={inPanel ? 'facility-directory-row' : 'hospital-network-entry'}>
    <HospitalMark hospital={hospital} />
    <span className="hospital-network-text">
      <strong>{hospital.name}</strong>
      {detail && <span>{detail}</span>}
      {(inPanel || type !== 'hospital') && <span className="facility-directory-type">{facilityTypes[type]}</span>}
    </span>
  </li>;
}

function matchesSearch({ hospital, city }, query) {
  return [hospital.name, hospital.area, hospital.address, hospital.state, city.name, city.region]
    .some(value => value?.toLowerCase().includes(query));
}

function countFacilities(count) {
  return count + (count === 1 ? ' facility' : ' facilities');
}

function FacilityDirectoryPanel({ id, dialog, open, onClose }) {
  const title = useId();
  const locationId = useId();
  const typeId = useId();
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('all');
  const [type, setType] = useState('all');
  const list = useRef(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  const query = search.trim().toLowerCase();
  const filter = locationFilters.find(option => option.id === location);
  const matches = open ? entries.filter(entry => filter.matches(entry.city)
    && (type === 'all' || type === (entry.hospital.type ?? 'hospital'))
    && (!query || matchesSearch(entry, query))) : [];

  function resetListPosition() {
    list.current?.scrollTo({ top: 0, behavior: 'instant' });
  }

  return <dialog className="facility-directory-panel" id={id} ref={dialog} aria-labelledby={title}
      onClick={event => {
        if (event.target === event.currentTarget) dialog.current.close();
      }}
      onClose={() => {
        setSearch('');
        setLocation('all');
        setType('all');
        resetListPosition();
        onClose();
      }}>
    <div className="facility-directory-content">
      <header className="facility-directory-heading">
        <h3 id={title}>All facilities</h3>
        <button type="button" autoFocus aria-label="Close facility directory" onClick={() => dialog.current.close()}>
          <Icon name="close" />
        </button>
      </header>
      <div className="facility-directory-filters">
        <label className="facility-directory-query">
          <span>Search facilities</span>
          <input type="search" value={search} placeholder="Name or location" onChange={event => {
            setSearch(event.target.value);
            resetListPosition();
          }} />
        </label>
        <div className="facility-directory-field">
          <label htmlFor={locationId}>Location</label>
          <select id={locationId} value={location} onChange={event => { setLocation(event.target.value); resetListPosition(); }}>
            {locationFilters.map(option => <option key={option.id} value={option.id}>
              {option.id === 'all' ? 'All locations' : option.name}
            </option>)}
          </select>
        </div>
        <div className="facility-directory-field">
          <label htmlFor={typeId}>Facility type</label>
          <select id={typeId} value={type} onChange={event => { setType(event.target.value); resetListPosition(); }}>
            <option value="all">All types</option>
            {Object.entries(facilityTypes).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
          </select>
        </div>
      </div>
      <p className="facility-directory-count" role="status">{countFacilities(matches.length)}</p>
      <div className="facility-directory-results" role="region" aria-label="Facility directory results" tabIndex={0} ref={list}>
        {matches.length > 0 ? <ul role="list">
          {matches.map(({ hospital, city }) =>
            <HospitalEntry hospital={hospital} city={city} showCity inPanel key={hospital.id ?? city.id + hospital.name} />)}
        </ul> : <p className="facility-directory-empty">No facilities match these filters.</p>}
      </div>
    </div>
  </dialog>;
}

export default function HospitalNetwork() {
  const [selected, setSelected] = useState(() => {
    const preset = new URLSearchParams(window.location.search).get('hospital-region');
    return locationFilters.find(filter => filter.id === preset)?.id ?? defaultLocation;
  });
  const [search, setSearch] = useState('');
  const [paused, setPaused] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [reduced, setReduced] = useState(() => typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const headingId = useId();
  const resultId = useId();
  const drawerId = useId();
  const drawer = useRef(null);
  const directoryTrigger = useRef(null);
  const resultsViewport = useRef(null);

  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(preference.matches);
    preference?.addEventListener('change', update);
    return () => preference?.removeEventListener('change', update);
  }, []);

  const location = locationFilters.find(filter => filter.id === selected);
  const locations = entries.filter(({ city }) => location.matches(city));
  const query = search.trim().toLowerCase();
  const results = query ? locations.filter(entry => matchesSearch(entry, query)) : locations;
  const density = results.length === 1 ? 'solo' : results.length <= 4 ? 'few' : 'many';
  const localMarks = [...new Map(locations
    .filter(({ hospital }) => hospital.id && hospital.logo)
    .map(entry => [entry.hospital.logo, entry])).values()];
  const featuredMarks = selected === 'all' ? [...originalMarks, ...localMarks].slice(0, 12)
    : localMarks.length ? [...localMarks.slice(0, 8), ...originalMarks.slice(0, Math.max(0, 6 - localMarks.length))]
      : originalMarks;
  const showCity = ['bihar', 'jharkhand', 'delhi-ncr', 'all'].includes(selected) || density === 'solo';

  return <section id="hospitals" className="hospital-network clinic-frame" data-concept="city-spread" data-density={density}
      data-motion-paused={paused ? '' : undefined} aria-labelledby={headingId}>
    <div className="hospital-network-stage">
      <LogoArc key={selected} paused={paused} reduced={reduced} arcEntries={featuredMarks}
        location={selected !== defaultLocation && selected !== 'all' ? location : null} />
      <h2 id={headingId}>Hospital partners</h2>
      {!reduced && <button className="hospital-network-motion" type="button"
          onClick={() => setPaused(value => !value)}>
        <Icon name={paused ? 'play' : 'pause'} />
        <span>{paused ? 'Play motion' : 'Pause motion'}</span>
      </button>}
    </div>
    <div className="hospital-network-directory">
      <div className="hospital-network-cities" role="group" aria-label="Filter facilities by location">
        {locationFilters.map(option =>
          <button type="button" key={option.id} aria-controls={resultId} aria-pressed={selected === option.id}
            onClick={() => {
              resultsViewport.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
              setSelected(option.id);
              setSearch('');
            }}>
            {option.name}
          </button>
        )}
      </div>
      <div className="hospital-network-search">
        <label>
          <Icon name="search" />
          <span className="sr-only">Search facilities</span>
          <input type="search" placeholder="Search facilities" value={search}
            onChange={event => {
              resultsViewport.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
              setSearch(event.target.value);
            }} aria-controls={resultId} />
        </label>
        <span role="status">{countFacilities(results.length)}</span>
        <button className="facility-directory-view" type="button" ref={directoryTrigger}
            aria-haspopup="dialog" aria-controls={drawerId} onClick={() => {
              drawer.current.showModal();
              setDirectoryOpen(true);
            }}>
          View all <Icon name="next" />
        </button>
      </div>
      <div className="hospital-network-results-viewport" id={resultId} ref={resultsViewport}
          role="region" aria-label="Facility results" tabIndex={0}>
        {results.length === 0 && <p className="hospital-network-empty">No facilities match your search.</p>}
        <ul className="hospital-network-results" role="list" hidden={results.length === 0}
          style={{ '--result-count': results.length }}>
          {results.map(({ hospital, city: location }) =>
            <HospitalEntry hospital={hospital} city={location} showCity={showCity} key={hospital.id ?? location.id + hospital.name} />)}
        </ul>
      </div>
    </div>
    <FacilityDirectoryPanel id={drawerId} dialog={drawer} open={directoryOpen} onClose={() => {
      setDirectoryOpen(false);
      directoryTrigger.current?.focus({ preventScroll: true });
    }} />
  </section>;
}
