#!/usr/bin/env node
// Pulls every collection from Hygraph into data/snapshot.json.
// The site builds only from that file, so the build is deterministic
// and the snapshot doubles as a backup of the dataset.
//
//   HYGRAPH_ENDPOINT=https://us-west-2.cdn.hygraph.com/content/<project>/master \
//   HYGRAPH_TOKEN=<read-only PAT, optional if public API is on> \
//   npm run export
//
// Refuses to write if a collection that has rows in the current snapshot
// comes back empty (usually unpublished entries or missing permissions).
// If that is intended: npm run export -- --allow-empty

import { readFile, writeFile } from 'node:fs/promises';
import { collections, rootField } from './queries.mjs';

const endpoint = process.env.HYGRAPH_ENDPOINT;
const token = process.env.HYGRAPH_TOKEN;
const PAGE = 100;
const snapshotFile = new URL('../data/snapshot.json', import.meta.url);
const allowEmpty = process.argv.includes('--allow-empty');

if (!endpoint) {
  console.error('Set HYGRAPH_ENDPOINT (see .env.example).');
  process.exit(1);
}

async function gql(query) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query }),
  });
  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 1500));
    return gql(query);
  }
  const body = await res.json();
  if (body.errors) throw new Error(JSON.stringify(body.errors, null, 2));
  return body.data;
}

// {id} -> id, [{id}] -> [id], drop nulls so the file stays small.
// Union members that ask for __typename keep it: {type, id}.
function flatten(entry) {
  const out = {};
  for (const [k, v] of Object.entries(entry)) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v)) {
      out[k] = v
        .map((x) => (x && typeof x === 'object' && 'id' in x ? (x.__typename ? { type: x.__typename, id: x.id } : x.id) : x))
        .filter((x) => x != null);
    } else if (typeof v === 'object' && 'id' in v) {
      out[k] = v.id;
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function fetchAll(key, fields) {
  const field = rootField[key] ?? key;
  const rows = [];
  for (let skip = 0; ; skip += PAGE) {
    const data = await gql(`{ ${field}(first: ${PAGE}, skip: ${skip}, orderBy: createdAt_ASC) { ${fields} } }`);
    const page = data[field];
    rows.push(...page.map(flatten));
    if (page.length < PAGE) break;
  }
  return rows;
}

async function readPrevious() {
  try {
    return JSON.parse(await readFile(snapshotFile, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return {};
    throw err;
  }
}

const snapshot = {
  meta: {
    exportedAt: new Date().toISOString(),
    source: endpoint.replace(/^https?:\/\//, ''),
  },
};

for (const [key, fields] of Object.entries(collections)) {
  snapshot[key] = await fetchAll(key, fields);
  console.log(`${key.padEnd(16)} ${snapshot[key].length}`);
}

if (!allowEmpty) {
  const previous = await readPrevious();
  const emptied = Object.keys(collections).filter((key) => previous[key]?.length && !snapshot[key].length);
  if (emptied.length) {
    console.error('\nNot writing data/snapshot.json. These collections had rows and are now empty:');
    for (const key of emptied) console.error(`  ${key} (was ${previous[key].length})`);
    console.error('Check that the entries are published and readable in Hygraph.');
    console.error('If this is intended, run: npm run export -- --allow-empty');
    process.exit(1);
  }
}

await writeFile(snapshotFile, JSON.stringify(snapshot, null, 2) + '\n');
console.log('wrote data/snapshot.json');
