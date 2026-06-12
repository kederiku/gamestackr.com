/**
 * Endpoints d'authentification — wrappers typés autour de `apiFetch`.
 *
 * WHY : couche fine entre `apiFetch` (HTTP générique) et les hooks TanStack
 *   (`useLogin`, `useLogout`, `useMe`). Permet de typer le contrat des routes
 *   `/v1/auth/web/*` sans répandre l'URL en clair dans plusieurs hooks.
 * SECURITY : `loginRequest` POST le username + password vers le backend qui
 *   set un cookie HttpOnly (`access_token` + `refresh_token`). On ne touche
 *   jamais aux tokens côté JS → pas vulnérable à XSS.
 */

import type {
  DeleteAccountInput,
  LoginResult,
  RegisterInput,
  TwoFactorLoginInput,
} from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { apiFetch } from "./client";

type User = components["schemas"]["User"];

export interface LoginInput {
  username: string;
  password: string;
}

/** POST `/v1/auth/web/login/` — pose les cookies auth en HttpOnly, SAUF si la
 *  2FA est active : la réponse porte alors `{ two_factor_required, pending_token }`
 *  et aucun cookie n'est posé. On normalise en union discriminée `LoginResult`. */
export async function loginRequest(input: LoginInput): Promise<LoginResult> {
  const data = await apiFetch<{
    user?: User;
    two_factor_required?: boolean;
    pending_token?: string;
  }>("/v1/auth/web/login/", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (data.two_factor_required && data.pending_token) {
    return { status: "2fa_required", pendingToken: data.pending_token };
  }
  // `user` est garanti présent dans la branche non-2FA (contrat backend).
  return { status: "authenticated", user: data.user as User };
}

/** POST `/v1/auth/2fa/login/` (mode web) — complète un login 2FA : valide le
 *  code contre le pending token et pose les cookies. */
export async function completeTwoFactorLoginRequest(input: TwoFactorLoginInput): Promise<User> {
  const { user } = await apiFetch<{ user: User }>("/v1/auth/2fa/login/", {
    method: "POST",
    body: JSON.stringify({
      pending_token: input.pendingToken,
      code: input.code,
      recovery_code: input.recoveryCode,
      mode: "web",
    }),
  });
  return user;
}

/** POST `/v1/auth/register/` — crée un compte INACTIF, sans session ; activation
 *  par vérification d'e-mail par code (cf. `useVerifyEmail`). La réponse est une
 *  200 générique (anti-énumération) — on ignore le corps. Une erreur de
 *  validation (`username` / `password`) lève une `ApiError` (cf. `apiFetch`)
 *  exploitée par le formulaire via `parseRegisterErrors`. */
export async function registerRequest(input: RegisterInput): Promise<void> {
  await apiFetch("/v1/auth/register/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** POST `/v1/auth/web/logout/` — invalide les cookies auth côté backend. */
export async function logoutRequest(): Promise<void> {
  await apiFetch("/v1/auth/web/logout/", { method: "POST" });
}

/** DELETE `/v1/me/` — efface le compte (RGPD art. 17). La réponse efface les
 *  cookies httpOnly côté serveur → aucune purge locale supplémentaire côté web. */
export async function deleteAccountRequest(input: DeleteAccountInput): Promise<void> {
  await apiFetch("/v1/me/", {
    method: "DELETE",
    body: JSON.stringify(input),
  });
}

/** GET `/v1/me/` — utilisateur courant. 401 si non connecté (déclenche
 *  le retry refresh automatique d'`apiFetch`, puis throw si toujours 401). */
export async function fetchCurrentUser(): Promise<User> {
  return apiFetch<User>("/v1/me/");
}
