import type { APIRoute } from 'astro';
import { eq, sql } from 'drizzle-orm';
import { db } from '../../db/client';
import { counters } from '../../db';

export const prerender = false;

const NAME = 'visits';

// Adds one visit and returns the new total. POST, so prefetchers and crawlers do not count.
export const POST: APIRoute = async () => {
  try {
    await db
      .insert(counters)
      .values({ name: NAME, value: 1 })
      .onDuplicateKeyUpdate({ set: { value: sql`${counters.value} + 1` } });
    const [row] = await db.select({ count: counters.value }).from(counters).where(eq(counters.name, NAME));
    return Response.json({ count: row.count }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('visit count failed', error);
    return new Response(null, { status: 503 });
  }
};
