import type { ApiFetch, AuthAdapter } from "../types";

/** Dépendances injectées dans chaque sous-factory de hooks. Le `fetcher`
 *  (apiFetch) et l'`auth` adapter portent la stratégie spécifique plateforme
 *  (web : cookies httpOnly ; mobile : Bearer + SecureStore). */
export interface ApiHooksDeps {
  fetcher: ApiFetch;
  auth: AuthAdapter;
}
