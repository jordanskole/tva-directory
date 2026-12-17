// One flat query per collection. Relations come back as ids only;
// src/lib/data.ts joins them in memory. Keep these in sync with
// the snapshot shape documented in docs/data.md.

export const collections = {
  universes: `id name designation kind aliases description branchedFrom { id } anchor { id }`,
  characters: `id name slug description person { id }`,
  people: `id name born died wikidataId imdbId character { id }`,
  variants: `id name slug heroName firstName lastName species pronouns sex type
    character { id } universe { id } branchedFrom { id } branchEvent { id }`,
  events: `id slug title type ordinal storyDate datePrecision description
    universe { id } realm { id } sources(first: 50) { id } canonEvent { id }`,
  participations: `id label canonRole side form personalOrdinal effectiveOrdinal
    event { id } variant { id }`,
  spans: `id kind label note role level form alignment
    variant { id } host { id } organization { id } power { id } macguffin { id }
    fromEvent { id } toEvent { id } fromParticipation { id } toParticipation { id }`,
  beats: `id label journeyStage archetype journey { id } participation { id }`,
  relationships: `id type label note characters(first: 50) { id } startEvent { id } endEvent { id }`,
  medias: `id title kind releaseYear releaseDate parent { id } madeIn { id }`,
  watchlists: `id name source description items(first: 100) { ... on Media { id } }`,
  organizations: `id name kind`,
  parentages: `id label kind parent { id } child { id } startEvent { id }`,
  realms: `id name description realmType parent { id }`,
  canonEvents: `id name slug description`,
  powers: `id name description`,
  macguffins: `id name slug kind description madeOf { id } contains { id }`,
  citations: `id title url publisher license accessedAt revision
    supports(first: 100) { __typename ... on Universe { id } ... on Character { id } ... on Variant { id } ... on Person { id } ... on Realm { id } ... on Event { id } ... on CanonEvent { id } ... on Organization { id } ... on Macguffin { id } ... on MacguffinVariant { id } ... on Power { id } }`,
  macguffinVariants: `id name slug description macguffin { id } universe { id }
    createdAtEvent { id } destroyedAtEvent { id } branchedFrom { id } branchEvent { id }`,
};

// Hygraph's generated plural names, where they differ from the key.
export const rootField = {
  people: 'people',
  medias: 'medias',
};
