import { LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/cn";

export type BrowseViewMode = "grid" | "list";

interface ViewModeToggleProps {
  mode: BrowseViewMode;
  onChange: (mode: BrowseViewMode) => void;
}

/** Toggle grille / liste pour les résultats du catalogue Browse.
 *
 * - **Grille** (défaut) : cards portrait 2-6 cols selon viewport. Visuel,
 *   privilégie la cover. Bon pour la découverte par scroll rapide.
 * - **Liste** : 1 col, cards landscape avec cover + métadonnées détaillées
 *   (studio, année, plateformes, tags). Bon pour les power-users qui
 *   filtrent finement et veulent voir plus d'info sans cliquer sur chaque
 *   fiche.
 *
 * Le mode est persisté en localStorage (préférence UI, pas un filtre URL).
 */
export function ViewModeToggle({ mode, onChange }: ViewModeToggleProps) {
  return (
    <div
      className="flex items-center rounded-pill bg-bg-chip p-0.5"
      role="group"
      aria-label="Mode d'affichage des résultats"
    >
      <button
        type="button"
        onClick={() => onChange("grid")}
        aria-pressed={mode === "grid"}
        aria-label="Affichage en grille"
        className={cn(
          "flex size-8 items-center justify-center rounded-full transition-colors",
          mode === "grid"
            ? "bg-bg-elevated text-text shadow-sm"
            : "text-text-muted hover:text-text",
        )}
      >
        <LayoutGrid size={14} strokeWidth={2} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onChange("list")}
        aria-pressed={mode === "list"}
        aria-label="Affichage en liste"
        className={cn(
          "flex size-8 items-center justify-center rounded-full transition-colors",
          mode === "list"
            ? "bg-bg-elevated text-text shadow-sm"
            : "text-text-muted hover:text-text",
        )}
      >
        <List size={14} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
