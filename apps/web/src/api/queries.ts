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
  useGenres,
  useFranchises,
  useGame,
  usePrefetchGame,
  usePlaylistsByGame,
  usePlaylistsByCreator,
  useCreator,
  usePlaylist,
  useGamesInfinite,
} = createApiHooks({ fetcher: apiFetch, auth });
