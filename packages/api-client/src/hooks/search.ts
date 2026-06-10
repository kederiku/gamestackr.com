import { STALE_TIMES } from "@gamestackr/constants";
import { useQueries } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type {
  PaginatedCompanies,
  PaginatedCreators,
  PaginatedFranchises,
  PaginatedGames,
} from "../types";
import type { ApiHooksDeps } from "./deps";

/** Plafond de résultats par catégorie dans la recherche globale (`page_size`). */
const PER_CATEGORY_LIMIT = 5;

/** Hooks recherche globale : 4 endpoints (games, companies, creators,
 *  franchises) interrogés en parallèle pour le modal de recherche. */
export function createSearchHooks({ fetcher }: ApiHooksDeps) {
  /**
   * 4 queries parallèles — un cache TanStack par endpoint (clés
   * `queryKeys.search.*`, staleTime `STALE_TIMES.user` = 30s : résultats
   * frais sans re-fetch à chaque réouverture du modal). `enabled` est piloté
   * par l'appelant (debounce + longueur minimale de la query côté UI).
   *
   * Retourne le tableau `useQueries` brut (tuple typé, dans l'ordre : games,
   * companies, creators, franchises) — l'agrégation spécifique au panel
   * (results par catégorie, flat list pour la nav clavier) reste côté app.
   */
  function useGlobalSearch(query: string, enabled: boolean) {
    const search = encodeURIComponent(query);
    return useQueries({
      queries: [
        {
          queryKey: queryKeys.search.games(query),
          queryFn: () =>
            fetcher<PaginatedGames>(`/v1/games/?search=${search}&page_size=${PER_CATEGORY_LIMIT}`),
          enabled,
          staleTime: STALE_TIMES.user,
        },
        {
          queryKey: queryKeys.search.companies(query),
          queryFn: () =>
            fetcher<PaginatedCompanies>(
              `/v1/companies/?search=${search}&page_size=${PER_CATEGORY_LIMIT}`,
            ),
          enabled,
          staleTime: STALE_TIMES.user,
        },
        {
          queryKey: queryKeys.search.creators(query),
          queryFn: () =>
            fetcher<PaginatedCreators>(
              `/v1/creators/?search=${search}&page_size=${PER_CATEGORY_LIMIT}`,
            ),
          enabled,
          staleTime: STALE_TIMES.user,
        },
        {
          queryKey: queryKeys.search.franchises(query),
          queryFn: () =>
            fetcher<PaginatedFranchises>(
              `/v1/franchises/?search=${search}&page_size=${PER_CATEGORY_LIMIT}`,
            ),
          enabled,
          staleTime: STALE_TIMES.user,
        },
      ],
    });
  }

  return { useGlobalSearch };
}
