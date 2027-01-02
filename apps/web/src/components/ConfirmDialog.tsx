import { AlertTriangle, type LucideIcon } from "lucide-react";
import { type ReactNode, useId, useRef } from "react";
import { DialogSurface } from "@/components/DialogSurface";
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
  const titleId = useId();
  const descId = useId();
  const Icon = icon ?? (destructive ? AlertTriangle : undefined);

  return (
    <DialogSurface
      titleId={titleId}
      descriptionId={description ? descId : undefined}
      initialFocus={cancelRef}
      onDismiss={() => {
        if (!isPending) onCancel();
      }}
      destructive={destructive}
    >
      <div className="mb-4 flex items-start gap-3">
        {Icon ? (
          <div
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-full",
              destructive ? "bg-danger/15 text-status-error" : "bg-bg-chip text-text-muted",
            )}
          >
            <Icon size={20} strokeWidth={2} aria-hidden="true" />
          </div>
        ) : null}
        <div className="min-w-0">
          <h2 id={titleId} className="font-semibold text-text text-xl">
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
          className="action-secondary"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          aria-busy={isPending || undefined}
          disabled={isPending || confirmDisabled}
          className={destructive ? "action-danger" : "action-primary"}
        >
          {isPending ? <LoadingSpinner size="sm" /> : null}
          <span>{confirmLabel}</span>
        </button>
      </div>
    </DialogSurface>
  );
}
