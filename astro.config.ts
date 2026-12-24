import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { galaxy } from './scripts/galaxy.mjs';

// Astro only writes the pages. What moves on them is src/app, built by scripts/galaxy.mjs.
export default defineConfig({
  site: 'https://allenkh.com',
  output: 'static',
  // Matches Cloudflare's auto-trailing-slash (/about -> 307 -> /about/).
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  // Explicit: the default ('jsx') can glue words together across line breaks.
  compressHTML: true,
  integrations: [sitemap(), galaxy()],
  // Never inline scripts or assets as data: there is exactly one inline script, for the CSP.
  vite: { build: { assetsInlineLimit: 0 } },
});
