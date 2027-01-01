import { type ContinueWatchingEntry, sanitizeLocalWatch } from "@gamestackr/api-client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createPersistedListStore } from "@/lib/persistedListStore";

export { CONTINUE_WATCHING_MAX_ENTRIES, CONTINUE_WATCHING_TTL_MS } from "@gamestackr/api-client";

export const CONTINUE_WATCHING_STORAGE_KEY = "gamestackr.continue-watching";

export const useLocalContinueWatchingStore = createPersistedListStore<ContinueWatchingEntry>(
  CONTINUE_WATCHING_STORAGE_KEY,
  sanitizeLocalWatch,
);

/** Purge mémoire + storage — appelée après une migration réussie vers le
 *  compte (le backend devient la source de vérité). Même raison que
 *  `clearLocalFavorites` : le store Zustand garde l'état en mémoire, on vide
 *  les deux pour éviter une double-source. */
export function clearLocalContinueWatching(): void {
  useLocalContinueWatchingStore.setState({ items: [] });
  AsyncStorage.removeItem(CONTINUE_WATCHING_STORAGE_KEY).catch(() => undefined);
}
