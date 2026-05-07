import { useCompanies, useGenres, useTags } from "@/api/queries";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { CheckboxListSection } from "./sections/CheckboxListSection";
import { PlatformCheckboxSection } from "./sections/PlatformCheckboxSection";
import { YearRangeSection } from "./sections/YearRangeSection";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface FilterSidebarProps {
  filters: FiltersHook;
}

/** Contenu du panneau de filtres (sidebar desktop OU sheet mobile/tablet).
 *  Mode 100% live : chaque toggle pousse vers `applied` et déclenche le
 *  re-fetch immédiat de la grille (pas de bouton Appliquer / Réinitialiser). */
export function FilterSidebar({ filters }: FilterSidebarProps) {
  const { data: genres } = useGenres();
  const { data: tags } = useTags();
  const { data: companies } = useCompanies();

  return (
    <div className="h-full overflow-y-auto px-4 py-2">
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
