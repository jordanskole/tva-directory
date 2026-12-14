import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Every page is rebuilt from the snapshot, so its export time is when the content last changed.
const { meta } = JSON.parse(readFileSync(new URL('./data/snapshot.json', import.meta.url), 'utf8'));

// Static output: every page is pre-rendered from data/snapshot.json.
export default defineConfig({
  site: 'https://tva.directory',
  trailingSlash: 'ignore',
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
      serialize: (item) => ({ ...item, lastmod: meta.exportedAt }),
    }),
  ],
});
