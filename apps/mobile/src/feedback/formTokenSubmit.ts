import { isFormTokenError, waitForFormTokenAge } from "@gamestackr/api-client";
import { ApiError } from "@/api/client";

/**
 * Surface minimale de la query `useFeedbackFormToken` consommée par le helper.
 * Structurel (et non `UseQueryResult` complet) pour rester trivial à mocker
 * dans les tests des formulaires.
 */
export interface FormTokenQueryLike {
  data: { token: string } | undefined;
  dataUpdatedAt: number;
  refetch: () => Promise<{ data: { token: string } | undefined; dataUpdatedAt: number }>;
}

/**
 * Flow de soumission anti-spam partagé contact + signalement :
 * 1. attendre l'âge minimal du token courant (no-op en général — l'utilisateur
 *    a mis plusieurs secondes à remplir le formulaire) ;
 * 2. soumettre via `submit(form_token)` ;
 * 3. si l'API rejette le token (expiré / invalide / trop rapide) : re-fetch,
 *    attendre l'âge minimal du NOUVEAU token, re-soumettre UNE seule fois.
 * Toute autre erreur (ou un re-échec) remonte au caller.
 */
export async function submitWithFormToken<T>(
  tokenQuery: FormTokenQueryLike,
  submit: (formToken: string) => Promise<T>,
): Promise<T> {
  let token = tokenQuery.data?.token;
  let issuedAt = tokenQuery.dataUpdatedAt;
  if (!token) {
    // Token pas encore chargé (réseau lent, enabled tardif) : on tente un
    // fetch bloquant avant d'abandonner.
    const refetched = await tokenQuery.refetch();
    token = refetched.data?.token;
    issuedAt = refetched.dataUpdatedAt || Date.now();
  }
  if (!token) {
    throw new Error("Form token unavailable");
  }
  await waitForFormTokenAge(issuedAt);
  try {
    return await submit(token);
  } catch (error) {
    if (!isFormTokenError(error)) throw error;
    const refetched = await tokenQuery.refetch();
    const freshToken = refetched.data?.token;
    if (!freshToken) throw error;
    await waitForFormTokenAge(refetched.dataUpdatedAt || Date.now());
    return await submit(freshToken);
  }
}

/** Message d'erreur utilisateur pour un échec de soumission feedback. */
export function feedbackErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) {
    return "Trop de tentatives. Réessaie dans un moment.";
  }
  return "L'envoi a échoué. Réessaie dans un moment.";
}
