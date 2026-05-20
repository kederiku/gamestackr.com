import { ArrowDownAZ, Search, Sparkles, X, Hourglass } from "lucide-react";
import { useId } from "react";
import { ViewModeToggle, type BrowseViewMode } from "@/components/browse/ViewModeToggle";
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
    case "recent":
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 self-start rounded-pill bg-bg-chip p-0.5">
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
          <div className="relative">
            <Search
              size={14}
              strokeWidth={2}
              aria-hidden="true"
              className="-translate-y-1/2 absolute top-1/2 left-3 text-text-muted"
            />
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Rechercher un jeu…"
              aria-label="Rechercher dans les jeux du studio"
              className="h-9 w-full rounded-pill bg-bg-chip pr-3 pl-9 text-sm text-text outline-none placeholder:text-text-dim focus-visible:ring-2 focus-visible:ring-accent-to/40 sm:w-56"
            />
            {search ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Effacer la recherche"
                className="-translate-y-1/2 absolute top-1/2 right-2 rounded-full p-0.5 text-text-muted hover:text-text"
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
        <div
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-x-visible sm:px-0"
          role="group"
          aria-label="Filtrer par décennie"
        >
          <DecadeChip
            active={decadeFilter === null}
            onClick={() => onDecadeFilterChange(null)}
          >
            Toutes
          </DecadeChip>
          {availableDecades.map((d) => (
            <DecadeChip
              key={d.decade}
              active={decadeFilter === d.decade}
              onClick={() => onDecadeFilterChange(d.decade)}
            >
              {d.decade}s{" "}
              <span className="opacity-60 tabular-nums">({d.count})</span>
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
        "inline-flex h-7 items-center gap-1 rounded-pill px-2.5 font-medium text-xs transition-colors",
        active ? "bg-bg-elevated text-text shadow-sm" : "text-text-muted hover:text-text",
      )}
    >
      <Icon size={12} strokeWidth={2} aria-hidden="true" />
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
        "inline-flex h-7 shrink-0 items-center rounded-pill px-3 font-medium text-xs transition-colors",
        active
          ? "bg-gradient-to-r from-accent-from to-accent-to text-white"
          : "bg-bg-chip text-text-muted hover:bg-bg-chip-active hover:text-text",
      )}
    >
      {children}
    </button>
  );
}
