import { ArrowDownAZ, Hourglass, Search, Sparkles, X } from "lucide-react";
import { useId } from "react";
import { type BrowseViewMode, ViewModeToggle } from "@/components/browse/ViewModeToggle";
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

/**
 * Toolbar de la section jeux d'un studio — sort + search + view + décennies.
 *
 * WHY : compagnon contrôlé de `StudioGamesSection`. Les états (sort,
 *   search, decadeFilter, viewMode) vivent dans le parent ; ce composant
 *   est pur. Layout responsive : empilé mobile (sort / search+toggle / chips),
 *   single-row desktop.
 * STRUCTURE :
 *   - Ligne 1 : segmented control sort (Récents / Anciens / A→Z) + input
 *     recherche + `ViewModeToggle`
 *   - Ligne 2 : chips décennies (scrollable horizontal mobile, wrap desktop)
 *   - Helper export `sortToOrdering()` : map UI → string `?ordering=` backend
 *   - Sous-composants internes : `SortButton`, `DecadeChip`
 * DEPS : `ViewModeToggle` (depuis browse/), `cn`.
 */
export function StudioGamesToolbar({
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
  const searchId = useId();

  return (
    <div className="flex flex-col gap-3" role="toolbar" aria-label="Outils de la liste des jeux">
      {/* Ligne 1 : sort + recherche + view-mode toggle */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex self-start rounded-button bg-bg-elevated">
          <SortButton current={sort} value="recent" onChange={onSortChange} icon={Sparkles}>
            Récents
          </SortButton>
          <SortButton current={sort} value="oldest" onChange={onSortChange} icon={Hourglass}>
            Anciens
          </SortButton>
          <SortButton current={sort} value="alpha" onChange={onSortChange} icon={ArrowDownAZ}>
            A → Z
          </SortButton>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 md:w-64 md:flex-none">
            <Search
              size={14}
              strokeWidth={2}
              aria-hidden="true"
              className="-translate-y-1/2 absolute top-1/2 left-3 text-text-dim"
            />
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Rechercher un jeu…"
              aria-label="Rechercher dans les jeux du studio"
              className="field-control h-11 pr-11 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {search ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Effacer la recherche"
                className="absolute inset-y-0 right-0 grid size-11 place-items-center rounded-button text-text-muted hover:text-text"
              >
                <X size={12} strokeWidth={2.5} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <ViewModeToggle mode={viewMode} onChange={onViewModeChange} />
        </div>
      </div>

      {/* Ligne 2 : chips décennies. Scroll horizontal en cas d'overflow
       *  (studio avec 6+ décennies). */}
      {availableDecades.length > 1 ? (
        // biome-ignore lint/a11y/useSemanticElements: `role="group"` sur <div> est valide ARIA — fieldset apporterait un styling indésirable
        <div
          className="-mx-4 flex gap-2 no-scrollbar overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-x-visible sm:px-0"
          role="group"
          aria-label="Filtrer par décennie"
        >
          <DecadeChip active={decadeFilter === null} onClick={() => onDecadeFilterChange(null)}>
            Toutes
          </DecadeChip>
          {availableDecades.map((d) => (
            <DecadeChip
              key={d.decade}
              active={decadeFilter === d.decade}
              onClick={() => onDecadeFilterChange(d.decade)}
            >
              {d.decade}s <span className="tabular-nums">({d.count})</span>
            </DecadeChip>
          ))}
        </div>
      ) : null}
    </div>
  );
}

interface SortButtonProps {
  current: StudioGamesSort;
  value: StudioGamesSort;
  onChange: (v: StudioGamesSort) => void;
  icon: typeof Sparkles;
  children: React.ReactNode;
}

function SortButton({ current, value, onChange, icon: Icon, children }: SortButtonProps) {
  const active = current === value;
  return (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-button px-3 font-medium text-sm transition-colors",
        active ? "bg-bg-chip-active text-accent" : "text-text-muted hover:text-text",
      )}
    >
      <Icon className="hidden min-[360px]:block" size={16} strokeWidth={2} aria-hidden="true" />
      {children}
    </button>
  );
}

interface DecadeChipProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function DecadeChip({ active, onClick, children }: DecadeChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center gap-1 rounded-button px-3 font-medium text-sm transition-colors",
        active
          ? "bg-accent text-on-accent"
          : "bg-bg-chip text-text-muted hover:bg-bg-chip-active hover:text-text",
      )}
    >
      {children}
    </button>
  );
}
