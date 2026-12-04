import designs from '../data/sticker-designs.json';

export const ROLL = 10;
export const NETWORK_CEILING = 60;
export const MAX_TILT = 12;

export const designIds = new Set(designs.map((design) => design.id));

export type StickerProperties = { design: string; tilt: number };
