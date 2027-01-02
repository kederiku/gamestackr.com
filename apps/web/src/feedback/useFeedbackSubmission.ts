import { ApiError, feedbackErrorMessage, submitWithFormToken } from "@gamestackr/api-client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api/queries";

const fields = ["email", "name", "subject", "message", "category"] as const;
type FeedbackField = (typeof fields)[number];
type FeedbackErrors = Partial<Record<FeedbackField | "general", string>>;

/** Format minimal côté client. Le serveur reste l'autorité. */
export function emailError(email: string, required = false): string | undefined {
  if (!email.trim()) return required ? "Indique ton adresse e-mail." : undefined;
  return /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : "Adresse e-mail invalide.";
}

function feedbackErrors(error: unknown): FeedbackErrors {
  const message = feedbackErrorMessage(error);
  if (error instanceof ApiError && error.status === 400) {
    const body = error.body;
    if (body && typeof body === "object") {
      const field = fields.find((name) => name in body);
      if (field) return { [field]: message };
    }
  }
  return { general: message };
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
export function useFeedbackSubmission(enabled = true) {
  const tokenQuery = api.useFeedbackFormToken(enabled);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FeedbackErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const focusInvalid = useRef(false);

  // Attendre que le message soit relié au contrôle avant d'y déplacer le focus.
  // Les corrections suivantes ne doivent pas déplacer le focus en pleine saisie.
  useEffect(() => {
    if (!focusInvalid.current) return;
    focusInvalid.current = false;
    const target = errors.general ? 'button[type="submit"]' : '[aria-invalid="true"]';
    formRef.current?.querySelector<HTMLElement>(target)?.focus();
  }, [errors]);

  const validate = (next: FeedbackErrors) => {
    const valid = !Object.values(next).some(Boolean);
    focusInvalid.current = !valid;
    setErrors(next);
    return valid;
  };

  const clearError = (...changed: FeedbackField[]) => {
    if (!errors.general && !changed.some((field) => errors[field])) return;
    const next = { ...errors };
    delete next.general;
    for (const field of changed) delete next[field];
    setErrors(next);
  };

  const submit = async <I>(
    mutateAsync: (input: I) => Promise<unknown>,
    buildInput: (formToken: string) => I,
  ): Promise<boolean> => {
    if (isSubmitting) return false;
    setIsSubmitting(true);
    try {
      await submitWithFormToken(tokenQuery, (formToken) => mutateAsync(buildInput(formToken)));
      return true;
    } catch (error) {
      validate(feedbackErrors(error));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  return { formRef, submit, isSubmitting, errors, validate, clearError };
}
