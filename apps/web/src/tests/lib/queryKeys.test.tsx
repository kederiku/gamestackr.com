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
  it("produit les tuples attendus", () => {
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
});
