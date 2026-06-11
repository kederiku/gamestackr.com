import { createAccountHooks } from "./account";
import { createAuthHooks } from "./auth";
import { createCatalogHooks, type GameYearRange } from "./catalogs";
import { createCompanyHooks } from "./companies";
import type { ApiHooksDeps } from "./deps";
import { createFavoriteHooks } from "./favorites";
import { createFeedbackHooks } from "./feedback";
import { createLegalHooks } from "./legal";
import { createSearchHooks } from "./search";
import { createSecurityHooks } from "./security";
import { createStreamingHooks } from "./streaming";
import { createTaxonomyHooks } from "./taxonomies";
import { createWatchSessionHooks } from "./watchSessions";

export type { GameYearRange };

type CreateApiHooksOptions = ApiHooksDeps;

/**
 * Crée le set de hooks React Query pour une app donnée. Le `fetcher` (apiFetch)
 * et l'`auth` adapter portent la stratégie spécifique à la plateforme :
 * - web : cookies httpOnly, refresh /v1/auth/web/refresh/
 * - mobile : Bearer token SecureStore, refresh /v1/auth/token/refresh/
 *
 * Les hooks sont regroupés par domaine dans `hooks/*` (auth, catalogs,
 * taxonomies, companies, streaming, watch-sessions) via des sous-factories
 * `createXxxHooks(deps)` agrégées ici. La surface publique (liste exacte des
 * hooks) est verrouillée par un test de contrat côté web.
 */
export function createApiHooks(deps: CreateApiHooksOptions) {
  return {
    ...createAuthHooks(deps),
    ...createAccountHooks(deps),
    ...createLegalHooks(deps),
    ...createCatalogHooks(deps),
    ...createTaxonomyHooks(deps),
    ...createCompanyHooks(deps),
    ...createSearchHooks(deps),
    ...createStreamingHooks(deps),
    ...createWatchSessionHooks(deps),
    ...createFavoriteHooks(deps),
    ...createFeedbackHooks(deps),
    ...createSecurityHooks(deps),
  };
}
