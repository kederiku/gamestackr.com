import { ApiError } from "@/api/client";

/** Une panne ou une limite de débit ne rend pas les champs invalides. */
export function authRequestError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return "Trop de tentatives. Réessaie dans un moment.";
    if (error.status === 401) return "Ta session a expiré. Reconnecte-toi.";
  }
  return fallback;
}

interface CodeErrors {
  email?: string;
  code?: string;
  password?: string;
  general?: string;
}

/** Le serveur ne révèle jamais si le compte associé à l'adresse existe. */
export function emailCodeErrors(requestError: unknown, confirmError: unknown): CodeErrors {
  const error = requestError ?? confirmError;
  if (!error) return {};
  if (error instanceof ApiError && error.status === 400) {
    const body = error.body;
    if (body && typeof body === "object") {
      if ("email" in body) return { email: "Adresse e-mail invalide." };
      if ("new_password" in body) {
        // L'API consomme le code avant de valider la robustesse du mot de passe.
        return {
          password: "Mot de passe trop faible. Choisis-en un autre et demande un nouveau code.",
        };
      }
    }
    if (confirmError) {
      return { code: "Code invalide ou expiré. Vérifie ta saisie ou demande un nouveau code." };
    }
  }
  return {
    general: authRequestError(
      error,
      requestError
        ? "Impossible d'envoyer le code. Réessaie dans un instant."
        : "Vérification impossible pour le moment. Réessaie dans un instant.",
    ),
  };
}

/** Les erreurs de validation DRF sont des listes indexées par le nom du champ. */
export function fieldError(error: unknown, key: string): string | undefined {
  if (!(error instanceof ApiError) || error.status !== 400) return;
  const body = error.body;
  if (!body || typeof body !== "object") return;
  const value = (body as Record<string, unknown>)[key];
  const message = Array.isArray(value) ? value[0] : value;
  return typeof message === "string" && message.trim() ? message : undefined;
}
