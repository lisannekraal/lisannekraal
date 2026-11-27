import { defineConfig } from 'drizzle-kit';
import { config } from 'dotenv';

config({ path: process.env.NODE_ENV === 'production' ? '.env.production' : '.env' });

export default defineConfig({
  schema: './src/db/schema/*',
  out: './drizzle',
  dialect: 'mysql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
