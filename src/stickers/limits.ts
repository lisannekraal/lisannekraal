import { createHash, randomUUID } from 'node:crypto';
import { isIPv6 } from 'node:net';
import type { AstroCookies } from 'astro';
import { and, eq, lt, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { stickerLimits } from '../db';

const COOKIE = 'roll';
const COOKIE_SECONDS = 60 * 60 * 24 * 365;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MAPPED_IPV4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

const today = () => new Date().toISOString().slice(0, 10);

export async function used(key: string) {
  const [row] = await db
    .select({ count: stickerLimits.count })
    .from(stickerLimits)
    .where(and(eq(stickerLimits.key, key), eq(stickerLimits.day, today())));
  return row?.count ?? 0;
}

export async function take(key: string) {
  const day = today();
  await db.delete(stickerLimits).where(lt(stickerLimits.day, day));
  await db
    .insert(stickerLimits)
    .values({ key, day, count: 1 })
    .onDuplicateKeyUpdate({ set: { count: sql`${stickerLimits.count} + 1` } });
  return used(key);
}

function network(ip: string) {
  const mapped = ip.match(MAPPED_IPV4);
  if (mapped) return mapped[1];
  if (!isIPv6(ip)) return ip;
  const [head, tail = ''] = ip.split('%')[0].split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const groups = [...start, ...Array<string>(8 - start.length - end.length).fill('0'), ...end];
  return groups
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(':');
}

export function networkKey(ip: string) {
  const salt = process.env.IP_HASH_SALT;
  if (!salt) throw new Error('IP_HASH_SALT is not set');
  return `net:${createHash('sha256').update(`${salt}|${today()}|${network(ip)}`).digest('hex')}`;
}

export function rollKey(cookies: AstroCookies) {
  const id = cookies.get(COOKIE)?.value;
  return id && UUID.test(id) ? `roll:${id}` : undefined;
}

export function startRoll(cookies: AstroCookies) {
  const id = randomUUID();
  cookies.set(COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    path: '/',
    maxAge: COOKIE_SECONDS,
  });
  return `roll:${id}`;
}
