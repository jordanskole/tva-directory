import { defineConfig } from 'astro/config';

// Static output: every page is pre-rendered from data/snapshot.json.
export default defineConfig({
  site: 'https://tva.directory',
  trailingSlash: 'ignore',
});
