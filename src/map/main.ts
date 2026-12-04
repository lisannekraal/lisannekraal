import { MapLibreMap, addProtocol, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Protocol } from 'pmtiles';
import '../styles/base.css';
import '../styles/style.css';
import tiles from '../data/tiles.json';
import { emailAddress } from './content';
import { addCyclist } from './cyclist';
import { addPins } from './pins';
import { addPlacing } from './placing';
import { addStickers } from './stickers';
import { colour } from './tokens';
import { addVisitCount } from './visits';
import mapStyleFile from './map-style.json';

const START = { center: [4.9, 52.373] as [number, number], zoom: 12 };
const ATTRIBUTION =
  '<a href="https://protomaps.com">Protomaps</a> © <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>';

addVisitCount();

setWorkerUrl(workerUrl);
addProtocol('pmtiles', new Protocol().tile);

const tileSource = (file: string) => ({
  type: 'vector' as const,
  url: `pmtiles://${location.origin}${tiles.publicPath}/${file}`,
  attribution: ATTRIBUTION,
});

const mapStyle = structuredClone(mapStyleFile) as unknown as StyleSpecification;
for (const layer of mapStyle.layers) {
  const paint = (layer.paint ?? {}) as Record<string, unknown>;
  for (const [property, value] of Object.entries(paint)) {
    if (typeof value === 'string' && value.startsWith('--')) paint[property] = colour(value);
  }
}

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => location.reload());

const map = new MapLibreMap({
  container: 'map',
  style: {
    ...mapStyle,
    projection: { type: 'globe' },
    sources: {
      ...mapStyle.sources,
      world: tileSource(tiles.world.file),
      detail: tileSource(tiles.detail.file),
    },
  },
  ...START,
  maxZoom: 18,
});

const zoomBand = () => {
  const zoom = map.getZoom();
  document.documentElement.dataset.zoom = zoom < 8 ? 'far' : zoom < 13 ? 'city' : 'street';
};
map.on('zoom', zoomBand);
zoomBand();

map.on('load', () => {
  addStickers(map).then((left) => addPlacing(map, left));
  addCyclist(map);
  addPins(map);
});

const menuToggle = document.getElementById('menu-toggle')!;
const setMenu = (open: boolean) => {
  document.documentElement.dataset.menu = open ? 'open' : 'closed';
  menuToggle.setAttribute('aria-expanded', String(open));
};
menuToggle.addEventListener('click', () => setMenu(document.documentElement.dataset.menu !== 'open'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});
setMenu(false);

for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-mail]')) link.href = `mailto:${emailAddress()}`;

document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest<HTMLElement>('[data-open]');
  if (!link) return;
  event.preventDefault();
  setMenu(false);
  const opener = link.dataset.open === 'about' ? '.cyclist' : `.pin[data-pin="${link.dataset.open}"]`;
  document.querySelector<HTMLElement>(opener)?.click();
});

// For poking at the map from the browser console.
Object.assign(window, { lab: { map } });
