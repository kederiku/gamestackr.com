import { usePlaylistProgress, type WatchedVideosState } from "@gamestackr/api-client";
import { useEffect } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { useLocalContinueWatchingStore } from "./localContinueWatching";

export type { WatchedVideosState } from "@gamestackr/api-client";

export function useWatchedVideos(playlistId: number | undefined): WatchedVideosState {
  const connected = useAuthStore((s) => s.status === "authenticated");
  const local = useLocalContinueWatchingStore((s) => s.items);
  const hydrate = useLocalContinueWatchingStore((s) => s.hydrate);
  useEffect(() => {
    if (!connected) void hydrate();
  }, [connected, hydrate]);

  return usePlaylistProgress(api, playlistId, connected, local);
}
