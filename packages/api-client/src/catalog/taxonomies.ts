import { STALE_TIMES } from "@gamestackr/constants";
import { queryKeys } from "../queryKeys";
import type {
  AgeRating,
  AgeRatingDetail,
  ApiFetch,
  Company,
  Country,
  Franchise,
  FranchiseDetail,
  Genre,
  GenreDetail,
  PaginatedGames,
  Platform,
  PlatformDetail,
  Tag,
  TagDetail,
} from "../types";
import { fetchAllPages } from "../utils";

/** Les hooks et les loaders utilisent exactement les mêmes URL et clés.
 * Seul le transport diffère (client authentifié ou lecture publique SSR). */
function list<T>(queryKey: readonly string[], url: string) {
  return (fetcher: ApiFetch) => ({
    queryKey,
    queryFn: () => fetchAllPages<T>(fetcher, url),
    staleTime: STALE_TIMES.catalog,
  });
}

export const catalogLists = {
  genres: list<Genre>(queryKeys.genres.all(), "/v1/genres/?ordering=name"),
  franchises: list<Franchise>(queryKeys.franchises.all(), "/v1/franchises/?ordering=name"),
  tags: list<Tag>(queryKeys.tags.all(), "/v1/tags/?ordering=name"),
  platforms: list<Platform>(queryKeys.platforms.all(), "/v1/platforms/?ordering=name"),
  countries: list<Country>(queryKeys.countries.all(), "/v1/countries/?ordering=name"),
  ageRatings: list<AgeRating>(
    queryKeys.ageRatings.all(),
    "/v1/age-ratings/?ordering=organization,code",
  ),
  companies: list<Company>(queryKeys.companies.all(), "/v1/companies/?ordering=name"),
  studios: list<Company>(
    queryKeys.companies.withGames(),
    "/v1/companies/?has_games=true&ordering=name",
  ),
};

function hub<T>(
  entity: string,
  filter: string,
  detailKey: (slug: string | undefined) => readonly unknown[],
  gamesKey: (id: number | undefined) => readonly unknown[],
) {
  return {
    detail(fetcher: ApiFetch, slug: string | undefined) {
      return {
        queryKey: detailKey(slug),
        queryFn: () => fetcher<T>(`/v1/${entity}/${encodeURIComponent(slug ?? "")}/`),
        staleTime: STALE_TIMES.catalog,
      };
    },
    games(fetcher: ApiFetch, id: number | undefined) {
      return {
        queryKey: gamesKey(id),
        queryFn: () => fetcher<PaginatedGames>(`/v1/games/?${filter}=${id}&ordering=-created_at`),
        staleTime: STALE_TIMES.catalog,
      };
    },
  };
}

export type TaxonomyHub<T> = ReturnType<typeof hub<T>>;

export const taxonomyHubs = {
  genres: hub<GenreDetail>("genres", "genre", queryKeys.genres.detail, queryKeys.games.byGenre),
  franchises: hub<FranchiseDetail>(
    "franchises",
    "franchise",
    queryKeys.franchises.detail,
    queryKeys.games.byFranchise,
  ),
  tags: hub<TagDetail>("tags", "tag", queryKeys.tags.detail, queryKeys.games.byTag),
  platforms: hub<PlatformDetail>(
    "platforms",
    "platform",
    queryKeys.platforms.detail,
    queryKeys.games.byPlatform,
  ),
  ageRatings: hub<AgeRatingDetail>(
    "age-ratings",
    "age_rating",
    queryKeys.ageRatings.detail,
    queryKeys.games.byAgeRating,
  ),
};
