import { useEffect, useId, useRef, useState } from 'react';
import { hospitalCities } from '../data/hospitalPartners';
import './hospital-network.css';

const entries = hospitalCities.flatMap(city => city.hospitals.map(hospital => ({ city, hospital })));
const arcEntries = entries.filter(({ hospital }) => hospital.logo);
const cycle = 44000;

const iconPaths = {
  hospital: 'M4 21V7h5V3h6v4h5v14M2 21h20M9 21v-4h6v4M8 11h1m6 0h1m-8 3h1m6 0h1',
  pause: 'M9 5v14m6-14v14',
  play: 'm9 5 11 7-11 7V5Z',
};

function Icon({ name }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>;
}

function HospitalMark({ hospital, decorative = false }) {
  const [missing, setMissing] = useState(false);
  return <span className="hospital-network-mark" aria-hidden="true">
    {hospital.logo && !missing
      ? <img src={hospital.logo} alt="" width={hospital.size[0]} height={hospital.size[1]}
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

function LogoArc({ paused, reduced, highlightedCity }) {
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
        return <span className="hospital-network-tile" key={hospital.name}
          data-highlighted={highlightedCity && highlightedCity === city.id ? '' : undefined}
          style={{ '--arc-x': point.x * 100 + '%', '--arc-y': point.y * 100 + '%', '--arc-angle': point.tilt, '--arc-opacity': point.opacity }}>
          <HospitalMark hospital={hospital} decorative />
        </span>;
      })}
    </div>
  </div>;
}

function HospitalEntry({ hospital, city, showCity }) {
  return <li className="hospital-network-entry">
    <HospitalMark hospital={hospital} />
    <span className="hospital-network-text">
      <strong>{hospital.name}</strong>
      <span>{showCity ? city.name + ' · ' : ''}{hospital.area}</span>
    </span>
  </li>;
}

export default function HospitalNetwork() {
  const [selected, setSelected] = useState(hospitalCities[0].id);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [changedCity, setChangedCity] = useState(false);
  const headingId = useId();
  const resultId = useId();
  const resultsViewport = useRef(null);

  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(preference.matches);
    preference?.addEventListener('change', update);
    return () => preference?.removeEventListener('change', update);
  }, []);

  const city = hospitalCities.find(item => item.id === selected);
  const results = city ? entries.filter(item => item.city === city) : entries;
  const density = results.length === 1 ? 'solo' : results.length <= 4 ? 'few' : 'many';

  return <section id="hospitals" className="hospital-network clinic-frame" data-concept="city-spread" data-density={density}
      data-motion-paused={paused ? '' : undefined} aria-labelledby={headingId}>
    <div className="hospital-network-stage">
      <LogoArc paused={paused} reduced={reduced} highlightedCity={changedCity ? city?.id : undefined} />
      <h2 id={headingId}>Hospital partners</h2>
      {!reduced && <button className="hospital-network-motion" type="button"
          onClick={() => setPaused(value => !value)}>
        <Icon name={paused ? 'play' : 'pause'} />
        <span>{paused ? 'Play motion' : 'Pause motion'}</span>
      </button>}
    </div>
    <div className="hospital-network-directory">
      <div className="hospital-network-cities" role="group" aria-label="Filter hospitals by city">
        {[...hospitalCities, { id: 'all', name: 'All cities' }].map(option =>
          <button type="button" key={option.id} aria-controls={resultId} aria-pressed={selected === option.id}
            onClick={() => {
              resultsViewport.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
              setSelected(option.id);
              setChangedCity(true);
            }}>
            {option.name}
          </button>
        )}
      </div>
      <span className="sr-only" role="status">
        {changedCity && `${results.length} ${results.length === 1 ? 'hospital' : 'hospitals'} · ${city?.name ?? 'All cities'}`}
      </span>
      <div className="hospital-network-results-viewport" id={resultId} ref={resultsViewport}
          role="region" aria-label="Hospital results" tabIndex={0}>
        <ul className="hospital-network-results" role="list" style={{ '--result-count': results.length }}>
          {results.map(({ hospital, city: location }) =>
            <HospitalEntry hospital={hospital} city={location} showCity={!city || density === 'solo'} key={location.id + hospital.name} />)}
        </ul>
      </div>
    </div>
  </section>;
}
