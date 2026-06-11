import type { ContactMessageInput } from "@gamestackr/api-client";
import { MailCheck } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { HoneypotField } from "@/feedback/HoneypotField";
import { useFeedbackSubmission } from "@/feedback/useFeedbackSubmission";
import { ICON_SIZE } from "@/lib/icons";

const INPUT_CLASS =
  "h-12 w-full rounded-xl bg-bg-elevated px-4 text-base text-text outline-none placeholder:text-text-dim focus-visible:ring-2 focus-visible:ring-accent-to";

/** Format e-mail minimal côté client (le serveur reste l'autorité). */
const EMAIL_RE = /^\S+@\S+\.\S+$/;

/**
 * Formulaire de contact — nom / e-mail / sujet / message + protections anti-spam.
 *
 * WHY : extrait de la route `/contact` pour la garder mince (meta + heading).
 *   Soumission ouverte aux anonymes ; l'utilisateur connecté est pré-rempli
 *   (nom + e-mail, champs éditables).
 * STRUCTURE :
 *   - état succès : message de remerciement qui REMPLACE le formulaire ;
 *   - champs contrôlés + validation locale (nom / e-mail / message requis) ;
 *   - `HoneypotField` (website) + flow token via `useFeedbackSubmission`.
 * DEPS : `api.useSubmitContact()`, `api.useMe()`, `useFeedbackSubmission`,
 *   `HoneypotField`, `GradientButton`.
 */
export function ContactForm() {
  const { data: user } = api.useMe();
  const submitContact = api.useSubmitContact();
  const { submit, isSubmitting, submitError, clearError } = useFeedbackSubmission();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const errorId = useId();

  // A11y : au passage à l'état succès, focus le conteneur du message — un
  // role=status fraîchement monté n'est pas annoncé par les lecteurs d'écran.
  const successRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (submitted) successRef.current?.focus();
  }, [submitted]);

  // Pré-remplissage pour l'utilisateur connecté — uniquement les champs encore
  // vides (on n'écrase jamais une saisie en cours), et ils restent éditables.
  useEffect(() => {
    if (!user) return;
    setName((prev) => prev || user.username);
    setEmail((prev) => prev || user.email);
  }, [user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setValidationError("Renseigne les champs obligatoires : nom, e-mail et message.");
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setValidationError("Adresse e-mail invalide.");
      return;
    }
    setValidationError(null);
    const ok = await submit(
      submitContact.mutateAsync,
      (formToken): ContactMessageInput => ({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim() || undefined,
        message: message.trim(),
        form_token: formToken,
        website,
      }),
    );
    if (ok) setSubmitted(true);
  };

  if (submitted) {
    return (
      <div
        ref={successRef}
        role="status"
        tabIndex={-1}
        className="rounded-card border border-bg-divider bg-bg-elevated p-8 text-center outline-none"
      >
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-accent-to/15 text-accent-to">
          <MailCheck size={ICON_SIZE.xl} strokeWidth={2} aria-hidden="true" />
        </div>
        <h2 className="font-display font-semibold text-lg text-text">Merci pour ton message !</h2>
        <p className="mt-2 text-sm text-text-muted">
          On l'a bien reçu et on te répondra dès que possible à l'adresse indiquée.
        </p>
      </div>
    );
  }

  const displayedError = validationError ?? submitError;

  return (
    // `relative` : ancre le conteneur hors-viewport du honeypot.
    <form onSubmit={handleSubmit} noValidate className="relative">
      <label className="mb-4 block">
        <span className="mb-2 block font-medium text-sm text-text-muted">Nom</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={100}
          autoComplete="name"
          placeholder="Ton nom"
          className={INPUT_CLASS}
        />
      </label>

      <label className="mb-4 block">
        <span className="mb-2 block font-medium text-sm text-text-muted">E-mail</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          placeholder="toi@exemple.fr"
          className={INPUT_CLASS}
        />
      </label>

      <label className="mb-4 block">
        <span className="mb-2 block font-medium text-sm text-text-muted">Sujet (optionnel)</span>
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={200}
          placeholder="De quoi veux-tu parler ?"
          className={INPUT_CLASS}
        />
      </label>

      <label className="block">
        <span className="mb-2 block font-medium text-sm text-text-muted">Message</span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          maxLength={5000}
          rows={6}
          placeholder="Ton message…"
          className="w-full resize-y rounded-xl bg-bg-elevated px-4 py-3 text-base text-text outline-none placeholder:text-text-dim focus-visible:ring-2 focus-visible:ring-accent-to"
        />
      </label>

      <HoneypotField value={website} onChange={setWebsite} />

      {displayedError ? (
        <p id={errorId} role="alert" className="mt-3 text-red-400 text-sm">
          {displayedError}
        </p>
      ) : null}

      <div className="mt-6">
        <GradientButton
          type="submit"
          label="Envoyer"
          loading={isSubmitting}
          disabled={isSubmitting}
          aria-describedby={displayedError ? errorId : undefined}
        />
      </div>
    </form>
  );
}
