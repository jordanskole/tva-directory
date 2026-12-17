// What counts as a spoiler, derived from what's on file (no field yet):
// a big-moment event from a release in the last two years, measured from the
// snapshot date so a rebuild of an old snapshot gives the same answer.
// Spoilers stay on the page but out of search snippets: meta descriptions
// leave them out, and the page marks them data-nosnippet.
import { db, get, type Event } from './data';

const BIG_MOMENTS = new Set(['DEATH', 'TRANSFORMATION', 'REVELATION', 'BRANCHING', 'PRUNING']);
const WINDOW_DAYS = 730;

const now = Date.parse(db.meta.exportedAt);

function released(mediaId: string): number | undefined {
  // An episode with no date of its own takes its season's or show's.
  for (let m = get.media(mediaId), hops = 0; m && hops < 4; m = get.media(m.parent), hops++) {
    if (m.releaseDate) return Date.parse(m.releaseDate);
    if (m.releaseYear) return Date.UTC(m.releaseYear, 0, 1);
  }
  return undefined;
}

/** The newest release an event comes from, if any. */
export function releasedAt(e: Event): number | undefined {
  const dates = (e.sources ?? []).map(released).filter((d): d is number => d != null);
  return dates.length ? Math.max(...dates) : undefined;
}

export function isSpoiler(e?: Event): boolean {
  if (!e || !BIG_MOMENTS.has(e.type)) return false;
  const at = releasedAt(e);
  return at != null && now - at < WINDOW_DAYS * 864e5;
}

/** The release an event comes from, for neutral wording ("from Thunderbolts* (2025)"). */
export function sourceLabel(e: Event): string | undefined {
  const m = (e.sources ?? []).map((id) => get.media(id)).filter(Boolean)
    .sort((a, b) => (released(b!.id) ?? 0) - (released(a!.id) ?? 0))[0];
  return m ? `${m.title}${m.releaseYear ? ` (${m.releaseYear})` : ''}` : undefined;
}

/** A title that names the release, not what happens: for search results and share cards. */
export function safeTitle(e: Event): string {
  if (!isSpoiler(e)) return e.title;
  const from = sourceLabel(e) ?? 'a recent release';
  // Several spoilers can share a release; the case number keeps titles unique.
  return `Spoiler from ${from}, case ${e.ordinal ?? e.id.slice(-5)}`;
}
