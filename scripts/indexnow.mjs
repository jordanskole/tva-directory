// Tell IndexNow (Bing, Yandex, and the engines that share it) which pages a
// sync changed. Run after the snapshot commit: waits until Cloudflare is
// serving the new build (the sitemap's lastmod is the snapshot's export time),
// then submits only the pages touched by the diff.
//
//   node scripts/indexnow.mjs <old-snapshot.json> <new-snapshot.json>
//
// The key is not a secret: IndexNow checks it by fetching /<key>.txt.
import { readFileSync, readdirSync } from 'node:fs';

const HOST = 'tva.directory';
const KEY = readdirSync('public').find((f) => /^[0-9a-f]{32}\.txt$/.test(f))?.slice(0, -4);
if (!KEY) throw new Error('No IndexNow key file in public/');

const [oldPath, newPath] = process.argv.slice(2);
const before = JSON.parse(readFileSync(oldPath, 'utf8'));
const after = JSON.parse(readFileSync(newPath, 'utf8'));

const byId = (xs = []) => new Map(xs.map((x) => [x.id, JSON.stringify(x)]));
function touched(key) {
  const a = byId(before[key]), b = byId(after[key]);
  const ids = new Set();
  for (const [id, s] of b) if (a.get(id) !== s) ids.add(id);
  for (const id of a.keys()) if (!b.has(id)) ids.add(id);
  return ids;
}

const variants = new Map((after.variants ?? []).map((v) => [v.id, v]));
const events = new Map((after.events ?? []).map((e) => [e.id, e]));
const vIds = touched('variants'), eIds = touched('events');
// A changed appearance changes both the variant's page and the event's page.
for (const key of ['participations', 'spans']) {
  const all = [...(before[key] ?? []), ...(after[key] ?? [])];
  const changed = touched(key);
  for (const p of all) if (changed.has(p.id)) { if (p.variant) vIds.add(p.variant); if (p.event) eIds.add(p.event); }
}

const paths = new Set(['/', '/timeline/', '/characters/', '/universes/']);
for (const id of vIds) { const v = variants.get(id); if (v?.slug) paths.add(`/variant/${v.slug}/`); }
for (const id of eIds) { const e = events.get(id); if (e) paths.add(`/event/${e.slug ?? e.id}/`); }
if (touched('citations').size) paths.add('/sources/');
const urlList = [...paths].map((p) => `https://${HOST}${p}`).slice(0, 10000);

if (process.env.DRY_RUN) { console.log(urlList.join('\n')); process.exit(0); }

// Wait for the deploy: up to 10 minutes.
const stamp = after.meta?.exportedAt;
for (let i = 0; i < 40; i++) {
  const xml = await fetch(`https://${HOST}/sitemap-0.xml`, { cache: 'no-store' }).then((r) => r.text()).catch(() => '');
  if (stamp && xml.includes(stamp)) break;
  if (i === 39) { console.log('Deploy not visible after 10 minutes; submitting anyway.'); break; }
  await new Promise((r) => setTimeout(r, 15000));
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow: ${res.status} for ${urlList.length} URLs`);
for (const u of urlList) console.log('  ' + u);
// 200 and 202 are both success; anything else is reported but doesn't fail the sync.
