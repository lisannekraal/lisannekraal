import { date, double, int, mysqlTable, primaryKey, timestamp, tinyint, varchar } from 'drizzle-orm/mysql-core';

export const stickers = mysqlTable('stickers', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  lat: double('lat').notNull(),
  lng: double('lng').notNull(),
  design: varchar('design', { length: 32 }).notNull(),
  tilt: tinyint('tilt').notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
});

export const stickerLimits = mysqlTable(
  'sticker_limits',
  {
    key: varchar('key', { length: 80 }).notNull(),
    day: date('day', { mode: 'string' }).notNull(),
    count: int('count', { unsigned: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.key, table.day] })],
);
