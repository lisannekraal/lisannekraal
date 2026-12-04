import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

// Built as a standalone Node server (`npm start`), which reads PORT and HOST
// from the environment. Pages are prerendered unless they opt out.
export default defineConfig({
  adapter: node({ mode: 'standalone' }),
  security: {
    allowedDomains: [{ hostname: 'www.lisannekraal.com' }, { hostname: 'lisannekraal.com' }],
  },
});
