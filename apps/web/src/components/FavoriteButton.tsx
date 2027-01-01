import { Bookmark, BookmarkCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { type FavoriteEntry, useFavorites } from "@/favorites/useFavorites";
import { cn } from "@/lib/cn";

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

/**
 * Bouton favori (toggle) — branché sur `useFavorites` (localStorage anonyme OU
 * API connecté, transparent). Aucun mur de connexion : un visiteur anonyme
 * sauvegarde en local, migré au login. État optimiste local pour un retour
 * instantané même sur le path remote (mutation + invalidation asynchrones).
 */
export function FavoriteButton({ entry, variant = "pill", className }: FavoriteButtonProps) {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(entry.type, entry.targetId);
  // Override optimiste : reflète le clic immédiatement, puis se réaligne sur la
  // vérité (cache/localStorage) une fois propagée.
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const shown = optimistic ?? active;

  useEffect(() => {
    if (optimistic !== null && optimistic === active) setOptimistic(null);
  }, [optimistic, active]);

  const labels = LABELS[entry.type];
  const label = shown ? labels.added : labels.add;
  const Icon = shown ? BookmarkCheck : Bookmark;

  const onClick = () => {
    setOptimistic(!shown);
    toggle(entry);
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={shown}
        aria-label={label}
        title={label}
        className={cn(
          "flex size-11 items-center justify-center rounded-button border backdrop-blur-md transition-colors",
          shown
            ? "border-accent-to/40 bg-accent-to/15 text-text hover:bg-accent-to/25"
            : "border-white/10 bg-white/[0.08] text-text hover:bg-white/15",
          className,
        )}
      >
        <Icon size={18} strokeWidth={2} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={shown}
      aria-label={label}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-pill border px-3.5 font-medium text-[13px] transition-[border-color,background-color,color]",
        shown
          ? "border-accent-to/40 bg-accent-to/10 text-text hover:border-accent-to/60"
          : "border-white/[0.06] bg-white/[0.03] text-text-muted hover:border-white/10 hover:bg-white/[0.06] hover:text-text",
        className,
      )}
    >
      <Icon size={14} strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
