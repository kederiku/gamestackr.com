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
import { createPortal } from "react-dom";
import { api } from "@/api/queries";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { HoneypotField } from "@/feedback/HoneypotField";
import { useFeedbackSubmission } from "@/feedback/useFeedbackSubmission";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";
import { useFocusTrap } from "@/lib/useFocusTrap";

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

/** Format e-mail minimal côté client (le serveur reste l'autorité). */
const EMAIL_RE = /^\S+@\S+\.\S+$/;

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
 * DEPS : `useFocusTrap`, `useFeedbackSubmission`, `api.useSubmitReport()`,
 *   `api.useMe()`, labels @gamestackr/utils.
 */
export function ReportDialog({ target, onClose }: ReportDialogProps) {
  const { data: user } = api.useMe();
  const submitReport = api.useSubmitReport();
  const { submit, isSubmitting, submitError, clearError } = useFeedbackSubmission();

  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const titleId = useId();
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

  // Focus trap a11y : focus initial sur le 1er focusable (1ʳᵉ radio), Tab
  // cyclique, ESC ferme, restauration du focus au déclencheur au démontage.
  const dialogRef = useFocusTrap<HTMLDivElement>({ onEscape: requestClose });

  // A11y : au passage à l'état succès, focus le bouton « Fermer » — le contenu
  // de la modale est remplacé et le focus serait sinon perdu (un role=status
  // fraîchement monté n'est pas annoncé par les lecteurs d'écran).
  const successCloseRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (submitted) successCloseRef.current?.focus();
  }, [submitted]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    if (!category) {
      setValidationError("Choisis une catégorie.");
      return;
    }
    if (category === "OTHER" && !message.trim()) {
      setValidationError("Décris le problème pour un signalement « Autre ».");
      return;
    }
    if (email.trim() && !EMAIL_RE.test(email.trim())) {
      setValidationError("Adresse e-mail invalide.");
      return;
    }
    setValidationError(null);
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

  const displayedError = validationError ?? submitError;

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
    >
      {/* Backdrop hors focus-trap (div non focusable + aria-hidden) — la
          fermeture au clic reste assurée ; ESC et « Annuler » couvrent l'a11y. */}
      <div
        aria-hidden="true"
        onClick={requestClose}
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
      />
      <div className="relative max-h-full w-full max-w-md overflow-y-auto rounded-card border border-bg-divider bg-bg-elevated p-6 shadow-2xl">
        {submitted ? (
          <div role="status" className="text-center">
            <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-accent-to/15 text-accent-to">
              <CheckCircle2 size={ICON_SIZE.xl} strokeWidth={2} aria-hidden="true" />
            </div>
            <h2 id={titleId} className="font-display font-semibold text-[18px] text-text">
              Merci pour ton signalement !
            </h2>
            <p className="mt-2 text-sm text-text-muted">
              On va vérifier ça rapidement. Merci de nous aider à garder le catalogue fiable.
            </p>
            <button
              ref={successCloseRef}
              type="button"
              onClick={onClose}
              className="mt-6 inline-flex h-10 items-center justify-center rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip"
            >
              Fermer
            </button>
          </div>
        ) : (
          <>
            <h2 id={titleId} className="font-display font-semibold text-[18px] text-text">
              {REPORT_TARGET_TITLES[target.kind]}
            </h2>
            <p className="mt-1 truncate text-sm text-text-muted">{target.label}</p>

            {/* `relative` : ancre le conteneur hors-viewport du honeypot. */}
            <form onSubmit={handleSubmit} noValidate className="relative mt-4">
              <fieldset>
                <legend className="mb-2 block font-medium text-sm text-text-muted">
                  Quel est le problème ?
                </legend>
                <div className="space-y-1.5">
                  {categories.map((cat) => (
                    <label
                      key={cat}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-sm transition-colors",
                        category === cat
                          ? "border-accent-to/40 bg-accent-to/10 text-text"
                          : "border-bg-divider bg-bg-card text-text-muted hover:bg-bg-chip",
                      )}
                    >
                      <input
                        type="radio"
                        name={categoryName}
                        value={cat}
                        checked={category === cat}
                        onChange={() => setCategory(cat)}
                        className="accent-accent-to"
                      />
                      <span>{REPORT_CATEGORY_LABELS[cat]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="mt-4 block">
                <span className="mb-2 block font-medium text-sm text-text-muted">
                  Message {category === "OTHER" ? "(obligatoire)" : "(optionnel)"}
                </span>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="Détaille ce qui ne va pas…"
                  className="w-full resize-y rounded-xl bg-bg-card px-4 py-3 text-sm text-text outline-none placeholder:text-text-dim focus-visible:ring-2 focus-visible:ring-accent-to"
                />
              </label>

              <label className="mt-3 block">
                <span className="mb-2 block font-medium text-sm text-text-muted">
                  E-mail (optionnel — pour te tenir au courant)
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="toi@exemple.fr"
                  className="h-11 w-full rounded-xl bg-bg-card px-4 text-sm text-text outline-none placeholder:text-text-dim focus-visible:ring-2 focus-visible:ring-accent-to"
                />
              </label>

              <HoneypotField value={website} onChange={setWebsite} />

              {displayedError ? (
                <p role="alert" className="mt-3 text-red-400 text-sm">
                  {displayedError}
                </p>
              ) : null}

              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="inline-flex h-10 items-center justify-center rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-button bg-accent-to px-4 font-medium text-sm text-white transition-colors hover:opacity-90 disabled:opacity-50"
                >
                  {isSubmitting ? <LoadingSpinner size="sm" /> : null}
                  <span>Envoyer</span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
