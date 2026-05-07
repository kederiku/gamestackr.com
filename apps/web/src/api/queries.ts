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
  useHomeRowQuery,
  useGenres,
  useFranchises,
  useTags,
  useCountries,
  usePlatforms,
  useGameYearRange,
  useCompanies,
  useGame,
  usePrefetchGame,
  usePlaylistsByGame,
  usePlaylistsByCreator,
  useCreator,
  usePlaylist,
  useGamesInfinite,
} = createApiHooks({ fetcher: apiFetch, auth });
