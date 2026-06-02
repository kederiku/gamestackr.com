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

import type { DeleteAccountInput, RegisterInput } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { apiFetch } from "./client";

type User = components["schemas"]["User"];

export interface LoginInput {
  username: string;
  password: string;
}

/** POST `/v1/auth/web/login/` — pose les cookies auth en HttpOnly. */
export async function loginRequest(input: LoginInput): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/v1/auth/web/login/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** POST `/v1/auth/register/` — crée un compte (sans établir la session ;
 *  `useRegister` enchaîne ensuite `loginRequest` pour poser les cookies). */
export async function registerRequest(input: RegisterInput): Promise<User> {
  return apiFetch<User>("/v1/auth/register/", {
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
