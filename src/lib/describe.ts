// Meta descriptions (the line under a search result), written from what's on file.
// Each page gets sentences in priority order; lower-priority ones are dropped
// until the whole thing fits, so the most specific facts survive.
import { board } from './timeline-board';
import { isSpoiler, sourceLabel } from './spoilers';
import { get, participationsOf, participantsIn, variantsOf, pretty, when, type Variant, type Event } from './data';

const LIMIT = 165;

type Part = string | false | undefined | null;

/** Each part is a sentence, or a list of alternatives, longest first: the first that fits is used. */
function fit(parts: (Part | Part[])[]): string {
  // Greedy in priority order: a sentence that doesn't fit is skipped, and a
  // shorter one after it can still get in.
  let out = '';
  for (const part of parts) {
    for (const p of (Array.isArray(part) ? part : [part]).filter((p): p is string => !!p)) {
      const next = out ? `${out} ${p}` : p;
      if (!out || next.length <= LIMIT) { out = next; break; }
    }
  }
  return out.length > LIMIT ? out.slice(0, LIMIT - 1).replace(/\s+\S*$/, '') + '…' : out;
}

const list = (xs: string[]) =>
  xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

/** "Howard Stark (Earth-199999)" → "Howard Stark": the universe is said separately. */
const bare = (name: string) => name.replace(/\s*\((?:Earth|Branch)[^)]*\)\s*$/i, '');

const quote = (t: string) => `“${t.replace(/\s*\(\d{4}[^)]*\)\s*$/, '')}”`;

function timeline(v: Variant): Event[] {
  return participationsOf(v.id)
    .map((p) => ({ p, e: get.event(p.event) }))
    .filter((x): x is { p: typeof x.p; e: Event } => !!x.e)
    .sort((a, b) => (a.p.personalOrdinal ?? a.e.ordinal ?? 0) - (b.p.personalOrdinal ?? b.e.ordinal ?? 0))
    .map((x) => x.e);
}

export function variantDescription(v: Variant): string {
  const character = get.character(v.character);
  const universe = get.universe(v.universe);
  const parts = participationsOf(v.id);
  const events = timeline(v);
  const name = bare(v.name);
  const who = `${name}${v.heroName && !name.includes(v.heroName) ? ` (${v.heroName})` : ''}`;
  const where = universe ? ` of ${universe.name}` : '';

  // Same count the timeline and the two-clocks essay use.
  const backs = board().backTrips.get(v.id) ?? 0;

  const death = parts
    .map((p) => ({ p, e: get.event(p.event) }))
    // The participation label says who the victim is ("Howard Stark killed", "Natasha lets go").
    .find(({ p }) => /\b(killed|dies|is thrown|lets go|mortally wounded)\b|'s sacrifice|\(and dies\)/i.test(p.label ?? ''));
  const parent = get.variant(v.branchedFrom);
  const siblings = character ? variantsOf(character.id).length - 1 : 0;

  // Spoilers stay out of the snippet: no recent deaths, and the range only names safe events.
  const shown = death?.e && isSpoiler(death.e) ? undefined : death;
  const named = events.filter((e) => !isSpoiler(e));
  const first = named[0], last = named[named.length - 1];
  // Don't name the death twice: when it's the last event, the range stops short of it.
  const endsInDeath = !!shown?.e && last?.id === shown.e.id;
  const span = events.length === 0 || (events.length === 1 && endsInDeath) ? []
    : named.length === 0 ? [`${events.length} event${events.length === 1 ? '' : 's'} on file.`]
    : events.length === 1 ? [`On file for ${quote(first.title)}.`]
    : endsInDeath ? [
        `${events.length} events on file, starting with ${quote(first.title)}.`,
        `${events.length} events on file.`,
      ]
    : [
        ...(first.id !== last.id ? [`${events.length} events on file, from ${quote(first.title)} to ${quote(last.title)}.`] : []),
        `${events.length} events on file, ending with ${quote(last.title)}.`,
        `${events.length} events on file.`,
      ];

  return fit([
    `${who}${where}.`,
    backs > 0 && `Travels back in time ${backs === 1 ? 'once' : `${backs} times`}.`,
    shown?.e && `Dies in ${quote(shown.e.title)}.`,
    character?.description,
    span,
    parent && `Branched from ${bare(parent.name)}.`,
    siblings > 0 && `One of ${siblings + 1} ${character?.name} variants.`,
  ]);
}

export function eventDescription(e: Event): string {
  if (isSpoiler(e)) {
    const from = sourceLabel(e);
    const universe = get.universe(e.universe);
    return fit([`A major moment${from ? ` from ${from}` : ''}${universe ? `, in ${universe.name}` : ''}.`, 'Spoilers are on the page, not here.']);
  }
  if (e.description && e.description.length > 60) return fit([e.description]);
  const universe = get.universe(e.universe);
  const names = [...new Set(participantsIn(e.id).map((p) => get.variant(p.variant)).filter(Boolean).map((v) => bare(v!.name)))];
  const realm = get.realm?.(e.realm);
  return fit([
    e.description,
    `${pretty(e.type)}${realm?.name ? ` at ${realm.name}` : ''}${universe ? ` in ${universe.name}` : ''}, ${/^\d/.test(when(e)) ? when(e) : when(e).toLowerCase()}.`,
    names.length > 0 && `With ${list(names.slice(0, 4))}${names.length > 4 ? ` and ${names.length - 4} more` : ''}.`,
  ]);
}

