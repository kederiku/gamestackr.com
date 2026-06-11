import {
  type ContinueWatchingEntry,
  dedupeByPlaylist,
  isCompleted,
  remoteToContinueEntry,
} from "@gamestackr/api-client";
import { useCallback, useEffect, useMemo } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import {
  CONTINUE_WATCHING_MAX_ENTRIES,
  useLocalContinueWatchingStore,
} from "./localContinueWatching";

// Type ré-exporté pour les consommateurs (HomeContinueRow, lecteur) — même
// convention que `apps/web/src/lib/useContinueWatching.ts`.
export type { ContinueWatchingEntry } from "@gamestackr/api-client";

/** Surface unifiée — identique au `ContinueWatchingApi` web
 *  (`apps/web/src/lib/useContinueWatching.ts`). */
export interface ContinueWatchingApi {
  items: ContinueWatchingEntry[];
  /** True pendant le fetch initial (remote) ou l'hydratation AsyncStorage
   *  (local) — permet d'afficher un skeleton côté UI. */
  isLoading: boolean;
  add(entry: Omit<ContinueWatchingEntry, "watchedAt" | "completed">): void;
  remove(youtubeId: string): void;
  /** Met à jour la position de lecture. `videoId` (PK Django) sert au path
   *  remote (POST upsert direct), `youtubeId` au path local (lookup dans le
   *  store). Les deux sont requis car le caller (route lecteur) les a
   *  toujours dispo — notamment quand l'endpoint `/continue/` retourne déjà
   *  dédoublonné par playlist et que la vidéo courante n'y figure pas. */
  updateProgress(videoId: number, youtubeId: string, progressSeconds: number): void;
  /** Réinitialise une session à `progress=0, completed=false` — « Recommencer
   *  du début ». Diffère d'un upsert avec 0 qui préserve l'existant. */
  reset(youtubeId: string): void;
  clear(): void;
}

/** Implémentation AsyncStorage — visiteur anonyme. Mêmes règles métier que le
 *  web (TTL 14 j, cap 10, `completed` jamais redescendu). `isLoading` reflète
 *  l'hydratation (AsyncStorage est asynchrone, contrairement au localStorage
 *  web). Exporté pour les tests qui veulent isoler la persistance. */
export function useLocalContinueWatching(): ContinueWatchingApi {
  const items = useLocalContinueWatchingStore((s) => s.items);
  const hydrated = useLocalContinueWatchingStore((s) => s.hydrated);
  const setItems = useLocalContinueWatchingStore((s) => s.setItems);
  const hydrate = useLocalContinueWatchingStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const add = useCallback(
    (entry: Omit<ContinueWatchingEntry, "watchedAt" | "completed">) => {
      if (!entry.youtubeId || !entry.playlistId) return;
      setItems((current) => {
        const existing = current.find((it) => it.youtubeId === entry.youtubeId);
        const progressSeconds =
          entry.progressSeconds > 0 ? entry.progressSeconds : (existing?.progressSeconds ?? 0);
        const next: ContinueWatchingEntry = {
          ...entry,
          progressSeconds,
          watchedAt: new Date().toISOString(),
          // `completed` ne descend JAMAIS à false — voir
          // `WatchSession.recompute_completed` côté backend pour la même règle.
          completed:
            existing?.completed === true ||
            isCompleted(progressSeconds, entry.videoDurationSeconds),
        };
        const filtered = current.filter((it) => it.youtubeId !== entry.youtubeId);
        return [next, ...filtered].slice(0, CONTINUE_WATCHING_MAX_ENTRIES);
      });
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
    (_videoId: number, youtubeId: string, progressSeconds: number) => {
      // `_videoId` ignoré côté local (le store est indexé par `youtubeId`)
      // — signature alignée avec le path remote.
      if (!Number.isFinite(progressSeconds) || progressSeconds < 0) return;
      setItems((current) => {
        const idx = current.findIndex((it) => it.youtubeId === youtubeId);
        if (idx === -1) return current;
        const target = current[idx];
        if (!target) return current;
        const updated: ContinueWatchingEntry = {
          ...target,
          progressSeconds,
          completed: target.completed || isCompleted(progressSeconds, target.videoDurationSeconds),
        };
        const next = [...current];
        next[idx] = updated;
        return next;
      });
    },
    [setItems],
  );

  const reset = useCallback(
    (youtubeId: string) => {
      setItems((current) => {
        const idx = current.findIndex((it) => it.youtubeId === youtubeId);
        if (idx === -1) return current;
        const target = current[idx];
        if (!target) return current;
        const updated: ContinueWatchingEntry = {
          ...target,
          progressSeconds: 0,
          completed: false,
        };
        const next = [...current];
        next[idx] = updated;
        return next;
      });
    },
    [setItems],
  );

  const clear = useCallback(() => {
    setItems(() => []);
  }, [setItems]);

  // Filtre les entrées « complétées » : la section « continue à regarder »
  // est une logique de reprise, pas un historique brut. Le store complet
  // (avec les completed) reste lisible via `useLocalContinueWatchingStore`
  // (cf. `useWatchedVideos`, `useResumePosition`).
  const visible = useMemo(() => items.filter((it) => !it.completed), [items]);

  return { items: visible, isLoading: !hydrated, add, remove, updateProgress, reset, clear };
}

/** Implémentation backend — user connecté. La liste vient de
 *  `/v1/me/watch-sessions/continue/` (dédoublonné serveur + filtré
 *  `completed=false`, capé à 10). */
function useRemoteContinueWatching(enabled: boolean): ContinueWatchingApi {
  const { data, isLoading } = api.useWatchSessionsContinue({ enabled });
  // IMPORTANT : on destructure `.mutate` (stable dans TanStack Query v5)
  // plutôt que le result complet du `useMutation` — sinon les useCallback
  // ci-dessous se re-créent à chaque render et le useEffect du caller (route
  // lecteur) peut boucler (même garde que le web, cause des 429 historiques).
  const { mutate: upsertMutate } = api.useUpsertWatchSession();
  const { mutate: removeMutate } = api.useDeleteWatchSession();
  const { mutate: resetMutate } = api.useResetWatchSession();
  const { mutate: clearAllMutate } = api.useClearAllWatchSessions();

  const items = useMemo<ContinueWatchingEntry[]>(() => {
    if (!data) return [];
    return data.map(remoteToContinueEntry);
  }, [data]);

  const apiAdd = useCallback(
    (entry: Omit<ContinueWatchingEntry, "watchedAt" | "completed">) => {
      if (!entry.videoId || entry.videoId <= 0) return;
      // `progress_seconds` backend = PositiveIntegerField → refuse les floats
      // (`getCurrentTime` retourne un float). On arrondit pour le contrat.
      upsertMutate({
        video_id: entry.videoId,
        progress_seconds: Math.floor(entry.progressSeconds),
      });
    },
    [upsertMutate],
  );

  const apiUpdateProgress = useCallback(
    (videoId: number, _youtubeId: string, progressSeconds: number) => {
      // Le `videoId` (PK Django) est passé par le caller — on ne le cherche
      // PAS dans `items` : l'endpoint `/continue/` est dédoublonné par
      // playlist, la vidéo courante peut ne pas y figurer.
      if (!videoId || videoId <= 0) return;
      upsertMutate({
        video_id: videoId,
        progress_seconds: Math.floor(progressSeconds),
      });
    },
    [upsertMutate],
  );

  const apiRemove = useCallback(
    (youtubeId: string) => {
      const target = items.find((it) => it.youtubeId === youtubeId);
      if (!target?.serverId) return;
      removeMutate(target.serverId);
    },
    [items, removeMutate],
  );

  const apiReset = useCallback(
    (youtubeId: string) => {
      const target = items.find((it) => it.youtubeId === youtubeId);
      if (!target?.serverId) return;
      resetMutate(target.serverId);
    },
    [items, resetMutate],
  );

  const apiClear = useCallback(() => {
    // Purge atomique via DELETE /clear/ — `items` ne contient que la page
    // dédoublonnée de `/continue/`, un remove item-par-item laisserait le
    // reste de l'historique.
    clearAllMutate();
  }, [clearAllMutate]);

  return {
    items,
    isLoading: enabled && isLoading,
    add: apiAdd,
    remove: apiRemove,
    updateProgress: apiUpdateProgress,
    reset: apiReset,
    clear: apiClear,
  };
}

/**
 * « Continuer à regarder » côté mobile — hook unifié, bascule AsyncStorage
 * (anonyme) ↔ API (connecté), surface identique dans les deux cas. Miroir du
 * `useContinueWatching` web ; le gating se fait sur `useAuthStore` (pattern
 * mobile) plutôt que `api.useMe()`. L'historique local est migré vers le
 * compte au login (cf. `useMigrateLocalWatchOnLogin`).
 *
 * On appelle TOUJOURS les deux implémentations (ordre stable des hooks) et on
 * retourne celle qui correspond à l'état d'auth — la version remote est
 * `enabled: false` quand non connecté → aucun fetch 401.
 */
export function useContinueWatching(): ContinueWatchingApi {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const local = useLocalContinueWatching();
  const remote = useRemoteContinueWatching(isAuthenticated);
  const source = isAuthenticated ? remote : local;

  // Dédoublonnage par playlist (pattern Netflix : une card par série) — le
  // remote l'est déjà serveur-side, le local peut contenir plusieurs épisodes
  // d'une même playlist.
  const items = useMemo(() => dedupeByPlaylist(source.items), [source.items]);

  return { ...source, items };
}
