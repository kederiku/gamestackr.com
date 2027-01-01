import { usePlaylistProgress, type WatchedVideosState } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { useStoredWatchSessions } from "@/watch/useContinueWatching";

export type { WatchedVideosState } from "@gamestackr/api-client";

export function useWatchedVideos(playlistId: number | undefined): WatchedVideosState {
  const connected = !!api.useMe().data;
  const [local] = useStoredWatchSessions();
  return usePlaylistProgress(api, playlistId, connected, local);
}
