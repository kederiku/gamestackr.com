import { toast } from "sonner";
import { ApiError } from "@/api/client";

/**
 * Helper centralisé pour les notifications toast (Sonner).
 *
 * WHY : auparavant chaque site d'appel utilisait `toast(...)` directement
 *   sans normalisation des variantes (durée, format d'erreur, fallback
 *   message). Le jour où on voudra changer le style global des toasts
 *   d'erreur ou ajouter Sentry sur chaque erreur, il faut un seul point
 *   d'entrée. Centralise aussi l'extraction du message lisible depuis un
 *   `unknown` (ApiError → body.detail, Error → .message, string → tel quel).
 * STRUCTURE :
 *   - `notify.success(msg)` : 3s, vert
 *   - `notify.error(err)` : 5s, rouge — accepte string OU unknown
 *   - `notify.info(msg)` : 3s, neutre
 * USAGE :
 *   - `notify.success("Connecté")` (mutation OK)
 *   - `notify.error(err)` dans un `onError: (err) => notify.error(err)`
 *   - `notify.error("Identifiants incorrects")` (message déjà connu)
 * DEPS : `sonner` (déjà configuré dans `_layout.tsx`), `ApiError` pour
 *   extraire `detail` du body backend (DRF retourne `{ detail: "msg" }`).
 */

const SUCCESS_DURATION = 3000;
const ERROR_DURATION = 5000;
const INFO_DURATION = 3000;

/**
 * Cherche le premier message d'erreur de champ DRF dans un body.
 *
 * DRF renvoie les erreurs de validation sous la forme `{ field: [msg, ...] }`
 * (ex. `{ password: ["Mot de passe incorrect."] }`). On parcourt les valeurs
 * et on retourne le premier string trouvé (dans un tableau ou directement).
 */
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

/**
 * Extrait un message lisible depuis n'importe quel `unknown`.
 *
 * Couvre : `ApiError` (priorité body.detail > body.message > erreur de champ
 * DRF `{ field: [msg] }`), `Error` natif, string brute, fallback générique.
 * Jamais throw — toujours retourner une string utilisable dans un toast.
 */
function getErrorMessage(err: unknown): string {
  if (typeof err === "string") return err;
  if (err instanceof ApiError) {
    const body = err.body;
    if (body && typeof body === "object") {
      const detail = (body as { detail?: unknown }).detail;
      if (typeof detail === "string") return detail;
      const message = (body as { message?: unknown }).message;
      if (typeof message === "string") return message;
      const fieldError = extractFieldError(body as Record<string, unknown>);
      if (fieldError) return fieldError;
    }
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return "Une erreur est survenue";
}

export const notify = {
  success: (message: string) => toast.success(message, { duration: SUCCESS_DURATION }),
  error: (errOrMessage: unknown) =>
    toast.error(getErrorMessage(errOrMessage), { duration: ERROR_DURATION }),
  info: (message: string) => toast(message, { duration: INFO_DURATION }),
};
