# Data: the snapshot

The site never talks to Hygraph at build time. It reads one file, `data/snapshot.json`, which `npm run export` writes from the live project. Two reasons:

- **Deterministic builds.** The same snapshot always produces the same site, so builds work offline and in CI without credentials.
- **Backup.** The snapshot is the whole dataset in plain JSON, versioned in git. If the Hygraph project is ever lost, the facts aren't.

## Shape

One array per model, keyed by Hygraph's plural name. Relations are stored as ids (or arrays of ids), and null fields are dropped.

```jsonc
{
  "meta": { "exportedAt": "…", "source": "…" },
  "universes":      [{ "id", "name", "designation", "kind", "aliases", "branchedFrom?", "anchor?" }],
  "characters":     [{ "id", "name", "slug", "person?" }],
  "people":         [{ "id", "name", "born?", "died?", "wikidataId?", "imdbId?", "character" }],
  "variants":       [{ "id", "name", "slug", "character", "universe", "branchedFrom?", "branchEvent?" }],
  "events":         [{ "id", "title", "type", "ordinal?", "datePrecision", "universe", "sources": [] }],
  "participations": [{ "id", "event", "variant", "personalOrdinal?", "effectiveOrdinal?", "canonRole?" }],
  "spans":          [{ "id", "kind", "variant", "fromEvent?", "toEvent?", "fromParticipation?", "toParticipation?", "…sparse" }],
  "beats":          [{ "id", "journeyStage", "archetype", "journey", "participation" }],
  "relationships":  [{ "id", "type", "characters": [] }],
  "medias":         [{ "id", "title", "kind", "parent?", "madeIn?" }],
  "watchlists":     [{ "id", "name", "items": [] }],
  "organizations":  [{ "id", "name", "kind" }]
}
```

The field lists live in `scripts/queries.mjs`; `src/lib/data.ts` has the matching TypeScript types and the joins.

## Partial snapshots

The committed snapshot is a seed slice: Loki, the Statue of Liberty battle and the Person layer. Some ids point at records outside the slice (Thor, Odin, the Tesseract). The data layer treats a dangling id as "off file" rather than an error, so a partial export always builds.

## Refreshing

```sh
cp .env.example .env      # set HYGRAPH_TOKEN if the public API is off
npm run export            # rewrites data/snapshot.json
npm run build
```

To create a token: Hygraph → Project settings → Access → Permanent Auth Tokens, with read access to the Published stage of `master`.
