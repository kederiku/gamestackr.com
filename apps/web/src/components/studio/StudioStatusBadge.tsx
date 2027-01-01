import { cn } from "@/lib/cn";

type Status = "ACTIVE" | "CLOSED" | "ACQUIRED" | "MERGED" | "DEFUNCT";

interface StudioStatusBadgeProps {
  status: Status;
  className?: string;
}

const STATUS_STYLES: Record<Status, { label: string; classes: string }> = {
  ACTIVE: { label: "Actif", classes: "bg-success-bg text-status-success" },
  ACQUIRED: { label: "Acquis", classes: "bg-accent-muted text-accent" },
  MERGED: { label: "Fusionné", classes: "bg-warning/10 text-status-warning" },
  CLOSED: { label: "Fermé", classes: "bg-bg-chip text-text-muted" },
  DEFUNCT: { label: "Disparu", classes: "bg-danger/10 text-status-error" },
};

export function StudioStatusBadge({ status, className }: StudioStatusBadgeProps) {
  const style = STATUS_STYLES[status];
  return (
    <span
      role="img"
      aria-label={`Statut : ${style.label}`}
      className={cn(
        "inline-flex min-h-6 items-center rounded-md px-2.5 font-medium text-xs",
        style.classes,
        className,
      )}
    >
      {style.label}
    </span>
  );
}
