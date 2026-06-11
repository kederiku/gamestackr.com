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
  "useCompleteTwoFactorLogin",
  "useLogout",
  "useRegister",
  "useVerifyEmail",
  "useRequestEmailCode",
  "useResendVerification",
  "useRequestPasswordReset",
  "useConfirmPasswordReset",
  "useChangePassword",
  "useTotpSetup",
  "useTotpConfirm",
  "useTotpDisable",
  "useRegenerateRecoveryCodes",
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
  "useGlobalSearch",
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
  "useFeedbackFormToken",
  "useSubmitContact",
  "useSubmitReport",
].sort();

describe("createApiHooks — contrat de surface", () => {
  it("expose exactement les 63 hooks attendus", () => {
    const hooks = createApiHooks({
      // Stubs minimaux : la factory définit les hooks sans les invoquer.
      fetcher: (async () => ({})) as never,
      auth: {} as never,
    });
    expect(Object.keys(hooks).sort()).toEqual(EXPECTED_HOOKS);
  });

  it("apps/web/src/api/queries.ts expose toute la factory via `api`", () => {
    // Surface UNIQUE `api` (plus de destructuring nommé) : on vérifie qu'elle
    // couvre TOUTE la factory → aucun hook n'est indisponible côté app. C'est ce
    // qui élimine la classe d'omission silencieuse (un hook ajouté à la factory
    // est immédiatement accessible via `api.*`).
    expect(Object.keys(webQueries.api).sort()).toEqual(EXPECTED_HOOKS);
  });
});
