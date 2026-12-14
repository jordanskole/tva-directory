// The /timeline column layout, computed once per build and shared, so every
// page that draws part of the timeline puts events in the same order.
import { timelineData } from './timeline-data';
import { layoutTimeline } from './timeline-layout';

let cached: { columnOf: Map<string, number>; ncol: number } | undefined;

export function board() {
  if (!cached) {
    const d = timelineData();
    const L = layoutTimeline(d);
    cached = { columnOf: new Map(d.e.map((e: { id: string }, i: number) => [e.id, L.col[i]])), ncol: L.ncol };
  }
  return cached;
}
