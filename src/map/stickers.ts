import type { FeatureCollection, Point } from 'geojson';
import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import designs from '../data/sticker-designs.json';
import { node } from './helpers';
import { colour, token } from './tokens';

// mock stickers
const SEED = 20261116;
const COUNT = 200;
/** Below this zoom stickers are dots, from it on they show their design. style.css may override it. */
const DEFAULT_SWITCH_ZOOM = 5;
const DESIGN_SIZE = 34;
const SPREAD_DEGREES = 0.3;

const HOME: [number, number] = [4.9, 52.37];
const CITIES: [number, number][] = [
  [4.48, 51.92], [5.12, 52.09], [6.57, 53.22], [4.35, 50.85], [2.35, 48.86], [-0.13, 51.51],
  [13.4, 52.52], [9.99, 53.55], [12.57, 55.68], [18.07, 59.33], [-9.14, 38.72], [-3.7, 40.42],
  [2.17, 41.39], [12.5, 41.9], [23.73, 37.98], [28.98, 41.01], [21.01, 52.23], [-6.26, 53.35],
  [-74.0, 40.71], [-79.38, 43.65], [-122.42, 37.77], [-99.13, 19.43], [-46.63, -23.55],
  [-58.38, -34.6], [-74.07, 4.71], [-5.55, 5.6], [3.38, 6.52], [36.82, -1.29], [18.42, -33.92],
  [31.24, 30.04], [55.27, 25.2], [72.88, 19.08], [77.21, 28.61], [100.5, 13.76], [106.85, -6.21],
  [103.82, 1.35], [121.47, 31.23], [126.98, 37.57], [139.69, 35.69], [151.21, -33.87],
  [174.76, -36.85], [-21.9, 64.15], [-55.2, 5.85],
];

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateStickers(): FeatureCollection<Point> {
  const random = mulberry32(SEED);
  const jitter = () => (random() + random() - 1) * SPREAD_DEGREES;
  const features = Array.from({ length: COUNT }, (_, id) => {
    const [lng, lat] = random() < 0.2 ? HOME : CITIES[Math.floor(random() * CITIES.length)];
    return {
      type: 'Feature' as const,
      id,
      properties: { design: designs[Math.floor(random() * designs.length)].id, tilt: Math.round(random() * 24 - 12) },
      geometry: { type: 'Point' as const, coordinates: [lng + jitter(), lat + jitter()] },
    };
  });
  return { type: 'FeatureCollection', features };
}

/** Scalloped outline a design is drawn in */
function designPath(ctx: CanvasRenderingContext2D, size: number, inset: number) {
  const scallops = 12;
  const half = Math.PI / scallops;
  const middle = size / 2;
  const ring = (middle - inset) / (Math.cos(half) + Math.sin(half));
  const centre = ring * Math.cos(half);
  const bump = ring * Math.sin(half);
  ctx.beginPath();
  for (let i = 0; i < scallops; i++) {
    const angle = i * 2 * half;
    ctx.arc(middle + centre * Math.cos(angle), middle + centre * Math.sin(angle), bump, angle - Math.PI / 2, angle + Math.PI / 2);
  }
  ctx.closePath();
}

const designFont = (px: number) => `italic 500 ${px}px ${token('--font-display')}`;

const designFontReady = () => document.fonts.load(designFont(16));

export function drawDesign(design: (typeof designs)[number]) {
  const scale = 3; // drawn large, so the small scallops stay round
  const size = DESIGN_SIZE * scale;
  const canvas = node('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  designPath(ctx, size, scale);
  ctx.fillStyle = colour('--sheet');
  ctx.fill();
  ctx.lineWidth = scale * 0.75; // a hairline, as on the badge
  ctx.strokeStyle = ctx.fillStyle = colour('--ink');
  ctx.stroke();
  ctx.font = designFont(size * 0.46);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const initials = design.label.split(' ').map((word) => word[0]).join('').slice(0, 2);
  ctx.fillText(initials, size / 2, size / 2 + scale);
  return { image: ctx.getImageData(0, 0, size, size), pixelRatio: scale };
}

function numberToken(name: string, fallback: number) {
  const value = parseFloat(token(name));
  return Number.isFinite(value) ? value : fallback;
}

function addStickerTip(map: MapLibreMap, layers: string[]) {
  const tip = node('div', 'sticker-tip tag');
  tip.hidden = true;
  map.getContainer().append(tip);
  const labels = new Map(designs.map((design) => [design.id, design.label]));

  map.on('mousemove', layers, (event) => {
    tip.textContent = labels.get(event.features?.[0]?.properties.design) ?? '';
    tip.style.left = `${event.point.x}px`;
    tip.style.top = `${event.point.y}px`;
    tip.hidden = false;
  });
  map.on('mouseleave', layers, () => {
    tip.hidden = true;
  });
}

let collection: FeatureCollection<Point> = { type: 'FeatureCollection', features: [] };

const redraw = (map: MapLibreMap) => (map.getSource('stickers') as GeoJSONSource | undefined)?.setData(collection);

export function putSticker(map: MapLibreMap, sticker: { id?: number; coordinates: [number, number]; design: string }) {
  const id = sticker.id ?? Math.max(-1, ...collection.features.map((feature) => Number(feature.id))) + 1;
  const existing = collection.features.find((feature) => feature.id === id);
  if (existing) {
    existing.geometry.coordinates = sticker.coordinates;
    existing.properties = { ...existing.properties, design: sticker.design };
  } else {
    collection.features.push({
      type: 'Feature',
      id,
      properties: { design: sticker.design, tilt: Math.round(Math.random() * 24 - 12) },
      geometry: { type: 'Point', coordinates: sticker.coordinates },
    });
  }
  redraw(map);
  return id;
}

export function removeSticker(map: MapLibreMap, id: number) {
  collection.features = collection.features.filter((feature) => feature.id !== id);
  redraw(map);
}

// One source, two layers: dots when zoomed out, drawn designs when zoomed in.
export async function addStickers(map: MapLibreMap) {
  // style.css may move the dot-to-design switch and scale both.
  const SWITCH_ZOOM = numberToken('--sticker-switch-zoom', DEFAULT_SWITCH_ZOOM);
  const dotScale = numberToken('--sticker-dot-scale', 1);
  const designScale = numberToken('--sticker-design-scale', 1);

  await designFontReady();
  for (const design of designs) {
    const { image, pixelRatio } = drawDesign(design);
    map.addImage(`design-${design.id}`, image, { pixelRatio });
  }

  collection = generateStickers();
  map.addSource('stickers', { type: 'geojson', data: collection });

  map.addLayer({
    id: 'sticker-dots',
    type: 'circle',
    source: 'stickers',
    maxzoom: SWITCH_ZOOM,
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 1.5 * dotScale, SWITCH_ZOOM, 3.5 * dotScale],
      'circle-color': colour('--sticker-dot'),
    },
  });

  map.addLayer({
    id: 'sticker-designs',
    type: 'symbol',
    source: 'stickers',
    minzoom: SWITCH_ZOOM,
    layout: {
      'icon-image': ['concat', 'design-', ['get', 'design']],
      'icon-size': ['interpolate', ['linear'], ['zoom'], SWITCH_ZOOM, 0.6 * designScale, SWITCH_ZOOM + 2, designScale],
      'icon-rotate': ['get', 'tilt'],
      'icon-allow-overlap': true,
    },
  });

  addStickerTip(map, ['sticker-dots', 'sticker-designs']);
}
