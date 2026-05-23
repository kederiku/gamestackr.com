import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface FilterSectionProps {
  title: string;
  /** Ex: 3 → affiche "(3)" en gris à côté du titre. 0 = pas de compteur. */
  selectedCount?: number;
  /** Par défaut ouvert quand au moins un filtre est actif sur la section. */
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * Section collapsible générique du panneau de filtres — wrapper `<details>` natif.
 *
 * WHY : pattern de disclosure uniforme pour les sections du `FilterSidebar` /
 *   `FilterSheet`. Choisi `<details>` natif HTML (vs custom toggle avec
 *   useState + aria-expanded) pour 3 raisons :
 *   1. **A11y gratuite** : `<summary>` est natif clickable + focusable +
 *      Space/Enter pour toggle. Aucun travail JS pour l'a11y de base.
 *   2. **Ctrl+F "find on page"** : si le user cherche un mot dans une
 *      section repliée, le browser déplie automatiquement (comportement
 *      natif des `<details>`). Pattern impossible à reproduire en custom.
 *   3. **Pas de state à gérer** : `defaultOpen` initialise une fois, le
 *      browser gère le reste. Pas de hook useState à wirer.
 *   Le badge `(N)` à côté du titre signale la sélection active sur cette
 *   section sans avoir à déplier — UX scannable rapidement (l'utilisateur
 *   sait d'un coup d'œil quelles sections ont des filtres actifs).
 * STRUCTURE :
 *   - `<details open={defaultOpen}>` parent
 *   - `<summary>` : titre + badge count + chevron animé (rotate 180° via
 *     selector `[&[open]>summary>svg]:rotate-180`)
 *   - Contenu `children` dans un wrapper padded
 * USAGE : `<FilterSection title="Genre" selectedCount={2} defaultOpen>
 *   ...content...</FilterSection>`.
 * DEPS : `cn` uniquement, icône Lucide `ChevronDown`.
 */
export function FilterSection({
  title,
  selectedCount = 0,
  defaultOpen = false,
  children,
}: FilterSectionProps) {
  return (
    <details
      open={defaultOpen}
      className="group border-bg-divider/40 border-b last:border-b-0 [&[open]>summary>svg]:rotate-180"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-3 transition-colors hover:bg-bg-chip/40">
        <span className="flex items-center gap-2">
          <span className="font-medium text-sm text-text">{title}</span>
          {selectedCount > 0 ? (
            <span
              className={cn(
                "rounded-pill bg-accent-muted/40 px-1.5 py-0.5 font-semibold text-accent-to text-xs",
              )}
            >
              {selectedCount}
            </span>
          ) : null}
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className="text-text-muted transition-transform"
          aria-hidden="true"
        />
      </summary>
      <div className="pt-1 pb-3">{children}</div>
    </details>
  );
}
