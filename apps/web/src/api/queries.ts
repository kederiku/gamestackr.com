import { type AuthAdapter, createApiHooks } from "@gamestackr/api-client";
import { fetchCurrentUser, loginRequest, logoutRequest } from "./auth";
import { apiFetch } from "./client";

const auth: AuthAdapter = {
  fetchCurrentUser,
  login: loginRequest,
  logout: logoutRequest,
};

export const {
  useMe,
  useLogin,
  useLogout,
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
  usePlaylist,
  useGamesInfinite,
  useCompanyDevelopedGames,
  useCompanyPublishedGames,
} = createApiHooks({ fetcher: apiFetch, auth });
