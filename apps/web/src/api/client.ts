/**
 * Client HTTP générique — credentials cookies + retry transparent sur 401.
 *
 * WHY : centralise la mécanique d'auth pour éviter de la répéter dans chaque
 *   appel. Sur 401, déclenche un POST `/v1/auth/web/refresh/` qui utilise
 *   le refresh token cookie pour rotater l'access token. Si refresh OK,
 *   retry la requête originale une fois (`_retried` guard contre les loops).
 * STRUCTURE :
 *   - `API_URL` : depuis `VITE_API_URL`. En dev = vide (proxy Vite `/v1` →
 *     Django). En prod : URL absolue obligatoire au build (échec sinon).
 *   - `refreshAccessToken()` : déduplique les refresh concurrents via
 *     `refreshInFlight` (évite N refresh parallèles si N requêtes 401 ensemble).
 *   - `apiFetch<T>()` : append `credentials: "include"` (envoi cookies cross-
 *     origin) + JSON Content-Type, throw `ApiError` si non-ok.
 *   - `ApiError` : class partagée (`@gamestackr/api-client`) avec `status` +
 *     `body` pour le UI handling — ré-exportée ici pour les imports existants.
 * EDGE : path qui start avec `/v1/auth/web/` ne triggere PAS le retry refresh
 *   (sinon loop infinie si refresh lui-même retourne 401).
 * SESSION : si le refresh échoue définitivement, on émet `emitSessionExpired()`
 *   — un signal écouté par le root layout (toast + refresh de `useMe`). Le
 *   listener filtre les faux positifs (visiteur anonyme jamais connecté) via
 *   le cache `["me"]` : ce module ne décide pas, il signale juste.
 */

import { ApiError } from "@gamestackr/api-client";
import { emitSessionExpired } from "@/lib/sessionExpired";

// Ré-export : la classe vit dans `@gamestackr/api-client` (partagée web/mobile,
// consommée par la `retryPolicy` commune). Ré-exportée pour préserver les
// imports existants (`import { ApiError } from "@/api/client"`).
export { ApiError };

const rawApiUrl = import.meta.env.VITE_API_URL;

// En dev, valeur vide acceptée : le proxy /v1 de vite.config.ts redirige vers Django.
// En build prod, VITE_API_URL doit être définie explicitement au moment du build.
if (import.meta.env.PROD && !rawApiUrl) {
  throw new Error(
    "VITE_API_URL est manquant. Définissez-le au build (ex: https://api.gamestackr.com).",
  );
}

/** Origin de l'API. Vide en dev (proxy Vite), absolu en prod (sous-domaine
 *  `api.*`). Exporté pour les usages qui ne passent pas par `apiFetch` —
 *  typiquement `navigator.sendBeacon` au unload où on ne peut pas attendre
 *  la résolution de promesses. */
export const API_URL = rawApiUrl ?? "";

interface FetchOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  _retried?: boolean;
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_URL}/v1/auth/web/refresh/`, {
        method: "POST",
        credentials: "include",
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function apiFetch<T = unknown>(path: string, options: FetchOptions = {}): Promise<T> {
  const { headers = {}, _retried = false, ...rest } = options;

  // N'injecter `Content-Type: application/json` que s'il y a un corps de
  // requête (POST/PATCH/PUT). Sur un GET/DELETE sans body, ce header est
  // trompeur et peut provoquer un preflight CORS superflu.
  const finalHeaders: Record<string, string> = { ...headers };
  if (rest.body != null && finalHeaders["Content-Type"] === undefined) {
    finalHeaders["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: finalHeaders,
  });

  if (response.status === 401 && !_retried && !path.startsWith("/v1/auth/web/")) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, _retried: true });
    }
    // Refresh définitivement échoué : signale l'expiration de session. Le
    // listener racine décide quoi faire (toast + refresh `useMe`) et ignore
    // le cas du visiteur anonyme (pas de session à expirer).
    emitSessionExpired();
  }

  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    throw new ApiError(`Requête échouée: ${response.status}`, response.status, body);
  }

  return body as T;
}
