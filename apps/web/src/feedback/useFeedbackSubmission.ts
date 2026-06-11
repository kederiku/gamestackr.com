import { ApiError, isFormTokenError, waitForFormTokenAge } from "@gamestackr/api-client";
import { useState } from "react";
import { api } from "@/api/queries";

const RATE_LIMITED_MESSAGE = "Trop de tentatives. Réessaie dans un moment.";
const GENERIC_MESSAGE = "Une erreur est survenue. Réessaie dans un moment.";

/** Mappe une erreur de soumission vers le message UI (429 = throttle dédié). */
function messageFor(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) return RATE_LIMITED_MESSAGE;
  return GENERIC_MESSAGE;
}

interface FeedbackSubmission {
  /**
   * Soumet un payload feedback avec le `form_token` courant : attend l'âge
   * minimal du token (no-op en pratique), poste, et sur erreur de token
   * (expiré/invalide/trop rapide) re-fetch + re-soumet UNE seule fois.
   * Retourne `true` si succès, `false` sinon (`submitError` posé).
   */
  submit: <I>(
    mutateAsync: (input: I) => Promise<unknown>,
    buildInput: (formToken: string) => I,
  ) => Promise<boolean>;
  /** Soumission en cours (inclut l'attente d'âge du token et le retry). */
  isSubmitting: boolean;
  /** Message d'erreur FR à afficher, `null` si aucun. */
  submitError: string | null;
  clearError: () => void;
}

/**
 * Flow de soumission anti-spam partagé par la page contact et la modale de
 * signalement.
 *
 * WHY : les deux formulaires suivent EXACTEMENT le même protocole côté API
 *   (apps/feedback/spam.py) : token de formulaire frais par montage +
 *   time-trap d'âge minimal + honeypot. Centraliser ici évite de dupliquer la
 *   séquence token → attente → POST → retry unique.
 * STRUCTURE :
 *   - `api.useFeedbackFormToken(enabled)` : un token frais par montage
 *     (staleTime Infinity + gcTime 0) ; `dataUpdatedAt` = instant d'émission.
 *   - `submit(mutateAsync, buildInput)` : générique sur le type d'input
 *     (ContactMessageInput / ReportInput), `buildInput` reçoit le token.
 * DEPS : `isFormTokenError` / `waitForFormTokenAge` / `ApiError`
 *   (@gamestackr/api-client), `api.useFeedbackFormToken`.
 */
export function useFeedbackSubmission(enabled = true): FeedbackSubmission {
  const tokenQuery = api.useFeedbackFormToken(enabled);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submit = async <I>(
    mutateAsync: (input: I) => Promise<unknown>,
    buildInput: (formToken: string) => I,
  ): Promise<boolean> => {
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      // Token pas encore disponible (réseau lent / erreur au montage) :
      // dernière tentative de fetch avant d'abandonner.
      let token = tokenQuery.data?.token;
      let issuedAt = tokenQuery.dataUpdatedAt;
      if (!token) {
        const refetched = await tokenQuery.refetch();
        token = refetched.data?.token;
        issuedAt = refetched.dataUpdatedAt || Date.now();
        if (!token) {
          setSubmitError(GENERIC_MESSAGE);
          return false;
        }
      }

      try {
        await waitForFormTokenAge(issuedAt);
        await mutateAsync(buildInput(token));
        return true;
      } catch (error) {
        if (!isFormTokenError(error)) {
          setSubmitError(messageFor(error));
          return false;
        }
        // Token périmé/invalide : re-fetch, attente d'âge minimal du NOUVEAU
        // token, puis UNE re-soumission automatique. Re-échec → erreur UI.
        const refetched = await tokenQuery.refetch();
        const freshToken = refetched.data?.token;
        if (!freshToken) {
          setSubmitError(GENERIC_MESSAGE);
          return false;
        }
        try {
          await waitForFormTokenAge(refetched.dataUpdatedAt || Date.now());
          await mutateAsync(buildInput(freshToken));
          return true;
        } catch (retryError) {
          setSubmitError(messageFor(retryError));
          return false;
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return { submit, isSubmitting, submitError, clearError: () => setSubmitError(null) };
}
