import { useMemo } from "react";
import type { createWatchSessionHooks } from "../hooks/watchSessions";
import type { ContinueWatchingEntry } from "./watchTracking";

export interface WatchedVideosState {
  completed: Set<string>;
  inProgress: Set<string>;
  /** Inclut les épisodes terminés pour les barres de progression. */
  progressByYoutubeId: Map<string, number>;
}

export function usePlaylistProgress(
  api: Pick<ReturnType<typeof createWatchSessionHooks>, "useWatchSessionsByPlaylist">,
  playlistId: number | undefined,
  connected: boolean,
  local: ContinueWatchingEntry[],
): WatchedVideosState {
  const { data } = api.useWatchSessionsByPlaylist(playlistId, {
    enabled: connected && playlistId !== undefined,
  });

  return useMemo(() => {
    const completed = new Set<string>();
    const inProgress = new Set<string>();
    const progressByYoutubeId = new Map<string, number>();
    const result = { completed, inProgress, progressByYoutubeId };
    if (playlistId === undefined) return result;

    function track(id: string, progress: number, done: boolean) {
      if (progress > 0) progressByYoutubeId.set(id, progress);
      if (done) completed.add(id);
      else if (progress > 0) inProgress.add(id);
    }

    if (connected) {
      for (const session of data?.results ?? []) {
        track(session.youtube_id, session.progress_seconds ?? 0, session.completed);
      }
    } else {
      for (const entry of local) {
        if (entry.playlistId === playlistId)
          track(entry.youtubeId, entry.progressSeconds, entry.completed);
      }
    }
    return result;
  }, [connected, playlistId, data, local]);
}
