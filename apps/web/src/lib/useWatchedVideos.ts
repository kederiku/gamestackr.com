import { useMemo } from "react";
import { useMe, useWatchSessionsByPlaylist } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useLocalContinueWatching } from "@/lib/useContinueWatching";

/** État de visionnage par vidéo pour une playlist donnée. Source automatique
 *  selon `useMe()` :
 *  - connecté → `/v1/me/watch-sessions/?playlist=X` (toutes sessions)
 *  - anonyme → entries localStorage matchant `playlistId`
 *
 *  Le `progressByYoutubeId` permet aux composants de :
 *    1. Afficher une barre de progression proportionnelle sur les vidéos en
 *       cours (style YouTube), pas un simple booléen.
 *    2. Reprendre la lecture à la position sauvée quand l'user clique sur
 *       une vidéo dans la playlist ou via « Continue à regarder ».
 *
 *  EDGE : si `playlistId` est `undefined`, on retourne des collections vides
 *    — pas d'erreur, le caller peut rendre normalement (sans indicateur). */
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
  const me = useMe();
  const isConnected = !!me.data;

  // Côté backend on récupère TOUTES les sessions d'une playlist (completed +
  // en cours). Hook désactivé tant que non connecté.
  const remote = useWatchSessionsByPlaylist(playlistId, { enabled: isConnected });

  // Côté localStorage on filtre les entries par playlistId. Le hook lit
  // déjà toutes les entries — pas de surcoût.
  const local = useLocalContinueWatching();

  // biome-ignore lint/correctness/useExhaustiveDependencies: `local.items` sert de trigger pour ré-évaluer après un add/updateProgress local (on lit le storage brut, pas .items directement).
  return useMemo<WatchedVideosState>(() => {
    if (playlistId === undefined) return EMPTY;

    if (isConnected) {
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

    // Visiteur anonyme : les items filtrés (excludes completed) n'apparaissent
    // pas dans `local.items` — on doit lire le store brut via localStorage.
    // Plus simple : on lit directement le storage key (pas de StorageEvent
    // listener nécessaire ici, le composant re-render au besoin via le hook
    // unifié `useContinueWatching` qui partage le même storage event).
    if (typeof window === "undefined") return EMPTY;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.continueWatching);
      if (!raw) return EMPTY;
      const parsed = JSON.parse(raw) as Array<{
        playlistId: number;
        youtubeId: string;
        completed: boolean;
        progressSeconds: number;
      }>;
      const completed = new Set<string>();
      const inProgress = new Set<string>();
      const progressByYoutubeId = new Map<string, number>();
      for (const it of parsed) {
        if (it.playlistId !== playlistId) continue;
        const progress = it.progressSeconds ?? 0;
        if (progress > 0) progressByYoutubeId.set(it.youtubeId, progress);
        if (it.completed) completed.add(it.youtubeId);
        else if (progress > 0) inProgress.add(it.youtubeId);
      }
      return { completed, inProgress, progressByYoutubeId };
    } catch {
      return EMPTY;
    }
  }, [isConnected, playlistId, remote.data, local.items]);
}
