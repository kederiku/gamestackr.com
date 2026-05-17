import { cn } from "@/lib/cn";

type Status = "ACTIVE" | "CLOSED" | "ACQUIRED" | "MERGED" | "DEFUNCT";

interface StudioStatusBadgeProps {
  status: Status;
  className?: string;
}

/** Badge coloré qui résume le statut d'un studio. 5 valeurs alignées sur
 *  l'enum Company.Status côté backend. Couleurs sémantiques avec tokens
 *  light/dark explicites pour passer AA dans les deux modes :
 *  - ACTIVE   : vert (signal positif)
 *  - ACQUIRED : violet (filiale d'un groupe — toujours opérationnel)
 *  - MERGED   : ambre (fusionné, plus indépendant)
 *  - CLOSED   : gris (fermé)
 *  - DEFUNCT  : rouge atténué (disparu)
 *
 *  Light mode : fond -50 + texte -800 + ring -200 (4.5:1+).
 *  Dark mode  : fond -500/10 + texte -300 + ring -500/25 (4.5:1+).
 */
const STATUS_STYLES: Record<Status, { label: string; classes: string }> = {
  ACTIVE: {
    label: "Actif",
    classes:
      "bg-emerald-50 text-emerald-800 ring-emerald-200 " +
      "dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25",
  },
  ACQUIRED: {
    label: "Acquis",
    classes:
      "bg-violet-50 text-violet-800 ring-violet-200 " +
      "dark:bg-accent-to/10 dark:text-accent-to dark:ring-accent-to/25",
  },
  MERGED: {
    label: "Fusionné",
    classes:
      "bg-amber-50 text-amber-800 ring-amber-200 " +
      "dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25",
  },
  CLOSED: {
    label: "Fermé",
    classes:
      "bg-zinc-100 text-zinc-700 ring-zinc-300 " +
      "dark:bg-bg-chip dark:text-text-muted dark:ring-bg-divider/40",
  },
  DEFUNCT: {
    label: "Disparu",
    classes:
      "bg-red-50 text-red-800 ring-red-200 " +
      "dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/25",
  },
};

export function StudioStatusBadge({ status, className }: StudioStatusBadgeProps) {
  const style = STATUS_STYLES[status];
  return (
    <span
      role="img"
      aria-label={`Statut : ${style.label}`}
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 font-medium text-[11px] uppercase tracking-wider ring-1 ring-inset",
        style.classes,
        className,
      )}
    >
      {style.label}
    </span>
  );
}
