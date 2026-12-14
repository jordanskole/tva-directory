// Column layout for /timeline. Longest path over "must come before" edges,
// added in priority order and dropped when they contradict what's already there:
// 1. each universe's own ordinals, 2. story years across universes,
// 3. character worldlines (a dropped one is time travel), 4. canon events sharing a column.
/* eslint-disable */
// @ts-nocheck
export function layoutTimeline(d) {
  const N = d.e.length, ix = new Map(d.e.map((e, i) => [e.id, i]));
  const years = [...new Set(d.e.filter(e => e.y != null).map(e => e.y))].sort((a, b) => a - b);
  const V = years.length, yi = new Map(years.map((y, i) => [y, N + i])), M = N + V;
  const edges = [], dropped = [];
  const solve = es => {
    const x = new Float64Array(M);
    for (let pass = 0; pass <= M; pass++) {
      let changed = false;
      for (const [a, b, w] of es) if (x[a] + w > x[b] + 1e-9) { x[b] = x[a] + w; changed = true; }
      if (!changed) return x;
    }
    return null; // a positive cycle: these rules contradict each other
  };
  const tryAdd = (es, tag) => { const next = edges.concat(es); if (solve(next)) { edges.push(...es); return true; } dropped.push(tag); return false; };
  // 1. each universe's own clock
  const lanes = new Map();
  d.e.forEach((e, i) => { (lanes.get(e.u) || lanes.set(e.u, []).get(e.u)).push(i); });
  for (const evs of lanes.values()) {
    evs.sort((a, b) => (d.e[a].o ?? d.e[a].y ?? 0) - (d.e[b].o ?? d.e[b].y ?? 0));
    for (let k = 1; k < evs.length; k++) edges.push([evs[k - 1], evs[k], 1]);
  }
  // 2. story years across universes
  for (let k = 0; k + 1 < V; k++) edges.push([N + k, N + k + 1, 0]);
  d.e.forEach((e, i) => {
    if (e.y == null) return;
    const k = yi.get(e.y) - N;
    tryAdd([[i, N + k, 1]].concat(k > 0 ? [[N + k - 1, i, 0]] : []), 'year:' + e.t);
  });
  // 3. worldlines pull undated lanes into place; contradictions are time travel
  const wl = new Map();
  for (const p of d.p) if (p.po != null && ix.has(p.e)) (wl.get(p.v) || wl.set(p.v, []).get(p.v)).push(p);
  const hops = [];
  for (const [v, ps] of wl) {
    ps.sort((a, b) => a.po - b.po);
    for (let k = 1; k < ps.length; k++) {
      const a = ix.get(ps[k - 1].e), b = ix.get(ps[k].e);
      if (a === b) continue;
      hops.push({ v, a, b, back: !tryAdd([[a, b, 1]], 'hop') });
    }
  }
  // 4. canon events: instances share a column when they can
  const canon = new Map();
  d.e.forEach((e, i) => { if (e.c) (canon.get(e.c) || canon.set(e.c, []).get(e.c)).push(i); });
  const aligned = new Set();
  for (const [c, is] of canon) {
    const pairs = [];
    for (let k = 1; k < is.length; k++) pairs.push([is[0], is[k], 0], [is[k], is[0], 0]);
    if (is.length > 1 && tryAdd(pairs, 'canon:' + c)) aligned.add(c);
  }
  const x = solve(edges);
  const cols = [...new Set(Array.from(x.slice(0, N)))].sort((a, b) => a - b);
  const colOf = new Map(cols.map((v, i) => [v, i]));
  return { col: d.e.map((_, i) => colOf.get(x[i])), ncol: cols.length, hops, canon, aligned, dropped };
}
