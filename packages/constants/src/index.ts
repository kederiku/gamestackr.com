/**
 * Durées de fraîcheur React Query partagées.
 * - `user` : court (30s) car les permissions/auth peuvent changer.
 * - `catalog` : long (5 min) car le catalogue change rarement.
 */
export const STALE_TIMES = {
  user: 30_000,
  catalog: 5 * 60 * 1000,
} as const;

/** Taille de page par défaut côté API (DRF). */
export const PAGE_SIZE = 20;

/** Nombre max d'items affichés par row Carousel sur Home. */
export const MAX_PER_ROW = 10;

/** Délai (ms) du debounce sur la SearchBar pour éviter de spammer l'API. */
export const SEARCH_DEBOUNCE_MS = 500;
