import { Bookmark, BookmarkCheck, LoaderCircle, RefreshCw } from "lucide-react";
import { type FavoriteEntry, useFavoriteToggle } from "@/favorites/useFavorites";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";

const LABELS: Record<FavoriteEntry["type"], { add: string; added: string }> = {
  video: { add: "Ajouter à ma file", added: "Dans ma file" },
  game: { add: "Sauvegarder", added: "Sauvegardé" },
};

interface FavoriteButtonProps {
  /** Snapshot complet de la cible (porte la donnée de rendu pour le path local). */
  entry: FavoriteEntry;
  /** `pill` = icône + label (lecteur) ; `icon` = icône seule (hero). */
  variant?: "pill" | "icon";
  className?: string;
}

export function FavoriteButton({ entry, variant = "pill", className }: FavoriteButtonProps) {
  const { active, busy, toggle, failure, isLoading } = useFavoriteToggle(entry);
  const labels = LABELS[entry.type];
  const label = failure ? "Réessayer" : active ? labels.added : labels.add;
  const name = failure ? "Réessayer de charger ma file" : label;
  const Icon = failure ? RefreshCw : isLoading ? LoaderCircle : active ? BookmarkCheck : Bookmark;
  const iconOnly = variant === "icon";

  return (
    <button
      type="button"
      onClick={(event) => {
        if (event.detail <= 1) toggle();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.repeat) event.preventDefault();
      }}
      aria-pressed={failure ? undefined : active}
      aria-busy={busy}
      aria-disabled={busy}
      aria-label={name}
      aria-description={
        failure ? "Ma file est indisponible" : active ? "Retirer de ma file" : undefined
      }
      title={iconOnly ? name : undefined}
      className={cn(
        "border aria-busy:cursor-progress",
        iconOnly
          ? [
              "action-icon",
              active
                ? "border-accent bg-accent text-on-accent hover:bg-accent-hover"
                : "border-white/30 bg-bg/70 text-text hover:bg-bg-chip",
            ]
          : [
              "action-secondary px-4",
              active ? "border-accent-ring bg-accent-muted text-accent" : "border-bg-divider",
            ],
        failure && "border-status-error/50 bg-bg text-status-error hover:bg-bg-chip",
        className,
      )}
    >
      <Icon
        size={iconOnly ? ICON_SIZE.lg : ICON_SIZE.md}
        className={cn("shrink-0", isLoading ? "animate-spin" : active && !failure && "mark-in")}
        aria-hidden
      />
      {!iconOnly && (
        // Réserver la largeur du libellé long pour garder les actions voisines en place.
        <span
          data-label={labels.add}
          className="grid after:invisible after:col-start-1 after:row-start-1 after:content-[attr(data-label)]"
        >
          <span className="col-start-1 row-start-1">{label}</span>
        </span>
      )}
    </button>
  );
}
