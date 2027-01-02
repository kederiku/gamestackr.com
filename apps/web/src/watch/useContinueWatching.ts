import {
  type ContinueWatchingApi,
  type ContinueWatchingEntry,
  dedupeByPlaylist,
  remoteToContinueEntry,
  sanitizeLocalWatch,
  useContinueWatchingList,
  useLocalWatchList,
} from "@gamestackr/api-client";
import { useMemo } from "react";
import { isUnauthorized } from "@/api/client";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { notify } from "@/lib/toast";
import { createPersistedList } from "@/lib/usePersistedList";

export type { ContinueWatchingEntry } from "@gamestackr/api-client";

/** Le lecteur et les indicateurs ont besoin des épisodes terminés, alors
 * que la section de reprise ne montre que ceux en cours. */
export const useStoredWatchSessions = createPersistedList(
  STORAGE_KEYS.continueWatching,
  sanitizeLocalWatch,
);

export function useLocalContinueWatching(): ContinueWatchingApi {
  const [items, setItems] = useStoredWatchSessions();
  return useLocalWatchList(items, setItems, false);
}

export function useWatchSource() {
  const session = api.useMe();
  if (isUnauthorized(session.error)) return "guest";
  if (session.data) return "account";
  return session.isFetching ? "loading" : "unavailable";
}

export function useContinueWatching() {
  const source = useWatchSource();
  const local = useLocalContinueWatching();
  const history = useContinueWatchingList(api, source === "account", local);
  return { source, history };
}

/** Sur l’accueil, la reprise doit pouvoir relancer la lecture de la liste et
 * attendre la confirmation d’une remise à zéro avant d’ouvrir le lecteur. */
export function useContinueWatchingRow() {
  const source = useWatchSource();
  const guest = source === "guest";
  const connected = source === "account";
  const local = useLocalContinueWatching();
  const remote = api.useWatchSessionsContinue({ enabled: connected });
  const reset = api.useResetWatchSession();
  const remove = api.useDeleteWatchSession();

  const items = useMemo(() => {
    if (guest) return dedupeByPlaylist(local.items);
    return connected ? (remote.data?.map(remoteToContinueEntry) ?? []) : [];
  }, [guest, local.items, connected, remote.data]);

  function onRemove(entry: ContinueWatchingEntry) {
    if (guest) return local.remove(entry.youtubeId);
    if (entry.serverId == null) return;
    // Le retrait optimiste peut démonter la carte pendant la requête.
    void remove.mutateAsync(entry.serverId).catch(() => {
      notify.error("Impossible de retirer cette vidéo de la liste. Réessaie.");
    });
  }

  function onReset(entry: ContinueWatchingEntry, play: () => void) {
    if (guest) {
      local.reset(entry.youtubeId);
      play();
    } else if (entry.serverId != null) {
      reset.mutate(entry.serverId, {
        onSuccess: play,
        onError: () => notify.error("Impossible de remettre ta progression à zéro. Réessaie."),
      });
    }
  }

  return {
    items,
    isLoading: connected && remote.isLoading,
    failed: connected && (remote.isError || remote.isPaused),
    retry: remote.refetch,
    onRemove,
    onReset,
    resetting: reset.isPending ? reset.variables : undefined,
  };
}
