/**
 * Tests de cache des mutations watch-sessions (`@gamestackr/api-client`).
 *
 * Couvre les invariants de cache après reset / upsert, qui ne sont pas visibles
 * via l'UI mais corrompaient l'historique « Terminées » et le `count` paginé :
 *   - reset → la session quitte le cache history (`completed`).
 *   - upsert d'une session NOUVELLE → invalidation by-playlist (pas d'insert
 *     optimiste qui corromprait `count`) + invalidation continue.
 *   - upsert d'une session CONNUE → patch optimiste en place (count préservé).
 */

import { createApiHooks, queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

type WatchSession = components["schemas"]["WatchSession"];

function makeSession(overrides: Partial<WatchSession> = {}): WatchSession {
  return {
    id: 1,
    video_pk: 100,
    youtube_id: "abc12345678",
    playlist_id: 42,
    video_title: "Episode 1",
    video_thumbnail: "",
    duration_seconds: 600,
    ep_num: 1,
    total_episodes: 12,
    game_slug: "hollow-knight",
    game_name: "Hollow Knight",
    creator_name: "Vykker",
    creator_slug: "vykker",
    creator_avatar_url: "",
    progress_seconds: 120,
    completed: false,
    updated_at: "2026-05-01T12:00:00Z",
    ...overrides,
  };
}

function setup(fetcherResult: WatchSession) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // fetcher stub : renvoie la session « serveur » pour toute mutation.
  const fetcher = vi.fn(async () => fetcherResult) as never;
  const hooks = createApiHooks({ fetcher, auth: {} as never });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, hooks, wrapper };
}

describe("watch-sessions — cache des mutations", () => {
  it("reset : invalide le cache history (la session quitte l'onglet Terminées)", async () => {
    const resetServer = makeSession({ id: 7, progress_seconds: 0, completed: false });
    const { queryClient, hooks, wrapper } = setup(resetServer);

    // Cache « Terminées » (history/true) pré-rempli avec la session complétée.
    queryClient.setQueryData(["watch-sessions", "history", true], {
      pages: [
        {
          count: 1,
          next: null,
          previous: null,
          results: [makeSession({ id: 7, completed: true })],
        },
      ],
      pageParams: [1],
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => hooks.useResetWatchSession(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(7);
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["watch-sessions", "history"] });
  });

  it("upsert d'une session NOUVELLE : invalide by-playlist (pas d'insert optimiste)", async () => {
    const serverSession = makeSession({ id: 99, playlist_id: 42 });
    const { queryClient, hooks, wrapper } = setup(serverSession);

    // by-playlist déjà paginé (count global > results local) : un insert
    // optimiste corromprait `count`.
    queryClient.setQueryData(["watch-sessions", "by-playlist", 42], {
      count: 200,
      next: "http://api/next",
      previous: null,
      results: [makeSession({ id: 1 })],
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => hooks.useUpsertWatchSession(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ video_id: 100, progress_seconds: 30 });
    });

    // Invalidation by-playlist + continue ; PAS d'insert manuel.
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["watch-sessions", "by-playlist", 42],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["watch-sessions", "continue"] });
    const cache = queryClient.getQueryData<{ count: number; results: WatchSession[] }>([
      "watch-sessions",
      "by-playlist",
      42,
    ]);
    // Le count reste intact (pas de +1 optimiste) et aucune duplication.
    expect(cache?.count).toBe(200);
    expect(cache?.results.some((s) => s.id === 99)).toBe(false);
  });

  it("upsert d'une session CONNUE : le cache continue est AUSSI patché en place", async () => {
    const serverSession = makeSession({ id: 1, playlist_id: 42, progress_seconds: 300 });
    const { queryClient, hooks, wrapper } = setup(serverSession);

    // La session connue est dans continue/.
    queryClient.setQueryData(queryKeys.watchSessions.continue(), [
      makeSession({ id: 1, progress_seconds: 120 }),
    ]);
    queryClient.setQueryData(["watch-sessions", "by-playlist", 42], {
      count: 1,
      next: null,
      previous: null,
      results: [makeSession({ id: 1, progress_seconds: 120 })],
    });

    const { result } = renderHook(() => hooks.useUpsertWatchSession(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ video_id: 100, progress_seconds: 300 });
    });

    const continueCache = queryClient.getQueryData<WatchSession[]>(
      queryKeys.watchSessions.continue(),
    );
    // La session dans continue/ est patchée en place.
    expect(continueCache?.find((s) => s.id === 1)?.progress_seconds).toBe(300);
  });

  it("upsert d'une session CONNUE : patch optimiste en place (count préservé)", async () => {
    const serverSession = makeSession({ id: 1, playlist_id: 42, progress_seconds: 300 });
    const { queryClient, hooks, wrapper } = setup(serverSession);

    queryClient.setQueryData(["watch-sessions", "by-playlist", 42], {
      count: 200,
      next: "http://api/next",
      previous: null,
      results: [makeSession({ id: 1, progress_seconds: 120 })],
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => hooks.useUpsertWatchSession(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ video_id: 100, progress_seconds: 300 });
    });

    // Pas d'invalidation by-playlist pour un simple update de progression.
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: ["watch-sessions", "by-playlist", 42],
    });
    const cache = queryClient.getQueryData<{ count: number; results: WatchSession[] }>([
      "watch-sessions",
      "by-playlist",
      42,
    ]);
    await waitFor(() => {
      expect(cache?.count).toBe(200);
      expect(cache?.results.find((s) => s.id === 1)?.progress_seconds).toBe(300);
    });
  });
});

// ---------------------------------------------------------------------------
// Helper setup avec fetcher mockable (pour tester les paths erreur)
// ---------------------------------------------------------------------------

/** Variante de `setup` qui expose le fetcher brut (vi.fn) pour permettre
 * mockRejectedValueOnce dans les tests de rollback. */
function setupWithMockableFetcher() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const fetcher = vi.fn(async (_path: string) => undefined as never);
  const hooks = createApiHooks({ fetcher: fetcher as never, auth: {} as never });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, hooks, wrapper, fetcher };
}

// ---------------------------------------------------------------------------
// useDeleteWatchSession
// ---------------------------------------------------------------------------

describe("useDeleteWatchSession — cache des mutations", () => {
  it.each([
    false,
    true,
  ])("ne restaure pas les anciennes reprises après expiration (nouveau compte : %s)", async (reconnected) => {
    const { queryClient, hooks, wrapper, fetcher } = setupWithMockableFetcher();
    const key = queryKeys.watchSessions.continue();
    const next = reconnected ? [makeSession({ id: 8 })] : undefined;
    queryClient.setQueryData(key, [makeSession({ id: 1 })]);
    fetcher.mockImplementationOnce(async () => {
      queryClient.removeQueries({ queryKey: queryKeys.watchSessions.all() });
      if (next) queryClient.setQueryData(key, next);
      throw new Error("Session expirée");
    });
    const { result } = renderHook(() => hooks.useDeleteWatchSession(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(1)).rejects.toThrow("Session expirée");
    });
    expect(queryClient.getQueryData(key)).toEqual(next);
  });

  it("retrait optimiste du cache continue en onMutate", async () => {
    const { queryClient, hooks, wrapper } = setup(makeSession({ id: 5 }));

    queryClient.setQueryData(queryKeys.watchSessions.continue(), [
      makeSession({ id: 5 }),
      makeSession({ id: 6 }),
    ]);

    const { result } = renderHook(() => hooks.useDeleteWatchSession(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(5);
    });

    const continueCache = queryClient.getQueryData<WatchSession[]>(
      queryKeys.watchSessions.continue(),
    );
    // La session id=5 disparaît immédiatement du cache continue.
    expect(continueCache?.some((s) => s.id === 5)).toBe(false);
    expect(continueCache?.some((s) => s.id === 6)).toBe(true);
  });

  it("restauration du snapshot continue sur erreur fetcher", async () => {
    const { queryClient, hooks, wrapper, fetcher } = setupWithMockableFetcher();

    const initial = [makeSession({ id: 7 }), makeSession({ id: 8 })];
    queryClient.setQueryData(queryKeys.watchSessions.continue(), initial);

    fetcher.mockRejectedValueOnce(new Error("Server error"));

    const { result } = renderHook(() => hooks.useDeleteWatchSession(), { wrapper });
    await act(async () => {
      try {
        await result.current.mutateAsync(7);
      } catch {
        // erreur attendue
      }
    });

    // Le snapshot doit être restauré.
    const continueCache = queryClient.getQueryData<WatchSession[]>(
      queryKeys.watchSessions.continue(),
    );
    expect(continueCache).toHaveLength(2);
    expect(continueCache?.some((s) => s.id === 7)).toBe(true);
  });

  it("invalidation watchSessions.all() en onSettled", async () => {
    const { queryClient, hooks, wrapper } = setup(makeSession({ id: 9 }));

    queryClient.setQueryData(queryKeys.watchSessions.continue(), [makeSession({ id: 9 })]);
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => hooks.useDeleteWatchSession(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(9);
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.watchSessions.all() });
  });

  it("cancelQueries sur watchSessions.all() avant la mutation", async () => {
    const { queryClient, hooks, wrapper } = setup(makeSession({ id: 11 }));

    queryClient.setQueryData(queryKeys.watchSessions.continue(), [makeSession({ id: 11 })]);
    const cancelSpy = vi.spyOn(queryClient, "cancelQueries");

    const { result } = renderHook(() => hooks.useDeleteWatchSession(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(11);
    });

    expect(cancelSpy).toHaveBeenCalledWith({ queryKey: queryKeys.watchSessions.all() });
  });
});

// ---------------------------------------------------------------------------
// useClearAllWatchSessions
// ---------------------------------------------------------------------------

describe("useClearAllWatchSessions — cache des mutations", () => {
  it("signale immédiatement la panne hors ligne sans rejouer l’effacement à la reconnexion", async () => {
    const { queryClient, hooks, wrapper, fetcher } = setupWithMockableFetcher();
    const key = queryKeys.watchSessions.continue();
    const initial = [makeSession()];
    queryClient.setQueryData(key, initial);
    fetcher.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const online = onlineManager.isOnline();
    try {
      onlineManager.setOnline(false);
      const { result } = renderHook(() => hooks.useClearAllWatchSessions(), { wrapper });
      act(() => result.current.mutate());
      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.isPaused).toBe(false);
      await act(async () => {
        onlineManager.setOnline(true);
        await queryClient.resumePausedMutations();
      });
      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(queryClient.getQueryData(key)).toEqual(initial);
    } finally {
      onlineManager.setOnline(online);
    }
  });

  it("removeQueries sur watchSessions.all() au succès — le cache disparaît", async () => {
    const { queryClient, hooks, wrapper } = setupWithMockableFetcher();

    // Pré-remplir les caches continue et by-playlist.
    queryClient.setQueryData(queryKeys.watchSessions.continue(), [makeSession({ id: 1 })]);
    queryClient.setQueryData(["watch-sessions", "by-playlist", 42], {
      count: 1,
      next: null,
      previous: null,
      results: [makeSession({ id: 1 })],
    });
    const removeQueriesSpy = vi.spyOn(queryClient, "removeQueries");

    const { result } = renderHook(() => hooks.useClearAllWatchSessions(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(removeQueriesSpy).toHaveBeenCalledWith({ queryKey: queryKeys.watchSessions.all() });
    // Les deux caches sont vidés.
    expect(queryClient.getQueryData(queryKeys.watchSessions.continue())).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// useBulkUpsertWatchSessions
// ---------------------------------------------------------------------------

describe("useBulkUpsertWatchSessions — cache des mutations", () => {
  it("invalidation watchSessions.all() au succès", async () => {
    const { queryClient, hooks, wrapper } = setupWithMockableFetcher();

    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => hooks.useBulkUpsertWatchSessions(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync([
        { video_id: 100, progress_seconds: 30 },
        { video_id: 200, progress_seconds: 60 },
      ]);
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.watchSessions.all() });
  });

  it("aucune modification directe du cache liste au succès (pas d'optimistic insert)", async () => {
    const { queryClient, hooks, wrapper } = setupWithMockableFetcher();

    queryClient.setQueryData(queryKeys.watchSessions.continue(), [makeSession({ id: 1 })]);

    const { result } = renderHook(() => hooks.useBulkUpsertWatchSessions(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync([{ video_id: 999, progress_seconds: 0 }]);
    });

    // Le cache continue n'a pas été muté directement — toujours 1 entrée.
    const continueCache = queryClient.getQueryData<WatchSession[]>(
      queryKeys.watchSessions.continue(),
    );
    expect(continueCache).toHaveLength(1);
    expect(continueCache?.at(0)?.id).toBe(1);
  });
});
