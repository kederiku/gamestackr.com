/**
 * Contrat de surface des hooks côté MOBILE.
 *
 * Depuis la migration vers la surface unique `api` (`api.useX(...)`),
 * `apps/mobile/src/api/queries.ts` expose TOUTE la factory `createApiHooks` —
 * plus de sous-ensemble nommé qui pouvait driter silencieusement (c'est ce qui
 * avait privé le mobile des favoris/historique). Ce test verrouille que `api`
 * couvre bien l'intégralité de la factory : un hook ajouté à `createApiHooks`
 * est donc immédiatement accessible côté mobile via `api.*`, sans rien à
 * re-câbler dans `queries.ts`.
 *
 * Que les écrans mobiles n'en CONSOMMENT qu'un sous-ensemble (favoris/historique
 * pas encore d'écran) est un choix produit, pas un défaut de la surface API.
 */

import { createApiHooks } from "@gamestackr/api-client";
import * as mobileQueries from "@/api/queries";

describe("queries.ts (mobile) — surface `api`", () => {
  it("expose exactement les hooks de la factory", () => {
    const factoryHooks = Object.keys(
      // Stubs minimaux : la factory définit les hooks sans les invoquer.
      createApiHooks({ fetcher: (async () => ({})) as never, auth: {} as never }),
    ).sort();
    expect(Object.keys(mobileQueries.api).sort()).toEqual(factoryHooks);
  });
});
