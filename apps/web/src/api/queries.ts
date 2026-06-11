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
 * USAGE : `import { api } from "@/api/queries"` puis `api.useGame(slug)`. Surface
 *   UNIQUE (plus de destructuring nommé) → ajouter un hook à la factory le rend
 *   immédiatement disponible via `api.*`, sans risque d'omission silencieuse (la
 *   classe de bug qui avait privé le mobile de favoris/historique). Les query
 *   keys sont centralisées dans `queryKeys` (api-client), partagées avec les
 *   loaders SSR (`routeData.ts`) — pas de clé reconstruite à la main.
 * CONTRAT : `apiHooksContract.test.ts` verrouille que `api` expose toute la factory.
 */

import { type AuthAdapter, createApiHooks } from "@gamestackr/api-client";
import {
  completeTwoFactorLoginRequest,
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
  completeTwoFactorLogin: completeTwoFactorLoginRequest,
  register: registerRequest,
  logout: logoutRequest,
  deleteAccount: deleteAccountRequest,
};

export const api = createApiHooks({ fetcher: apiFetch, auth });
