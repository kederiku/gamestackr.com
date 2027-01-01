import { ApiError } from "@/api/client";

/** Une panne ou une limite de débit ne rend pas les champs invalides. */
export function authRequestError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return "Trop de tentatives. Réessaie dans un moment.";
    if (error.status === 401) return "Ta session a expiré. Reconnecte-toi.";
  }
  return fallback;
}
