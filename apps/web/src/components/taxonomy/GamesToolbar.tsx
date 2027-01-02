import { ArrowDownAZ, ChevronDown, Hourglass, Search, Sparkles, X } from "lucide-react";
import { type ReactNode, type RefObject, useRef } from "react";
import { type BrowseViewMode, ViewModeToggle } from "@/components/browse/ViewModeToggle";
import { Chip } from "@/components/Chip";
import { SegmentedControl } from "@/components/SegmentedControl";
import { cn } from "@/lib/cn";

export type GamesSort = "recent" | "oldest" | "alpha";

export function sortToOrdering(sort: GamesSort): string {
  switch (sort) {
    case "oldest":
      return "first_release_year";
    case "alpha":
      return "name";
    default:
      return "-first_release_year";
  }
}

const sorts = [
  { value: "recent", label: "Récents", icon: Sparkles },
  { value: "oldest", label: "Anciens", icon: Hourglass },
  { value: "alpha", label: "A → Z", icon: ArrowDownAZ },
] as const;

export interface GamesToolbarProps {
  children?: ReactNode;
  single?: boolean;
  viewMode: BrowseViewMode;
  onViewModeChange: (mode: BrowseViewMode) => void;
  sort: GamesSort;
  onSortChange: (sort: GamesSort) => void;
  search: string;
  onSearchChange: (value: string) => void;
}

interface ToolbarFilter<T> {
  label: string;
  all: string;
  allMobile: string;
  options: readonly { value: T; label: string; count?: number }[];
  value: T | null;
  onChange: (value: T | null) => void;
}

export function GamesToolbar<T extends number | string>({
  children,
  single,
  viewMode,
  onViewModeChange,
  sort,
  onSortChange,
  search,
  onSearchChange,
  searchLabel,
  inputRef,
  filter,
}: GamesToolbarProps & {
  searchLabel: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  filter: ToolbarFilter<T>;
}) {
  const localRef = useRef<HTMLInputElement>(null);
  const searchRef = inputRef ?? localRef;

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
                aria-label={searchLabel}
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
        <>
          <div className="flex gap-2 max-[380px]:[&>label+label]:flex-[1.4] sm:hidden">
            <CompactSelect
              label="Trier les jeux"
              value={sort}
              onChange={onSortChange}
              options={sorts}
            />
            {filter.options.length > 1 && (
              <CompactSelect
                label={filter.label}
                value={filter.value}
                onChange={filter.onChange}
                options={[{ value: null, label: filter.allMobile }, ...filter.options]}
              />
            )}
          </div>
          <div className="hidden min-w-0 flex-col gap-3 sm:flex lg:flex-row lg:items-center lg:gap-6">
            <SegmentedControl
              label="Trier les jeux"
              value={sort}
              onChange={onSortChange}
              options={sorts}
            />

            {filter.options.length > 1 ? (
              // biome-ignore lint/a11y/useSemanticElements: `role="group"` sur <div> est valide ARIA — fieldset apporterait un styling indésirable
              <div className="flex min-w-0 flex-wrap gap-2" role="group" aria-label={filter.label}>
                <Chip
                  label={filter.all}
                  active={filter.value === null}
                  onClick={() => filter.onChange(null)}
                  className="min-h-11 shrink-0"
                />
                {filter.options.map((option) => (
                  <Chip
                    key={option.value}
                    label={option.label}
                    trailing={
                      option.count != null ? (
                        <span className="tabular-nums">({option.count})</span>
                      ) : undefined
                    }
                    active={filter.value === option.value}
                    onClick={() => filter.onChange(option.value)}
                    className="min-h-11 shrink-0"
                  />
                ))}
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

/** Le sélecteur natif garde tous les choix accessibles sans défilement horizontal. */
function CompactSelect<T extends string | number | null>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <label className="relative min-w-0 flex-1">
      <span className="sr-only">{label}</span>
      <select
        value={value ?? ""}
        onChange={(event) => {
          const option = options[event.currentTarget.selectedIndex];
          if (option) onChange(option.value);
        }}
        className="h-11 w-full appearance-none rounded-button bg-bg-chip pr-8 pl-3 font-medium text-sm text-text"
      >
        {options.map((option) => (
          <option key={option.value ?? ""} value={option.value ?? ""}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        size={16}
        className="pointer-events-none absolute top-3.5 right-3 text-text-muted"
      />
    </label>
  );
}
