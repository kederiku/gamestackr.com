import {
  type ApiFetch,
  type Game,
  type PaginatedGames,
  queryKeys,
  taxonomyHubs,
} from "@gamestackr/api-client";
import { STALE_TIMES } from "@gamestackr/constants";

/** La fiche web commence au premier épisode. Le cache des recommandations
 * de la fiche jeu conserve son ordre d'ajout au catalogue. */
export const franchiseHub = {
  detail: taxonomyHubs.franchises.detail,
  games(
    fetcher: ApiFetch,
    id: number | undefined,
    {
      ordering = "first_release_year",
      category,
      search,
    }: {
      ordering?: string;
      category?: Game["category"];
      search?: string;
    } = {},
  ) {
    const params = new URLSearchParams({ franchise: String(id), ordering });
    if (category) params.set("category", category);
    if (search) params.set("search", search);
    return {
      queryKey: [
        ...queryKeys.games.byFranchise(id),
        { ordering, category, search: search || undefined },
      ] as const,
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?${params}`),
      staleTime: STALE_TIMES.catalog,
    };
  },
};
