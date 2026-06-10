import { resumeStartSeconds } from "@gamestackr/api-client";
import { useCallback, useMemo } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";

/**
 * Position de reprise (s) par `youtube_id` pour une playlist. Lit les watch
 * sessions de la playlist (user connecté). Une vidéo COMPLÉTÉE reprend à 0
 * (re-visionnage) — règle `resumeStartSeconds` (api-client, partagée avec le
 * web). Retourne une fonction stable `(youtubeId) => startSeconds`.
 */
export function useResumePosition(playlistId: number | undefined): (youtubeId: string) => number {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const { data } = api.useWatchSessionsByPlaylist(playlistId, {
    enabled: isAuthenticated && playlistId !== undefined,
  });

  const byYoutubeId = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of data?.results ?? []) {
      map.set(s.youtube_id, resumeStartSeconds(s.progress_seconds ?? 0, s.completed));
    }
    return map;
  }, [data]);

  return useCallback((youtubeId: string) => byYoutubeId.get(youtubeId) ?? 0, [byYoutubeId]);
}
