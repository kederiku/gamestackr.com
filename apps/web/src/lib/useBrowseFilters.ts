import {
  appliedToInfiniteFilters,
  type BrowseFilterState,
  computeHasActiveFilters,
  DEFAULT_ORDERING,
  type Ordering,
  parseFilterInt as parseInt32,
  parseOrdering,
  type RemovableKind,
  removeFromBrowseState as removeFromState,
  toggleId,
} from "@gamestackr/api-client";
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import { notify } from "@/lib/toast";

// Logique pure (types + helpers) mutualisée avec le mobile dans
// `@gamestackr/api-client` (cf. browseFilters.ts). Ré-exporté ici pour les
// composants browse qui importent ces types depuis le hook.
export type { Ordering, RemovableKind };
/** Snapshot des filtres structurés appliqués (alias du type partagé). */
export type FilterState = BrowseFilterState;

interface UseBrowseFiltersReturn {
  applied: FilterState;
  /** Forme prête pour `useGamesInfinite` (mappe studio→companies, etc.). */
  filters: {
    search: string | undefined;
    ordering: Ordering;
    genres: number[] | undefined;
    tags: number[] | undefined;
    platforms: number[] | undefined;
    companies: number[] | undefined;
    franchise: number | undefined;
    year_min: number | undefined;
    year_max: number | undefined;
  };
  hasActiveFilters: boolean;
  /** Recherche validée depuis la barre de recherche globale. */
  search: string;
  setSearch: (v: string) => void;
  /** SortMenu — push live vers l'URL. */
  setOrdering: (o: Ordering) => void;
  /** Toggles live des sections multi-select. */
  toggleGenre: (id: number) => void;
  toggleTag: (id: number) => void;
  togglePlatform: (id: number) => void;
  toggleStudio: (id: number) => void;
  setFranchise: (id: number | undefined) => void;
  setYearRange: (range: { min?: number; max?: number }) => void;
  /** Retire un seul élément (depuis ActiveFiltersBar). */
  removeOne: (kind: RemovableKind, id?: number) => void;
  /** Reset complet. */
  clearAll: () => void;
}

// --------------------------------------------------------------------------
// Helpers de parsing URL
// --------------------------------------------------------------------------

/** Lit `?genre=1,2,3` ou `?genre=1&genre=2` (deux formes acceptées en entrée).
 *  En sortie, on émet uniquement la forme compacte `1,2,3`. */
function parseIdList(searchParams: URLSearchParams, key: string): number[] {
  const all = searchParams.getAll(key);
  const ids: number[] = [];
  for (const raw of all) {
    for (const part of raw.split(",")) {
      const n = parseInt32(part);
      if (n !== undefined) ids.push(n);
    }
  }
  return ids;
}

function readApplied(searchParams: URLSearchParams): FilterState {
  return {
    ordering: parseOrdering(searchParams.get("ordering")),
    genreIds: parseIdList(searchParams, "genre"),
    tagIds: parseIdList(searchParams, "tag"),
    platformIds: parseIdList(searchParams, "platform"),
    studioIds: parseIdList(searchParams, "studio"),
    franchiseId: parseInt32(searchParams.get("franchise")),
    yearMin: parseInt32(searchParams.get("year_min")),
    yearMax: parseInt32(searchParams.get("year_max")),
  };
}

function writeApplied(state: FilterState, search: string): URLSearchParams {
  const out = new URLSearchParams();
  if (search) out.set("search", search);
  if (state.ordering !== DEFAULT_ORDERING) out.set("ordering", state.ordering);
  if (state.genreIds.length > 0) out.set("genre", state.genreIds.join(","));
  if (state.tagIds.length > 0) out.set("tag", state.tagIds.join(","));
  if (state.platformIds.length > 0) out.set("platform", state.platformIds.join(","));
  if (state.studioIds.length > 0) out.set("studio", state.studioIds.join(","));
  if (state.franchiseId !== undefined) out.set("franchise", String(state.franchiseId));
  if (state.yearMin !== undefined) out.set("year_min", String(state.yearMin));
  if (state.yearMax !== undefined) out.set("year_max", String(state.yearMax));
  return out;
}

// --------------------------------------------------------------------------
// Hook
// --------------------------------------------------------------------------

/** GlobalSearch gère la saisie. Le catalogue lit les filtres et la recherche
 * validée directement depuis l'URL, y compris au retour arrière. */
export function useBrowseFilters(): UseBrowseFiltersReturn {
  const [searchParams, setSearchParams] = useSearchParams();
  const applied = useMemo(() => readApplied(searchParams), [searchParams]);
  const search = searchParams.get("search") ?? "";

  const setSearch = useCallback(
    (value: string) => {
      setSearchParams(writeApplied(applied, value), { preventScrollReset: true });
    },
    [applied, setSearchParams],
  );

  const mutateApplied = useCallback(
    (mutator: (s: FilterState) => FilterState) => {
      setSearchParams(writeApplied(mutator(applied), search), { preventScrollReset: true });
    },
    [applied, search, setSearchParams],
  );

  const toggleGenre = useCallback(
    (id: number) => {
      mutateApplied((s) => ({ ...s, genreIds: toggleId(s.genreIds, id) }));
    },
    [mutateApplied],
  );
  const toggleTag = useCallback(
    (id: number) => {
      mutateApplied((s) => ({ ...s, tagIds: toggleId(s.tagIds, id) }));
    },
    [mutateApplied],
  );
  const togglePlatform = useCallback(
    (id: number) => {
      mutateApplied((s) => ({ ...s, platformIds: toggleId(s.platformIds, id) }));
    },
    [mutateApplied],
  );
  const toggleStudio = useCallback(
    (id: number) => {
      mutateApplied((s) => ({ ...s, studioIds: toggleId(s.studioIds, id) }));
    },
    [mutateApplied],
  );
  const setFranchise = useCallback(
    (id: number | undefined) => {
      mutateApplied((s) => ({ ...s, franchiseId: id }));
    },
    [mutateApplied],
  );
  const setYearRange = useCallback(
    (range: { min?: number; max?: number }) => {
      mutateApplied((s) => ({ ...s, yearMin: range.min, yearMax: range.max }));
    },
    [mutateApplied],
  );
  const setOrdering = useCallback(
    (o: Ordering) => {
      mutateApplied((s) => ({ ...s, ordering: o }));
    },
    [mutateApplied],
  );
  const removeOne = useCallback(
    (kind: RemovableKind, id?: number) => {
      mutateApplied((s) => removeFromState(s, kind, id));
    },
    [mutateApplied],
  );

  const clearAll = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: false, preventScrollReset: true });
    notify.success("Filtres effacés");
  }, [setSearchParams]);

  // filters → useGamesInfinite (mémoïsé pour éviter les re-fetch redondants).
  const filters = useMemo(() => appliedToInfiniteFilters(applied, search), [applied, search]);

  return {
    applied,
    filters,
    hasActiveFilters: computeHasActiveFilters(applied, search),
    search,
    setSearch,
    setOrdering,
    toggleGenre,
    toggleTag,
    togglePlatform,
    toggleStudio,
    setFranchise,
    setYearRange,
    removeOne,
    clearAll,
  };
}
