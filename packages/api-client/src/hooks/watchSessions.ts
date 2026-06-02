import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
      queryKey: ["watch-sessions", "continue"],
      queryFn: () => fetcher<WatchSession[]>("/v1/me/watch-sessions/continue/"),
      enabled: options.enabled,
      staleTime: WATCH_SESSIONS_STALE_TIME,
    });
  }

  /** Historique paginé infini (`/profile/history`). `completed` filtre serveur. */
  function useWatchSessionsHistory(options: { completed?: boolean; enabled: boolean }) {
    const completedParam = options.completed !== undefined ? `&completed=${options.completed}` : "";
    return useInfiniteQuery({
      queryKey: ["watch-sessions", "history", options.completed ?? "all"],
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
      queryKey: ["watch-sessions", "by-playlist", playlistId],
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
        // /continue/ : patch en place uniquement (nouvelle session visible au
        // prochain refetch focus / staleTime).
        qc.setQueryData<WatchSession[]>(
          ["watch-sessions", "continue"],
          (old) => old?.map((s) => (s.id === session.id ? session : s)) ?? old,
        );
        // /by-playlist/<id>/ : patch ou insert si nouvelle (sidebar lecteur).
        qc.setQueryData<PaginatedWatchSessions>(
          ["watch-sessions", "by-playlist", session.playlist_id],
          (old) => {
            if (!old) return old;
            const exists = old.results.some((s) => s.id === session.id);
            if (exists) {
              return {
                ...old,
                results: old.results.map((s) => (s.id === session.id ? session : s)),
              };
            }
            return { ...old, results: [session, ...old.results], count: old.count + 1 };
          },
        );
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
          ["watch-sessions", "continue"],
          (old) => old?.map((s) => (s.id === session.id ? session : s)) ?? old,
        );
        qc.setQueryData<PaginatedWatchSessions>(
          ["watch-sessions", "by-playlist", session.playlist_id],
          (old) =>
            old
              ? { ...old, results: old.results.map((s) => (s.id === session.id ? session : s)) }
              : old,
        );
      },
    });
  }

  /** Supprime une session. Optimistic : disparition instantanée du cache
   *  `continue`, snapshot restauré sur erreur. */
  function useDeleteWatchSession() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: number) =>
        fetcher<void>(`/v1/me/watch-sessions/${id}/`, { method: "DELETE" }),
      onMutate: async (id) => {
        await qc.cancelQueries({ queryKey: ["watch-sessions"] });
        const continueKey = ["watch-sessions", "continue"] as const;
        const previousContinue = qc.getQueryData<WatchSession[]>(continueKey);
        if (previousContinue) {
          qc.setQueryData<WatchSession[]>(
            continueKey,
            previousContinue.filter((s) => s.id !== id),
          );
        }
        return { previousContinue };
      },
      onError: (_err, _id, context) => {
        if (context?.previousContinue) {
          qc.setQueryData(["watch-sessions", "continue"], context.previousContinue);
        }
      },
      onSettled: () => {
        qc.invalidateQueries({ queryKey: ["watch-sessions"] });
      },
    });
  }

  /** Purge totale de l'historique (DELETE /clear/). Vide les caches en local. */
  function useClearAllWatchSessions() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: () => fetcher<void>("/v1/me/watch-sessions/clear/", { method: "DELETE" }),
      onSuccess: () => {
        qc.removeQueries({ queryKey: ["watch-sessions"] });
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
        qc.invalidateQueries({ queryKey: ["watch-sessions"] });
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
