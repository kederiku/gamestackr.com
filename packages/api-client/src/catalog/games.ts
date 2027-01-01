import { STALE_TIMES } from "@gamestackr/constants";
import { queryKeys } from "../queryKeys";
import type { ApiFetch, GameDetail, InfiniteFilters, PaginatedGames } from "../types";
import { extractRelativePath } from "../utils";

/** Sérialisation canonique des filtres browse → query string (ordre déterministe
 *  via URLSearchParams). Sert de queryKey lisible pour `useGamesInfinite`. */
function buildQueryString(filters: InfiniteFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.ordering) params.set("ordering", filters.ordering);
  if (filters.franchise !== undefined) params.set("franchise", String(filters.franchise));
  // @deprecated `year` — gardé pour la rétro-compat des callers existants ;
  // les nouveaux callers doivent utiliser year_min / year_max.
  if (filters.year !== undefined) params.set("year", String(filters.year));
  if (filters.year_min !== undefined) params.set("year_min", String(filters.year_min));
  if (filters.year_max !== undefined) params.set("year_max", String(filters.year_max));
  if (filters.category) params.set("category", filters.category);
  if (filters.macroRegion) params.set("macro_region", filters.macroRegion);
  if (filters.worldwide !== undefined) params.set("worldwide", String(filters.worldwide));
  if (filters.genres) {
    for (const id of filters.genres) params.append("genre", String(id));
  }
  if (filters.tags) {
    for (const id of filters.tags) params.append("tag", String(id));
  }
  if (filters.platforms) {
    for (const id of filters.platforms) params.append("platform", String(id));
  }
  if (filters.companies) {
    for (const id of filters.companies) params.append("company", String(id));
  }
  if (filters.countries) {
    for (const code of filters.countries) params.append("country", code);
  }
  return params.toString();
}

export function gamesInfiniteQuery(fetcher: ApiFetch, filters: InfiniteFilters) {
  const queryString = buildQueryString(filters);
  return {
    queryKey: queryKeys.games.infinite(queryString),
    queryFn: ({ pageParam }: { pageParam?: string }) => {
      // Suivre le curseur du serveur en conservant l'origine de l'application.
      const url = pageParam ? extractRelativePath(pageParam) : `/v1/games/?${queryString}`;
      return fetcher<PaginatedGames>(url);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage: PaginatedGames) => lastPage.next ?? undefined,
    staleTime: STALE_TIMES.catalog,
  };
}

export function gameDetailQuery(fetcher: ApiFetch, slug: string | undefined) {
  return {
    queryKey: queryKeys.games.detail(slug),
    queryFn: () => fetcher<GameDetail>(`/v1/games/${encodeURIComponent(slug ?? "")}/`),
    staleTime: STALE_TIMES.catalog,
  };
}
