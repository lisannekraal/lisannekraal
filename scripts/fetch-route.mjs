// Generates the cyclist's loop between the project pins, once, and saves it as src/data/route.geojson npm run route
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pins = JSON.parse(readFileSync(join(root, 'src/data/pins.json'), 'utf8'));

const PROFILE = 'fastbike';

const stops = [...pins, pins[0]].map((pin) => pin.coordinates.join(',')).join('|');
const url = `https://brouter.de/brouter?lonlats=${stops}&profile=${PROFILE}&alternativeidx=0&format=geojson`;

const res = await fetch(url);
if (!res.ok) throw new Error(`BRouter answered ${res.status}: ${await res.text()}`);
const track = (await res.json()).features[0];
const coordinates = track.geometry.coordinates.map(([lng, lat]) => [lng, lat]);
const [header, ...rows] = track.properties.messages;
const column = (row, name) => row[header.indexOf(name)];
const micro = (degrees) => Math.round(degrees * 1e6);
let cursor = 0;
const rowEnds = rows.map((row) => {
  const [lng, lat] = [Number(column(row, 'Longitude')), Number(column(row, 'Latitude'))];
  cursor = coordinates.findIndex((point, i) => i >= cursor && micro(point[0]) === lng && micro(point[1]) === lat);
  if (cursor < 0) throw new Error(`No route point for message row ending at ${lng}, ${lat}`);
  return cursor;
});
const ferryLegs = rows.flatMap((row, i) =>
  /\broute=ferry\b/.test(column(row, 'WayTags')) ? [[i ? rowEnds[i - 1] : 0, rowEnds[i]]] : [],
);

const route = {
  type: 'Feature',
  properties: {
    source: 'brouter.de',
    profile: PROFILE,
    stops: pins.map((pin) => pin.id),
    lengthMeters: Number(track.properties['track-length']),
    ferryLegs,
  },
  geometry: { type: 'LineString', coordinates },
};

writeFileSync(join(root, 'src/data/route.geojson'), JSON.stringify(route) + '\n');
console.log(
  `Saved ${coordinates.length} points, ${route.properties.lengthMeters} m, ferry legs ${JSON.stringify(ferryLegs)}`,
);
