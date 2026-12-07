import type { Feature, LineString } from 'geojson';
import { Marker, type MapLibreMap } from 'maplibre-gl';
import routeFile from '../data/route.geojson?raw';
import { aboutContent } from './content';
import { node } from './helpers';
import { openPanel, showBeside, uncover } from './panel';
import { markerFor } from './pins';
import { colour } from './tokens';

const route: Feature<LineString, { ferryLegs: [number, number][] }> = JSON.parse(routeFile);
const points = route.geometry.coordinates as [number, number][];

/** Time for one full loop past all pins. */
const LOOP_SECONDS = 150;
/** Where she starts */
const START_FRACTION = 0.12;

const lengths = [0];
const latScale = Math.cos((points[0][1] * Math.PI) / 180);
for (let i = 1; i < points.length; i++) {
  const dx = (points[i][0] - points[i - 1][0]) * latScale;
  const dy = points[i][1] - points[i - 1][1];
  lengths.push(lengths[i - 1] + Math.hypot(dx, dy));
}
const total = lengths[lengths.length - 1];

const ferryStretches = route.properties.ferryLegs.map(([from, to]) => [lengths[from], lengths[to]]);

function positionAt(distance: number): [number, number] {
  const i = Math.max(1, lengths.findIndex((length) => length >= distance));
  const t = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
  const [a, b] = [points[i - 1], points[i]];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

const onFerry = (distance: number) => ferryStretches.some(([from, to]) => distance > from && distance < to);

export function addCyclist(map: MapLibreMap) {
  map.addSource('route', { type: 'geojson', data: route });
  map.addLayer({
    id: 'route',
    type: 'line',
    source: 'route',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': colour('--route-line'), 'line-width': 1.5 },
  });

  const element = node('button', 'cyclist');
  element.type = 'button';
  element.setAttribute('aria-label', 'Stop the cyclist: about and contact');
  const marker = new Marker({ element: markerFor(element) });

  const place = (fraction: number) => {
    const distance = (fraction % 1) * total;
    marker.setLngLat(positionAt(distance));
    const vehicle = onFerry(distance) ? 'ferry' : 'bike';
    if (element.dataset.vehicle !== vehicle) element.dataset.vehicle = vehicle;
  };
  place(START_FRACTION);
  marker.addTo(map);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let last = 0;
  let elapsed = 0;

  const tick = (now: number) => {
    elapsed += Math.min(now - last, 100);
    last = now;
    place(START_FRACTION + elapsed / 1000 / LOOP_SECONDS);
    frame = requestAnimationFrame(tick);
  };

  let stopped = false;

  const sync = () => {
    cancelAnimationFrame(frame);
    if (document.hidden || reducedMotion.matches || stopped) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
  sync();

  const setStopped = (value: boolean) => {
    stopped = value;
    sync();
  };
  element.addEventListener('click', () => {
    setStopped(true);
    openPanel({ label: 'lisan', pin: 'about', path: '/about', title: 'about' }, aboutContent(), element, () => {
      setStopped(false);
      uncover(map);
    });
    showBeside(map, { center: marker.getLngLat().toArray() });
  });
}
