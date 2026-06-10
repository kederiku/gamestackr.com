import { STALE_TIMES } from "@gamestackr/constants";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type {
  AgeRating,
  AgeRatingDetail,
  Country,
  Franchise,
  FranchiseDetail,
  Genre,
  GenreDetail,
  Platform,
  PlatformDetail,
  Tag,
  TagDetail,
} from "../types";
import { fetchAllPages } from "../utils";
import type { ApiHooksDeps } from "./deps";

/** Hooks taxonomies : genres, franchises, tags, pays, plateformes, ratings.
 *  Les `*Detail` servent les pages hub `/<taxonomy>/<slug>` (description +
 *  games_count) ; les listes restent minimalistes. */
export function createTaxonomyHooks({ fetcher }: ApiHooksDeps) {
  function useGenre(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.genres.detail(slug),
      queryFn: () => fetcher<GenreDetail>(`/v1/genres/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useFranchise(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.franchises.detail(slug),
      queryFn: () => fetcher<FranchiseDetail>(`/v1/franchises/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useTag(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.tags.detail(slug),
      queryFn: () => fetcher<TagDetail>(`/v1/tags/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlatform(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.platforms.detail(slug),
      queryFn: () => fetcher<PlatformDetail>(`/v1/platforms/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useAgeRatings() {
    // Liste complète des classifications PEGI/ESRB/USK/CERO. Volume très
    // raisonnable (~21 ratings), staleTime catalog → 1 fetch.
    return useQuery({
      queryKey: queryKeys.ageRatings.all(),
      queryFn: () =>
        fetchAllPages<AgeRating>(fetcher, "/v1/age-ratings/?ordering=organization,code"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useAgeRating(slug: string | undefined) {
    return useQuery({
      queryKey: queryKeys.ageRatings.detail(slug),
      queryFn: () => fetcher<AgeRatingDetail>(`/v1/age-ratings/${encodeURIComponent(slug ?? "")}/`),
      enabled: Boolean(slug),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useGenres() {
    return useQuery({
      queryKey: queryKeys.genres.all(),
      queryFn: () => fetchAllPages<Genre>(fetcher, "/v1/genres/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useFranchises() {
    return useQuery({
      queryKey: queryKeys.franchises.all(),
      queryFn: () => fetchAllPages<Franchise>(fetcher, "/v1/franchises/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useTags() {
    return useQuery({
      queryKey: queryKeys.tags.all(),
      queryFn: () => fetchAllPages<Tag>(fetcher, "/v1/tags/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function useCountries() {
    // Liste des pays — très stable, on cache longtemps. Utilisé pour résoudre
    // les codes ISO (ex: ["DE", "AT"]) en objets Country avec drapeau et nom.
    return useQuery({
      queryKey: queryKeys.countries.all(),
      queryFn: () => fetchAllPages<Country>(fetcher, "/v1/countries/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  function usePlatforms() {
    // Toutes les plateformes (PS5, Switch, etc.) pour la section Platform du
    // browse. Stable, page size large via TaxonomyPagination.
    return useQuery({
      queryKey: queryKeys.platforms.all(),
      queryFn: () => fetchAllPages<Platform>(fetcher, "/v1/platforms/?ordering=name"),
      staleTime: STALE_TIMES.catalog,
    });
  }

  return {
    useGenres,
    useGenre,
    useFranchises,
    useFranchise,
    useTags,
    useTag,
    useCountries,
    usePlatforms,
    usePlatform,
    useAgeRatings,
    useAgeRating,
  };
}
