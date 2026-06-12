import { useEffect, useMemo } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { useLocalContinueWatchingStore } from "./localContinueWatching";

/** État de visionnage par vidéo pour une playlist donnée — équivalent mobile
 *  de `apps/web/src/lib/useWatchedVideos.ts`. Source selon l'état d'auth :
 *  - connecté → `/v1/me/watch-sessions/?playlist=X` (toutes sessions)
 *  - anonyme → entrées AsyncStorage matchant `playlistId`
 *
 *  Destiné aux indicateurs « vu » / « en cours » des listes de vidéos
 *  (VideoStackedList, PlaylistAccordion) — pas encore consommé (portage UI
 *  dans un lot ultérieur).
 *
 *  EDGE : si `playlistId` est `undefined`, on retourne des collections vides
 *  — pas d'erreur, le caller peut rendre normalement (sans indicateur). */
export interface WatchedVideosState {
  /** YouTube ids des vidéos vues en entier (≥ 95%). */
  completed: Set<string>;
  /** YouTube ids des vidéos en cours (progress > 0 et < seuil). */
  inProgress: Set<string>;
  /** Position de lecture (s, entier) par `youtube_id`. Présent pour TOUTES
   *  les sessions trackées (in-progress ET completed) — un revisionnage de
   *  vidéo terminée doit pouvoir reprendre depuis sa dernière position. */
  progressByYoutubeId: Map<string, number>;
}

const EMPTY: WatchedVideosState = {
  completed: new Set(),
  inProgress: new Set(),
  progressByYoutubeId: new Map(),
};

export function useWatchedVideos(playlistId: number | undefined): WatchedVideosState {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");

  // Côté backend on récupère TOUTES les sessions d'une playlist (completed +
  // en cours). Query désactivée tant que non connecté → pas de fetch 401.
  const remote = api.useWatchSessionsByPlaylist(playlistId, {
    enabled: isAuthenticated && playlistId !== undefined,
  });

  // Côté anonyme on lit le store local BRUT (entrées completed incluses,
  // contrairement à `useContinueWatching().items` qui les filtre).
  // Hydratation idempotente au mount.
  const localItems = useLocalContinueWatchingStore((s) => s.items);
  const hydrate = useLocalContinueWatchingStore((s) => s.hydrate);
  useEffect(() => {
    if (!isAuthenticated) void hydrate();
  }, [isAuthenticated, hydrate]);

  return useMemo<WatchedVideosState>(() => {
    if (playlistId === undefined) return EMPTY;

    if (isAuthenticated) {
      const results = remote.data?.results ?? [];
      const completed = new Set<string>();
      const inProgress = new Set<string>();
      const progressByYoutubeId = new Map<string, number>();
      for (const s of results) {
        const progress = s.progress_seconds ?? 0;
        if (progress > 0) progressByYoutubeId.set(s.youtube_id, progress);
        if (s.completed) completed.add(s.youtube_id);
        else if (progress > 0) inProgress.add(s.youtube_id);
      }
      return { completed, inProgress, progressByYoutubeId };
    }

    const completed = new Set<string>();
    const inProgress = new Set<string>();
    const progressByYoutubeId = new Map<string, number>();
    for (const it of localItems) {
      if (it.playlistId !== playlistId) continue;
      const progress = it.progressSeconds ?? 0;
      if (progress > 0) progressByYoutubeId.set(it.youtubeId, progress);
      if (it.completed) completed.add(it.youtubeId);
      else if (progress > 0) inProgress.add(it.youtubeId);
    }
    return { completed, inProgress, progressByYoutubeId };
  }, [isAuthenticated, playlistId, remote.data, localItems]);
}
