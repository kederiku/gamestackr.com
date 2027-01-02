import type { ReportInput } from "@gamestackr/api-client";
import {
  REPORT_CATEGORIES_BY_TARGET,
  REPORT_CATEGORY_LABELS,
  REPORT_TARGET_TITLES,
  type ReportCategory,
  type ReportTargetKind,
} from "@gamestackr/utils";
import { CheckCircle2 } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { api } from "@/api/queries";
import { DialogSurface } from "@/components/DialogSurface";
import { PrimaryButton } from "@/components/PrimaryButton";
import { TextField } from "@/components/TextField";
import { HoneypotField } from "@/feedback/HoneypotField";
import { MessageField } from "@/feedback/MessageField";
import { emailError, useFeedbackSubmission } from "@/feedback/useFeedbackSubmission";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";

/** Cible d'un signalement — pilote les catégories proposées et la FK envoyée. */
export interface ReportTarget {
  kind: ReportTargetKind;
  /** Id NUMÉRIQUE en base (GameDetail.id / CompanyDetail.id / Video.id). */
  id: number;
  /** Libellé affiché dans la modale (nom du jeu / studio / titre vidéo). */
  label: string;
}

interface ReportDialogProps {
  target: ReportTarget;
  onClose: () => void;
}

/** Payload FK : EXACTEMENT une cible non-nulle selon le kind. */
function targetPayload(target: ReportTarget): Pick<ReportInput, "game" | "company" | "video"> {
  if (target.kind === "game") return { game: target.id };
  if (target.kind === "company") return { company: target.id };
  return { video: target.id };
}

/**
 * Modale de signalement générique (fiche jeu / studio / vidéo).
 *
 * WHY : même protocole pour les trois cibles — seules les catégories
 *   (`REPORT_CATEGORIES_BY_TARGET`) et la FK envoyée changent. Montage
 *   conditionnel attendu (`open ? <ReportDialog/> : null`) : prérequis du
 *   focus-trap (focus initial + restauration au déclencheur à la fermeture).
 * STRUCTURE : pattern `ConfirmDialog` (overlay + dialog centré, ESC ferme,
 *   backdrop cliquable hors focus-trap) ; radios catégories, message
 *   (obligatoire si « Autre »), e-mail optionnel (pré-rempli si connecté),
 *   honeypot. Succès : message de confirmation + bouton « Fermer ».
 *   **Portal vers document.body obligatoire** (pattern CoverLightbox) : les
 *   déclencheurs vivent dans les heros qui appliquent des transforms
 *   framer-motion — un ancêtre transformé piégerait le `fixed` + z-index dans
 *   son stacking context, et les barres sticky de la page (nav z-40)
 *   passeraient au-dessus de la modale. `z-[100]` = niveau overlay du repo.
 * DEPS : `DialogSurface`, `useFeedbackSubmission`, `api.useSubmitReport()`,
 *   `api.useMe()`, labels @gamestackr/utils.
 */
export function ReportDialog({ target, onClose }: ReportDialogProps) {
  const { data: user } = api.useMe();
  const submitReport = api.useSubmitReport();
  const { formRef, submit, isSubmitting, errors, validate, clearError } = useFeedbackSubmission();

  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const titleId = useId();
  const errorId = useId();
  const categoryName = useId();

  const categories = REPORT_CATEGORIES_BY_TARGET[target.kind];

  // Pré-remplissage e-mail pour l'utilisateur connecté (champ éditable).
  useEffect(() => {
    if (user) setEmail((prev) => prev || user.email);
  }, [user]);

  // Fermeture bloquée pendant la soumission : aligne ESC et clic backdrop sur
  // le bouton « Annuler » (déjà désactivé) — évite de démonter la modale en
  // plein POST.
  const requestClose = () => {
    if (!isSubmitting) onClose();
  };

  // A11y : au passage à l'état succès, focus le bouton « Fermer » — le contenu
  // de la modale est remplacé et le focus serait sinon perdu (un role=status
  // fraîchement monté n'est pas annoncé par les lecteurs d'écran).
  const successCloseRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (submitted) successCloseRef.current?.focus();
  }, [submitted]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const valid = validate({
      category: category ? undefined : "Choisis une catégorie.",
      message:
        category === "OTHER" && !message.trim()
          ? "Décris le problème pour un signalement « Autre »."
          : undefined,
      email: emailError(email),
    });
    if (!valid || !category) return;
    const chosen = category;
    const ok = await submit(
      submitReport.mutateAsync,
      (formToken): ReportInput => ({
        ...targetPayload(target),
        category: chosen,
        message: message.trim() || undefined,
        email: email.trim() || undefined,
        form_token: formToken,
        website,
      }),
    );
    if (ok) setSubmitted(true);
  };

  return (
    <DialogSurface titleId={titleId} onDismiss={requestClose}>
      {submitted ? (
        <div role="status" className="text-center">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-success-bg text-status-success">
            <CheckCircle2 size={ICON_SIZE.xl} strokeWidth={2} aria-hidden="true" />
          </div>
          <h2 id={titleId} className="h-display-lg">
            Merci pour ton signalement !
          </h2>
          <p className="mt-2 text-sm text-text-muted">
            On va vérifier ton signalement concernant{" "}
            <strong className="font-medium text-text [overflow-wrap:anywhere]">
              {target.label}
            </strong>
            .
          </p>
          <button
            ref={successCloseRef}
            type="button"
            onClick={onClose}
            className="mt-6 action-secondary"
          >
            Fermer
          </button>
        </div>
      ) : (
        <>
          <h2 id={titleId} className="h-display-lg">
            {REPORT_TARGET_TITLES[target.kind]}
          </h2>
          <p className="mt-1 truncate text-sm text-text-muted">{target.label}</p>

          {/* `relative` : ancre le conteneur hors-viewport du honeypot. */}
          <form ref={formRef} onSubmit={handleSubmit} noValidate className="relative mt-4">
            <fieldset disabled={isSubmitting}>
              <legend className="mb-2 block font-medium text-sm text-text-muted">
                Quel est le problème ?
              </legend>
              <div className="space-y-1.5">
                {categories.map((cat) => (
                  <label
                    key={cat}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center gap-3 rounded-button border px-4 py-2.5 text-sm transition-colors",
                      category === cat
                        ? "border-accent/40 bg-accent/10 text-text"
                        : "border-bg-divider bg-bg-card text-text-muted hover:bg-bg-chip",
                    )}
                  >
                    <input
                      type="radio"
                      name={categoryName}
                      value={cat}
                      checked={category === cat}
                      required
                      aria-invalid={Boolean(errors.category)}
                      aria-describedby={errors.category ? categoryName : undefined}
                      onChange={() => {
                        setCategory(cat);
                        clearError("category", "message");
                      }}
                      className="accent-accent"
                    />
                    <span>{REPORT_CATEGORY_LABELS[cat]}</span>
                  </label>
                ))}
              </div>
              {errors.category ? (
                <p id={categoryName} role="alert" className="mt-2 text-sm text-status-error">
                  {errors.category}
                </p>
              ) : null}
            </fieldset>

            <div className="mt-4 space-y-3">
              <MessageField
                label={category === "OTHER" ? "Message (obligatoire)" : "Message (optionnel)"}
                error={errors.message}
                required={category === "OTHER"}
                readOnly={isSubmitting}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  clearError("message");
                }}
                maxLength={2000}
                rows={3}
                placeholder="Détaille ce qui ne va pas…"
              />

              <TextField
                label="E-mail (optionnel — pour te tenir au courant)"
                error={errors.email}
                readOnly={isSubmitting}
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
                autoComplete="email"
                placeholder="toi@exemple.fr"
              />
            </div>

            <HoneypotField value={website} onChange={setWebsite} />

            {errors.general ? (
              <p id={errorId} role="alert" className="mt-3 text-status-error text-sm">
                {errors.general}
              </p>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="action-secondary"
              >
                Annuler
              </button>
              <PrimaryButton
                type="submit"
                loading={isSubmitting}
                label="Envoyer"
                loadingLabel="Envoi…"
                aria-describedby={errors.general ? errorId : undefined}
                className="sm:w-auto"
              />
            </div>
          </form>
        </>
      )}
    </DialogSurface>
  );
}
