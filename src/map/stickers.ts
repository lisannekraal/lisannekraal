import type { Feature, FeatureCollection, Point } from 'geojson';
import type { ExpressionSpecification, GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { designs, type Design } from './designs';
import { node } from './helpers';
import { viewImage } from './panel';
import { colour, token } from './tokens';

// mock stickers
const SEED = 20261116;
const COUNT = 200;
/** Below this zoom stickers are dots, from it on they show their design. style.css sets it (--sticker-switch-zoom). */
const DEFAULT_SWITCH_ZOOM = 5;
const DESIGN_SIZE = 34;
/** A design starts at this part of its size and reaches full size this many zoom levels on. */
const SMALL = 0.6;
const GROW_ZOOMS = 2;
const MAX_TILT = 12;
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

type Sticker = Feature<Point, { design: string; tilt: number }>;

const designById = new Map(designs.map((design) => [design.id, design]));

const tilt = (random: () => number) => Math.round((random() * 2 - 1) * MAX_TILT);

export function generateStickers(): FeatureCollection<Point, Sticker['properties']> {
  const random = mulberry32(SEED);
  const jitter = () => (random() + random() - 1) * SPREAD_DEGREES;
  const features = Array.from({ length: COUNT }, (_, id) => {
    const [lng, lat] = random() < 0.2 ? HOME : CITIES[Math.floor(random() * CITIES.length)];
    return {
      type: 'Feature' as const,
      id,
      properties: { design: designs[Math.floor(random() * designs.length)].id, tilt: tilt(random) },
      geometry: { type: 'Point' as const, coordinates: [lng + jitter(), lat + jitter()] },
    };
  });
  return { type: 'FeatureCollection', features };
}

/** A design's artwork cut to a circle, as an image the map can draw. */
async function drawDesign(design: Design) {
  const picture = new Image();
  picture.src = design.art;
  await picture.decode();
  const scale = 3; // drawn large, so it stays sharp on dense screens
  const size = DESIGN_SIZE * scale;
  const canvas = node('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, 0, 0, size, size);
  return { image: ctx.getImageData(0, 0, size, size), pixelRatio: scale };
}

function numberToken(name: string, fallback: number) {
  const value = parseFloat(token(name));
  return Number.isFinite(value) ? value : fallback;
}

let switchZoom = DEFAULT_SWITCH_ZOOM;
let designScale = 1;

/** How wide a sticker is drawn at the map's zoom, in px. Matches the icon-size of the designs layer. */
function shownSize(map: MapLibreMap) {
  const grown = Math.min(1, Math.max(0, (map.getZoom() - switchZoom) / GROW_ZOOMS));
  return DESIGN_SIZE * designScale * (SMALL + (1 - SMALL) * grown);
}

/** A sticker's artwork in an element over its place on the map. It follows the map until dropped. */
function layOver(map: MapLibreMap, sticker: Sticker, look: string) {
  const picture = node('img', 'sticker-art');
  picture.src = designById.get(sticker.properties.design)!.art;
  picture.alt = '';
  const piece = node('div', `sticker-over ${look}`, picture);
  piece.style.setProperty('--tilt', `${sticker.properties.tilt}deg`);
  const place = () => {
    const { x, y } = map.project(sticker.geometry.coordinates as [number, number]);
    piece.style.left = `${x}px`;
    piece.style.top = `${y}px`;
  };
  place();
  map.on('move', place);
  map.getContainer().append(piece);
  const drop = () => {
    map.off('move', place);
    piece.remove();
  };
  return { piece, drop };
}

/** 0 for a sticker that is being stuck on, so only the animation shows. */
const SHOWN_OPACITY: ExpressionSpecification = ['case', ['boolean', ['feature-state', 'sticking'], false], 0, 1];

const isPlacing = () => document.documentElement.dataset.placing === 'on';

/** Over a sticker: it grows and says what it means. Clicked: its artwork, large. */
function addStickerHover(map: MapLibreMap, layers: string[]) {
  const tip = node('div', 'sticker-tip tag');
  tip.hidden = true;
  map.getContainer().append(tip);

  let shown = '';
  let drop: (() => void) | undefined;
  const leave = () => {
    drop?.();
    drop = undefined;
    shown = '';
    tip.hidden = true;
    map.getCanvasContainer().classList.remove('over-sticker');
  };

  map.on('mousemove', layers, (event) => {
    const sticker = stickerById(event.features?.[0]?.id);
    if (!sticker) return;
    const key = JSON.stringify([sticker.id, sticker.properties.design, sticker.geometry.coordinates]);
    if (key !== shown) {
      leave();
      shown = key;
      const lifted = layOver(map, sticker, 'sticker-lift');
      lifted.piece.style.setProperty('--from', String(shownSize(map) / lifted.piece.offsetWidth));
      drop = lifted.drop;
      tip.textContent = designById.get(sticker.properties.design)!.label;
      map.getCanvasContainer().classList.add('over-sticker');
    }
    const { x, y } = map.project(sticker.geometry.coordinates as [number, number]);
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
    tip.hidden = false;
  });
  map.on('mouseleave', layers, leave);

  map.on('click', layers, (event) => {
    if (isPlacing() || !(event.originalEvent.target instanceof HTMLCanvasElement)) return;
    const design = designById.get(stickerById(event.features?.[0]?.id)?.properties.design ?? '');
    if (!design) return;
    leave();
    viewImage(design.art, design.label, 'sticker-art');
  });
}

let collection: FeatureCollection<Point, Sticker['properties']> = { type: 'FeatureCollection', features: [] };

const stickerById = (id: unknown) => collection.features.find((feature) => feature.id === id);

const redraw = (map: MapLibreMap) => (map.getSource('stickers') as GeoJSONSource | undefined)?.setData(collection);

export function putSticker(map: MapLibreMap, sticker: { id?: number; coordinates: [number, number]; design: string }) {
  const id = sticker.id ?? Math.max(-1, ...collection.features.map((feature) => Number(feature.id))) + 1;
  const existing = stickerById(id);
  if (existing) {
    existing.geometry.coordinates = sticker.coordinates;
    existing.properties = { ...existing.properties, design: sticker.design };
  } else {
    collection.features.push({
      type: 'Feature',
      id,
      properties: { design: sticker.design, tilt: tilt(Math.random) },
      geometry: { type: 'Point', coordinates: sticker.coordinates },
    });
  }
  redraw(map);
  return id;
}

export async function stick(map: MapLibreMap, id: number) {
  const sticker = stickerById(id);
  if (!sticker) return;
  const { piece, drop } = layOver(map, sticker, 'sticker-stick');
  piece.style.width = `${shownSize(map)}px`;
  const drawnByMap = { source: 'stickers', id };
  map.setFeatureState(drawnByMap, { sticking: true });
  await Promise.allSettled(piece.getAnimations().map((animation) => animation.finished));
  map.setFeatureState(drawnByMap, { sticking: false });
  drop();
}

export function removeSticker(map: MapLibreMap, id: number) {
  collection.features = collection.features.filter((feature) => feature.id !== id);
  redraw(map);
}

// One source, two layers: dots when zoomed out, the designs' artwork when zoomed in.
export async function addStickers(map: MapLibreMap) {
  switchZoom = numberToken('--sticker-switch-zoom', DEFAULT_SWITCH_ZOOM);
  designScale = numberToken('--sticker-design-scale', 1);
  const dotScale = numberToken('--sticker-dot-scale', 1);

  const drawn = await Promise.all(designs.map(drawDesign));
  designs.forEach((design, i) => map.addImage(`design-${design.id}`, drawn[i].image, { pixelRatio: drawn[i].pixelRatio }));

  collection = generateStickers();
  map.addSource('stickers', { type: 'geojson', data: collection });

  map.addLayer({
    id: 'sticker-dots',
    type: 'circle',
    source: 'stickers',
    maxzoom: switchZoom,
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 1.5 * dotScale, switchZoom, 3.5 * dotScale],
      'circle-color': colour('--sticker-dot'),
      'circle-opacity': SHOWN_OPACITY,
    },
  });

  map.addLayer({
    id: 'sticker-designs',
    type: 'symbol',
    source: 'stickers',
    minzoom: switchZoom,
    layout: {
      'icon-image': ['concat', 'design-', ['get', 'design']],
      'icon-size': ['interpolate', ['linear'], ['zoom'], switchZoom, SMALL * designScale, switchZoom + GROW_ZOOMS, designScale],
      'icon-rotate': ['get', 'tilt'],
      'icon-allow-overlap': true,
    },
    paint: { 'icon-opacity': SHOWN_OPACITY },
  });

  addStickerHover(map, ['sticker-dots', 'sticker-designs']);
}
