import { motion } from "framer-motion";
import { LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/cn";

export type BrowseViewMode = "grid" | "list";

interface ViewModeToggleProps {
  mode: BrowseViewMode;
  onChange: (mode: BrowseViewMode) => void;
}

/**
 * Toggle grille/liste pour Browse — segmented control animé avec layoutId.
 *
 * WHY : deux modes complémentaires sur la même grille de résultats :
 *   - **Grille** (default) : cards portrait 2-6 cols selon viewport. Privilégie
 *     la cover, optimal pour la découverte par scroll rapide. Pattern Steam
 *     library / Netflix.
 *   - **Liste** : 1 col, cards landscape avec cover + métadonnées détaillées
 *     (studio, année, plateformes, tags). Optimal pour les power-users qui
 *     filtrent finement et veulent voir plus d'info sans cliquer sur chaque
 *     fiche. Pattern Letterboxd liste / IMDb advanced search.
 *   Le mode est persisté en localStorage (`gamestackr.browse.view-mode`) car
 *   c'est une préférence UI personnelle, pas un filtre partagé via URL.
 *   Décision : ne pas écraser le scroll quand on toggle le mode (l'utilisateur
 *   peut basculer en milieu de scroll sans perdre sa position).
 * STRUCTURE :
 *   - Wrapper rounded-pill bg-bg-chip (le "track" du segmented)
 *   - 2 boutons icônes (LayoutGrid pour grid, List pour list)
 *   - Indicateur actif : `motion.span` avec `layoutId="view-mode-toggle-pill"`
 *     partagé entre les deux boutons → framer-motion anime le slide d'un
 *     bouton à l'autre avec ressort spring (pattern iOS Segmented Control
 *     / Apple Music genre switcher)
 *   - `aria-pressed` sur chaque bouton, `aria-label` complet (les icônes
 *     ne sont pas auto-descriptives pour les SR)
 *   - `role="group"` sur le wrapper + `aria-label` "Mode d'affichage des résultats"
 * USAGE : `<ViewModeToggle mode={viewMode} onChange={setViewMode} />`.
 * DEPS : framer-motion (`motion`, `layoutId`), `cn`, icônes Lucide.
 */
export function ViewModeToggle({ mode, onChange }: ViewModeToggleProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: `role="group"` sur <div> est valide ARIA et préserve le styling pill (fieldset apporte un legend / border par défaut indésirables ici)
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
