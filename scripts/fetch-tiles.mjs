// Recreates the two PMTiles extracts described in src/data/tiles.json.
// Needs the `pmtiles` CLI on PATH (brew install pmtiles).
// Usage: npm run tiles            (both files)
//        npm run tiles -- detail  (only one of: world, detail)
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const config = JSON.parse(readFileSync(join(root, 'src/data/tiles.json'), 'utf8'));

async function latestBuild() {
  for (let daysAgo = 0; daysAgo < 10; daysAgo++) {
    const day = new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '');
    const url = `${config.buildsUrl}/${day}.pmtiles`;
    const res = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (res?.ok) return url;
  }
  throw new Error(`No daily build found at ${config.buildsUrl} in the last 10 days`);
}

function extract(source, file, args) {
  const out = join(root, config.dir, file);
  console.log(`\n${file}: pmtiles extract ${args.join(' ')}`);
  const result = spawnSync('pmtiles', ['extract', source, out, ...args], { stdio: 'inherit' });
  if (result.error?.code === 'ENOENT') throw new Error('pmtiles CLI not found. Install it with: brew install pmtiles');
  if (result.status !== 0) throw new Error(`pmtiles extract failed for ${file}`);
  console.log(`${file}: ${(statSync(out).size / 1e6).toFixed(1)} MB`);
}

const only = process.argv[2];
const source = await latestBuild();
console.log(`Source build: ${source}`);
mkdirSync(join(root, config.dir), { recursive: true });

// World: every tile up to a low zoom, for the land silhouettes.
if (!only || only === 'world') {
  extract(source, config.world.file, [`--maxzoom=${config.world.maxzoom}`]);
}
// Detail: one bounding box, starting where the world file stops.
if (!only || only === 'detail') {
  extract(source, config.detail.file, [
    `--bbox=${config.detail.bbox.join(',')}`,
    `--minzoom=${config.world.maxzoom + 1}`,
    `--maxzoom=${config.detail.maxzoom}`,
  ]);
}
