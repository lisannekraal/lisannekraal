import { MapLibreMap, addProtocol, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Protocol } from 'pmtiles';
import tiles from '../data/tiles.json';
import { setMenu } from '../site/menu';
import { addCyclist } from './cyclist';
import { followAddress } from './panel';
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
  followAddress((path) => openOnMap(path.split('/').pop()!));
});

function openOnMap(id: string) {
  const opener = id === 'about' ? '.cyclist' : `.pin[data-pin="${id}"]`;
  document.querySelector<HTMLElement>(opener)?.click();
}

document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest<HTMLElement>('[data-open]');
  if (!link) return;
  event.preventDefault();
  setMenu(false);
  openOnMap(link.dataset.open!);
});

// For poking at the map from the browser console.
Object.assign(window, { lab: { map } });
