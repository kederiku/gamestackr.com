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

// Surface UNIQUE des hooks : `api.useX(...)` (plus de destructuring nommé).
// `api` expose TOUTE la factory ; les écrans mobiles n'en consomment qu'un
// sous-ensemble (RGPD web-only, favoris/historique pas encore d'écran mobile —
// cf. chantier parité mobile). `apiHooksContract.test.ts` (mobile) vérifie via
// une deny-list explicite quels hooks restent volontairement non consommés.
export const api = createApiHooks({ fetcher: apiFetch, auth });
