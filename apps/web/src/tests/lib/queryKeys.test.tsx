/**
 * Contrat de la queryKeys factory + alignement loader SSR ↔ hook.
 *
 * WHY : `queryKeys` est la source de vérité unique des clés React Query, partagée
 *   par les hooks (api-client) ET les loaders SSR (routeData.ts). Si la clé qu'un
 *   loader hydrate diverge de celle que le hook lit, l'hydratation SSR casse en
 *   silence (double fetch + flash). Ces tests verrouillent (1) la forme des clés
 *   et (2) qu'une donnée hydratée sous la clé de la factory est bien lue par le
 *   hook correspondant — le mécanisme exact du SSR.
 */

import { queryKeys } from "@gamestackr/api-client";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { api } from "@/api/queries";

describe("queryKeys — forme des clés (lock anti-drift)", () => {
  it("produit les tuples attendus — domaines de base", () => {
    expect(queryKeys.me()).toEqual(["me"]);
    expect(queryKeys.games.detail("zelda")).toEqual(["games", "detail", "zelda"]);
    expect(queryKeys.games.byGenre(3)).toEqual(["games", "by-genre", 3]);
    expect(queryKeys.games.infinite("?ordering=-created_at")).toEqual([
      "games",
      "infinite",
      "?ordering=-created_at",
    ]);
    expect(queryKeys.companies.detail("fromsoft")).toEqual(["companies", "detail", "fromsoft"]);
    expect(queryKeys.creators.detail("vykker")).toEqual(["creators", "detail", "vykker"]);
    expect(queryKeys.playlists.detail(42)).toEqual(["playlists", "detail", 42]);
    expect(queryKeys.genres.all()).toEqual(["genres", "all"]);
    expect(queryKeys.ageRatings.detail("pegi-18")).toEqual(["age-ratings", "detail", "pegi-18"]);
    expect(queryKeys.favorites.all()).toEqual(["favorites"]);
    expect(queryKeys.watchSessions.byPlaylist(7)).toEqual(["watch-sessions", "by-playlist", 7]);
  });

  // Les tuples companies.developedGames / publishedGames sont à 6 éléments
  // (slug + decade + ordering + q). Ils sont les plus susceptibles de diverger
  // entre loader et hook — la moindre inversion de paramètre casse l'hydratation
  // SSR en silence. Ces cas figent la forme exacte.
  it("companies.developedGames — tuple à 6 éléments (slug, decade, ordering, q)", () => {
    expect(queryKeys.companies.developedGames("fromsoft", 2010, "-name", "dark")).toEqual([
      "companies",
      "developed-games",
      "fromsoft",
      2010,
      "-name",
      "dark",
    ]);
  });

  it("companies.developedGames — paramètres undefined préservés dans le tuple", () => {
    expect(queryKeys.companies.developedGames("fromsoft", undefined, undefined, undefined)).toEqual(
      ["companies", "developed-games", "fromsoft", undefined, undefined, undefined],
    );
  });

  it("companies.publishedGames — même structure que developedGames", () => {
    expect(queryKeys.companies.publishedGames("ea", 2020, "name", "fifa")).toEqual([
      "companies",
      "published-games",
      "ea",
      2020,
      "name",
      "fifa",
    ]);
  });

  it("companies.gamesDecades — tuple à 3 éléments", () => {
    expect(queryKeys.companies.gamesDecades("fromsoft")).toEqual([
      "companies",
      "games-decades",
      "fromsoft",
    ]);
  });

  it("companies.withGames — préfixe d'invalidation liste filtrée", () => {
    expect(queryKeys.companies.withGames()).toEqual(["companies", "with-games"]);
  });

  it("creators.games / creators.eligible / creators.rowPlaylists", () => {
    expect(queryKeys.creators.games("squeezie")).toEqual(["creators", "games", "squeezie"]);
    expect(queryKeys.creators.eligible(3)).toEqual(["creators", "eligible", 3]);
    expect(queryKeys.creators.rowPlaylists("squeezie")).toEqual([
      "creators",
      "row-playlists",
      "squeezie",
    ]);
  });

  it("playlists.byGame / byCreator / byCreatorInfinite / trending", () => {
    expect(queryKeys.playlists.byGame(1)).toEqual(["playlists", "by-game", 1]);
    expect(queryKeys.playlists.byCreator(2)).toEqual(["playlists", "by-creator", 2]);
    expect(queryKeys.playlists.byCreatorInfinite(2, "-created_at", 5)).toEqual([
      "playlists",
      "by-creator",
      "infinite",
      2,
      "-created_at",
      5,
    ]);
    expect(queryKeys.playlists.trending("week")).toEqual(["playlists", "trending", "week"]);
  });

  it("search.* — clés distinctes par query", () => {
    expect(queryKeys.search.all()).toEqual(["global-search"]);
    expect(queryKeys.search.games("zelda")).toEqual(["global-search", "games", "zelda"]);
    expect(queryKeys.search.companies("sony")).toEqual(["global-search", "companies", "sony"]);
    expect(queryKeys.search.creators("squeezie")).toEqual([
      "global-search",
      "creators",
      "squeezie",
    ]);
    expect(queryKeys.search.franchises("mario")).toEqual(["global-search", "franchises", "mario"]);
  });

  it("legal(key) — clé par document", () => {
    expect(queryKeys.legal("privacy")).toEqual(["legal", "privacy"]);
    expect(queryKeys.legal("terms")).toEqual(["legal", "terms"]);
  });

  it("feedback.formToken — clé unique (gcTime=0)", () => {
    expect(queryKeys.feedback.formToken()).toEqual(["feedback", "form-token"]);
  });

  it("watchSessions.continue / history / historyAll", () => {
    expect(queryKeys.watchSessions.continue()).toEqual(["watch-sessions", "continue"]);
    expect(queryKeys.watchSessions.historyAll()).toEqual(["watch-sessions", "history"]);
    expect(queryKeys.watchSessions.history(true)).toEqual(["watch-sessions", "history", true]);
    expect(queryKeys.watchSessions.history(false)).toEqual(["watch-sessions", "history", false]);
    expect(queryKeys.watchSessions.history("all")).toEqual(["watch-sessions", "history", "all"]);
  });

  it("countries.all", () => {
    expect(queryKeys.countries.all()).toEqual(["countries", "all"]);
  });

  it("games.recent / yearRange / byTag / byCompany / byPlatform / byAgeRating", () => {
    expect(queryKeys.games.recent()).toEqual(["games", "recent"]);
    expect(queryKeys.games.yearRange()).toEqual(["games", "year-range"]);
    expect(queryKeys.games.byTag(5)).toEqual(["games", "by-tag", 5]);
    expect(queryKeys.games.byCompany(10)).toEqual(["games", "by-company", 10]);
    expect(queryKeys.games.byPlatform(2)).toEqual(["games", "by-platform", 2]);
    expect(queryKeys.games.byAgeRating(3)).toEqual(["games", "by-age-rating", 3]);
  });

  it("favorites.list", () => {
    expect(queryKeys.favorites.list()).toEqual(["favorites", "list"]);
  });
});

describe("alignement loader ↔ hook (hydratation SSR)", () => {
  it("une donnée hydratée sous `queryKeys.games.detail(slug)` est lue par `api.useGame(slug)`", () => {
    const slug = "the-witcher-3";
    const seeded = { id: 1, name: "The Witcher 3", slug };

    // Côté loader : on écrit dans la clé de la factory (exactement ce que fait
    // `prefetchDetail(queryKeys.games.detail, …)`), puis on déshydrate.
    const loaderClient = new QueryClient();
    loaderClient.setQueryData(queryKeys.games.detail(slug), seeded);
    const dehydratedState = dehydrate(loaderClient);

    // Côté rendu : le hook lit SA clé. S'il lit la même que le loader a écrite,
    // la donnée est disponible immédiatement (pas de loading, pas de refetch).
    const renderClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={renderClient}>
        <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => api.useGame(slug), { wrapper });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(seeded);
  });

  // Anti-drift companies.detail : le loader SSR de la fiche studio utilise
  // `prefetchDetail(queryKeys.companies.detail, "companies", slug)` — si la clé
  // diverge de celle que `api.useCompany(slug)` lit, l'hydratation casse en silence.
  it("une donnée hydratée sous `queryKeys.companies.detail(slug)` est lue par `api.useCompany(slug)`", () => {
    const slug = "team-cherry";
    const seeded = { id: 1, name: "Team Cherry", slug, games_count: 1 };

    const loaderClient = new QueryClient();
    loaderClient.setQueryData(queryKeys.companies.detail(slug), seeded);
    const dehydratedState = dehydrate(loaderClient);

    const renderClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={renderClient}>
        <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => api.useCompany(slug), { wrapper });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(seeded);
  });

  // Anti-drift genres.detail : le loader SSR de la fiche genre (prefetchTaxonomyHub)
  // utilise `queryKeys.genres.detail` — si la clé diverge de celle que
  // `api.useGenre(slug)` lit, l'hydratation casse en silence.
  it("une donnée hydratée sous `queryKeys.genres.detail(slug)` est lue par `api.useGenre(slug)`", () => {
    const slug = "metroidvania";
    const seeded = { id: 1, name: "Metroidvania", slug, games_count: 5 };

    const loaderClient = new QueryClient();
    loaderClient.setQueryData(queryKeys.genres.detail(slug), seeded);
    const dehydratedState = dehydrate(loaderClient);

    const renderClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={renderClient}>
        <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => api.useGenre(slug), { wrapper });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(seeded);
  });
});
