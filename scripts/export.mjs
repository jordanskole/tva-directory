#!/usr/bin/env node
// Pulls every collection from Hygraph into data/snapshot.json.
// The site builds only from that file, so the build is deterministic
// and the snapshot doubles as a backup of the dataset.
//
//   HYGRAPH_ENDPOINT=https://us-west-2.cdn.hygraph.com/content/<project>/master \
//   HYGRAPH_TOKEN=<read-only PAT, optional if public API is on> \
//   npm run export

import { writeFile } from 'node:fs/promises';
import { collections, rootField } from './queries.mjs';

const endpoint = process.env.HYGRAPH_ENDPOINT;
const token = process.env.HYGRAPH_TOKEN;
const PAGE = 100;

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
function flatten(entry) {
  const out = {};
  for (const [k, v] of Object.entries(entry)) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v)) {
      out[k] = v.map((x) => (x && typeof x === 'object' && 'id' in x ? x.id : x)).filter((x) => x != null);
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

await writeFile(new URL('../data/snapshot.json', import.meta.url), JSON.stringify(snapshot, null, 2) + '\n');
console.log('wrote data/snapshot.json');
