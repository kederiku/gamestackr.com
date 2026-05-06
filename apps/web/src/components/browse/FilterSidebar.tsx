import { useGenres, usePlatforms, useTags } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { ChipMultiSelectSection } from "./sections/ChipMultiSelectSection";
import { StudioSection } from "./sections/StudioSection";
import { YearRangeSection } from "./sections/YearRangeSection";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface FilterSidebarProps {
  filters: FiltersHook;
  /** Affiché par le FilterSheet pour fermer après apply. Optionnel : sur la
   *  sidebar permanente (desktop), pas de close button. */
  onAfterApply?: () => void;
}

/** Contenu du panneau de filtres (sidebar desktop OU sheet mobile/tablet).
 *  Hébergé par <FilterSidebarLayout> qui ajoute le footer fixe. */
export function FilterSidebar({ filters, onAfterApply }: FilterSidebarProps) {
  const { data: genres } = useGenres();
  const { data: tags } = useTags();
  const { data: platforms } = usePlatforms();

  const handleApply = () => {
    filters.apply();
    onAfterApply?.();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-2">
        <ChipMultiSelectSection
          title="Genre"
          items={genres}
          selectedIds={filters.pending.genreIds}
          onToggle={filters.togglePendingGenre}
        />
        <ChipMultiSelectSection
          title="Plateforme"
          items={platforms}
          selectedIds={filters.pending.platformIds}
          onToggle={filters.togglePendingPlatform}
        />
        <ChipMultiSelectSection
          title="Tag"
          items={tags}
          selectedIds={filters.pending.tagIds}
          onToggle={filters.togglePendingTag}
        />
        <YearRangeSection
          yearMin={filters.pending.yearMin}
          yearMax={filters.pending.yearMax}
          onChange={filters.setPendingYearRange}
        />
        <StudioSection
          selectedIds={filters.pending.studioIds}
          onToggle={filters.togglePendingStudio}
        />
      </div>

      {/* Footer fixe : actions sur le pending. "Réinitialiser" remet pending
       *  = applied (annule les modifs en cours). "Appliquer" pousse vers l'URL
       *  et déclenche le re-fetch. Disabled tant qu'aucune modif n'est faite. */}
      <div className="flex shrink-0 items-center gap-2 border-bg-divider/40 border-t bg-bg/95 p-3 backdrop-blur">
        <button
          type="button"
          onClick={filters.syncPendingFromApplied}
          disabled={!filters.hasPendingChanges}
          className="rounded-pill px-4 py-2 font-medium text-sm text-text-muted transition-colors hover:bg-bg-chip disabled:opacity-40"
        >
          Réinitialiser
        </button>
        <GradientButton
          label="Appliquer"
          onClick={handleApply}
          disabled={!filters.hasPendingChanges}
          className="h-10"
        />
      </div>
    </div>
  );
}
