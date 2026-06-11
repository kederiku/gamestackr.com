/**
 * Tests des 4 loaders génériques de routeData.ts (côté client jsdom).
 *
 * WHY : ces loaders alimentent l'hydratation SSR de toutes les pages détail,
 *   hub taxonomy, listes et pages légales. Un drift entre la clé du loader
 *   et celle du hook → double fetch + flash invisible aux autres tests.
 *   Ce fichier vérifie les comportements observables : retours nominaux, erreurs
 *   silencieuses, encodeURIComponent sur les slugs, pagination complète, et
 *   l'alignement clé loader ↔ hook pour prefetchTaxonomyHub (anti-drift).
 *
 * NOTE côté client (jsdom) :
 *   - `import.meta.env.SSR` est false → pas de cache ssrCache, pas de retry 429.
 *   - MSW intercepte les fetch normaux (même sans node SSR transform).
 */

import { queryKeys } from "@gamestackr/api-client";
import { HydrationBoundary, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { api } from "@/api/queries";
import { prefetchDetail, prefetchLegal, prefetchList, prefetchTaxonomyHub } from "@/lib/routeData";
import { server } from "../msw/server";

// ---------------------------------------------------------------------------
// prefetchDetail
// ---------------------------------------------------------------------------

describe("prefetchDetail", () => {
  it("succès → retourne { data, dehydratedState } avec la donnée hydratée sous keyFn(slug)", async () => {
    const fakeGame = { id: 1, name: "Hollow Knight", slug: "hollow-knight" };
    server.use(http.get("*/v1/games/hollow-knight/", () => HttpResponse.json(fakeGame)));

    const { data, dehydratedState } = await prefetchDetail(
      queryKeys.games.detail,
      "games",
      "hollow-knight",
    );

    // Données directement dans le retour
    expect(data).toEqual(fakeGame);

    // Données récupérables depuis le state déshydraté
    const raw = dehydratedState as {
      queries?: { queryKey: readonly unknown[]; state: { data: unknown } }[];
    };
    const entry = raw.queries?.find(
      (q) => JSON.stringify(q.queryKey) === JSON.stringify(queryKeys.games.detail("hollow-knight")),
    );
    expect(entry?.state.data).toEqual(fakeGame);
  });

  it("erreur API → data:null SANS throw", async () => {
    server.use(
      http.get("*/v1/games/inconnu/", () =>
        HttpResponse.json({ detail: "Not found" }, { status: 404 }),
      ),
    );

    const { data, dehydratedState } = await prefetchDetail(
      queryKeys.games.detail,
      "games",
      "inconnu",
    );

    expect(data).toBeNull();
    expect(dehydratedState).toBeDefined();
  });

  it("slug avec caractères spéciaux → encodeURIComponent appliqué à l'URL", async () => {
    let capturedPath = "";
    server.use(
      http.get("*/v1/games/*", ({ request }) => {
        capturedPath = new URL(request.url).pathname;
        return HttpResponse.json({ id: 42, name: "Jeu #1", slug: "jeu #1" });
      }),
    );

    await prefetchDetail(queryKeys.games.detail, "games", "jeu #1");

    // Le slug "jeu #1" doit être encodé → la path doit contenir l'encodage
    expect(capturedPath).toContain(encodeURIComponent("jeu #1"));
  });
});

// ---------------------------------------------------------------------------
// prefetchTaxonomyHub
// ---------------------------------------------------------------------------

describe("prefetchTaxonomyHub", () => {
  it("cascade nominale → détail + jeux fetchés, retourne { taxonomy, games, dehydratedState }", async () => {
    const fakeGenre = { id: 1, name: "Metroidvania", slug: "metroidvania", games_count: 2 };
    const fakeGames = [
      { id: 1, name: "Hollow Knight", slug: "hollow-knight" },
      { id: 2, name: "Ori", slug: "ori" },
    ];
    server.use(
      http.get("*/v1/genres/metroidvania/", () => HttpResponse.json(fakeGenre)),
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 2, next: null, previous: null, results: fakeGames }),
      ),
    );

    const { taxonomy, games, dehydratedState } = await prefetchTaxonomyHub(
      queryKeys.genres.detail,
      queryKeys.games.byGenre,
      "genres",
      "genre",
      "metroidvania",
    );

    expect(taxonomy).toEqual(fakeGenre);
    expect(games).toHaveLength(2);
    expect(dehydratedState).toBeDefined();
  });

  it("entité sans id → games:[] sans 2e fetch", async () => {
    const genreSansId = { name: "Sans ID", slug: "sans-id", games_count: 0 };
    let gamesFetched = false;
    server.use(
      http.get("*/v1/genres/sans-id/", () => HttpResponse.json(genreSansId)),
      http.get("*/v1/games/", () => {
        gamesFetched = true;
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );

    const { taxonomy, games } = await prefetchTaxonomyHub(
      queryKeys.genres.detail,
      queryKeys.games.byGenre,
      "genres",
      "genre",
      "sans-id",
    );

    expect(taxonomy).toEqual(genreSansId);
    expect(games).toEqual([]);
    expect(gamesFetched).toBe(false);
  });

  it("erreur sur le détail → taxonomy:null (le catch englobe les deux)", async () => {
    server.use(
      http.get("*/v1/genres/inexistant/", () =>
        HttpResponse.json({ detail: "Not found" }, { status: 404 }),
      ),
    );

    const { taxonomy, games } = await prefetchTaxonomyHub(
      queryKeys.genres.detail,
      queryKeys.games.byGenre,
      "genres",
      "genre",
      "inexistant",
    );

    expect(taxonomy).toBeNull();
    // Si le détail échoue, games doit rester vide (le catch englobe tout)
    expect(games).toEqual([]);
  });

  it("erreur sur les games seulement → taxonomy:null (le catch englobe les deux)", async () => {
    const fakeGenre = { id: 99, name: "Action-only", slug: "action-only", games_count: 5 };
    server.use(
      http.get("*/v1/genres/action-only/", () => HttpResponse.json(fakeGenre)),
      http.get("*/v1/games/", () => HttpResponse.json({ detail: "Server Error" }, { status: 500 })),
    );

    const { taxonomy, games } = await prefetchTaxonomyHub(
      queryKeys.genres.detail,
      queryKeys.games.byGenre,
      "genres",
      "genre",
      "action-only",
    );

    // Le catch dans prefetchTaxonomyHub englobe taxonomy ET games
    // → taxonomy devient null même si le détail avait réussi
    expect(taxonomy).toBeNull();
    expect(games).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// prefetchList
// ---------------------------------------------------------------------------

describe("prefetchList", () => {
  it("pagination complète via fetchAllPages → items rassemblés", async () => {
    const page1 = {
      count: 3,
      next: "/v1/genres/?page=2",
      previous: null,
      results: [{ id: 1, name: "Action", slug: "action" }],
    };
    const page2 = {
      count: 3,
      next: "/v1/genres/?page=3",
      previous: null,
      results: [{ id: 2, name: "RPG", slug: "rpg" }],
    };
    const page3 = {
      count: 3,
      next: null,
      previous: null,
      results: [{ id: 3, name: "FPS", slug: "fps" }],
    };
    let callCount = 0;
    server.use(
      http.get("*/v1/genres/", ({ request }) => {
        const page = new URL(request.url).searchParams.get("page");
        callCount++;
        if (page === "2") return HttpResponse.json(page2);
        if (page === "3") return HttpResponse.json(page3);
        return HttpResponse.json(page1);
      }),
    );

    const { items, dehydratedState } = await prefetchList(queryKeys.genres.all(), "/v1/genres/");

    expect(items).toHaveLength(3);
    expect(callCount).toBe(3);
    expect(dehydratedState).toBeDefined();
  });

  it("erreur → items:[] SANS throw", async () => {
    server.use(
      http.get("*/v1/genres/", () =>
        HttpResponse.json({ detail: "Server Error" }, { status: 500 }),
      ),
    );

    const { items, dehydratedState } = await prefetchList(queryKeys.genres.all(), "/v1/genres/");

    expect(items).toEqual([]);
    expect(dehydratedState).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// prefetchLegal
// ---------------------------------------------------------------------------

describe("prefetchLegal", () => {
  it("succès → retourne { doc, dehydratedState } avec la donnée sous queryKeys.legal(key)", async () => {
    const fakeDoc = {
      title: "CGU",
      description: "Conditions.",
      slug: "terms",
      version: "2026-01-01",
    };
    server.use(http.get("*/v1/legal/terms/", () => HttpResponse.json(fakeDoc)));

    const { doc, dehydratedState } = await prefetchLegal("terms");

    expect(doc).toEqual(fakeDoc);

    // Vérifier que la clé queryKeys.legal("terms") est dans l'état déshydraté
    const raw = dehydratedState as {
      queries?: { queryKey: readonly unknown[]; state: { data: unknown } }[];
    };
    const entry = raw.queries?.find(
      (q) => JSON.stringify(q.queryKey) === JSON.stringify(queryKeys.legal("terms")),
    );
    expect(entry?.state.data).toEqual(fakeDoc);
  });

  it("erreur → doc:null SANS throw", async () => {
    server.use(
      http.get("*/v1/legal/privacy/", () =>
        HttpResponse.json({ detail: "Not found" }, { status: 404 }),
      ),
    );

    const { doc, dehydratedState } = await prefetchLegal("privacy");

    expect(doc).toBeNull();
    expect(dehydratedState).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Anti-drift : prefetchTaxonomyHub ↔ useGenre + useGamesByGenre
// ---------------------------------------------------------------------------

describe("anti-drift — prefetchTaxonomyHub ↔ useGenre + useGamesByGenre", () => {
  it("la donnée hydratée par prefetchTaxonomyHub est lue par useGenre sans refetch (clé alignée)", async () => {
    const fakeGenre = { id: 7, name: "Roguelite", slug: "roguelite", games_count: 3 };
    server.use(
      http.get("*/v1/genres/roguelite/", () => HttpResponse.json(fakeGenre)),
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );

    const { dehydratedState } = await prefetchTaxonomyHub(
      queryKeys.genres.detail,
      queryKeys.games.byGenre,
      "genres",
      "genre",
      "roguelite",
    );

    // On casse le refetch client : seule la donnée hydratée peut alimenter le hook
    server.use(
      http.get("*/v1/genres/roguelite/", () =>
        HttpResponse.json({ detail: "boom" }, { status: 500 }),
      ),
    );

    const renderClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={renderClient}>
        <MemoryRouter>
          <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => api.useGenre("roguelite"), { wrapper });

    // Si la clé du loader est alignée avec useGenre, la donnée est synchrone
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toMatchObject({ id: 7, name: "Roguelite" });
  });

  it("la donnée hydratée par prefetchTaxonomyHub est lue par useGamesByGenre sans refetch", async () => {
    const fakeGenre = { id: 8, name: "Platformer", slug: "platformer", games_count: 2 };
    const fakeGamesPage = {
      count: 1,
      next: null,
      previous: null,
      results: [{ id: 10, name: "Celeste", slug: "celeste" }],
    };
    server.use(
      http.get("*/v1/genres/platformer/", () => HttpResponse.json(fakeGenre)),
      http.get("*/v1/games/", () => HttpResponse.json(fakeGamesPage)),
    );

    const { dehydratedState } = await prefetchTaxonomyHub(
      queryKeys.genres.detail,
      queryKeys.games.byGenre,
      "genres",
      "genre",
      "platformer",
    );

    // On casse le refetch client pour les jeux
    server.use(
      http.get("*/v1/games/", () => HttpResponse.json({ detail: "boom" }, { status: 500 })),
    );

    const renderClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={renderClient}>
        <MemoryRouter>
          <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => api.useGamesByGenre(8), { wrapper });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data?.results).toHaveLength(1);
    expect(result.current.data?.results[0]).toMatchObject({ name: "Celeste" });
  });
});

// ---------------------------------------------------------------------------
// Côté client jsdom : pas de cache entre appels (2 appels → 2 fetches)
// ---------------------------------------------------------------------------

describe("ssrFetch côté client (jsdom) — pas de cache", () => {
  it("deux appels successifs au même chemin → 2 fetches distincts (pas de cache client)", async () => {
    let fetchCount = 0;
    server.use(
      http.get("*/v1/genres/unique-slug/", () => {
        fetchCount++;
        return HttpResponse.json({ id: 1, name: "Unique", slug: "unique-slug" });
      }),
    );

    // Deux QueryClients distincts forcent deux appels effectifs à ssrFetch
    await prefetchDetail(queryKeys.genres.detail, "genres", "unique-slug");
    await prefetchDetail(queryKeys.genres.detail, "genres", "unique-slug");

    expect(fetchCount).toBe(2);
  });
});
