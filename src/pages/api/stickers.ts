import type { APIRoute } from 'astro';
import type { Feature, FeatureCollection, Point } from 'geojson';
import { db } from '../../db/client';
import { stickers } from '../../db';
import { networkKey, rollKey, startRoll, take, used } from '../../stickers/limits';
import { MAX_TILT, NETWORK_CEILING, ROLL, designIds, type StickerProperties } from '../../stickers/rules';

export const prerender = false;

const NO_STORE = { 'Cache-Control': 'no-store' };

const within = (value: unknown, limit: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;

function parse(body: unknown) {
  if (typeof body !== 'object' || body === null) return;
  const { lat, lng, design, tilt } = body as Record<string, unknown>;
  if (!within(lat, 90) || !within(lng, 180)) return;
  if (typeof design !== 'string' || !designIds.has(design)) return;
  if (!within(tilt, MAX_TILT) || !Number.isInteger(tilt)) return;
  return { lat, lng, design, tilt };
}

const rollEmpty = () => Response.json({ left: 0 }, { status: 429, headers: NO_STORE });

export const GET: APIRoute = async ({ cookies }) => {
  try {
    const rows = await db.select().from(stickers);
    const features = rows.map(
      ({ id, lat, lng, design, tilt }): Feature<Point, StickerProperties> => ({
        type: 'Feature',
        id,
        properties: { design, tilt },
        geometry: { type: 'Point', coordinates: [lng, lat] },
      }),
    );
    const collection: FeatureCollection<Point, StickerProperties> = { type: 'FeatureCollection', features };
    const key = rollKey(cookies);
    const left = Math.max(0, ROLL - (key ? await used(key) : 0));
    return Response.json({ stickers: collection, left }, { headers: NO_STORE });
  } catch (error) {
    console.error('loading stickers failed', error);
    return new Response(null, { status: 503 });
  }
};

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const sticker = parse(await request.json().catch(() => null));
  if (!sticker) return new Response(null, { status: 400 });
  try {
    if ((await take(networkKey(clientAddress))) > NETWORK_CEILING) return rollEmpty();
    const taken = await take(rollKey(cookies) ?? startRoll(cookies));
    if (taken > ROLL) return rollEmpty();
    const [{ id }] = await db.insert(stickers).values(sticker).$returningId();
    return Response.json({ id, left: ROLL - taken }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error('saving sticker failed', error);
    return new Response(null, { status: 503 });
  }
};
