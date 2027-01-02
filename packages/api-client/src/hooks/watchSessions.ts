import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type { PaginatedWatchSessions, WatchSession } from "../types";
import type { ApiHooksDeps } from "./deps";

/** Stale time long pour les queries watch-sessions. Les mutations patchent les
 *  caches en `setQueryData` partiel → pas besoin d'un stale time agressif. Un
 *  refetch au focus rattrape les sync multi-tabs / multi-devices. */
const WATCH_SESSIONS_STALE_TIME = 5 * 60 * 1000;

/** Hooks watch-history (user authentifié). */
export function createWatchSessionHooks({ fetcher }: ApiHooksDeps) {
  /** Sessions de visionnage en cours — DÉJÀ DÉDOUBLONNÉES par playlist côté
   *  serveur, capées à 10. Désactivé tant que `useMe()` ne renvoie pas d'user. */
  function useWatchSessionsContinue(options: { enabled: boolean }) {
    return useQuery({
      queryKey: queryKeys.watchSessions.continue(),
      queryFn: () => fetcher<WatchSession[]>("/v1/me/watch-sessions/continue/"),
      enabled: options.enabled,
      staleTime: WATCH_SESSIONS_STALE_TIME,
    });
  }

  /** Historique paginé infini (`/profile/history`). `completed` filtre serveur. */
  function useWatchSessionsHistory(options: { completed?: boolean; enabled: boolean }) {
    const completedParam = options.completed !== undefined ? `&completed=${options.completed}` : "";
    return useInfiniteQuery({
      queryKey: queryKeys.watchSessions.history(options.completed ?? "all"),
      queryFn: ({ pageParam }) =>
        fetcher<PaginatedWatchSessions>(
          `/v1/me/watch-sessions/?page=${pageParam}&page_size=20${completedParam}`,
        ),
      initialPageParam: 1,
      getNextPageParam: (lastPage, allPages) => (lastPage.next ? allPages.length + 1 : undefined),
      enabled: options.enabled,
      staleTime: WATCH_SESSIONS_STALE_TIME,
    });
  }

  /** Sessions liées à une playlist (indicateurs « vu » sur les listes vidéos). */
  function useWatchSessionsByPlaylist(
    playlistId: number | undefined,
    options: { enabled: boolean },
  ) {
    return useQuery({
      queryKey: queryKeys.watchSessions.byPlaylist(playlistId),
      queryFn: () =>
        fetcher<PaginatedWatchSessions>(
          `/v1/me/watch-sessions/?playlist=${playlistId}&page_size=200`,
        ),
      enabled: options.enabled && playlistId !== undefined,
      staleTime: WATCH_SESSIONS_STALE_TIME,
    });
  }

  /** Upsert d'une session (POST). Tapé ~toutes les 15s : on PATCH les caches
   *  via `setQueryData` plutôt que d'invalider (éviterait un refetch par tick). */
  function useUpsertWatchSession() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: { video_id: number; progress_seconds: number }) =>
        fetcher<WatchSession>("/v1/me/watch-sessions/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }),
      onSuccess: (session) => {
        // Détecte si la session existe déjà dans le cache by-playlist : un
        // upsert sur une session connue = simple update de progression
        // (patch optimiste OK) ; sinon c'est une création.
        const byPlaylistKey = queryKeys.watchSessions.byPlaylist(session.playlist_id);
        const existingByPlaylist = qc.getQueryData<PaginatedWatchSessions>(byPlaylistKey);
        const isKnown = existingByPlaylist?.results.some((s) => s.id === session.id) ?? false;

        // /continue/ : patch en place pour une session connue. Une nouvelle
        // session n'y est jamais présente → on invalide pour la faire remonter.
        qc.setQueryData<WatchSession[]>(
          queryKeys.watchSessions.continue(),
          (old) => old?.map((s) => (s.id === session.id ? session : s)) ?? old,
        );

        if (isKnown) {
          // /by-playlist/<id>/ : update de progression en place (cas fréquent,
          // tapé ~toutes les 15s) — pas de refetch.
          qc.setQueryData<PaginatedWatchSessions>(byPlaylistKey, (old) =>
            old
              ? { ...old, results: old.results.map((s) => (s.id === session.id ? session : s)) }
              : old,
          );
        } else {
          // Session NOUVELLE : un insert optimiste corromprait `count` /
          // dupliquerait sur une playlist paginée → on invalide pour resync
          // exact depuis le serveur (continue + by-playlist).
          qc.invalidateQueries({ queryKey: queryKeys.watchSessions.continue() });
          qc.invalidateQueries({ queryKey: byPlaylistKey });
        }
      },
    });
  }

  /** Reset explicite d'une session (POST /reset/). Optimistic patch immédiat. */
  function useResetWatchSession() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: number) =>
        fetcher<WatchSession>(`/v1/me/watch-sessions/${id}/reset/`, { method: "POST" }),
      onSuccess: (session) => {
        qc.setQueryData<WatchSession[]>(
          queryKeys.watchSessions.continue(),
          (old) => old?.map((s) => (s.id === session.id ? session : s)) ?? old,
        );
        qc.setQueryData<PaginatedWatchSessions>(
          queryKeys.watchSessions.byPlaylist(session.playlist_id),
          (old) =>
            old
              ? { ...old, results: old.results.map((s) => (s.id === session.id ? session : s)) }
              : old,
        );
        // /history/ : un reset repasse la session à `completed: false`. Le cache
        // infini de l'onglet « Terminées » (`history/true`) la contiendrait
        // encore → on invalide l'historique pour le resync (les deux onglets).
        qc.invalidateQueries({ queryKey: queryKeys.watchSessions.historyAll() });
      },
    });
  }

  /** Supprime une session. Optimistic : disparition instantanée du cache
   *  `continue`, snapshot restauré sur erreur. */
  function useDeleteWatchSession() {
    const qc = useQueryClient();
    const continueKey = queryKeys.watchSessions.continue();
    return useMutation({
      mutationFn: (id: number) =>
        fetcher<void>(`/v1/me/watch-sessions/${id}/`, { method: "DELETE" }),
      onMutate: async (id) => {
        await qc.cancelQueries({ queryKey: queryKeys.watchSessions.all() });
        const previousContinue = qc.getQueryData<WatchSession[]>(continueKey);
        if (!previousContinue) return;
        const optimistic = qc.setQueryData<WatchSession[]>(
          continueKey,
          previousContinue.filter((s) => s.id !== id),
        );
        return { previousContinue, optimistic };
      },
      onError: (_err, _id, context) => {
        // Ne pas réintroduire l’historique si le cache a été purgé ou remplacé.
        if (context?.optimistic && qc.getQueryData(continueKey) === context.optimistic) {
          qc.setQueryData(continueKey, context.previousContinue);
        }
      },
      onSettled: () => {
        qc.invalidateQueries({ queryKey: queryKeys.watchSessions.all() });
      },
    });
  }

  /** Purge totale de l'historique (DELETE /clear/). Vide les caches en local. */
  function useClearAllWatchSessions() {
    const qc = useQueryClient();
    return useMutation({
      // Une confirmation destructive vaut pour cet instant. Hors ligne, laisser
      // le transport échouer au lieu de rejouer le DELETE à la reconnexion.
      networkMode: "always",
      mutationFn: () => fetcher<void>("/v1/me/watch-sessions/clear/", { method: "DELETE" }),
      onSuccess: () => {
        qc.removeQueries({ queryKey: queryKeys.watchSessions.all() });
      },
    });
  }

  /** Bulk upsert — migration localStorage → backend au login. */
  function useBulkUpsertWatchSessions() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (items: { video_id: number; progress_seconds: number }[]) =>
        fetcher<WatchSession[]>("/v1/me/watch-sessions/bulk/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(items),
        }),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: queryKeys.watchSessions.all() });
      },
    });
  }

  return {
    useWatchSessionsContinue,
    useWatchSessionsHistory,
    useWatchSessionsByPlaylist,
    useUpsertWatchSession,
    useResetWatchSession,
    useDeleteWatchSession,
    useBulkUpsertWatchSessions,
    useClearAllWatchSessions,
  };
}
