import { api } from "@/api/queries";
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

export function FilterSidebar({ filters, showHeader = false }: FilterSidebarProps) {
  const { data: genres } = api.useGenres();
  const { data: tags } = api.useTags();
  const { data: companies } = api.useCompanies();

  return (
    <div className="px-4 py-2">
      {showHeader ? (
        <div className="flex min-h-12 items-center justify-between border-bg-divider border-b">
          <h2 className="font-semibold">Filtres</h2>
          {filters.hasActiveFilters ? (
            <button
              type="button"
              onClick={filters.clearAll}
              className="min-h-11 text-accent text-sm hover:underline"
            >
              Réinitialiser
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
