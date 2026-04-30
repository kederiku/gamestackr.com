/** Durées de fraîcheur TanStack Query, unifiées entre client et root QueryClient. */

export const STALE_TIMES = {
  /** User info (`/api/me/`) — change rarement mais pas indéfini. */
  user: 30_000, // 30s
  /** Catalog (games, genres, franchises, playlists, creators) — données quasi-statiques. */
  catalog: 5 * 60 * 1000, // 5 min
} as const;
