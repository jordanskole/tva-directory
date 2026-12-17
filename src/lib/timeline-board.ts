// The /timeline column layout, computed once per build and shared, so every
// page that draws part of the timeline puts events in the same order.
import { timelineData } from './timeline-data';
import { layoutTimeline } from './timeline-layout';

let cached: { columnOf: Map<string, number>; ncol: number; backTrips: Map<string, number> } | undefined;

export function board() {
  if (!cached) {
    const d = timelineData();
    const L = layoutTimeline(d);
    // Hops the layout had to drop are a variant's life running backwards: time travel.
    const backTrips = new Map<string, number>();
    for (const h of L.hops) if (h.back) backTrips.set(h.v, (backTrips.get(h.v) ?? 0) + 1);
    cached = { columnOf: new Map(d.e.map((e: { id: string }, i: number) => [e.id, L.col[i]])), ncol: L.ncol, backTrips };
  }
  return cached;
}
