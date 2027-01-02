import {
  type ApiFetch,
  type PaginatedGames,
  queryKeys,
  taxonomyHubs,
} from "@gamestackr/api-client";
import { STALE_TIMES } from "@gamestackr/constants";

/** La fiche web commence au premier épisode. Le cache des recommandations
 * de la fiche jeu conserve son ordre d'ajout au catalogue. */
export const franchiseHub = {
  detail: taxonomyHubs.franchises.detail,
  games(fetcher: ApiFetch, id: number | undefined) {
    const ordering = "first_release_year";
    return {
      queryKey: [...queryKeys.games.byFranchise(id), { ordering }] as const,
      queryFn: () => fetcher<PaginatedGames>(`/v1/games/?franchise=${id}&ordering=${ordering}`),
      staleTime: STALE_TIMES.catalog,
    };
  },
};
