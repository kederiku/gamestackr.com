import { feedbackErrorMessage, submitWithFormToken } from "@gamestackr/api-client";
import { useState } from "react";
import { api } from "@/api/queries";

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
 *   (apps/feedback/spam.py). La séquence token → attente d'âge → POST → retry
 *   unique vit dans `submitWithFormToken` (@gamestackr/api-client, partagée
 *   web + mobile) — ce hook n'ajoute que l'adaptation React : état
 *   `isSubmitting` + mapping erreur → message FR (`feedbackErrorMessage`).
 * STRUCTURE :
 *   - `api.useFeedbackFormToken(enabled)` : un token frais par montage
 *     (staleTime Infinity + gcTime 0) ; `dataUpdatedAt` = instant d'émission.
 *   - `submit(mutateAsync, buildInput)` : générique sur le type d'input
 *     (ContactMessageInput / ReportInput), `buildInput` reçoit le token.
 *   - token indisponible (helper jette `Error("Form token unavailable")`) ou
 *     toute autre erreur → `feedbackErrorMessage` (429 / 400 de champ ciblés,
 *     générique sinon).
 * DEPS : `submitWithFormToken` / `feedbackErrorMessage` (@gamestackr/api-client),
 *   `api.useFeedbackFormToken`.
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
      await submitWithFormToken(tokenQuery, (formToken) => mutateAsync(buildInput(formToken)));
      return true;
    } catch (error) {
      setSubmitError(feedbackErrorMessage(error));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  return { submit, isSubmitting, submitError, clearError: () => setSubmitError(null) };
}
