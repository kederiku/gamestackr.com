import {
  type ContinueWatchingApi,
  sanitizeLocalWatch,
  useContinueWatchingList,
  useLocalWatchList,
} from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { usePersistedList } from "@/lib/usePersistedList";

export type { ContinueWatchingEntry } from "@gamestackr/api-client";

/** Le lecteur et les indicateurs ont besoin des épisodes terminés, alors
 * que la section de reprise ne montre que ceux en cours. */
export function useStoredWatchSessions() {
  return usePersistedList(STORAGE_KEYS.continueWatching, sanitizeLocalWatch);
}

export function useLocalContinueWatching(): ContinueWatchingApi {
  const [items, setItems] = useStoredWatchSessions();
  return useLocalWatchList(items, setItems, false);
}

export function useContinueWatching(): ContinueWatchingApi {
  const connected = !!api.useMe().data;
  const local = useLocalContinueWatching();
  return useContinueWatchingList(api, connected, local);
}
