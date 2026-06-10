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

  register: async ({ username, email, password, accept_terms }) => {
    // Crée le compte sans session ; useRegister enchaîne `login` derrière.
    return apiFetch<User>("/v1/auth/register/", {
      method: "POST",
      body: JSON.stringify({ username, email, password, accept_terms }),
      auth: false,
    });
  },

  logout: async () => {
    await useAuthStore.getState().logout();
  },

  deleteAccount: async ({ password }) => {
    // DELETE authentifié (Bearer) — le serveur révoque les tokens ; on purge
    // ensuite le SecureStore + l'état d'auth localement.
    await apiFetch("/v1/me/", { method: "DELETE", body: JSON.stringify({ password }) });
    await useAuthStore.getState().logout();
  },

  useIsAuthEnabled: () => useAuthStore((s) => s.status === "authenticated"),
};

// Objet `api` (forme cible `api.useX(...)`) + exports nommés historiques,
// instanciés une seule fois. Les hooks NON ré-exposés en named forment la
// deny-list explicite de `apiHooksContract.test.ts` (mobile) : RGPD web-only
// (useUpdateProfile/useExportData) + favoris/historique (pas encore d'écran
// mobile — cf. chantier parité mobile). Tout AUTRE hook de la factory oublié
// ici casse le test de contrat (anti-omission silencieuse, ce qui avait privé
// le mobile de ces hooks sans aucun signal).
export const api = createApiHooks({ fetcher: apiFetch, auth });

export const {
  useMe,
  useLogin,
  useLogout,
  useRegister,
  useResendVerification,
  useDeleteAccount,
  useAcceptTerms,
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
} = api;
