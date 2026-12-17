// Snapshot -> the compact shape /timeline draws from.
import { db } from './data';

export function timelineData() {
  const used = new Set(db.events.map((e) => e.universe));
  const chars = new Map(db.characters.map((c) => [c.id, c.name]));
  const inEvents = new Set(db.participations.map((p) => p.variant));
  const sources = new Set(db.events.map((e) => e.sources?.[0]).filter(Boolean));
  return {
    exported: db.meta.exportedAt,
    u: db.universes.filter((x) => used.has(x.id)).map((x) => ({ id: x.id, n: x.name, d: x.designation, k: x.kind, b: x.branchedFrom ?? null })),
    e: db.events.map((x) => ({
      id: x.id, sl: x.slug ?? x.id, t: x.title, ty: x.type, u: x.universe, o: x.ordinal ?? null,
      y: x.storyDate ? +x.storyDate.slice(0, 4) : null, pr: x.datePrecision,
      c: x.canonEvent ?? null, s: x.sources?.[0] ?? null, ds: x.description ?? null,
    })),
    v: db.variants.filter((x) => inEvents.has(x.id)).map((x) => ({ id: x.id, n: x.name, ch: chars.get(x.character ?? '') ?? null, u: x.universe, be: x.branchEvent ?? null, sl: x.slug })),
    p: db.participations.map((x) => ({ e: x.event, v: x.variant, po: x.personalOrdinal ?? null, eo: x.effectiveOrdinal ?? null, r: x.canonRole ?? null, l: x.label ?? null })),
    c: (db.canonEvents ?? []).map((x) => ({ id: x.id, n: x.name })),
    m: db.medias.filter((x) => sources.has(x.id)).map((x) => ({ id: x.id, t: x.title, y: x.releaseYear ?? null })),
  };
}
