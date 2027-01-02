/**
 * Tests de cache des mutations favoris connectés (`@gamestackr/api-client`).
 *
 * Réplique le pattern de watchSessionsCache.test.tsx :
 * `createApiHooks` avec fetcher stub + QueryClient réel.
 *
 * Couvre :
 *   - useDeleteFavorite : retrait optimiste + décrémentation count (jamais
 *     négatif grâce à Math.max(0,…)), rollback sur erreur, invalidation onSettled.
 *   - useToggleFavorite : invalidation favorites.all() au succès.
 *   - useClearFavorites : removeQueries (le cache disparaît, pas juste invalidé)
 *     + passage du query param ?type=.
 *   - useBulkUpsertFavorites : invalidation favorites.all() au succès.
 */

import { createApiHooks, queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

type Favorite = components["schemas"]["Favorite"];
type PaginatedFavoriteList = components["schemas"]["PaginatedFavoriteList"];

function makeFavorite(overrides: Partial<Favorite> = {}): Favorite {
  return {
    id: 1,
    type: "game",
    game: null,
    video: null,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  } as Favorite;
}

function makePaginatedFavorites(results: Favorite[], count?: number): PaginatedFavoriteList {
  return {
    count: count ?? results.length,
    next: null,
    previous: null,
    results,
  };
}

/**
 * Setup avec un fetcher stub et un QueryClient frais.
 * `fetcherResult` est la valeur renvoyée par chaque appel au fetcher.
 * Le fetcher est typé pour permettre les assertions `toHaveBeenCalledWith` et
 * `mockRejectedValueOnce` dans les tests de rollback.
 */
function setup(fetcherResult: unknown = undefined) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const fetcher = vi.fn(async (_path: string, _opts?: unknown) => fetcherResult);
  const hooks = createApiHooks({ fetcher: fetcher as never, auth: {} as never });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, hooks, wrapper, fetcher };
}

// ---------------------------------------------------------------------------
// useDeleteFavorite
// ---------------------------------------------------------------------------

describe("useDeleteFavorite — cache des mutations", () => {
  it.each([
    false,
    true,
  ])("ne restaure pas l’ancienne file après expiration (nouveau compte : %s)", async (reconnected) => {
    const { queryClient, hooks, wrapper, fetcher } = setup();
    const key = queryKeys.favorites.list();
    const next = reconnected ? makePaginatedFavorites([makeFavorite({ id: 8 })]) : undefined;
    queryClient.setQueryData(key, makePaginatedFavorites([makeFavorite({ id: 1 })]));
    fetcher.mockImplementationOnce(async () => {
      // La session expire après le retrait optimiste mais avant le rejet du DELETE.
      queryClient.removeQueries({ queryKey: queryKeys.favorites.all() });
      if (next) queryClient.setQueryData(key, next);
      throw new Error("Session expirée");
    });
    const { result } = renderHook(() => hooks.useDeleteFavorite(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(1)).rejects.toThrow("Session expirée");
    });
    expect(queryClient.getQueryData(key)).toEqual(next);
  });

  it("retrait optimiste : le favori disparaît immédiatement de la liste", async () => {
    const fav1 = makeFavorite({ id: 1 });
    const fav2 = makeFavorite({ id: 2 });
    const { queryClient, hooks, wrapper } = setup();

    queryClient.setQueryData(["favorites", "list"], makePaginatedFavorites([fav1, fav2], 2));

    const { result } = renderHook(() => hooks.useDeleteFavorite(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(1);
    });

    const cache = queryClient.getQueryData<PaginatedFavoriteList>(["favorites", "list"]);
    // Le favori id=1 ne doit plus être dans la liste.
    expect(cache?.results.some((f) => f.id === 1)).toBe(false);
    // Le favori id=2 est toujours présent.
    expect(cache?.results.some((f) => f.id === 2)).toBe(true);
  });

  it("décrémentation count optimiste — jamais négatif (Math.max(0,…))", async () => {
    const fav = makeFavorite({ id: 5 });
    const { queryClient, hooks, wrapper } = setup();

    // count=1, on supprime le seul favori → count doit passer à 0.
    queryClient.setQueryData(["favorites", "list"], makePaginatedFavorites([fav], 1));

    const { result } = renderHook(() => hooks.useDeleteFavorite(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(5);
    });

    const cache = queryClient.getQueryData<PaginatedFavoriteList>(["favorites", "list"]);
    expect(cache?.count).toBe(0);
  });

  it("count ne passe pas en négatif si le cache est déjà à 0", async () => {
    const fav = makeFavorite({ id: 3 });
    const { queryClient, hooks, wrapper } = setup();

    // count=0 en cache alors qu'un résultat est présent (état incohérent possible).
    queryClient.setQueryData(["favorites", "list"], makePaginatedFavorites([fav], 0));

    const { result } = renderHook(() => hooks.useDeleteFavorite(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(3);
    });

    const cache = queryClient.getQueryData<PaginatedFavoriteList>(["favorites", "list"]);
    // Math.max(0, 0 - 1) = 0 : jamais négatif.
    expect(cache?.count).toBe(0);
  });

  it("rollback du snapshot sur erreur fetcher", async () => {
    const fav1 = makeFavorite({ id: 1 });
    const fav2 = makeFavorite({ id: 2 });
    const { queryClient, hooks, wrapper, fetcher } = setup();

    const initial = makePaginatedFavorites([fav1, fav2], 2);
    queryClient.setQueryData(["favorites", "list"], initial);

    // Le fetcher échoue.
    fetcher.mockRejectedValueOnce(new Error("Server error"));

    const { result } = renderHook(() => hooks.useDeleteFavorite(), { wrapper });
    await act(async () => {
      try {
        await result.current.mutateAsync(1);
      } catch {
        // erreur attendue
      }
    });

    // Le snapshot doit être restauré.
    const cache = queryClient.getQueryData<PaginatedFavoriteList>(["favorites", "list"]);
    expect(cache?.results).toHaveLength(2);
    expect(cache?.count).toBe(2);
  });

  it("invalidation favorites.all() en onSettled", async () => {
    const fav = makeFavorite({ id: 10 });
    const { queryClient, hooks, wrapper } = setup();

    queryClient.setQueryData(["favorites", "list"], makePaginatedFavorites([fav], 1));
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => hooks.useDeleteFavorite(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(10);
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["favorites"] });
  });
});

// ---------------------------------------------------------------------------
// useToggleFavorite
// ---------------------------------------------------------------------------

describe("useToggleFavorite — cache des mutations", () => {
  it("invalidation favorites.all() au succès", async () => {
    const { queryClient, hooks, wrapper } = setup({ favorited: true });

    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => hooks.useToggleFavorite(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ type: "game", id: 42 });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["favorites"] });
  });
});

// ---------------------------------------------------------------------------
// useClearFavorites
// ---------------------------------------------------------------------------

describe("useClearFavorites — cache des mutations", () => {
  it("removeQueries sur favorites.all() au succès — le cache disparaît", async () => {
    const fav = makeFavorite({ id: 1 });
    const { queryClient, hooks, wrapper } = setup();

    queryClient.setQueryData(["favorites", "list"], makePaginatedFavorites([fav], 1));
    const removeQueriesSpy = vi.spyOn(queryClient, "removeQueries");

    const { result } = renderHook(() => hooks.useClearFavorites(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(undefined);
    });

    expect(removeQueriesSpy).toHaveBeenCalledWith({ queryKey: ["favorites"] });
    // Le cache doit être absent (removeQueries le vide).
    expect(queryClient.getQueryData(["favorites", "list"])).toBeUndefined();
  });

  it("passage du query param ?type= au fetcher quand type fourni", async () => {
    const { hooks, wrapper, fetcher } = setup();

    const { result } = renderHook(() => hooks.useClearFavorites(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync("game");
    });

    // Le fetcher doit avoir été appelé avec l'URL contenant ?type=game.
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("?type=game"),
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("sans type → URL sans query param type", async () => {
    const { hooks, wrapper, fetcher } = setup();

    const { result } = renderHook(() => hooks.useClearFavorites(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(undefined);
    });

    // Le premier argument ne doit pas contenir ?type=.
    const calledUrl = fetcher.mock.calls.at(0)?.[0] as string;
    expect(calledUrl).not.toContain("?type=");
  });
});

// ---------------------------------------------------------------------------
// useBulkUpsertFavorites
// ---------------------------------------------------------------------------

describe("useBulkUpsertFavorites — cache des mutations", () => {
  it("invalidation favorites.all() au succès", async () => {
    const { queryClient, hooks, wrapper } = setup([makeFavorite({ id: 1 })]);

    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => hooks.useBulkUpsertFavorites(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync([{ type: "game", id: 1 }]);
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["favorites"] });
  });

  it("aucune modification du cache liste au succès (pas d'optimistic insert)", async () => {
    const fav = makeFavorite({ id: 99 });
    const { queryClient, hooks, wrapper } = setup([fav]);

    const initial = makePaginatedFavorites([fav], 1);
    queryClient.setQueryData(["favorites", "list"], initial);

    const { result } = renderHook(() => hooks.useBulkUpsertFavorites(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync([{ type: "game", id: 200 }]);
    });

    // La liste n'a pas été mutée directement — count inchangé.
    const cache = queryClient.getQueryData<PaginatedFavoriteList>(["favorites", "list"]);
    expect(cache?.count).toBe(1);
  });
});
