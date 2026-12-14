// The schema itself, as data: models, their fields and enums, joined to the
// snapshot so pages can count and link entries. Metadata lives in
// data/schema.json; field lists come from the export queries, so they can't drift.
import meta from '../../data/schema.json';
import { collections } from '../../scripts/queries.mjs';
import { db, get } from './data';
import { variantHref, eventHref, personHref, journeyHref } from './links';

type Row = Record<string, unknown> & { id: string };
export interface Field { name: string; relation: boolean; target?: string; union?: string[]; enumName?: string }

export const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
export const modelHref = (m: string) => `/schema/${kebab(m)}`;
export const enumHref = (e: string) => `/schema/enum/${kebab(e)}`;

export const groups = meta.groups;
export const models = Object.keys(meta.models) as (keyof typeof meta.models)[];
export const enums = Object.keys(meta.enums) as (keyof typeof meta.enums)[];
export const modelMeta = (m: string) => meta.models[m as keyof typeof meta.models];
export const enumMeta = (e: string) => meta.enums[e as keyof typeof meta.enums];

// Where each relation field points, so field lists can link across.
const TARGET: Record<string, string> = {
  'Universe.branchedFrom': 'Universe', 'Universe.anchor': 'Variant', 'Character.person': 'Person', 'Person.character': 'Character',
  'Variant.character': 'Character', 'Variant.universe': 'Universe', 'Variant.branchedFrom': 'Variant', 'Variant.branchEvent': 'Event',
  'Event.universe': 'Universe', 'Event.realm': 'Realm', 'Event.sources': 'Media', 'Event.canonEvent': 'CanonEvent',
  'Participation.event': 'Event', 'Participation.variant': 'Variant',
  'Span.variant': 'Variant', 'Span.host': 'Variant', 'Span.organization': 'Organization', 'Span.power': 'Power', 'Span.macguffin': 'MacguffinVariant',
  'Span.fromEvent': 'Event', 'Span.toEvent': 'Event', 'Span.fromParticipation': 'Participation', 'Span.toParticipation': 'Participation',
  'Beat.journey': 'Span', 'Beat.participation': 'Participation',
  'Relationship.characters': 'Variant', 'Relationship.startEvent': 'Event', 'Relationship.endEvent': 'Event',
  'Media.parent': 'Media', 'Media.madeIn': 'Event', 'Watchlist.items': 'Media',
  'Parentage.parent': 'Variant', 'Parentage.child': 'Variant', 'Parentage.startEvent': 'Event',
  'MacguffinVariant.macguffin': 'Macguffin', 'MacguffinVariant.universe': 'Universe', 'MacguffinVariant.createdAtEvent': 'Event',
  'Macguffin.madeOf': 'Macguffin', 'Macguffin.contains': 'Macguffin', 'Realm.parent': 'Realm',
  'MacguffinVariant.destroyedAtEvent': 'Event', 'MacguffinVariant.branchedFrom': 'MacguffinVariant', 'MacguffinVariant.branchEvent': 'Event',
};
const ENUM_OF: Record<string, string> = {};
for (const e of enums) for (const f of enumMeta(e).usedBy) ENUM_OF[f] = e;

/** Top-level field names from an export query, marking the ones that are relations. */
export function fieldsOf(model: string): Field[] {
  const src: string = (collections as Record<string, string>)[modelMeta(model).key] ?? '';
  const out: Field[] = [];
  let depth = 0, word = '';
  const flush = () => { if (word && depth === 0) out.push({ name: word, relation: false }); word = ''; };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (depth === 0 && /\w/.test(ch)) { word += ch; continue; }
    flush();
    if (ch === '(' && depth === 0) { i = src.indexOf(')', i); continue; }
    // A selection set marks the field before it as a relation.
    if (ch === '{') { if (depth === 0 && out.length) out[out.length - 1].relation = true; depth++; continue; }
    if (ch === '}') depth--;
  }
  flush();
  const seen = new Map<string, Field>();
  for (const f of out) seen.set(f.name, f);
  return [...seen.values()].map((f) => ({ ...f, target: TARGET[`${model}.${f.name}`], union: unionOf(src, f.name), enumName: ENUM_OF[`${model}.${f.name}`] }));
}

/** Member models of a union field, read from its `... on Model` fragments (if it asks for __typename). */
function unionOf(src: string, field: string): string[] | undefined {
  const start = src.search(new RegExp(`\\b${field}(?:\\([^)]*\\))?\\s*\\{\\s*__typename`));
  if (start < 0) return undefined;
  const body = src.slice(src.indexOf('{', start));
  let depth = 0, end = 0;
  for (; end < body.length; end++) { if (body[end] === '{') depth++; if (body[end] === '}' && --depth === 0) break; }
  return [...body.slice(0, end).matchAll(/\.\.\.\s*on\s+(\w+)/g)].map((m) => m[1]);
}

export const rowsOf = (model: string): Row[] => ((db as unknown as Record<string, Row[]>)[modelMeta(model).key] ?? []);

export function labelOf(model: string, r: Row): string {
  const s = (k: string) => (typeof r[k] === 'string' ? (r[k] as string) : undefined);
  if (model === 'Participation') return `${get.variant(s('variant'))?.name ?? '?'} at ${get.event(s('event'))?.title ?? '?'}`;
  if (model === 'Beat') return s('label') ?? `${s('journeyStage')} · ${s('archetype')}`;
  return s('name') ?? s('title') ?? s('label') ?? r.id;
}

export function hrefOf(model: string, r: Row): string | undefined {
  const any = r as never;
  switch (model) {
    case 'Variant': return variantHref(any);
    case 'Event': return eventHref(any);
    case 'Person': return personHref(any);
    case 'Character': return '/characters';
    case 'Universe': return '/universes';
    case 'Watchlist': return '/watchlist';
    case 'Citation': return '/sources';
    case 'Span': return (r.kind === 'JOURNEY') ? journeyHref(any) : (get.variant(r.variant as string) ? variantHref(get.variant(r.variant as string)!) : undefined);
    case 'Participation': { const e = get.event(r.event as string); return e ? eventHref(e) : undefined; }
    case 'Beat': return typeof r.journey === 'string' ? `/journey/${r.journey}` : undefined;
    case 'Parentage': { const v = get.variant(r.child as string); return v ? variantHref(v) : undefined; }
    case 'Relationship': { const v = get.variant((r.characters as string[] | undefined)?.[0]); return v ? variantHref(v) : undefined; }
    default: return undefined;
  }
}

/** Every entry that uses each value of an enum, across the fields that use it. */
export function usage(enumName: string) {
  const m = enumMeta(enumName);
  const byValue = new Map<string, { model: string; field: string; row: Row }[]>();
  for (const v of Object.keys(m.values)) byValue.set(v, []);
  for (const ref of m.usedBy) {
    const [model, field] = ref.split('.');
    for (const row of rowsOf(model)) {
      const val = row[field];
      for (const x of Array.isArray(val) ? val : val == null ? [] : [val]) byValue.get(String(x))?.push({ model, field, row });
    }
  }
  return byValue;
}
