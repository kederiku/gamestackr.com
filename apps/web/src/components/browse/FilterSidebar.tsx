import { ArrowUpRight } from "lucide-react";
import { useRef } from "react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { RetryNotice } from "@/components/LoadMore";
import { TAXONOMY_INDEX_LINKS } from "@/components/navigation";
import { Skeleton } from "@/components/Skeleton";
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

/** Même hauteur que le résumé fermé (min-h-13 et sa bordure). */
function FilterSkeleton() {
  return (
    <div className="border-bg-divider border-b py-1.5">
      <Skeleton className="h-10 w-full rounded-button" />
    </div>
  );
}

export function FilterSidebar({ filters, showHeader = false }: FilterSidebarProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const genres = api.useGenres();
  const tags = api.useTags();
  const companies = api.useCompanies();
  const platforms = api.usePlatforms();
  const years = api.useGameYearRange();
  const queries = [genres, tags, companies, platforms, years];
  const errors = queries.filter((q) => q.isError && !q.data);

  return (
    <div className="px-4 py-2">
      {showHeader ? (
        <div className="flex min-h-12 items-center justify-between border-bg-divider border-b">
          <h2
            ref={heading}
            tabIndex={-1}
            className="rounded font-semibold focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-4"
          >
            Filtres
          </h2>
          {filters.hasActiveFilters ? (
            <button
              type="button"
              onClick={(event) => {
                if (event.detail === 0) heading.current?.focus();
                filters.clearAll();
              }}
              className="min-h-11 text-accent text-sm hover:underline"
            >
              Réinitialiser
            </button>
          ) : null}
        </div>
      ) : null}
      {errors.length > 0 && (
        <RetryNotice
          message="Certains filtres sont indisponibles."
          onRetry={() => {
            for (const q of errors) void q.refetch();
          }}
        />
      )}
      {queries.some((q) => q.isLoading) && (
        <div aria-label="Chargement des filtres" role="status" className="sr-only" />
      )}
      {genres.isLoading && <FilterSkeleton />}
      <CheckboxListSection
        title="Genre"
        items={genres.data}
        selectedIds={filters.applied.genreIds}
        onToggle={filters.toggleGenre}
        searchPlaceholder="Chercher un genre"
      />
      {platforms.isLoading && <FilterSkeleton />}
      <PlatformCheckboxSection
        selectedIds={filters.applied.platformIds}
        onToggle={filters.togglePlatform}
      />
      {tags.isLoading && <FilterSkeleton />}
      <CheckboxListSection
        title="Tag"
        items={tags.data}
        selectedIds={filters.applied.tagIds}
        onToggle={filters.toggleTag}
        searchPlaceholder="Chercher un tag"
      />
      {years.isLoading && <FilterSkeleton />}
      <YearRangeSection
        yearMin={filters.applied.yearMin}
        yearMax={filters.applied.yearMax}
        onChange={filters.setYearRange}
      />
      {companies.isLoading && <FilterSkeleton />}
      <CheckboxListSection
        title="Studio / Éditeur"
        items={companies.data}
        selectedIds={filters.applied.studioIds}
        onToggle={filters.toggleStudio}
        searchPlaceholder="Chercher un studio ou éditeur"
      />
      <nav aria-label="Répertoires du catalogue" className="pt-4 pb-2">
        <h2 className="mb-1 font-semibold">Explorer par catégorie</h2>
        {TAXONOMY_INDEX_LINKS.map(({ to, label }) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-11 items-center justify-between rounded text-sm text-text-muted hover:text-accent"
          >
            {label}
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        ))}
      </nav>
    </div>
  );
}
