import { get, type Event, type Person, type Variant, type Span } from './data';

export const variantHref = (v: Variant) => `/variant/${v.slug}`;
export const eventHref = (e: Event) => `/event/${e.slug ?? e.id}`;
export const journeyHref = (s: Span) => `/journey/${s.id}`;
export function personHref(p: Person) {
  return `/person/${get.character(p.character)?.slug ?? p.id}`;
}
