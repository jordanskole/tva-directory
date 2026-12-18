// Link-preview cards (Open Graph images), rendered at build time.
// One 1200x630 PNG per page, drawn with satori and rasterised with resvg.
import { readFileSync } from 'node:fs';
import { isSpoiler, safeTitle } from './spoilers';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import {
  db, get, variantsOf, participationsOf, participantsIn, beatsOf, productionsOf,
  pretty, designation, when, isReal,
} from './data';
import { groups, models, enums, modelMeta, enumMeta, rowsOf, fieldsOf, usage, kebab } from './schema';

export interface Card {
  kicker: string;
  title: string;
  sub?: string;
  dots?: string[]; // one colour per dot, left to right
  dotsLabel?: string;
  stamp?: string;
}

const C = { paper: '#EFE7D6', ink: '#231C14', rust: '#8C3F12', mustard: '#E8B04B', olive: '#3F5A3A', muted: '#6B5B48', card: '#FBF6EA', rule: '#CDBFA5' };
const LANE = ['#8C3F12', '#2F6DB5', '#3F5A3A', '#9A4FB0', '#C99A2E', '#1B8A8A', '#C4441B'];

// ---- which card goes with which page --------------------------------

const universeColor = (() => {
  const ids = [...new Set(db.events.map((e) => e.universe))];
  return (id?: string) => LANE[Math.max(0, ids.indexOf(id ?? '')) % LANE.length];
})();

const staticCards: Record<string, Card> = {
  index: { kicker: 'Time Variance Authority · Records division', title: 'Every variant. Every branch. On file.', sub: `${db.universes.length} universes · ${db.variants.length} variants · ${db.events.length} events`, stamp: 'On file' },
  timeline: { kicker: 'Timeline', title: 'Every event, every universe, past to future', sub: 'Columns are order, not dates. The arrows that run backwards are the time travel.' },
  universes: { kicker: 'The multiverse', title: 'Universes and their branches', sub: `${db.universes.length} universes on file, nested by where they branched` },
  characters: { kicker: 'Characters', title: 'Everyone on file, in every universe', sub: `${db.characters.length} characters · ${db.variants.length} variants` },
  people: { kicker: 'Earth-1218 · Our world', title: 'The real people behind the fiction', sub: `${db.people.length} people · creators, actors and the ones who cross over` },
  watchlist: { kicker: db.watchlists[0]?.source ?? 'Watchlist', title: db.watchlists[0]?.name ?? 'Watchlist', sub: `${db.watchlists[0]?.items?.length ?? 0} titles, in order` },
  sources: { kicker: 'Sources', title: 'Where the facts were checked', sub: `${db.citations?.length ?? 0} sources · facts only, in our own words` },
  writing: { kicker: 'Writing', title: 'Notes from the records division', sub: 'Schema decisions, edge cases, and the pictures they make' },
  'writing/the-handbook-paradox': { kicker: 'Writing', title: 'The book nobody wrote first', sub: 'How a database holds the TVA Handbook, a thing with no beginning.' },
  'writing/two-clocks': { kicker: 'Writing', title: 'Time travel is two clocks disagreeing', sub: 'How the timeline lays out every event in the multiverse, and why the time trips draw themselves.' },
};

export function allCards(): { path: string; card: Card }[] {
  const out = Object.entries(staticCards).map(([path, card]) => ({ path, card }));

  for (const v of db.variants) {
    const u = get.universe(v.universe);
    const parts = participationsOf(v.id);
    const parent = get.variant(v.branchedFrom);
    out.push({
      path: `variant/${v.slug}`,
      card: {
        kicker: `Variant file · ${designation(u)}`,
        title: v.name,
        sub: [v.heroName && `a.k.a. ${v.heroName}`, parent && `branched from ${parent.name}`, v.species && pretty(v.species)].filter(Boolean).join(' · ') || get.character(v.character)?.description || undefined,
        dots: parts.slice(0, 16).map((p) => universeColor(get.event(p.event)?.universe)),
        dotsLabel: parts.length ? `${parts.length} appearance${parts.length === 1 ? '' : 's'} on file` : undefined,
        stamp: isReal(u) ? 'Real' : undefined,
      },
    });
  }

  for (const e of db.events) {
    const u = get.universe(e.universe);
    const ps = participantsIn(e.id);
    const homes = new Set(ps.map((p) => get.variant(p.variant)?.universe).filter(Boolean));
    const made = productionsOf(e.id)[0];
    out.push({
      path: `event/${e.slug ?? e.id}`,
      card: {
        kicker: isSpoiler(e) ? `Case file · Spoiler · ${designation(u)}` : `Case file · ${pretty(e.type)} · ${designation(u)}`,
        title: safeTitle(e),
        sub: [when(e), made && `made ${made.title}`, ps.length && `${ps.length} on file${homes.size > 1 ? ` from ${homes.size} universes` : ''}`].filter(Boolean).join(' · '),
        dots: ps.slice(0, 16).map((p) => universeColor(get.variant(p.variant)?.universe)),
        dotsLabel: homes.size > 1 ? 'One colour per home universe' : undefined,
        stamp: homes.size > 1 ? 'Crossover' : e.type === 'TIME_TRAVEL' ? 'Time travel' : undefined,
      },
    });
  }

  for (const p of db.people) {
    const c = get.character(p.character);
    const vs = c ? variantsOf(c.id) : [];
    out.push({
      path: `person/${c?.slug ?? p.id}`,
      card: {
        kicker: 'Person file · Earth-1218',
        title: p.name,
        sub: [p.born && `${p.born.slice(0, 4)}${p.died ? `–${p.died.slice(0, 4)}` : ''}`, c?.description].filter(Boolean).join(' · '),
        dots: vs.map((v) => universeColor(v.universe)),
        dotsLabel: vs.length > 1 ? `${vs.length} variants, across universes` : undefined,
        stamp: 'Real',
      },
    });
  }

  out.push({ path: 'schema', card: { kicker: 'Schema', title: 'The data model behind the directory', sub: `${models.length} models · ${enums.length} enums`, dots: models.map(() => C.rust) } });
  for (const m of models) {
    const meta = modelMeta(m);
    out.push({ path: `schema/${kebab(m)}`, card: { kicker: `Schema · ${groups.find((g) => g.models.includes(m))?.name ?? ''} · Model`, title: meta.displayName, sub: meta.description, dotsLabel: `${rowsOf(m).length} on file · ${fieldsOf(m).length} fields`, dots: [] } });
  }
  for (const e of enums) {
    const meta = enumMeta(e);
    const used = usage(e);
    out.push({ path: `schema/enum/${kebab(e)}`, card: { kicker: 'Schema · Enum', title: meta.displayName, sub: Object.values(meta.values).slice(0, 8).join(' · '), dots: Object.keys(meta.values).slice(0, 16).map((v) => ((used.get(v)?.length ?? 0) > 0 ? C.rust : C.rule)), dotsLabel: 'Filled: in use' } });
  }

  for (const s of db.spans.filter((x) => x.kind === 'JOURNEY')) {
    const stages = new Set(beatsOf(s.id).map((b) => b.journeyStage));
    out.push({
      path: `journey/${s.id}`,
      card: {
        kicker: `Writer's Journey · ${get.variant(s.variant)?.name ?? ''}`,
        title: s.label ?? "The Writer's Journey",
        sub: `${stages.size} of 12 stages tagged`,
        dots: Array.from({ length: 12 }, (_, i) => (i < stages.size ? C.rust : C.rule)),
      },
    });
  }
  return out;
}

/** The image path for a page path, falling back to the home card. */
const known = new Set(allCards().map((c) => c.path));
export function ogPathFor(pathname: string) {
  const p = pathname.replace(/^\/|\/$/g, '') || 'index';
  return `/og/${known.has(p) ? p : 'index'}.png`;
}

// ---- drawing --------------------------------------------------------

const font = (pkg: string, file: string) => readFileSync(join(process.cwd(), 'node_modules/@fontsource', pkg, 'files', file));
let fonts: Parameters<typeof satori>[1]['fonts'] | undefined;
const loadFonts = () => (fonts ??= [
  { name: 'Barlow Condensed', data: font('barlow-condensed', 'barlow-condensed-latin-700-normal.woff'), weight: 700, style: 'normal' },
  { name: 'Plex Mono', data: font('ibm-plex-mono', 'ibm-plex-mono-latin-500-normal.woff'), weight: 500, style: 'normal' },
  { name: 'Plex Sans', data: font('ibm-plex-sans', 'ibm-plex-sans-latin-500-normal.woff'), weight: 500, style: 'normal' },
]);

type El = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, ...children: (El | string | false | undefined)[]): El =>
  ({ type, props: { style: { display: 'flex', ...style }, children: children.filter((c) => c !== false && c !== undefined) } });

const titleSize = (t: string) => (t.length <= 18 ? 112 : t.length <= 30 ? 96 : t.length <= 48 ? 80 : t.length <= 70 ? 66 : 56);

export async function renderCard(card: Card): Promise<Buffer> {
  const tree = h('div', { width: 1200, height: 630, flexDirection: 'column', background: C.paper, color: C.ink, fontFamily: 'Plex Sans' },
    h('div', { height: 76, background: C.ink, alignItems: 'center', justifyContent: 'space-between', padding: '0 60px' },
      h('div', { fontFamily: 'Barlow Condensed', fontSize: 40, letterSpacing: 1 },
        h('span', { color: C.paper }, 'TVA'), h('span', { color: C.mustard }, '.DIRECTORY')),
      h('div', { fontFamily: 'Plex Mono', fontSize: 18, color: '#B3A48C' }, 'Fan project · not affiliated with Marvel or Disney')),
    h('div', { flex: 1, flexDirection: 'column', padding: '44px 60px 0', position: 'relative' },
      h('div', { fontFamily: 'Plex Mono', fontSize: 24, color: C.rust, textTransform: 'uppercase', letterSpacing: 1.5 }, card.kicker),
      h('div', { fontFamily: 'Barlow Condensed', fontSize: titleSize(card.title), lineHeight: 0.98, textTransform: 'uppercase', marginTop: 18, maxWidth: card.stamp ? 860 : 1080 }, card.title),
      card.sub && h('div', { fontSize: 28, lineHeight: 1.35, color: C.muted, marginTop: 22, maxWidth: 1000 }, card.sub.length > 150 ? card.sub.slice(0, 147) + '…' : card.sub),
      card.stamp && h('div', { position: 'absolute', right: 60, top: 70, border: `5px solid ${C.rust}`, color: C.rust, borderRadius: 10, padding: '6px 22px', fontFamily: 'Barlow Condensed', fontSize: 44, textTransform: 'uppercase', transform: 'rotate(-6deg)' }, card.stamp)),
    h('div', { height: 92, alignItems: 'center', justifyContent: 'space-between', padding: '0 60px', borderTop: `3px solid ${C.ink}` },
      card.dots?.length
        ? h('div', { alignItems: 'center' },
            h('div', { position: 'relative', alignItems: 'center' },
              h('div', { position: 'absolute', left: 10, right: 10, top: 14, height: 3, background: C.ink }),
              ...card.dots.map((c) => h('div', { width: 30, height: 30, borderRadius: 15, background: c, border: `3px solid ${C.ink}`, marginRight: 14 }))),
            card.dotsLabel && h('div', { fontFamily: 'Plex Mono', fontSize: 20, color: C.muted, marginLeft: 10 }, card.dotsLabel))
        : h('div', { fontFamily: 'Plex Mono', fontSize: 20, color: C.muted }, card.dotsLabel ?? 'A directory of the multiverse'),
      h('div', { fontFamily: 'Plex Mono', fontSize: 22, color: C.ink }, 'tva.directory')),
  );
  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], { width: 1200, height: 630, fonts: loadFonts() });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
