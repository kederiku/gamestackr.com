import { useQuery } from "@tanstack/react-query";
import { catalogLists, taxonomyHubs } from "../catalog/taxonomies";
import type { ApiHooksDeps } from "./deps";

/** Hooks taxonomies : genres, franchises, tags, pays, plateformes, ratings.
 *  Les `*Detail` servent les pages hub `/<taxonomy>/<slug>` (description +
 *  games_count) ; les listes restent minimalistes. */
export function createTaxonomyHooks({ fetcher }: ApiHooksDeps) {
  function useGenre(slug: string | undefined) {
    return useQuery({ ...taxonomyHubs.genres.detail(fetcher, slug), enabled: Boolean(slug) });
  }

  function useFranchise(slug: string | undefined) {
    return useQuery({ ...taxonomyHubs.franchises.detail(fetcher, slug), enabled: Boolean(slug) });
  }

  function useTag(slug: string | undefined) {
    return useQuery({ ...taxonomyHubs.tags.detail(fetcher, slug), enabled: Boolean(slug) });
  }

  function usePlatform(slug: string | undefined) {
    return useQuery({ ...taxonomyHubs.platforms.detail(fetcher, slug), enabled: Boolean(slug) });
  }

  function useAgeRatings() {
    return useQuery(catalogLists.ageRatings(fetcher));
  }

  function useAgeRating(slug: string | undefined) {
    return useQuery({ ...taxonomyHubs.ageRatings.detail(fetcher, slug), enabled: Boolean(slug) });
  }

  function useGenres() {
    return useQuery(catalogLists.genres(fetcher));
  }

  function useFranchises() {
    return useQuery(catalogLists.franchises(fetcher));
  }

  function useTags() {
    return useQuery(catalogLists.tags(fetcher));
  }

  function useCountries() {
    return useQuery(catalogLists.countries(fetcher));
  }

  function usePlatforms() {
    return useQuery(catalogLists.platforms(fetcher));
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
