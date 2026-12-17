import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Every page is rebuilt from the snapshot, so its export time is when the content last changed.
const { meta, events } = JSON.parse(readFileSync(new URL('./data/snapshot.json', import.meta.url), 'utf8'));

// Event pages moved from /event/<hygraph id> to /event/<slug>. Cloudflare serves
// dist/_redirects natively, so the old addresses (some already indexed) 301 to the new.
const eventRedirects = {
  name: 'event-redirects',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const lines = events
        .filter((e) => e.slug && e.slug !== e.id)
        .flatMap((e) => [`/event/${e.id} /event/${e.slug}/ 301`, `/event/${e.id}/ /event/${e.slug}/ 301`]);
      writeFileSync(new URL('_redirects', dir), lines.join('\n') + '\n');
    },
  },
};

// Static output: every page is pre-rendered from data/snapshot.json.
export default defineConfig({
  site: 'https://tva.directory',
  trailingSlash: 'ignore',
  integrations: [
    eventRedirects,
    sitemap({
      filter: (page) => !page.includes('/404'),
      serialize: (item) => ({ ...item, lastmod: meta.exportedAt }),
    }),
  ],
});
