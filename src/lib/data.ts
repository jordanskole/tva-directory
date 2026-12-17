// In-memory graph over data/snapshot.json. Every relation in the
// snapshot is an id; these helpers join them and tolerate dangling
// ids, because a partial snapshot is a normal state.

import raw from '../../data/snapshot.json';

type Id = string;
export interface Universe { id: Id; name: string; designation: string; kind?: string; aliases?: string[]; description?: string; branchedFrom?: Id; anchor?: Id }
export interface Character { id: Id; name: string; slug: string; description?: string; person?: Id }
export interface Person { id: Id; name: string; born?: string; died?: string; wikidataId?: string; imdbId?: string; character: Id }
export interface Variant { id: Id; name: string; slug: string; heroName?: string; species?: string; pronouns?: string[]; type?: string[]; character?: Id; universe?: Id; branchedFrom?: Id; branchEvent?: Id }
export interface Event { id: Id; slug?: string; title: string; type: string; ordinal?: number; storyDate?: string; datePrecision: string; description?: string; universe?: Id; sources?: Id[]; canonEvent?: Id; realm?: Id }
export interface Participation { id: Id; label?: string; canonRole?: string; side?: string; form?: string; personalOrdinal?: number; effectiveOrdinal?: number; event?: Id; variant?: Id }
export interface Span { id: Id; kind: string; label?: string; note?: string; role?: string; level?: number; form?: string; alignment?: string; variant?: Id; host?: Id; organization?: Id; power?: Id; macguffin?: Id; fromEvent?: Id; toEvent?: Id; fromParticipation?: Id; toParticipation?: Id }
export interface Beat { id: Id; label?: string; journeyStage?: string; archetype?: string; journey?: Id; participation?: Id }
export interface Relationship { id: Id; type?: string; label?: string; note?: string; characters?: Id[]; startEvent?: Id; endEvent?: Id }
export interface Media { id: Id; title: string; kind?: string; releaseYear?: number; releaseDate?: string; parent?: Id; madeIn?: Id }
export interface Watchlist { id: Id; name: string; source?: string; description?: string; items?: Id[] }
export interface Organization { id: Id; name: string; kind?: string }
export interface Parentage { id: Id; label?: string; kind?: string; parent?: Id; child?: Id; startEvent?: Id }
export interface Realm { id: Id; name?: string; description?: string; realmType?: string; parent?: Id }
export interface CanonEvent { id: Id; name: string; slug: string; description?: string }
export interface Power { id: Id; name: string; description?: string }
export interface Macguffin { id: Id; name: string; slug: string; kind?: string; description?: string; madeOf?: Id[]; contains?: Id[] }
export interface MacguffinVariant { id: Id; name?: string; slug?: string; description?: string; macguffin?: Id; universe?: Id; createdAtEvent?: Id; destroyedAtEvent?: Id; branchedFrom?: Id; branchEvent?: Id }
export interface Citation { id: Id; title: string; url: string; publisher?: string; license?: string; accessedAt?: string; revision?: string; supports?: { type: string; id: Id }[] }

interface Snapshot {
  meta: { exportedAt: string; source: string; note?: string };
  universes: Universe[]; characters: Character[]; people: Person[]; variants: Variant[];
  events: Event[]; participations: Participation[]; spans: Span[]; beats: Beat[];
  relationships: Relationship[]; medias: Media[]; watchlists: Watchlist[]; organizations: Organization[];
  // Optional so an older snapshot without them still builds.
  parentages?: Parentage[]; realms?: Realm[]; canonEvents?: CanonEvent[];
  powers?: Power[]; macguffins?: Macguffin[]; macguffinVariants?: MacguffinVariant[];
  citations?: Citation[];
}

export const db = raw as unknown as Snapshot;

function index<T extends { id: Id }>(rows: T[] = []) {
  return new Map(rows.map((r) => [r.id, r]));
}

const by = {
  universe: index(db.universes),
  character: index(db.characters),
  person: index(db.people),
  variant: index(db.variants),
  event: index(db.events),
  participation: index(db.participations),
  span: index(db.spans),
  media: index(db.medias),
  organization: index(db.organizations),
  realm: index(db.realms),
  canonEvent: index(db.canonEvents),
  power: index(db.powers),
  macguffin: index(db.macguffins),
  macguffinVariant: index(db.macguffinVariants),
};

export const get = {
  universe: (id?: Id) => (id ? by.universe.get(id) : undefined),
  character: (id?: Id) => (id ? by.character.get(id) : undefined),
  person: (id?: Id) => (id ? by.person.get(id) : undefined),
  variant: (id?: Id) => (id ? by.variant.get(id) : undefined),
  event: (id?: Id) => (id ? by.event.get(id) : undefined),
  participation: (id?: Id) => (id ? by.participation.get(id) : undefined),
  span: (id?: Id) => (id ? by.span.get(id) : undefined),
  media: (id?: Id) => (id ? by.media.get(id) : undefined),
  organization: (id?: Id) => (id ? by.organization.get(id) : undefined),
  realm: (id?: Id) => (id ? by.realm.get(id) : undefined),
  canonEvent: (id?: Id) => (id ? by.canonEvent.get(id) : undefined),
  power: (id?: Id) => (id ? by.power.get(id) : undefined),
  macguffin: (id?: Id) => (id ? by.macguffin.get(id) : undefined),
  macguffinVariant: (id?: Id) => (id ? by.macguffinVariant.get(id) : undefined),
};

export const parentsOf = (variantId: Id) => (db.parentages ?? []).filter((p) => p.child === variantId);
export const childrenOfVariant = (variantId: Id) => (db.parentages ?? []).filter((p) => p.parent === variantId);

/** Secondary sources that back an entry (the reverse of Citation.supports). */
export const citationsFor = (id: Id) => (db.citations ?? []).filter((c) => c.supports?.some((s) => s.id === id));
export const LICENSE_LABEL: Record<string, string> = {
  CC_BY_SA_4: 'CC BY-SA 4.0', CC_BY_SA_3: 'CC BY-SA 3.0', FACTS_ONLY: 'Facts only', PROPRIETARY: 'Reference only',
};
export const LICENSE_URL: Record<string, string> = {
  CC_BY_SA_4: 'https://creativecommons.org/licenses/by-sa/4.0/', CC_BY_SA_3: 'https://creativecommons.org/licenses/by-sa/3.0/',
};

// ---- traversals ---------------------------------------------------

export const variantsOf = (characterId: Id) => db.variants.filter((v) => v.character === characterId);

/** Characters who aren't real people, each with their variants. Skips any without one. */
export const fictionalCharacters = () => db.characters
  .filter((c) => !c.person)
  .map((c) => ({ c, vs: variantsOf(c.id) }))
  .filter(({ vs }) => vs.length);

export const participationsOf = (variantId: Id) =>
  db.participations
    .filter((p) => p.variant === variantId)
    .sort((a, b) => (a.personalOrdinal ?? Infinity) - (b.personalOrdinal ?? Infinity));

export const participantsIn = (eventId: Id) => db.participations.filter((p) => p.event === eventId);

export const spansOf = (variantId: Id) => db.spans.filter((s) => s.variant === variantId);

export const relationshipsOf = (variantId: Id) =>
  db.relationships.filter((r) => r.characters?.includes(variantId));

export const beatsOf = (journeyId: Id) => db.beats.filter((b) => b.journey === journeyId);

export const productionsOf = (eventId: Id) => db.medias.filter((m) => m.madeIn === eventId);

export const childrenOf = (mediaId: Id) => db.medias.filter((m) => m.parent === mediaId);

/** Events depicted in a media record, walking down to its episodes. */
export function eventsIn(mediaId: Id): Event[] {
  const ids = new Set([mediaId, ...childrenOf(mediaId).map((m) => m.id)]);
  return db.events.filter((e) => e.sources?.some((s) => ids.has(s)));
}

/** Neighbours on the universe's own clock (ordinal). */
export function neighbours(e: Event) {
  if (e.ordinal == null || !e.universe) return { before: undefined, after: undefined };
  const line = db.events
    .filter((x) => x.universe === e.universe && x.ordinal != null && x.id !== e.id)
    .sort((a, b) => a.ordinal! - b.ordinal!);
  return {
    before: [...line].reverse().find((x) => x.ordinal! < e.ordinal!),
    after: line.find((x) => x.ordinal! > e.ordinal!),
  };
}

/** Variants whose DEAD span covers this event's ordinal in its universe. */
export function deadAt(e: Event) {
  if (e.ordinal == null) return [];
  return db.spans
    .filter((s) => s.kind === 'DEAD')
    .filter((s) => {
      const from = get.event(s.fromEvent);
      const to = get.event(s.toEvent);
      if (!from || from.universe !== e.universe || from.ordinal == null) return false;
      return from.ordinal <= e.ordinal! && (to?.ordinal == null || e.ordinal! < to.ordinal);
    })
    .map((s) => get.variant(s.variant))
    .filter(Boolean) as Variant[];
}

// ---- formatting ---------------------------------------------------

export const pretty = (s?: string) =>
  (s ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const titleCase = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export function designation(u?: Universe) {
  if (!u) return 'Unknown';
  const d = u.designation;
  if (/^earth-\w+$/.test(d)) return d.replace(/^earth-/, 'Earth-');
  if (d.startsWith('branch-')) return `Branch: ${titleCase(d.slice(7))}`;
  return titleCase(d);
}

export function when(e?: Event) {
  if (!e) return '';
  if (e.datePrecision === 'OUTSIDE_TIME') return 'Outside time';
  if (e.datePrecision === 'UNKNOWN' || !e.storyDate) return 'Date unknown';
  const y = e.storyDate.slice(0, 4).replace(/^0+/, '');
  return e.datePrecision === 'ERA' ? `c. ${y}` : y;
}

export const isReal = (u?: Universe) => u?.kind === 'REAL_WORLD';
