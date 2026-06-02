import { AlertTriangle, type LucideIcon } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { cn } from "@/lib/cn";

interface ConfirmDialogProps {
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Mutation en cours → spinner + boutons désactivés. */
  isPending?: boolean;
  /** Désactive le bouton de confirmation (ex. champ mot de passe vide). */
  confirmDisabled?: boolean;
  /** Style rouge + icône d'alerte (suppression). */
  destructive?: boolean;
  /** Icône d'en-tête (défaut : AlertTriangle si destructive). */
  icon?: LucideIcon;
  onConfirm: () => void;
  onCancel: () => void;
  /** Contenu additionnel (ex. champ de confirmation par mot de passe). */
  children?: ReactNode;
}

/**
 * Modale de confirmation réutilisable — pattern sans lib externe :
 * overlay full-screen + dialog centré, ESC ferme, focus initial sur « Annuler »
 * (action la moins destructive). Extrait de l'ancienne `ClearAllConfirmDialog`
 * de profile.history pour mutualiser (suppression compte, effacement historique…).
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Annuler",
  isPending = false,
  confirmDisabled = false,
  destructive = false,
  icon,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const descId = useId();
  const Icon = icon ?? (destructive ? AlertTriangle : undefined);

  // Focus initial sur l'action safe (Annuler).
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  // ESC ferme.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  // Focus-trap : Tab/Shift+Tab boucle à l'intérieur de la modale (a11y modale).
  const handleTabTrap = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onKeyDown={handleTabTrap}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop : div non focusable (pas un <button>) + aria-hidden pour
          rester hors du focus-trap. Sinon Tab pouvait s'y poser et Espace /
          Entrée fermaient la modale par accident. La fermeture au clic reste
          assurée ; ESC et le bouton « Annuler » couvrent l'accessibilité. */}
      <div
        aria-hidden="true"
        onClick={onCancel}
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
      />
      <div
        className={cn(
          "relative w-full max-w-md rounded-card border bg-bg-elevated p-6 shadow-2xl",
          destructive ? "border-red-500/30" : "border-bg-divider",
        )}
      >
        <div className="mb-4 flex items-start gap-3">
          {Icon ? (
            <div
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-full",
                destructive ? "bg-red-500/15 text-red-300" : "bg-bg-chip text-text-muted",
              )}
            >
              <Icon size={20} strokeWidth={2} aria-hidden="true" />
            </div>
          ) : null}
          <div className="min-w-0">
            <h2 id={titleId} className="font-display font-semibold text-[18px] text-text">
              {title}
            </h2>
            {description ? (
              <div id={descId} className="mt-1 text-sm text-text-muted">
                {description}
              </div>
            ) : null}
          </div>
        </div>

        {children ? <div className="mt-4">{children}</div> : null}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            ref={cancelRef}
            onClick={onCancel}
            disabled={isPending}
            className="inline-flex h-10 items-center justify-center rounded-button border border-bg-divider bg-bg-card px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending || confirmDisabled}
            className={cn(
              "inline-flex h-10 items-center justify-center gap-1.5 rounded-button px-4 font-medium text-sm transition-colors disabled:opacity-50",
              destructive
                ? "bg-red-500 text-white hover:bg-red-600"
                : "bg-accent-to text-white hover:opacity-90",
            )}
          >
            {isPending ? <LoadingSpinner size="sm" /> : null}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
