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
