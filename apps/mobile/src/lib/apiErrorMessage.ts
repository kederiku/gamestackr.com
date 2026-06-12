import { ApiError } from "@/api/client";

/**
 * Extraction d'un message lisible depuis une erreur API — parité avec
 * `apps/web/src/lib/toast.ts` (`getErrorMessage`).
 *
 * Priorité : `body.detail` > `body.message` > première erreur de champ DRF
 * (`{ field: ["msg", ...] }` ou `{ field: "msg" }`). Les messages serveur
 * sont déjà localisés en français (DRF + serializers du backend), donc
 * directement affichables dans un toast.
 *
 * Divergence assumée vs web : pour tout ce qui n'est ni une string ni une
 * `ApiError` avec un body exploitable, on retourne le `fallback` fourni par
 * l'appelant plutôt que `err.message` — côté mobile les messages d'`Error`
 * bruts sont toujours techniques ou en anglais (« Requête échouée: 400 »,
 * « Network request failed ») et ne doivent jamais atteindre l'utilisateur.
 */

const DEFAULT_FALLBACK = "Une erreur est survenue";

/** Premier message de champ DRF trouvé dans un body `{ field: [msg] | msg }`. */
function extractFieldError(body: Record<string, unknown>): string | undefined {
  for (const value of Object.values(body)) {
    if (typeof value === "string") return value;
    if (Array.isArray(value)) {
      const first = value.find((v): v is string => typeof v === "string");
      if (first) return first;
    }
  }
  return undefined;
}

export function apiErrorMessage(err: unknown, fallback: string = DEFAULT_FALLBACK): string {
  if (typeof err === "string") return err;
  if (err instanceof ApiError && err.body && typeof err.body === "object") {
    const body = err.body as Record<string, unknown>;
    if (typeof body.detail === "string") return body.detail;
    if (typeof body.message === "string") return body.message;
    const fieldError = extractFieldError(body);
    if (fieldError) return fieldError;
  }
  return fallback;
}
