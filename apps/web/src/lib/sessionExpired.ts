/**
 * Signal centralisé "session expirée" côté web.
 *
 * WHY : sur échec définitif du refresh (401 après `/v1/auth/web/refresh/`),
 *   `apiFetch` n'avait aucun moyen de prévenir l'UI — chaque appelant se
 *   retrouvait avec un 401 brut, sans feedback cohérent. Le mobile a l'équivalent
 *   (`markSessionExpired` + toast). Ici on reste idiomatique web : un mini
 *   event-emitter découplé de React, que `client.ts` déclenche et qu'un
 *   composant racine (`SessionExpiredWatcher` dans le root layout) écoute pour
 *   afficher un toast + rafraîchir l'état d'auth.
 * STRUCTURE :
 *   - `emitSessionExpired()` — appelé par `client.ts` (hors React) quand un
 *     refresh échoue définitivement.
 *   - `onSessionExpired(listener)` — abonnement (retourne un unsubscribe).
 * NOTE : ce module n'affiche RIEN et ne navigue PAS. La décision (toast ?
 *   redirect ? ignorer si visiteur anonyme ?) appartient au listener React,
 *   qui a le contexte (cache `["me"]`, router). Cela évite tout faux positif
 *   sur les 401 d'endpoints publics pour un visiteur jamais connecté.
 */

type SessionExpiredListener = () => void;

const listeners = new Set<SessionExpiredListener>();

/** Notifie tous les abonnés qu'un refresh a échoué définitivement. */
export function emitSessionExpired(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Abonne un listener au signal. Retourne une fonction de désabonnement. */
export function onSessionExpired(listener: SessionExpiredListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
