import { resumeStartSeconds } from "@gamestackr/api-client";
import { useCallback, useEffect, useMemo } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { useLocalContinueWatchingStore } from "./localContinueWatching";

/**
 * Position de reprise (s) par `youtube_id` pour une playlist. Source selon
 * l'état d'auth :
 *   - connecté → watch sessions de la playlist (`/v1/me/watch-sessions/?playlist=X`)
 *   - anonyme → entrées AsyncStorage du store « continue à regarder » local
 * Une vidéo COMPLÉTÉE reprend à 0 (re-visionnage) — règle `resumeStartSeconds`
 * (api-client, partagée avec le web). Retourne une fonction stable
 * `(youtubeId) => startSeconds`.
 */
export function useResumePosition(playlistId: number | undefined): (youtubeId: string) => number {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const { data } = api.useWatchSessionsByPlaylist(playlistId, {
    enabled: isAuthenticated && playlistId !== undefined,
  });

  // Path local (anonyme) : on lit le store BRUT (entrées completed incluses —
  // `resumeStartSeconds` les remet à 0). Hydratation idempotente au mount.
  const localItems = useLocalContinueWatchingStore((s) => s.items);
  const hydrate = useLocalContinueWatchingStore((s) => s.hydrate);
  useEffect(() => {
    if (!isAuthenticated) void hydrate();
  }, [isAuthenticated, hydrate]);

  const byYoutubeId = useMemo(() => {
    const map = new Map<string, number>();
    if (playlistId === undefined) return map;
    if (isAuthenticated) {
      for (const s of data?.results ?? []) {
        map.set(s.youtube_id, resumeStartSeconds(s.progress_seconds ?? 0, s.completed));
      }
      return map;
    }
    for (const it of localItems) {
      if (it.playlistId !== playlistId) continue;
      map.set(it.youtubeId, resumeStartSeconds(it.progressSeconds, it.completed));
    }
    return map;
  }, [isAuthenticated, playlistId, data, localItems]);

  return useCallback((youtubeId: string) => byYoutubeId.get(youtubeId) ?? 0, [byYoutubeId]);
}
