import { motion } from "framer-motion";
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
 *
 * Indicateur actif : `motion.span` partagé via `layoutId` qui glisse d'un
 * bouton à l'autre avec ressort (pattern iOS Segmented Control / Apple Music).
 */
export function ViewModeToggle({ mode, onChange }: ViewModeToggleProps) {
  return (
    <div
      className="flex items-center rounded-pill bg-bg-chip p-0.5"
      role="group"
      aria-label="Mode d'affichage des résultats"
    >
      {(["grid", "list"] as const).map((m) => {
        const Icon = m === "grid" ? LayoutGrid : List;
        const active = mode === m;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m)}
            aria-pressed={active}
            aria-label={m === "grid" ? "Affichage en grille" : "Affichage en liste"}
            className={cn(
              "relative flex size-8 items-center justify-center rounded-full transition-colors",
              active ? "text-text" : "text-text-muted hover:text-text",
            )}
          >
            {active ? (
              <motion.span
                layoutId="view-mode-toggle-pill"
                className="absolute inset-0 rounded-full bg-bg-elevated shadow-sm"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            ) : null}
            <Icon size={14} strokeWidth={2} aria-hidden="true" className="relative z-10" />
          </button>
        );
      })}
    </div>
  );
}
