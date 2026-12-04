import type { Feature, FeatureCollection, Point } from 'geojson';
import type { ExpressionSpecification, GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { designs, type Design } from './designs';
import { node } from './helpers';
import { viewImage } from './panel';
import { colour, token } from './tokens';
import { MAX_TILT, ROLL, type StickerProperties } from '../stickers/rules';

const API = '/api/stickers';
const DRAFT_ID = 0;
/** Below this zoom stickers are dots, from it on they show their design. style.css sets it (--sticker-switch-zoom). */
const DEFAULT_SWITCH_ZOOM = 5;
const DESIGN_SIZE = 34;
/** A design starts at this part of its size and reaches full size this many zoom levels on. */
const SMALL = 0.6;
const GROW_ZOOMS = 2;

type Sticker = Feature<Point, StickerProperties>;
type Stickers = FeatureCollection<Point, StickerProperties>;

const designById = new Map(designs.map((design) => [design.id, design]));

const randomTilt = () => Math.round((Math.random() * 2 - 1) * MAX_TILT);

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

let collection: Stickers = { type: 'FeatureCollection', features: [] };

const stickerById = (id: unknown) => collection.features.find((feature) => feature.id === id);

const redraw = (map: MapLibreMap) => (map.getSource('stickers') as GeoJSONSource | undefined)?.setData(collection);

function showTotal() {
  const total = collection.features.filter((feature) => feature.id !== DRAFT_ID).length;
  for (const el of document.querySelectorAll('.stickers-total')) el.textContent = `${total} sticker${total === 1 ? '' : 's'}`;
  for (const el of document.querySelectorAll<HTMLElement>('.stickers')) el.hidden = false;
}

async function loadStickers() {
  try {
    const response = await fetch(API);
    if (!response.ok) return ROLL;
    const { stickers, left } = (await response.json()) as { stickers: Stickers; left: number };
    collection = stickers;
    showTotal();
    return left;
  } catch {
    return ROLL;
  }
}

export function putDraft(map: MapLibreMap, draft: { coordinates: [number, number]; design: string }) {
  const existing = stickerById(DRAFT_ID);
  if (existing) {
    existing.geometry.coordinates = draft.coordinates;
    existing.properties = { ...existing.properties, design: draft.design };
  } else {
    collection.features.push({
      type: 'Feature',
      id: DRAFT_ID,
      properties: { design: draft.design, tilt: randomTilt() },
      geometry: { type: 'Point', coordinates: draft.coordinates },
    });
  }
  redraw(map);
}

export function removeDraft(map: MapLibreMap) {
  collection.features = collection.features.filter((feature) => feature.id !== DRAFT_ID);
  redraw(map);
}

type Saved = { saved: true; id: number; left: number } | { saved: false; rollEmpty: boolean };

export async function saveDraft(map: MapLibreMap): Promise<Saved> {
  const draft = stickerById(DRAFT_ID);
  if (!draft) return { saved: false, rollEmpty: false };
  const [lng, lat] = draft.geometry.coordinates;
  try {
    const response = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng, ...draft.properties }),
    });
    if (!response.ok) return { saved: false, rollEmpty: response.status === 429 };
    const { id, left } = (await response.json()) as { id: number; left: number };
    draft.id = id;
    if (!collection.features.includes(draft)) collection.features.push(draft);
    redraw(map);
    showTotal();
    return { saved: true, id, left };
  } catch {
    return { saved: false, rollEmpty: false };
  }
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

// One source, two layers: dots when zoomed out, the designs' artwork when zoomed in.
export async function addStickers(map: MapLibreMap) {
  switchZoom = numberToken('--sticker-switch-zoom', DEFAULT_SWITCH_ZOOM);
  designScale = numberToken('--sticker-design-scale', 1);
  const dotScale = numberToken('--sticker-dot-scale', 1);

  const [left, drawn] = await Promise.all([loadStickers(), Promise.all(designs.map(drawDesign))]);
  designs.forEach((design, i) => map.addImage(`design-${design.id}`, drawn[i].image, { pixelRatio: drawn[i].pixelRatio }));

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
  return left;
}
