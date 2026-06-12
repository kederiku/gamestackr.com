import { type AuthAdapter, createApiHooks, type User } from "@gamestackr/api-client";
import { setTokens } from "@/auth/storage";
import { useAuthStore } from "@/auth/store";
import { apiFetch } from "./client";

interface TokenPair {
  access: string;
  refresh: string;
}

/** Pose les tokens en SecureStore, charge le `me` avec le Bearer, et hydrate
 *  le store. Factorisé entre le login direct et la complétion 2FA. */
async function establishSession(access: string, refresh: string): Promise<User> {
  await setTokens(access, refresh);
  const user = await apiFetch<User>("/v1/me/");
  await useAuthStore.getState().setSession(access, refresh, user);
  return user;
}

const auth: AuthAdapter = {
  fetchCurrentUser: () => apiFetch<User>("/v1/me/"),

  login: async ({ username, password }) => {
    const data = await apiFetch<
      TokenPair & { two_factor_required?: boolean; pending_token?: string }
    >("/v1/auth/token/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
      auth: false,
    });
    // 2FA active : le backend n'émet AUCUN token, seulement un pending token.
    // On ne touche pas au SecureStore — l'UI bascule sur l'étape code.
    if (data.two_factor_required && data.pending_token) {
      return { status: "2fa_required", pendingToken: data.pending_token };
    }
    const user = await establishSession(data.access, data.refresh);
    return { status: "authenticated", user };
  },

  completeTwoFactorLogin: async ({ pendingToken, code, recoveryCode }) => {
    const tokens = await apiFetch<TokenPair>("/v1/auth/2fa/login/", {
      method: "POST",
      body: JSON.stringify({
        pending_token: pendingToken,
        code,
        recovery_code: recoveryCode,
        mode: "bearer",
      }),
      auth: false,
    });
    return establishSession(tokens.access, tokens.refresh);
  },

  register: async ({ username, email, password, accept_terms }) => {
    // Crée le compte sans session (double opt-in). Réponse 200 générique
    // (anti-énumération) — on ignore le corps. Une erreur de validation lève
    // une `ApiError` exploitée par l'écran via `parseRegisterErrors`.
    await apiFetch("/v1/auth/register/", {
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
// `api` expose TOUTE la factory : un hook ajouté à `createApiHooks` est
// immédiatement disponible côté mobile, sans re-câblage ici.
// `apiHooksContract.test.ts` (mobile) verrouille que cette surface reste
// exactement celle de la factory (ni trou, ni ajout local).
export const api = createApiHooks({ fetcher: apiFetch, auth });
