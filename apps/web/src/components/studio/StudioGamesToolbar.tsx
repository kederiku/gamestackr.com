import { ArrowDownAZ, Hourglass, Search, Sparkles, X } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { type BrowseViewMode, ViewModeToggle } from "@/components/browse/ViewModeToggle";
import { Chip } from "@/components/Chip";
import { SegmentedControl } from "@/components/SegmentedControl";
import { cn } from "@/lib/cn";

/** Options de tri exposées au toolbar — mappent sur les `?ordering=` du
 *  backend `_role_games` (whitelist). */
export type StudioGamesSort = "recent" | "oldest" | "alpha";

export function sortToOrdering(sort: StudioGamesSort): string {
  switch (sort) {
    case "oldest":
      return "first_release_year";
    case "alpha":
      return "name";
    default:
      return "-first_release_year";
  }
}

interface DecadeChipMeta {
  decade: number;
  count: number;
}

interface StudioGamesToolbarProps {
  children?: ReactNode;
  single?: boolean;
  viewMode: BrowseViewMode;
  onViewModeChange: (mode: BrowseViewMode) => void;
  sort: StudioGamesSort;
  onSortChange: (sort: StudioGamesSort) => void;
  search: string;
  onSearchChange: (value: string) => void;
  decadeFilter: number | null;
  onDecadeFilterChange: (decade: number | null) => void;
  /** Liste de décennies disponibles pour le studio, déduite par
   *  CompanyGamesDecades agrégée par role. Triée desc (récent d'abord). */
  availableDecades: readonly DecadeChipMeta[];
}

/** Identité et recherche, puis tri et filtre de période si le catalogue le permet. */
export function StudioGamesToolbar({
  children,
  single,
  viewMode,
  onViewModeChange,
  sort,
  onSortChange,
  search,
  onSearchChange,
  decadeFilter,
  onDecadeFilterChange,
  availableDecades,
}: StudioGamesToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3",
          !single && "max-md:flex-col max-md:items-stretch",
        )}
      >
        {children}
        <div className="flex min-w-0 items-center gap-2">
          {!single && (
            <div className="relative min-w-0 flex-1 md:w-64 md:flex-none">
              <Search
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className="-translate-y-1/2 absolute top-1/2 left-3 text-text-dim"
              />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Chercher un jeu…"
                aria-label="Rechercher dans les jeux du studio"
                className={cn(
                  "field-control h-11 pl-9 [&::-webkit-search-cancel-button]:hidden",
                  search ? "pr-11" : "pr-3",
                )}
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange("");
                    searchRef.current?.focus();
                  }}
                  aria-label="Effacer la recherche"
                  className="pressable absolute inset-y-0 right-0 grid size-11 place-items-center rounded-button text-text-muted hover:text-text"
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          )}
          <ViewModeToggle mode={viewMode} onChange={onViewModeChange} />
        </div>
      </div>

      {!single && (
        <div className="flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:gap-6">
          <SegmentedControl
            label="Trier les jeux"
            value={sort}
            onChange={onSortChange}
            options={[
              { value: "recent", label: "Récents", icon: Sparkles },
              { value: "oldest", label: "Anciens", icon: Hourglass },
              { value: "alpha", label: "A → Z", icon: ArrowDownAZ },
            ]}
          />

          {availableDecades.length > 1 ? (
            // biome-ignore lint/a11y/useSemanticElements: `role="group"` sur <div> est valide ARIA — fieldset apporterait un styling indésirable
            <div
              className="-mx-4 flex min-w-0 scroll-px-4 gap-2 no-scrollbar overflow-x-auto px-4 py-1.5 sm:mx-0 sm:flex-wrap sm:overflow-x-visible sm:px-0"
              role="group"
              aria-label="Filtrer par décennie"
            >
              <Chip
                label="Toutes"
                active={decadeFilter === null}
                onClick={() => onDecadeFilterChange(null)}
                className="min-h-11 shrink-0"
              />
              {availableDecades.map((d) => (
                <Chip
                  key={d.decade}
                  label={`${d.decade}–${d.decade + 9}`}
                  trailing={<span className="tabular-nums">({d.count})</span>}
                  active={decadeFilter === d.decade}
                  onClick={() => onDecadeFilterChange(d.decade)}
                  className="min-h-11 shrink-0"
                />
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
