#!/usr/bin/env node
// Compares the working snapshot with the committed one, ignoring export metadata.
// Prints a one-line commit message and exits 0 when content changed; exits 1 when not.
//   node scripts/snapshot-diff.mjs <old.json> <new.json>
import { readFileSync } from 'node:fs';

const [oldFile, newFile] = process.argv.slice(2);
const load = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return {}; } };
const before = load(oldFile), after = load(newFile);

const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => k !== 'meta');
const parts = [];
let changed = false;
for (const k of keys) {
  const a = before[k] ?? [], b = after[k] ?? [];
  const ids = (rows) => new Map(rows.map((r) => [r.id, JSON.stringify(r)]));
  const A = ids(a), B = ids(b);
  let added = 0, removed = 0, edited = 0;
  for (const [id, row] of B) if (!A.has(id)) added++; else if (A.get(id) !== row) edited++;
  for (const id of A.keys()) if (!B.has(id)) removed++;
  if (added || removed || edited) {
    changed = true;
    const bits = [added && `+${added}`, removed && `-${removed}`, edited && `~${edited}`].filter(Boolean).join(' ');
    parts.push(`${k} ${bits}`);
  }
}
if (!changed) process.exit(1);
console.log(`Snapshot: ${parts.join(', ')}`);
