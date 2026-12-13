# Multiverse schema: design notes

A schema for fiction with time travel, branching timelines and recurring characters, built in Hygraph and stress-tested on the Marvel multiverse. The schema is the medium; the data is the test harness.

The framing is the TVA's: a database of timelines that keeps branches, variants and canon events straight. Marvel is the demo dataset. Nothing in the model is Marvel-specific, so the same engine could hold Doctor Who, Star Trek, Gravity Falls or Joseph Campbell's monomyth across Disney films.

As of December 2026: 18 models (Hygraph's plan caps at 20), 21 universes including the real world (Earth-1218), about 105 variants, about 97 events, 6 people, and Disney's 15-title *Countdown to Avengers: Doomsday* watchlist.

## The model at a glance

Participation and Span are the hubs: almost every question about who, when or in what state goes through one of them.

```mermaid
flowchart TB
  Character -->|variants| Variant
  Person -.->|wraps| Character
  Universe -->|contains| Variant
  Universe -->|contains| Event
  Variant -->|branchedFrom| Variant
  CanonEvent -->|instances| Event
  Variant --> Participation
  Event --> Participation
  Participation --> Beat
  Variant --> Span
  Span -->|from / to| Event
  Span -->|JOURNEY| Beat
  Media -->|depicts| Event
  Event -->|productionOf| Media
  Watchlist --> Media
  classDef hub fill:#E8B04B,stroke:#231C14,color:#231C14
  class Participation,Span hub
```

Read it top to bottom: identities become instances, instances meet at events, and spans carry state between events.

## Crack log

Every model past the first draft exists because a specific piece of data broke the previous version. Each row is the trigger and the decision it forced, in the order they happened.

| # | Trigger (the data that broke it) | Decision |
|---|---|---|
| 1 | Loki fights Sylvie: two Lokis in one fight | Split **Character** (identity) from **Variant** (instance in a universe); composite slug `character/universe/variant` as the unique key |
| 2 | Hygraph refuses a symmetric self-relation (siblings, romance) | Reify the edge: **Relationship** with an n-ary `characters` list; directed edges become **Parentage** with a kind |
| 3 | Loki 2012 has no parents or brother | **Branch inheritance**: `branchedFrom` + `branchEvent`; a variant inherits its parent's history before the branch |
| 4 | Mjolnir destroyed in 2017, wielded in 2023 | Objects get variants too: **Macguffin** / **MacguffinVariant**, branched at the time heist |
| 5 | Loki's 2077 Lamentis sorts after his outside-time events | Two clocks: `ordinal` per universe, `personalOrdinal` per participation (each variant's worldline) |
| 6 | Dates don't exist for myths, the Void, Sylvie's branch | `datePrecision` required, `storyDate` optional: events need an order, not a date |
| 7 | Uncle Ben, May, Gwen: the same death in every universe | **CanonEvent**: an event identity with per-universe instances |
| 8 | Peter dies in Gwen's universe; Gwen dies in Peter's | `canonRole` on participation: the part each variant plays ("the Spider", "the loved one") |
| 9 | Miles and Spider-Ham are Spider-Man but not Peter Parker | Mantles: an Organization of kind MANTLE, held through membership spans |
| 10 | Six interval models and a 20-model cap | One generic **Span** with a `kind` and sparse fields; five models collapsed into one |
| 11 | Vision (JARVIS's mind, Ultron's body); Dead Strange (one Strange driving another's corpse) | INHABITS span: `variant` is the mind, `host` is the body |
| 12 | Defender Strange acts after his death; the Snap is undone | DEAD as an interval span, not a terminal event |
| 13 | "Who's dead at Sokovia" returns Natasha, who died on the 2014 time heist | Spans can bound on a **Participation**; `effectiveOrdinal` says where a time traveler's act lands at home |
| 14 | Deadpool & Wolverine calls the MCU Earth-616 | `aliases` on Universe; designations are per source |
| 15 | Steve's arc contains Civil War's arc | JOURNEY spans that nest + **Beat**: a participation read from inside one journey (Vogler stage, archetype) |
| 16 | Stan Lee is a real person, a 616 comic character and an MCU cameo | **Earth-1218** (the real world) as a Universe; **Person** as a thin wrapper around a Character; credits are Participations in PRODUCTION events; actors link to roles with PORTRAYS relationships |
| 17 | Waldron → Loki returns no in-universe events | Events attach to episodes, productions attach to the series. Traversals walk `Media.children` (done in `src/lib/data.ts` as `eventsIn`) |

## Patterns that emerged

Four patterns did most of the work. Each showed up at least three times before it was named.

- **Identity and instance.** Character/Variant, Macguffin/MacguffinVariant, CanonEvent/Event. Anything that recurs across universes splits into an abstract identity and concrete instances, and instances can branch from each other.
- **Reify the edge.** Relationship, Parentage, Participation, Beat. Whenever a connection needs its own properties (a role, a side, a time, a stage), it becomes a model.
- **Time as intervals between events.** Alignment, membership, possession, powers, forms, death and journeys are all "variant has X from event A to event B". Events carry order; dates are optional.
- **Kind plus sparse fields.** Span, Media and Organization use one model with a `kind` enum instead of one model per type. This is partly a response to the 20-model cap, and it keeps queries uniform.

The framing that ties them together: perspective lives on edges. A stage, an archetype, a canon role and a personal ordinal are all true only relative to one variant, so none of them sit on Event.

The real world fits the same patterns. Earth-1218 is one more universe, a person is a character whose prime variant lives there, and a writing credit has the same shape as a fight.

## Queries the model answers today

Each of these ran against the live Hygraph project and returned the right answer.

| Question | How the model answers it |
|---|---|
| Who fought at the Statue of Liberty, and from which universes? | One Event in Earth-199999; Participations from three Peter Parker variants in 199999, 96283 and 120703 |
| What is Loki 2012's history before he branched? | His variant's `branchedFrom` (Loki prime), filtered to events before `branchEvent`: Odin's adoption, Thor as brother, the Battle of New York |
| In what order did Loki 2012 live his life? | His Participations sorted by `personalOrdinal`, across four universes |
| Who's dead at the Battle of Earth? | DEAD spans covering ordinal 60: Vision, Loki, the Ancient One, Thanos (prime), Natasha, Gamora, Howard Stark |
| Who's dead at Sokovia? | Only Howard Stark; Natasha's death is bound to her time-heist participation, so it lands in 2023 |
| Who has held the Captain America mantle? | MEMBERSHIP spans on the mantle: Steve, Sam, John Walker, Sam again |
| In each universe, who is the Spider and who is the loved one? | A CanonEvent's instances, cast by `canonRole`; the roles swap between Earth-65 and Earth-120703 |
| Where does Loki's series arc sit on the Writer's Journey? | Beats on his JOURNEY span; Return with the Elixir is still empty |
| What's on Disney's Doomsday watchlist, and what happens in each title? | The Watchlist's ordered items and each Media's events |
| Where does Stan Lee write a comic his own variant appears in? | Credit → production event → Media → depicted event → a participation by another variant of the same Character. The site finds two such loops (FF #10, GotG Vol. 2) |

## Open questions and next cracks

- [ ] **Unknown vs. empty.** A missing `fromEvent` reads as "always", and missing origin universes (Doom, Gambit) read as nothing. Add a precision flag on span bounds, like `datePrecision` on Event.
- [ ] **Anchor beings over time.** `Universe.anchor` is a static field, but Earth-10005's anchor changed. Make it a span kind.
- [ ] **Scene model.** `Event.sources` can't say where in a film something happens. A Scene (media, start and end timecode, events, variants present) would be model 19.
- [x] **Stage order.** Hygraph sorts enums alphabetically. Solved for now in the UI: the Vogler order is a constant in `src/pages/journey/[id].astro`. A `stageNumber` on Beat would move it into the data.
- [ ] **Media polymorphism.** One Media model with `kind`, the `parent` tree and an optional `meta` JSON for comic issues, episode codes and cuts.
- [ ] **Recursive branches.** GraphQL can't walk a variant-of-a-variant chain; that belongs in a resolver (or the static build, which already joins in memory).
- [ ] **Effective bounds.** "Dead at T" checks a participation path and an event path. A computed effective-from/effective-to on Span would hide that.
- [ ] **The Encore Loki.** Which Loki knocks on Steve and Peggy's door, and when in his life? Waits on *Avengers: Doomsday* (Dec 18, 2026).
- [ ] **Doom.** Whether Doom connects to Tony Stark is unconfirmed; no link until a film says so.
- [ ] **Person IDs.** Wikidata and IMDb IDs are blank on purpose; fill them from a lookup, not from memory.
- [ ] **A person who plays himself.** Stan Lee's MCU variant is both a role and the man. A PORTRAYS edge from his 1218 variant to his 199999 variant would say so.

## Content pipeline and staying above board

The published layer is facts only: events, participations, spans and beats, written in my own words. No images, logos, dialogue or copied wiki text. Raw media and transcripts never leave my machines.

1. **Sources.** Published screenplays (studios release some for awards consideration), knowledge-drafted events reviewed by hand, and watch-along tags from the Doomsday watchlist nights. No stream capture: Disney+ is DRM-protected.
2. **Perception (Jetson Orin Nano, owned discs only).** Subtitle OCR or Whisper, scene detection, face embeddings clustered per film and labeled once.
3. **Proposal (M5).** An LLM reads one scene window at a time (dialogue plus who's present) and proposes events, participations and beats.
4. **Review.** Every proposal goes through a review queue before it reaches the canon store.
5. **Publish.** Approved facts go to Hygraph, which serves the API; marvel.directory and tva.directory are sample UIs on top.

Naming: keep "Marvel" out of the project's own brand. The engine is generic, and Marvel is one dataset.
