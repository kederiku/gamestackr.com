/**
 * Source de vérité UNIQUE des query keys React Query — partagée par les hooks
 * (`packages/api-client/src/hooks/*`) ET les loaders SSR
 * (`apps/web/src/lib/routeData.ts`).
 *
 * WHY : les loaders reconstruisaient les clés À LA MAIN, en miroir des hooks
 *   (ex. `["games", "detail", slug]`). Toute divergence cassait SILENCIEUSEMENT
 *   l'hydratation SSR (le `prefetch` écrivait une clé que le `useQuery` ne lisait
 *   pas → double fetch + flash, invisible hors Web Vitals). En passant par cette
 *   factory, hook et loader lisent la même clé PAR CONSTRUCTION ; un test de
 *   contrat verrouille l'alignement (`queryKeys.test.ts`).
 * CONVENTION :
 *   - chaque entrée renvoie un tuple `as const` (typage littéral, comparable).
 *   - les clés "racine" (`all()`) servent à l'invalidation/annulation PAR PRÉFIXE
 *     (React Query matche par préfixe) — ex. `queryKeys.favorites.all()` invalide
 *     toutes les sous-clés `["favorites", ...]`.
 * Ajouter une query ⇒ ajouter sa clé ICI (et nulle part ailleurs).
 */
export const queryKeys = {
  /** Utilisateur courant (`GET /v1/me/`). */
  me: () => ["me"] as const,

  // Jeux (catalogs). `all()` = préfixe d'invalidation de tout le domaine. Les
  // params sont `| undefined` car les hooks gardent la clé même query désactivée
  // (`enabled: id !== undefined`) — la clé porte alors `undefined`, à l'identique.
  games: {
    all: () => ["games"] as const,
    recent: () => ["games", "recent"] as const,
    yearRange: () => ["games", "year-range"] as const,
    detail: (slug: string | undefined) => ["games", "detail", slug] as const,
    infinite: (queryString: string) => ["games", "infinite", queryString] as const,
    byGenre: (id: number | undefined) => ["games", "by-genre", id] as const,
    byFranchise: (id: number | undefined) => ["games", "by-franchise", id] as const,
    byTag: (id: number | undefined) => ["games", "by-tag", id] as const,
    byCompany: (id: number | undefined) => ["games", "by-company", id] as const,
    byPlatform: (id: number | undefined) => ["games", "by-platform", id] as const,
    byAgeRating: (id: number | undefined) => ["games", "by-age-rating", id] as const,
  },

  /** Studios / éditeurs. */
  companies: {
    all: () => ["companies", "all"] as const,
    withGames: () => ["companies", "with-games"] as const,
    detail: (slug: string | undefined) => ["companies", "detail", slug] as const,
    developedGames: (
      slug: string | undefined,
      decade: number | undefined,
      ordering: string | undefined,
      q: string | undefined,
    ) => ["companies", "developed-games", slug, decade, ordering, q] as const,
    publishedGames: (
      slug: string | undefined,
      decade: number | undefined,
      ordering: string | undefined,
      q: string | undefined,
    ) => ["companies", "published-games", slug, decade, ordering, q] as const,
    gamesDecades: (slug: string | undefined) => ["companies", "games-decades", slug] as const,
  },

  /** Créateurs (streaming). */
  creators: {
    detail: (slug: string | undefined) => ["creators", "detail", slug] as const,
    games: (slug: string | undefined) => ["creators", "games", slug] as const,
    eligible: (minPlaylists: number) => ["creators", "eligible", minPlaylists] as const,
    rowPlaylists: (slug: string | undefined) => ["creators", "row-playlists", slug] as const,
  },

  /** Playlists (streaming). */
  playlists: {
    byGame: (gameId: number | undefined) => ["playlists", "by-game", gameId] as const,
    byCreator: (creatorId: number | undefined) => ["playlists", "by-creator", creatorId] as const,
    byCreatorInfinite: (
      creatorId: number | undefined,
      ordering: string | undefined,
      gameId: number | null | undefined,
    ) => ["playlists", "by-creator", "infinite", creatorId, ordering, gameId] as const,
    trending: (timeframe: string) => ["playlists", "trending", timeframe] as const,
    detail: (id: number | undefined) => ["playlists", "detail", id] as const,
  },

  /** Recherche globale (modal) — 4 endpoints en parallèle. Préfixe
   *  `global-search` (≠ des domaines catalogue) : cache distinct par query
   *  tapée, invalidable d'un bloc via `all()`. */
  search: {
    all: () => ["global-search"] as const,
    games: (q: string) => ["global-search", "games", q] as const,
    companies: (q: string) => ["global-search", "companies", q] as const,
    creators: (q: string) => ["global-search", "creators", q] as const,
    franchises: (q: string) => ["global-search", "franchises", q] as const,
  },

  /** Document légal par clé (`confidentialite`, `cgu`, …). */
  legal: (key: string) => ["legal", key] as const,

  /** Feedback public (contact + signalements). Le token anti-spam n'est
   *  jamais conservé en cache (`gcTime: 0` côté hook) : clé unique. */
  feedback: {
    formToken: () => ["feedback", "form-token"] as const,
  },

  // Taxonomies — `all()` = liste index, `detail(slug)` = page hub.
  genres: {
    all: () => ["genres", "all"] as const,
    detail: (slug: string | undefined) => ["genres", "detail", slug] as const,
  },
  franchises: {
    all: () => ["franchises", "all"] as const,
    detail: (slug: string | undefined) => ["franchises", "detail", slug] as const,
  },
  tags: {
    all: () => ["tags", "all"] as const,
    detail: (slug: string | undefined) => ["tags", "detail", slug] as const,
  },
  platforms: {
    all: () => ["platforms", "all"] as const,
    detail: (slug: string | undefined) => ["platforms", "detail", slug] as const,
  },
  ageRatings: {
    all: () => ["age-ratings", "all"] as const,
    detail: (slug: string | undefined) => ["age-ratings", "detail", slug] as const,
  },
  countries: {
    all: () => ["countries", "all"] as const,
  },

  /** Favoris (user). `all()` = préfixe d'invalidation. */
  favorites: {
    all: () => ["favorites"] as const,
    list: () => ["favorites", "list"] as const,
  },

  /** Sessions de visionnage (user). `all()` / `historyAll()` = préfixes. */
  watchSessions: {
    all: () => ["watch-sessions"] as const,
    continue: () => ["watch-sessions", "continue"] as const,
    historyAll: () => ["watch-sessions", "history"] as const,
    history: (completed: boolean | "all") => ["watch-sessions", "history", completed] as const,
    byPlaylist: (playlistId: number | undefined) =>
      ["watch-sessions", "by-playlist", playlistId] as const,
  },
} as const;
