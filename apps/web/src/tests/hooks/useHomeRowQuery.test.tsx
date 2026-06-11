/**
 * Tests de `useHomeRowQuery` et de la sérialisation `buildQueryString`
 * (observable via les queryKeys de `useGamesInfinite`).
 *
 * Couvre :
 *   - buildQueryString : sérialisation canonique des filtres (multi-valeurs
 *     en append, ordre déterministe, year déprécié vs year_min/year_max,
 *     worldwide booléen → 'true'/'false', champs absents omis).
 *   - useHomeRowQuery : aplatissement des pages cursor en un tableau, cap
 *     (slice à options.cap), onLoadMore devient undefined et hasNextPage false
 *     dès totalLoaded >= cap, isFetchingNextPage relayé.
 *   - useGamesInfinite : suivi du cursor `next` via extractRelativePath
 *     (2e page fetchée en relatif).
 */

import type { InfiniteFilters } from "@gamestackr/api-client";
import { createApiHooks } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { HOME_RECENT_CAP } from "@gamestackr/constants";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

type Game = components["schemas"]["Game"];
type PaginatedGameList = components["schemas"]["PaginatedGameList"];

function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: 1,
    name: "Test Game",
    slug: "test-game",
    description: "",
    category: "MAIN_GAME",
    first_release_year: 2024,
    genres: [],
    franchises: [],
    tags: [],
    assets: [],
    platforms: [],
    companies: [],
    releases: [],
    age_ratings: [],
    external_links: [],
    children: [],
    included_games: [],
    part_of_collections: [],
    playlists_count: 0,
    total_playlists_duration_seconds: 0,
    parent_game: null,
    created_at: "2024-01-01T00:00:00Z",
    ...overrides,
  } as Game;
}

function makePage(results: Game[], next: string | null = null): PaginatedGameList {
  return { count: results.length, next, previous: null, results };
}

function setup(fetcherImpl: (path: string) => Promise<PaginatedGameList>) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0 },
      mutations: { retry: false },
    },
  });
  const fetcher = vi.fn(async (path: string) => fetcherImpl(path)) as never;
  const hooks = createApiHooks({ fetcher, auth: {} as never });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, hooks, wrapper, fetcher };
}

// ---------------------------------------------------------------------------
// buildQueryString — observable via queryKey de useGamesInfinite
// ---------------------------------------------------------------------------

describe("buildQueryString — sérialisation canonique des filtres", () => {
  /**
   * Extrait la queryString depuis la queryKey de useGamesInfinite.
   * La clé est : ["games", "infinite", "<queryString>"]
   */
  function getQueryStringFromKey(queryClient: QueryClient): string {
    const queries = queryClient.getQueryCache().getAll();
    const infiniteQuery = queries.find(
      (q) => Array.isArray(q.queryKey) && q.queryKey[1] === "infinite",
    );
    return (infiniteQuery?.queryKey as string[])[2] ?? "";
  }

  it("filtres multi-valeurs sérialisés en append (genre=1&genre=2)", async () => {
    const page = makePage([makeGame({ id: 1 })]);
    const { queryClient, hooks, wrapper, fetcher } = setup(async () => page);

    renderHook(
      () =>
        hooks.useGamesInfinite({
          genres: [1, 2],
          ordering: "-created_at",
        } satisfies InfiniteFilters),
      { wrapper },
    );

    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    const qs = getQueryStringFromKey(queryClient);
    // Ordre déterministe via URLSearchParams.
    expect(qs).toContain("genre=1");
    expect(qs).toContain("genre=2");
    // Pas de doublon : les deux apparences distinctes dans la QS.
    const genreOccurrences = (qs.match(/genre=/g) ?? []).length;
    expect(genreOccurrences).toBe(2);
  });

  it("multi-valeurs : tag, platform, company, country — toutes en append", async () => {
    const page = makePage([makeGame({ id: 1 })]);
    const { queryClient, hooks, wrapper, fetcher } = setup(async () => page);

    renderHook(
      () =>
        hooks.useGamesInfinite({
          tags: [10, 20],
          platforms: [3, 4],
          companies: [5],
          countries: ["FR", "DE"],
        } satisfies InfiniteFilters),
      { wrapper },
    );

    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    const qs = getQueryStringFromKey(queryClient);
    expect(qs).toContain("tag=10");
    expect(qs).toContain("tag=20");
    expect(qs).toContain("platform=3");
    expect(qs).toContain("platform=4");
    expect(qs).toContain("company=5");
    expect(qs).toContain("country=FR");
    expect(qs).toContain("country=DE");
  });

  it("worldwide booléen → 'true'/'false' dans la QS", async () => {
    const page = makePage([]);
    const { queryClient, hooks, wrapper, fetcher } = setup(async () => page);

    renderHook(() => hooks.useGamesInfinite({ worldwide: true } satisfies InfiniteFilters), {
      wrapper,
    });

    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    const qs = getQueryStringFromKey(queryClient);
    expect(qs).toContain("worldwide=true");
  });

  it("worldwide=false → 'false' dans la QS (pas omis)", async () => {
    const page = makePage([]);
    const { queryClient, hooks, wrapper, fetcher } = setup(async () => page);

    renderHook(() => hooks.useGamesInfinite({ worldwide: false } satisfies InfiniteFilters), {
      wrapper,
    });

    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    const qs = getQueryStringFromKey(queryClient);
    expect(qs).toContain("worldwide=false");
  });

  it("year déprécié → param 'year=' dans la QS (rétro-compat)", async () => {
    const page = makePage([]);
    const { queryClient, hooks, wrapper, fetcher } = setup(async () => page);

    renderHook(() => hooks.useGamesInfinite({ year: 2022 } satisfies InfiniteFilters), { wrapper });

    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    const qs = getQueryStringFromKey(queryClient);
    expect(qs).toContain("year=2022");
  });

  it("year_min / year_max → params distincts (sérialisés, pas 'year')", async () => {
    const page = makePage([]);
    const { queryClient, hooks, wrapper, fetcher } = setup(async () => page);

    renderHook(
      () =>
        hooks.useGamesInfinite({
          year_min: 2010,
          year_max: 2020,
        } satisfies InfiniteFilters),
      { wrapper },
    );

    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    const qs = getQueryStringFromKey(queryClient);
    expect(qs).toContain("year_min=2010");
    expect(qs).toContain("year_max=2020");
    expect(qs).not.toContain("year=");
  });

  it("champs absents omis — pas de param vide dans la QS", async () => {
    const page = makePage([]);
    const { queryClient, hooks, wrapper, fetcher } = setup(async () => page);

    // Filtres minimalistes : search seul.
    renderHook(() => hooks.useGamesInfinite({ search: "zelda" } satisfies InfiniteFilters), {
      wrapper,
    });

    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    const qs = getQueryStringFromKey(queryClient);
    expect(qs).toBe("search=zelda");
    // Aucun param vide genre=&platform=…
    expect(qs).not.toMatch(/=&|=$/);
  });

  it("filtres vides → QS vide (aucun param)", async () => {
    const page = makePage([]);
    const { queryClient, hooks, wrapper, fetcher } = setup(async () => page);

    renderHook(() => hooks.useGamesInfinite({} satisfies InfiniteFilters), { wrapper });

    await waitFor(() => expect(fetcher).toHaveBeenCalled());

    const qs = getQueryStringFromKey(queryClient);
    expect(qs).toBe("");
  });
});

// ---------------------------------------------------------------------------
// useHomeRowQuery — aplatissement, cap, onLoadMore, hasNextPage
// ---------------------------------------------------------------------------

describe("useHomeRowQuery — aplatissement des pages et cap", () => {
  it("aplatissement : deux pages de résultats → un seul tableau games", async () => {
    const page1Games = [makeGame({ id: 1 }), makeGame({ id: 2 })];
    const page2Games = [makeGame({ id: 3 }), makeGame({ id: 4 })];
    let callCount = 0;

    const { hooks, wrapper } = setup(async (_path) => {
      callCount++;
      if (callCount === 1) return makePage(page1Games, "http://api/v1/games/?cursor=abc");
      return makePage(page2Games, null);
    });

    const { result } = renderHook(() => hooks.useHomeRowQuery({ ordering: "-created_at" }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Page 1 chargée initialement.
    expect(result.current.games).toHaveLength(2);
    expect(result.current.hasNextPage).toBe(true);

    // Chargement page 2.
    await act(async () => {
      await result.current.onLoadMore?.();
    });

    await waitFor(() => expect(result.current.games).toHaveLength(4));
    expect(result.current.games.map((g) => g.id)).toEqual([1, 2, 3, 4]);
    expect(result.current.hasNextPage).toBe(false);
  });

  it("cap : slice à options.cap, les jeux au-delà sont ignorés", async () => {
    const gamesPage = Array.from({ length: 10 }, (_, i) => makeGame({ id: i + 1 }));

    const { hooks, wrapper } = setup(async () => makePage(gamesPage, null));

    const cap = 5;
    const { result } = renderHook(
      () => hooks.useHomeRowQuery({ ordering: "-created_at" }, { cap }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.games).toHaveLength(cap);
  });

  it("cap atteint : onLoadMore undefined et hasNextPage false", async () => {
    // Renvoie exactement `cap` résultats sur la première page.
    const cap = 5;
    const gamesPage = Array.from({ length: cap }, (_, i) => makeGame({ id: i + 1 }));

    const { hooks, wrapper } = setup(async () =>
      // Le serveur annonce une page suivante, mais le cap est atteint.
      makePage(gamesPage, "http://api/v1/games/?cursor=next"),
    );

    const { result } = renderHook(
      () => hooks.useHomeRowQuery({ ordering: "-created_at" }, { cap }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // totalLoaded (5) >= cap (5) → loop séquentiel activé.
    expect(result.current.onLoadMore).toBeUndefined();
    expect(result.current.hasNextPage).toBe(false);
  });

  it("cap non atteint : onLoadMore disponible et hasNextPage true", async () => {
    const cap = 10;
    // Seulement 3 jeux sur la première page → totalLoaded (3) < cap (10).
    const gamesPage = Array.from({ length: 3 }, (_, i) => makeGame({ id: i + 1 }));

    const { hooks, wrapper } = setup(async () =>
      makePage(gamesPage, "http://api/v1/games/?cursor=next"),
    );

    const { result } = renderHook(
      () => hooks.useHomeRowQuery({ ordering: "-created_at" }, { cap }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.onLoadMore).toBeDefined();
    expect(result.current.hasNextPage).toBe(true);
  });

  it("sans cap : onLoadMore défini tant que hasNextPage est true", async () => {
    const gamesPage = [makeGame({ id: 1 }), makeGame({ id: 2 })];

    const { hooks, wrapper } = setup(async () =>
      makePage(gamesPage, "http://api/v1/games/?cursor=next"),
    );

    const { result } = renderHook(() => hooks.useHomeRowQuery({ ordering: "-created_at" }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.onLoadMore).toBeDefined();
    expect(result.current.hasNextPage).toBe(true);
  });

  it("HOME_RECENT_CAP (50) : cap atteint sur une seule page de 50", async () => {
    const gamesPage = Array.from({ length: HOME_RECENT_CAP }, (_, i) => makeGame({ id: i + 1 }));

    const { hooks, wrapper } = setup(async () =>
      // Serveur dit next page disponible, mais cap HOME_RECENT_CAP atteint.
      makePage(gamesPage, "http://api/v1/games/?cursor=abc"),
    );

    const { result } = renderHook(
      () => hooks.useHomeRowQuery({ ordering: "-created_at" }, { cap: HOME_RECENT_CAP }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.games).toHaveLength(HOME_RECENT_CAP);
    expect(result.current.onLoadMore).toBeUndefined();
    expect(result.current.hasNextPage).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// useGamesInfinite — suivi du cursor next via extractRelativePath
// ---------------------------------------------------------------------------

describe("useGamesInfinite — cursor pagination", () => {
  it("2e page fetchée en chemin relatif via extractRelativePath", async () => {
    const page1Games = [makeGame({ id: 1 })];
    const page2Games = [makeGame({ id: 2 })];
    const capturedPaths: string[] = [];

    const { hooks, wrapper } = setup(async (path) => {
      capturedPaths.push(path);
      if (capturedPaths.length === 1) {
        // 1ère page : renvoie un `next` absolu.
        return makePage(page1Games, "http://api.example.com/v1/games/?cursor=token123");
      }
      return makePage(page2Games, null);
    });

    const { result } = renderHook(() => hooks.useGamesInfinite({ ordering: "-created_at" }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Charge la 2e page.
    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(capturedPaths).toHaveLength(2));

    // La 2e requête doit utiliser le chemin relatif extrait de l'URL absolue.
    expect(capturedPaths[1]).toBe("/v1/games/?cursor=token123");
    expect(capturedPaths[1]).not.toContain("http://");
  });

  it("pas de 2e fetch si next est null (fin de pagination)", async () => {
    const capturedPaths: string[] = [];

    const { hooks, wrapper } = setup(async (path) => {
      capturedPaths.push(path);
      return makePage([makeGame({ id: 1 })], null);
    });

    const { result } = renderHook(() => hooks.useGamesInfinite({ ordering: "-created_at" }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasNextPage).toBe(false);
    expect(capturedPaths).toHaveLength(1);
  });
});
