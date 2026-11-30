import list from '../data/sticker-designs.json';

const files = import.meta.glob<string>('/src/assets/stickers/*', { query: '?url', import: 'default', eager: true });
const artById = new Map(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url]));

export const designs = list.map((design) => {
  const art = artById.get(design.id);
  if (!art) throw new Error(`No artwork in src/assets/stickers for sticker design "${design.id}"`);
  return { ...design, art };
});

export type Design = (typeof designs)[number];
