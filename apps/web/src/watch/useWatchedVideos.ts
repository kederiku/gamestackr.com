import { usePlaylistProgress, type WatchedVideosState } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { useStoredWatchSessions, useWatchSource } from "@/watch/useContinueWatching";

export type { WatchedVideosState } from "@gamestackr/api-client";

export function useWatchedVideos(playlistId: number | undefined): WatchedVideosState {
  const source = useWatchSource();
  const [local] = useStoredWatchSessions();
  const ready = source === "account" || source === "guest";
  return usePlaylistProgress(api, ready ? playlistId : undefined, source === "account", local);
}
