import { bigint, mysqlTable, timestamp, varchar } from 'drizzle-orm/mysql-core';

export const counters = mysqlTable('counters', {
  name: varchar('name', { length: 32 }).primaryKey(),
  value: bigint('value', { mode: 'number', unsigned: true }).notNull(),
  updatedAt: timestamp('updated_at', { mode: 'date' }).notNull().defaultNow().onUpdateNow(),
});
