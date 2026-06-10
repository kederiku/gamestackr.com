/**
 * Erreur HTTP normalisée + politique de retry — partagées web/mobile.
 *
 * WHY : `ApiError` vivait dupliquée à l'identique dans
 *   `apps/web/src/api/client.ts` et `apps/mobile/src/api/client.ts`. Chaque
 *   app avait SA classe (`instanceof` incompatible entre elles), donc la
 *   factory partagée ne pouvait pas raisonner sur les erreurs — et les
 *   QueryClient divergeaient (web : `retry: 1` qui re-tentait même les 404).
 *   Montée ici, les deux clients la ré-exportent (imports existants intacts)
 *   et `retryPolicy` discrimine 4xx/5xx au même endroit pour les deux apps.
 */

/** Erreur HTTP avec `status` + `body` pour le UI handling (toasts, écrans
 *  d'erreur typés). Levée par les `apiFetch` web et mobile sur réponse non-ok. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Politique de retry React Query partagée (web `root.tsx` + mobile `_layout.tsx`).
 *
 * Retry seulement sur erreurs réseau / 5xx. Les 4xx (404, 403, 401…) sont
 * déterministes — retry inutile et masque le vrai problème (UX figée sur un
 * skeleton, double fetch sur chaque page introuvable). 2 tentatives suffisent
 * (la 3ᵉ est généralement futile).
 */
export function retryPolicy(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < 2;
}
