import { FEEDBACK_FORM_MIN_AGE_MS } from "@gamestackr/constants";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ApiError } from "../apiError";
import { queryKeys } from "../queryKeys";
import type {
  ContactMessage,
  ContactMessageInput,
  FeedbackFormToken,
  Report,
  ReportInput,
} from "../types";
import type { ApiHooksDeps } from "./deps";

const JSON_HEADERS = { "Content-Type": "application/json" } as const;

/**
 * Détecte une erreur 400 liée au token de formulaire (expiré / invalide /
 * trop rapide). Traitement uniforme côté UI : re-fetch du token via
 * `useFeedbackFormToken`, attente de `FEEDBACK_FORM_MIN_AGE_MS`, puis UNE
 * re-soumission automatique — au-delà, message d'erreur.
 */
export function isFormTokenError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 400 &&
    typeof error.body === "object" &&
    error.body !== null &&
    "form_token" in error.body
  );
}

/**
 * Attend que le token de formulaire atteigne l'âge minimal exigé par l'API
 * (time-trap anti-spam). `issuedAt` = `dataUpdatedAt` de la query token.
 * No-op si le délai est déjà écoulé (cas normal : l'utilisateur a mis
 * plusieurs secondes à remplir le formulaire).
 */
export function waitForFormTokenAge(issuedAt: number): Promise<void> {
  const remaining = issuedAt + FEEDBACK_FORM_MIN_AGE_MS - Date.now();
  if (remaining <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, remaining));
}

/**
 * Surface minimale de la query `useFeedbackFormToken` consommée par
 * `submitWithFormToken`. Structurelle (et non `UseQueryResult` complet) pour
 * rester triviale à mocker dans les tests des formulaires web et mobile.
 */
export interface FormTokenQueryLike {
  data: { token: string } | undefined;
  dataUpdatedAt: number;
  refetch: () => Promise<{ data: { token: string } | undefined; dataUpdatedAt: number }>;
}

/**
 * Flow de soumission anti-spam partagé web + mobile (contact + signalement) :
 * 1. attendre l'âge minimal du token courant (no-op en général — l'utilisateur
 *    a mis plusieurs secondes à remplir le formulaire) ;
 * 2. soumettre via `submit(form_token)` ;
 * 3. si l'API rejette le token (expiré / invalide / trop rapide) : re-fetch,
 *    attendre l'âge minimal du NOUVEAU token, re-soumettre UNE seule fois.
 * Toute autre erreur (ou un re-échec) remonte au caller — à mapper via
 * `feedbackErrorMessage`.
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

const RATE_LIMITED_MESSAGE = "Trop de tentatives. Réessaie dans un moment.";
const GENERIC_MESSAGE = "L'envoi a échoué. Réessaie dans un moment.";

// Erreurs 400 par champ (DRF) → message FR ciblé. Filet de sécurité : les
// maxLength/validations client rendent ces 400 rares, mais un message
// générique « réessaie » serait mensonger (re-soumettre échouerait pareil).
const FIELD_ERROR_MESSAGES: Record<string, string> = {
  email: "Adresse e-mail invalide.",
  name: "Le nom est trop long (100 caractères max).",
  subject: "Le sujet est trop long (200 caractères max).",
  message: "Le message est trop long.",
  category: "Catégorie de signalement invalide.",
};

/**
 * Message d'erreur FR unique web + mobile pour un échec de soumission
 * feedback : 429 (throttle) et 400 de champ ont un message ciblé, le reste
 * un générique.
 */
export function feedbackErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return RATE_LIMITED_MESSAGE;
    if (error.status === 400 && typeof error.body === "object" && error.body !== null) {
      for (const [field, message] of Object.entries(FIELD_ERROR_MESSAGES)) {
        if (field in error.body) return message;
      }
    }
  }
  return GENERIC_MESSAGE;
}

/**
 * Feedback public (page contact + signalements d'erreur), partagé web + mobile.
 * Soumissions ouvertes aux anonymes — l'API rattache l'utilisateur connecté
 * côté serveur. Le payload embarque `form_token` (et `website`, vide pour tout
 * client légitime) : cf. apps/feedback/spam.py côté API.
 */
export function createFeedbackHooks({ fetcher }: ApiHooksDeps) {
  function useFeedbackFormToken(enabled = true) {
    return useQuery({
      queryKey: queryKeys.feedback.formToken(),
      queryFn: () => fetcher<FeedbackFormToken>("/v1/feedback/form-token/"),
      enabled,
      // Un token frais par montage de formulaire : son âge pilote le
      // time-trap (`dataUpdatedAt` sert d'instant d'émission côté client).
      // Pas de cache ni de refetch au focus — un refetch silencieux
      // rajeunirait le token et fausserait l'attente d'âge minimal.
      staleTime: Number.POSITIVE_INFINITY,
      gcTime: 0,
      refetchOnWindowFocus: false,
    });
  }

  function useSubmitContact() {
    return useMutation({
      mutationFn: (input: ContactMessageInput) =>
        fetcher<ContactMessage>("/v1/feedback/contact/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  function useSubmitReport() {
    return useMutation({
      mutationFn: (input: ReportInput) =>
        fetcher<Report>("/v1/feedback/reports/", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify(input),
        }),
    });
  }

  return { useFeedbackFormToken, useSubmitContact, useSubmitReport };
}
