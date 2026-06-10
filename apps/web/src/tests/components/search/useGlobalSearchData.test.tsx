/**
 * Tests unitaires de `useGlobalSearchData` (agrégation des 4 queries de
 * recherche globale, sans monter le modal).
 *
 * Depuis la migration vers la factory (`api.useGlobalSearch`), le fetch vit
 * dans `@gamestackr/api-client` (hooks/search.ts) : ces tests verrouillent
 * (1) le contrat de retour du hook (results / flatItems / flags) consommé par
 * `GlobalSearchPanel`, et (2) les clés de cache `["global-search", …]` —
 * inchangées par le refactor (même identité de cache qu'avant).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { useGlobalSearchData } from "@/components/search/useGlobalSearchData";
import { mockApiError } from "../../utils";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
}

describe("useGlobalSearchData", () => {
  it("ne fetch rien tant que isSearching=false", () => {
    const { queryClient, wrapper } = createWrapper();
    const { result } = renderHook(() => useGlobalSearchData("ho", false), { wrapper });

    expect(result.current.isFetching).toBe(false);
    expect(result.current.results).toEqual({
      games: [],
      companies: [],
      creators: [],
      franchises: [],
    });
    expect(result.current.hasAnyResult).toBe(false);
    expect(result.current.firstQueryHasData).toBe(false);
    // Aucune donnée en cache : les queries sont `enabled: false`.
    expect(queryClient.getQueriesData({ queryKey: ["global-search"] })).toHaveLength(4);
    for (const [, data] of queryClient.getQueriesData({ queryKey: ["global-search"] })) {
      expect(data).toBeUndefined();
    }
  });

  it("agrège les 4 endpoints en results + flatItems (ordre games → companies → creators → franchises)", async () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useGlobalSearchData("hollow", true), { wrapper });

    await waitFor(() => expect(result.current.isFetching).toBe(false));

    // MSW : /v1/games/ filtre par ?search= ("Hollow Knight" matche) ; les
    // 3 autres endpoints renvoient leur fixture unique sans filtrer.
    expect(result.current.results.games.map((g) => g.slug)).toEqual(["hollow-knight"]);
    expect(result.current.results.companies.map((c) => c.slug)).toEqual(["team-cherry"]);
    expect(result.current.isError).toBe(false);
    expect(result.current.hasAnyResult).toBe(true);
    expect(result.current.firstQueryHasData).toBe(true);

    // flatItems : liste plate pour la nav clavier, sections dans l'ordre.
    const kinds = result.current.flatItems.map((i) => i.kind);
    expect(kinds.indexOf("game")).toBeLessThan(kinds.indexOf("company"));
    expect(result.current.flatItems[0]).toEqual({ kind: "game", slug: "hollow-knight" });
    expect(kinds).toContain("creator");
    expect(kinds).toContain("franchise");
  });

  it("écrit dans les clés de cache historiques [global-search, <section>, <query>]", async () => {
    const { queryClient, wrapper } = createWrapper();
    const { result } = renderHook(() => useGlobalSearchData("hollow", true), { wrapper });

    await waitFor(() => expect(result.current.isFetching).toBe(false));

    // Verrou anti-régression : le refactor vers la factory ne doit PAS changer
    // l'identité de cache (mêmes clés qu'avant, préfixe `global-search`).
    expect(queryClient.getQueryData(["global-search", "games", "hollow"])).toBeDefined();
    expect(queryClient.getQueryData(["global-search", "companies", "hollow"])).toBeDefined();
    expect(queryClient.getQueryData(["global-search", "creators", "hollow"])).toBeDefined();
    expect(queryClient.getQueryData(["global-search", "franchises", "hollow"])).toBeDefined();
  });

  it("isError=true dès qu'un endpoint échoue (réseau / 5xx)", async () => {
    mockApiError("get", "/v1/creators/", 500);
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useGlobalSearchData("hollow", true), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    // Les sections qui ont répondu restent exploitables (état partiel).
    await waitFor(() => expect(result.current.results.games.length).toBeGreaterThan(0));
    expect(result.current.results.creators).toEqual([]);
  });
});
