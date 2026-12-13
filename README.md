# tva-directory

A directory of the multiverse, kept the way the Time Variance Authority would keep it: identities and their variants, universes and their branches, and two clocks (the universe's and the traveler's).

The schema is the project. It lives in Hygraph and was stress-tested against the Marvel multiverse until it stopped breaking; [docs/design-notes.md](docs/design-notes.md) logs every crack and the decision it forced. This repo is the static site on top of it.

## Run it

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # static HTML in dist/
```

The build reads only `data/snapshot.json`, so it needs no credentials. To refresh the data from Hygraph, see [docs/data.md](docs/data.md):

```sh
cp .env.example .env
npm run export
```

## Pages

| Route | What it shows |
|---|---|
| `/` | Characters, crossovers, and what's on file |
| `/variant/[character]/[universe]/[variant]` | Variant file: intake, other variants, relationships, worldline on the variant's own clock, alignment and spans |
| `/event/[id]` | Case file: participants and the universes they came from, what's dead at this moment, before and after. For production events in Earth-1218, the credits and what the production depicts |
| `/person/[slug]` | A real person: credits, variants across universes, and any loops back into the fiction |
| `/journey/[id]` | A JOURNEY span on Vogler's 12 stages, with other characters' archetypes at each beat |
| `/universes` | The multiverse as nested containers: branches sit inside the universe they came from |
| `/watchlist` | Disney's Countdown to Avengers: Doomsday, with checkboxes saved in your browser |

## Layout

```
data/snapshot.json     the dataset (seed slice until you run the export)
scripts/export.mjs     Hygraph → snapshot
scripts/queries.mjs    field lists per collection
src/lib/data.ts        types, joins, traversals (eventsIn, neighbours, deadAt)
src/pages/             one file per page type
docs/                  design notes and data format
```

Fan project. Not affiliated with Marvel or Disney. The data is facts written in our own words: no images, dialogue or copied text.
