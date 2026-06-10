/**
 * Contrat de ré-exposition des hooks côté MOBILE.
 *
 * Pendant que `apps/web/.../apiHooksContract.test.ts` verrouille la surface de
 * la factory `createApiHooks`, CE test verrouille la couche qui a réellement
 * driftée : la ré-exposition dans `apps/mobile/src/api/queries.ts`. Le
 * destructuring nommé n'est pas vérifié par TypeScript → un hook ajouté à la
 * factory mais oublié ici devient silencieusement indisponible côté mobile
 * (exactement ce qui était arrivé aux favoris / à l'historique).
 *
 * Les omissions VOLONTAIRES sont listées explicitement (`MOBILE_OMITTED`) : un
 * hook de la factory qui n'est ni ré-exposé ni dans cette deny-list fait
 * échouer le test. Quand un écran mobile consommera un de ces hooks (cf.
 * chantier parité mobile), le retirer de `MOBILE_OMITTED` ET l'ajouter à
 * `queries.ts`.
 */

import { createApiHooks } from "@gamestackr/api-client";
import * as mobileQueries from "@/api/queries";

// Hooks délibérément NON ré-exposés côté mobile en v1 :
// - RGPD web-only : rectification / export de données
// - pages légales : ouvertes en WebView (pas de hook mobile)
// - studios / creators avancés + favoris + historique : pas encore d'écran mobile
const MOBILE_OMITTED = [
  "useVerifyEmail",
  "useUpdateProfile",
  "useExportData",
  "useLegalDocument",
  "useCompanyDevelopedGames",
  "useCompanyPublishedGames",
  "useCompanyGamesDecades",
  "useCreatorGames",
  "useEligibleCreators",
  "useCreatorRowPlaylists",
  "useTrendingPlaylists",
  "useWatchSessionsContinue",
  "useWatchSessionsHistory",
  "useWatchSessionsByPlaylist",
  "useUpsertWatchSession",
  "useResetWatchSession",
  "useDeleteWatchSession",
  "useBulkUpsertWatchSessions",
  "useClearAllWatchSessions",
  "useFavoritesList",
  "useToggleFavorite",
  "useDeleteFavorite",
  "useClearFavorites",
  "useBulkUpsertFavorites",
];

describe("queries.ts (mobile) — contrat de ré-exposition", () => {
  const factoryHooks = Object.keys(
    // Stubs minimaux : la factory définit les hooks sans les invoquer.
    createApiHooks({ fetcher: (async () => ({})) as never, auth: {} as never }),
  );
  const reexported = Object.keys(mobileQueries).filter((key) => key.startsWith("use"));

  it("ne ré-expose aucun hook fantôme (absent de la factory)", () => {
    expect(reexported.filter((hook) => !factoryHooks.includes(hook))).toEqual([]);
  });

  it("ré-expose tout hook de la factory non listé dans la deny-list", () => {
    const missing = factoryHooks.filter(
      (hook) => !reexported.includes(hook) && !MOBILE_OMITTED.includes(hook),
    );
    expect(missing).toEqual([]);
  });

  it("garde la deny-list à jour (un hook ré-exposé n'y figure plus)", () => {
    expect(MOBILE_OMITTED.filter((hook) => reexported.includes(hook))).toEqual([]);
  });
});
