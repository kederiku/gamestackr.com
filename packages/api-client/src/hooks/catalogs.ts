import type { components } from "@gamestackr/api-types";
import { STALE_TIMES } from "@gamestackr/constants";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { gameDetailQuery, gamesInfiniteQuery } from "../catalog/games";
import { taxonomyHubs } from "../catalog/taxonomies";
import { queryKeys } from "../queryKeys";
import type { InfiniteFilters, PaginatedGames } from "../types";
import type { ApiHooksDeps } from "./deps";

export type GameYearRange = components["schemas"]["GameYearRange"];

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
    return useQuery({ ...taxonomyHubs.genres.games(fetcher, id), enabled: id !== undefined });
  }

  function useGamesByFranchise(id: number | undefined) {
    return useQuery({ ...taxonomyHubs.franchises.games(fetcher, id), enabled: id !== undefined });
  }

  function useGamesByTag(id: number | undefined) {
    return useQuery({ ...taxonomyHubs.tags.games(fetcher, id), enabled: id !== undefined });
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
    return useQuery({ ...taxonomyHubs.platforms.games(fetcher, id), enabled: id !== undefined });
  }

  function useGamesByAgeRating(id: number | undefined) {
    return useQuery({ ...taxonomyHubs.ageRatings.games(fetcher, id), enabled: id !== undefined });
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
    return useQuery({ ...gameDetailQuery(fetcher, slug), enabled: Boolean(slug) });
  }

  function usePrefetchGame() {
    const queryClient = useQueryClient();
    return (slug: string | undefined) => {
      if (slug) queryClient.prefetchQuery(gameDetailQuery(fetcher, slug));
    };
  }

  function useGamesInfinite(filters: InfiniteFilters) {
    return useInfiniteQuery({
      ...gamesInfiniteQuery(fetcher, filters),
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
