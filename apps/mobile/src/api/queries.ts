import { type AuthAdapter, createApiHooks, type User } from "@gamestackr/api-client";
import { setTokens } from "@/auth/storage";
import { useAuthStore } from "@/auth/store";
import { apiFetch } from "./client";

interface TokenPair {
  access: string;
  refresh: string;
}

const auth: AuthAdapter = {
  fetchCurrentUser: () => apiFetch<User>("/v1/me/"),

  login: async ({ username, password }) => {
    const tokens = await apiFetch<TokenPair>("/v1/auth/token/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
      auth: false,
    });
    // setTokens en storage d'abord, puis /me/ avec le bearer désormais disponible.
    await setTokens(tokens.access, tokens.refresh);
    const user = await apiFetch<User>("/v1/me/");
    await useAuthStore.getState().setSession(tokens.access, tokens.refresh, user);
    return { user };
  },

  logout: async () => {
    await useAuthStore.getState().logout();
  },

  useIsAuthEnabled: () => useAuthStore((s) => s.status === "authenticated"),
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
  useCreator,
  usePlaylist,
  useGamesInfinite,
} = createApiHooks({ fetcher: apiFetch, auth });
