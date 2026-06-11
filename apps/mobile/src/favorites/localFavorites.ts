import { type FavoriteEntry, isValidFavoriteEntry } from "@gamestackr/api-client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createPersistedListStore } from "@/lib/persistedListStore";

/**
 * Store AsyncStorage des favoris ANONYMES — équivalent mobile du path
 * localStorage de `apps/web/src/lib/useFavorites.ts` (useLocalFavorites).
 *
 * WHY : un visiteur anonyme doit pouvoir sauvegarder des jeux / Let's Play
 *   sans compte (parité web). Les briques métier pures (`FavoriteEntry`,
 *   `isValidFavoriteEntry`, `favoriteKey`, cap) viennent de
 *   `@gamestackr/api-client` (favorites/favoritesLocal) — conçues pour être
 *   partagées web ↔ mobile. Le scaffolding de persistance vient de
 *   `createPersistedListStore` (même socle que `useRecentlyViewed`).
 * FORMAT : tableau JSON nu de `FavoriteEntry`, identique au format
 *   localStorage web — la logique de migration au login lit la même shape.
 */

// Clé alignée sur la clé localStorage web (`STORAGE_KEYS.favorites`) —
// namespace AsyncStorage propre à l'app, pas de collision possible.
export const FAVORITES_STORAGE_KEY = "gamestackr.favorites";

/** Validation métier des entrées parsées. `serverId` est forcé à `null` :
 *  une entrée locale n'a jamais de pk backend. Module-level (stabilité
 *  requise par `createPersistedListStore`). Mêmes règles que le web. */
function sanitize(parsed: unknown[]): FavoriteEntry[] {
  return parsed.filter(isValidFavoriteEntry).map((e) => ({ ...e, serverId: null }));
}

/** Store module-level : exporté pour les tests (reset d'état) et la purge
 *  post-migration. Passer par `useLocalFavorites` en usage normal. */
export const useLocalFavoritesStore = createPersistedListStore<FavoriteEntry>(
  FAVORITES_STORAGE_KEY,
  sanitize,
);

/** Purge mémoire + storage — appelée après une migration réussie vers le
 *  compte (le backend devient la source de vérité). Le web ne purge que le
 *  storage (son hook relit à la demande) ; ici le store Zustand garde l'état
 *  en mémoire, donc on vide les deux pour éviter une double-source. */
export function clearLocalFavorites(): void {
  useLocalFavoritesStore.setState({ items: [] });
  AsyncStorage.removeItem(FAVORITES_STORAGE_KEY).catch(() => undefined);
}
