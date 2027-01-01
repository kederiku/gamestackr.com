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
          "action-icon border",
          shown
            ? "border-accent bg-accent text-on-accent hover:bg-accent-hover"
            : "border-white/30 bg-bg/70 text-text hover:bg-bg-chip",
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
        "action-secondary border px-4",
        shown ? "border-accent bg-accent-muted text-accent hover:bg-bg-chip" : "border-bg-divider",
        className,
      )}
    >
      <Icon size={14} strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
