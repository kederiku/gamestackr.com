import { useCompanies, useGenres, useTags } from "@/api/queries";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { CheckboxListSection } from "./sections/CheckboxListSection";
import { PlatformCheckboxSection } from "./sections/PlatformCheckboxSection";
import { YearRangeSection } from "./sections/YearRangeSection";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface FilterSidebarProps {
  filters: FiltersHook;
  /** Affiche l'en-tête "Filtres" + bouton Reset au-dessus des sections.
   *  Désactivé par défaut quand utilisé dans le FilterSheet mobile (qui a
   *  déjà son propre header). */
  showHeader?: boolean;
}

/**
 * Contenu du panneau de filtres — partagé entre sidebar desktop et sheet mobile.
 *
 * WHY : mêmes contrôles, même UX peu importe le device. 100% live (chaque
 *   toggle pousse vers `applied` et déclenche le re-fetch immédiat de la
 *   grille — pas de bouton Appliquer / Réinitialiser).
 * STRUCTURE : empilement de `FilterSection` collapsible — Genre / Plateforme /
 *   Tag / Année / Studio. La section Plateforme est groupée par constructeur,
 *   la section Année est un slider double-poignée.
 * DEPS :
 *   - Props : `filters` (ReturnType useBrowseFilters)
 *   - Queries : `useGenres`, `useTags`, `useCompanies` (cache long)
 *   - Sous-composants : `CheckboxListSection`, `PlatformCheckboxSection`,
 *     `YearRangeSection`
 */
export function FilterSidebar({ filters, showHeader = false }: FilterSidebarProps) {
  const { data: genres } = useGenres();
  const { data: tags } = useTags();
  const { data: companies } = useCompanies();

  return (
    <div className="h-full overflow-y-auto px-4 py-2">
      {showHeader ? (
        <div className="mb-2 flex items-baseline justify-between border-white/[0.05] border-b pb-3">
          <span className="font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
            Filtres
          </span>
          {filters.hasActiveFilters ? (
            <button
              type="button"
              onClick={filters.clearAll}
              className="font-mono text-[11px] text-accent-to transition-opacity hover:opacity-80"
            >
              Reset
            </button>
          ) : null}
        </div>
      ) : null}
      <CheckboxListSection
        title="Genre"
        items={genres}
        selectedIds={filters.applied.genreIds}
        onToggle={filters.toggleGenre}
        searchPlaceholder="Chercher un genre"
      />
      <PlatformCheckboxSection
        selectedIds={filters.applied.platformIds}
        onToggle={filters.togglePlatform}
      />
      <CheckboxListSection
        title="Tag"
        items={tags}
        selectedIds={filters.applied.tagIds}
        onToggle={filters.toggleTag}
        searchPlaceholder="Chercher un tag"
      />
      <YearRangeSection
        yearMin={filters.applied.yearMin}
        yearMax={filters.applied.yearMax}
        onChange={filters.setYearRange}
      />
      <CheckboxListSection
        title="Studio / Éditeur"
        items={companies}
        selectedIds={filters.applied.studioIds}
        onToggle={filters.toggleStudio}
        searchPlaceholder="Chercher un studio ou éditeur"
      />
    </div>
  );
}
