import { useCallback, useMemo } from "react";
import type { createWatchSessionHooks } from "../hooks/watchSessions";
import { changeProgress, recordEpisode, type WatchInput } from "./localWatch";
import {
  type ContinueWatchingEntry,
  dedupeByPlaylist,
  remoteToContinueEntry,
} from "./watchTracking";

export interface ContinueWatchingApi {
  items: ContinueWatchingEntry[];
  isLoading: boolean;
  add(entry: WatchInput): void;
  remove(youtubeId: string): void;
  /** La base utilise la clé numérique, le stockage anonyme l'identifiant YouTube. */
  updateProgress(videoId: number, youtubeId: string, progressSeconds: number): void;
  reset(youtubeId: string): void;
  clear(): void;
}

export function useLocalWatchList(
  items: ContinueWatchingEntry[],
  setItems: (update: (current: ContinueWatchingEntry[]) => ContinueWatchingEntry[]) => void,
  isLoading: boolean,
): ContinueWatchingApi {
  const add = useCallback(
    (entry: WatchInput) => {
      if (!entry.youtubeId || !entry.playlistId) return;
      const watchedAt = new Date().toISOString();
      setItems((current) => recordEpisode(current, entry, watchedAt));
    },
    [setItems],
  );

  const remove = useCallback(
    (youtubeId: string) => {
      setItems((current) => current.filter((it) => it.youtubeId !== youtubeId));
    },
    [setItems],
  );

  const updateProgress = useCallback(
    (_videoId: number, youtubeId: string, seconds: number) => {
      if (!Number.isFinite(seconds) || seconds < 0) return;
      setItems((current) => changeProgress(current, youtubeId, seconds));
    },
    [setItems],
  );

  const reset = useCallback(
    (youtubeId: string) => {
      setItems((current) => changeProgress(current, youtubeId, "reset"));
    },
    [setItems],
  );

  const clear = useCallback(() => setItems(() => []), [setItems]);
  const visible = useMemo(() => items.filter((it) => !it.completed), [items]);
  return { items: visible, isLoading, add, remove, updateProgress, reset, clear };
}

type WatchHooks = ReturnType<typeof createWatchSessionHooks>;

function useRemoteWatchList(api: WatchHooks, enabled: boolean): ContinueWatchingApi {
  const { data, isLoading } = api.useWatchSessionsContinue({ enabled });
  // Dépendre des fonctions stables, car recréer add à chaque réponse
  // relancerait l'effet du lecteur qui enregistre la session.
  const { mutate: upsert } = api.useUpsertWatchSession();
  const { mutate: deleteSession } = api.useDeleteWatchSession();
  const { mutate: resetSession } = api.useResetWatchSession();
  const { mutate: clearAll } = api.useClearAllWatchSessions();

  const items = useMemo(() => data?.map(remoteToContinueEntry) ?? [], [data]);

  // La liste de reprise ne contient qu'un épisode par playlist. Le lecteur
  // peut en afficher un autre, il doit donc fournir directement sa clé.
  const updateProgress = useCallback(
    (videoId: number, _youtubeId: string, seconds: number) => {
      if (!videoId || videoId <= 0) return;
      upsert({ video_id: videoId, progress_seconds: Math.floor(seconds) });
    },
    [upsert],
  );

  const add = useCallback(
    (entry: WatchInput) => {
      updateProgress(entry.videoId, entry.youtubeId, entry.progressSeconds);
    },
    [updateProgress],
  );

  const remove = useCallback(
    (youtubeId: string) => {
      const id = items.find((it) => it.youtubeId === youtubeId)?.serverId;
      if (id) deleteSession(id);
    },
    [items, deleteSession],
  );

  const reset = useCallback(
    (youtubeId: string) => {
      const id = items.find((it) => it.youtubeId === youtubeId)?.serverId;
      if (id) resetSession(id);
    },
    [items, resetSession],
  );

  const clear = useCallback(() => clearAll(), [clearAll]);
  return { items, isLoading: enabled && isLoading, add, remove, updateProgress, reset, clear };
}

/** Les deux sources restent montées à la connexion et à la déconnexion.
 * La requête distante est désactivée pour les visiteurs anonymes. */
export function useContinueWatchingList(
  api: WatchHooks,
  connected: boolean,
  local: ContinueWatchingApi,
): ContinueWatchingApi {
  const remote = useRemoteWatchList(api, connected);
  const source = connected ? remote : local;
  const items = useMemo(() => dedupeByPlaylist(source.items), [source.items]);
  return { ...source, items };
}
