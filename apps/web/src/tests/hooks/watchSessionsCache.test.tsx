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

import { createApiHooks } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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
