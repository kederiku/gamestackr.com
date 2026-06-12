/**
 * Hook de données de l'écran de recherche globale — agrégation des 4 queries.
 *
 * WHY : miroir mobile de `apps/web/src/components/search/useGlobalSearchData.ts`.
 *   Le FETCH vit dans la factory partagée (`api.useGlobalSearch` — clés
 *   `queryKeys.search.*`, staleTime partagé, cf.
 *   `packages/api-client/src/hooks/search.ts`), ce hook ne garde que
 *   l'AGRÉGATION spécifique à l'écran (résultats typés par catégorie). Pas de
 *   `flatItems` ici : la nav clavier ↑↓ du modal web n'a pas d'équivalent
 *   tactile.
 * STRUCTURE :
 *   - `api.useGlobalSearch` : 4 queries (games, companies, creators,
 *     franchises), chaque endpoint a son propre cache TanStack
 *   - `enabled: isSearching` → pas de fetch tant que la query est < 2 chars
 *   - `results` mémoizé : tableaux typés par catégorie
 * RETOURNE :
 *   - `results: SearchResults` (4 arrays par catégorie)
 *   - `isFetching: boolean` (au moins un endpoint fetch en cours)
 *   - `isError: boolean` (au moins un endpoint a échoué — réseau / 5xx)
 *   - `hasAnyResult: boolean` (au moins un item dans n'importe quelle section)
 *   - `firstQueryHasData: boolean` (la 1ère query a répondu — évite le flash
 *     « aucun résultat » pendant le tout premier fetch)
 * DEPS : `api.useGlobalSearch` (@gamestackr/api-client), types API.
 */

import type { components } from "@gamestackr/api-types";
import { useMemo } from "react";
import { api } from "@/api/queries";

type Game = components["schemas"]["Game"];

/** Type d'entité navigable depuis la recherche — mêmes 4 cibles que le web. */
export type SearchEntityKind = "game" | "company" | "creator" | "franchise";

export interface SearchResults {
  games: Game[];
  companies: Array<{ slug: string; name: string }>;
  creators: Array<{ slug: string; name: string }>;
  franchises: Array<{ slug: string; name: string }>;
}

export function useGlobalSearchData(debouncedQuery: string, isSearching: boolean) {
  // 4 fetches en parallèle via la factory. Chaque endpoint a son propre
  // throttle / cache TanStack.
  const queries = api.useGlobalSearch(debouncedQuery, isSearching);

  const isFetching = queries.some((q) => q.isFetching);
  // Au moins un des 4 endpoints a échoué (réseau / 5xx). Permet à l'écran
  // d'afficher un feedback d'erreur plutôt qu'un corps entièrement vide.
  const isError = queries.some((q) => q.isError);

  const results: SearchResults = useMemo(
    () => ({
      games: (queries[0]?.data?.results as Game[] | undefined) ?? [],
      companies: (queries[1]?.data?.results as SearchResults["companies"] | undefined) ?? [],
      creators: (queries[2]?.data?.results as SearchResults["creators"] | undefined) ?? [],
      franchises: (queries[3]?.data?.results as SearchResults["franchises"] | undefined) ?? [],
    }),
    [queries],
  );

  const hasAnyResult =
    results.games.length > 0 ||
    results.companies.length > 0 ||
    results.creators.length > 0 ||
    results.franchises.length > 0;

  // Pour le no-results : on attend que la 1ère query ait des data (sinon
  // `!hasAnyResult` serait true en début de fetch et flasherait le no-results).
  const firstQueryHasData = Boolean(queries[0]?.data);

  return { results, isFetching, isError, hasAnyResult, firstQueryHasData };
}
