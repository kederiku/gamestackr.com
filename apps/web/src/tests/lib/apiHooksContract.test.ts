/**
 * Test de contrat de `createApiHooks` (@gamestackr/api-client).
 *
 * Verrouille la surface PUBLIQUE de la factory : la liste exacte des hooks
 * retournés. TypeScript ne détecte PAS un hook accidentellement omis du spread
 * lors du découpage de hooks.ts par domaine (les consommateurs qui le
 * destructurent ne sont contraints qu'à l'usage). Ce test attrape l'omission.
 */

import { createApiHooks } from "@gamestackr/api-client";
import { describe, expect, it } from "vitest";
import * as webQueries from "@/api/queries";

const EXPECTED_HOOKS = [
  "useMe",
  "useLogin",
  "useLogout",
  "useRegister",
  "useVerifyEmail",
  "useResendVerification",
  "useUpdateProfile",
  "useExportData",
  "useDeleteAccount",
  "useAcceptTerms",
  "useLegalDocument",
  "useRecentGames",
  "useGamesByGenre",
  "useGamesByFranchise",
  "useGamesByTag",
  "useGamesByCompany",
  "useGamesByPlatform",
  "useGamesByAgeRating",
  "useGenres",
  "useGenre",
  "useFranchises",
  "useFranchise",
  "useTags",
  "useTag",
  "useCountries",
  "usePlatforms",
  "usePlatform",
  "useAgeRatings",
  "useAgeRating",
  "useGameYearRange",
  "useCompanies",
  "useStudios",
  "useCompany",
  "useGame",
  "usePrefetchGame",
  "useCompanyDevelopedGames",
  "useCompanyPublishedGames",
  "useCompanyGamesDecades",
  "usePlaylistsByGame",
  "usePlaylistsByCreator",
  "usePlaylistsByCreatorInfinite",
  "useCreatorGames",
  "useCreator",
  "useEligibleCreators",
  "useCreatorRowPlaylists",
  "useTrendingPlaylists",
  "usePlaylist",
  "useGamesInfinite",
  "useHomeRowQuery",
  "useWatchSessionsContinue",
  "useWatchSessionsHistory",
  "useWatchSessionsByPlaylist",
  "useUpsertWatchSession",
  "useResetWatchSession",
  "useDeleteWatchSession",
  "useBulkUpsertWatchSessions",
  "useClearAllWatchSessions",
  "useFavoritesList",
  "useToggleFavorite",
  "useDeleteFavorite",
  "useClearFavorites",
  "useBulkUpsertFavorites",
].sort();

describe("createApiHooks — contrat de surface", () => {
  it("expose exactement les 62 hooks attendus", () => {
    const hooks = createApiHooks({
      // Stubs minimaux : la factory définit les hooks sans les invoquer.
      fetcher: (async () => ({})) as never,
      auth: {} as never,
    });
    expect(Object.keys(hooks).sort()).toEqual(EXPECTED_HOOKS);
  });

  it("apps/web/src/api/queries.ts ré-expose TOUS les hooks de la factory", () => {
    // Garde-fou anti-omission silencieuse AU NIVEAU DE LA RÉ-EXPOSITION : le
    // destructuring nommé de queries.ts n'est pas vérifié par TypeScript (un
    // hook oublié devient indisponible sans erreur — c'est ce qui avait privé
    // le mobile de favoris/historique). Le web expose toute la surface.
    const reexported = Object.keys(webQueries)
      .filter((key) => key.startsWith("use"))
      .sort();
    expect(reexported).toEqual(EXPECTED_HOOKS);
  });
});
