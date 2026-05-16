import { cn } from "@/lib/cn";

type Status = "ACTIVE" | "CLOSED" | "ACQUIRED" | "MERGED" | "DEFUNCT";

interface StudioStatusBadgeProps {
  status: Status;
  className?: string;
}

/** Badge coloré qui résume le statut d'un studio. 5 valeurs alignées sur
 *  l'enum Company.Status côté backend. Couleurs sémantiques :
 *  - ACTIVE   : vert (signal positif)
 *  - ACQUIRED : violet (filiale d'un groupe — toujours opérationnel)
 *  - MERGED   : ambre (fusionné, plus indépendant)
 *  - CLOSED   : gris (fermé)
 *  - DEFUNCT  : rouge atténué (disparu) */
const STATUS_STYLES: Record<Status, { label: string; classes: string }> = {
  ACTIVE: {
    label: "Actif",
    classes:
      "bg-emerald-500/10 text-emerald-300 ring-emerald-500/20",
  },
  ACQUIRED: {
    label: "Acquis",
    classes:
      "bg-accent-to/10 text-accent-to ring-accent-to/25",
  },
  MERGED: {
    label: "Fusionné",
    classes: "bg-amber-500/10 text-amber-300 ring-amber-500/25",
  },
  CLOSED: {
    label: "Fermé",
    classes: "bg-bg-chip text-text-muted ring-bg-divider/40",
  },
  DEFUNCT: {
    label: "Disparu",
    classes: "bg-red-500/8 text-red-300 ring-red-500/20",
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
