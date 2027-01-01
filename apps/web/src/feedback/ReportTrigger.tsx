import { Flag } from "lucide-react";
import { useState } from "react";
import { ReportDialog, type ReportTarget } from "@/feedback/ReportDialog";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";

interface ReportTriggerProps {
  target: ReportTarget;
  className?: string;
}

/**
 * Bouton discret « Signaler … » — ouvre la modale de signalement.
 *
 * WHY : point d'entrée unique posé en bas des fiches (jeu / studio) et près
 *   du player vidéo. Libellé selon la cible : « Signaler une erreur »
 *   (fiches) / « Signaler un problème » (vidéo).
 * STRUCTURE : bouton texte muted (AA 4.5:1) + icône drapeau dim (décorative,
 *   `aria-hidden`) ; montage CONDITIONNEL de la
 *   modale (`open ? <ReportDialog/> : null`) — prérequis du focus-trap
 *   (focus initial au montage, restauration au déclencheur au démontage).
 * DEPS : `ReportDialog`, `Flag` (lucide-react).
 */
export function ReportTrigger({ target, className }: ReportTriggerProps) {
  const [open, setOpen] = useState(false);
  const label = target.kind === "video" ? "Signaler un problème" : "Signaler une erreur";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex items-center min-h-11 gap-1.5 text-sm text-text-muted transition-colors hover:text-text",
          className,
        )}
      >
        <Flag size={ICON_SIZE.sm} strokeWidth={2} aria-hidden="true" className="text-text-dim" />
        <span>{label}</span>
      </button>
      {open ? <ReportDialog target={target} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
