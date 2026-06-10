/**
 * Hooks TanStack Query de l'app web — instanciation de la factory `createApiHooks`.
 *
 * WHY : la factory `createApiHooks` (packagée dans `@gamestackr/api-client`)
 *   définit TOUS les hooks (queries + mutations) en termes génériques. Web
 *   et mobile partagent la même logique de cache et de query keys. Cette
 *   factory prend en paramètres :
 *   1. un `fetcher` (notre `apiFetch` avec retry refresh)
 *   2. un `auth` adapter (login / logout / fetchCurrentUser)
 *   et retourne tous les hooks prêts à l'emploi.
 * USAGE : `import { useGame, useGamesInfinite } from "@/api/queries"`.
 *   L'objet `api` (`api.useGame(...)`) est aussi exporté — forme cible vers
 *   laquelle migrer les call-sites (cf. chantier « contrats partagés »). Les
 *   exports nommés restent la surface historique consommée par l'app.
 * GARDE-FOU : le destructuring nommé n'est PAS vérifié par TypeScript (oublier
 *   un hook ajouté à la factory le rend silencieusement indisponible — c'est ce
 *   qui avait privé le mobile de favoris/historique). `apiHooksContract.test.ts`
 *   verrouille désormais que cette ré-exposition couvre TOUTE la factory.
 */

import { type AuthAdapter, createApiHooks } from "@gamestackr/api-client";
import {
  deleteAccountRequest,
  fetchCurrentUser,
  loginRequest,
  logoutRequest,
  registerRequest,
} from "./auth";
import { apiFetch } from "./client";

const auth: AuthAdapter = {
  fetchCurrentUser,
  login: loginRequest,
  register: registerRequest,
  logout: logoutRequest,
  deleteAccount: deleteAccountRequest,
};

export const api = createApiHooks({ fetcher: apiFetch, auth });

export const {
  useMe,
  useLogin,
  useLogout,
  useRegister,
  useVerifyEmail,
  useResendVerification,
  useUpdateProfile,
  useExportData,
  useDeleteAccount,
  useAcceptTerms,
  useLegalDocument,
  useRecentGames,
  useGamesByGenre,
  useGamesByFranchise,
  useGamesByTag,
  useGamesByCompany,
  useGamesByPlatform,
  useGamesByAgeRating,
  useHomeRowQuery,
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
  useGameYearRange,
  useCompanies,
  useStudios,
  useCompany,
  useGame,
  usePrefetchGame,
  usePlaylistsByGame,
  usePlaylistsByCreator,
  usePlaylistsByCreatorInfinite,
  useCreatorGames,
  useCreator,
  useEligibleCreators,
  useCreatorRowPlaylists,
  useTrendingPlaylists,
  usePlaylist,
  useGamesInfinite,
  useCompanyDevelopedGames,
  useCompanyPublishedGames,
  useCompanyGamesDecades,
  useWatchSessionsContinue,
  useWatchSessionsHistory,
  useWatchSessionsByPlaylist,
  useUpsertWatchSession,
  useResetWatchSession,
  useDeleteWatchSession,
  useBulkUpsertWatchSessions,
  useClearAllWatchSessions,
  useFavoritesList,
  useToggleFavorite,
  useDeleteFavorite,
  useClearFavorites,
  useBulkUpsertFavorites,
} = api;
