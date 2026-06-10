import type { components } from "@gamestackr/api-types";
import { STALE_TIMES } from "@gamestackr/constants";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { queryKeys } from "../queryKeys";
import type { GameDetail, InfiniteFilters, PaginatedGames } from "../types";
import { extractRelativePath } from "../utils";
import type { ApiHooksDeps } from "./deps";

export type GameYearRange = components["schemas"]["GameYearRange"];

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

/** Hooks catalogs : jeux (par taxonomy, détail, year-range) + browse infini. */
export function createCatalogHooks({ fetcher }: ApiHooksDeps) {
  function useRecentGames() {
    return useQuery({
      queryKey: queryKeys.games.recent(),
      queryFn: () => fetcher<PaginatedGames>("/v1/games/?ordering=-created_at"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByGenre(id: number | undefined) {
    return useQuery({
      queryKey: queryKeys.games.byGenre(id),
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?genre=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByFranchise(id: number | undefined) {
    return useQuery({
      queryKey: queryKeys.games.byFranchise(id),
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?franchise=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByTag(id: number | undefined) {
    return useQuery({
      queryKey: queryKeys.games.byTag(id),
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?tag=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByCompany(id: number | undefined) {
    return useQuery({
      queryKey: queryKeys.games.byCompany(id),
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?company=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByPlatform(id: number | undefined) {
    return useQuery({
      queryKey: queryKeys.games.byPlatform(id),
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?platform=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGamesByAgeRating(id: number | undefined) {
    return useQuery({
      queryKey: queryKeys.games.byAgeRating(id),
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?age_rating=${id}&ordering=-created_at`),
      enabled: id !== undefined,
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGameYearRange() {
    // Bornes globales [min, max] de first_release_year. Cache long côté HTTP
    // (3600s) ; staleTime catalog évite les refetch redondants entre routes.
    return useQuery({
      queryKey: queryKeys.games.yearRange(),
      queryFn: () => fetcher<GameYearRange>("/v1/games/year-range/"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGame(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.games.detail(slug),
      queryFn: () => fetcher<GameDetail>(`/v1/games/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePrefetchGame() {
    const queryClient = useQueryClient();
    return (slug: string | undefined) => {
      if (!slug) return;
      queryClient.prefetchQuery({
        queryKey: queryKeys.games.detail(slug),
        queryFn: () => fetcher<GameDetail>(`/v1/games/${encodeURIComponent(slug)}/`),
        staleTime: STALE_TIMES.catalog,
      });
    };
  }

  function useGamesInfinite(filters: InfiniteFilters) {
    // `queryString` est la sérialisation canonique des filtres (mêmes filtres
    // → même string, ordre des clés déterministe via URLSearchParams). On
    // l'utilise comme queryKey plutôt que l'objet `filters` : clé lisible dans
    // les Devtools (`?genre=1&ordering=...` vs un objet imbriqué) et identité
    // de cache strictement fondée sur ce qui part dans l'URL.
    const queryString = buildQueryString(filters);
    return useInfiniteQuery({
      queryKey: queryKeys.games.infinite(queryString),
      queryFn: ({ pageParam }: { pageParam?: string }) => {
        // Cursor pagination : le serveur renvoie `next` avec le cursor encodé,
        // on suit cette URL telle quelle (et on retombe sur l'origin courant).
        const url = pageParam ? extractRelativePath(pageParam) : `/v1/games/?${queryString}`;
        return fetcher<PaginatedGames>(url);
      },
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.next ?? undefined,
      staleTime: STALE_TIMES.catalog,
      placeholderData: keepPreviousData,
    });
  }

  /** Données + handlers prêts à brancher sur `<Carousel>` pour les rows home.
   * Wrapper autour de `useGamesInfinite` qui aplatit les pages cursor en un
   * seul tableau mémoïsé + applique un cap optionnel (active alors le seamless
   * loop dès la limite atteinte). Même contrat web + mobile. */
  function useHomeRowQuery(filters: InfiniteFilters, options?: { cap?: number }) {
    const query = useGamesInfinite(filters);
    const cap = options?.cap;

    const games = useMemo(() => {
      const flat = query.data?.pages.flatMap((p) => p.results) ?? [];
      return cap !== undefined ? flat.slice(0, cap) : flat;
    }, [query.data, cap]);

    const totalLoaded = query.data?.pages.reduce((n, p) => n + p.results.length, 0) ?? 0;
    const capReached = cap !== undefined && totalLoaded >= cap;

    return {
      games,
      isLoading: query.isLoading,
      onLoadMore: capReached ? undefined : query.fetchNextPage,
      hasNextPage: !capReached && query.hasNextPage,
      isFetchingNextPage: query.isFetchingNextPage,
    };
  }

  return {
    useRecentGames,
    useGamesByGenre,
    useGamesByFranchise,
    useGamesByTag,
    useGamesByCompany,
    useGamesByPlatform,
    useGamesByAgeRating,
    useGameYearRange,
    useGame,
    usePrefetchGame,
    useGamesInfinite,
    useHomeRowQuery,
  };
}
