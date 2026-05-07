import { useDebounced } from "@gamestackr/api-client";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

/** 4 options de tri exposées par le SortMenu (parité backend ordering_fields). */
export type Ordering = "-created_at" | "name" | "-first_release_year" | "first_release_year";

const DEFAULT_ORDERING: Ordering = "-created_at";

const VALID_ORDERINGS: ReadonlySet<Ordering> = new Set([
  "-created_at",
  "name",
  "-first_release_year",
  "first_release_year",
]);

/** Snapshot complet des filtres structurés (appliqués ou pending). Les champs
 *  vides sont représentés par des tableaux vides / `undefined` pour faciliter
 *  la comparaison structurelle (hasPendingChanges) et la sérialisation URL.
 *
 *  Note : `search` n'est pas inclus ici — c'est un input de typing transient
 *  géré séparément en local state (non persisté dans l'URL pour éviter les
 *  navigations react-router lors de chaque keystroke). */
export interface FilterState {
  ordering: Ordering;
  genreIds: number[];
  tagIds: number[];
  platformIds: number[];
  studioIds: number[];
  franchiseId: number | undefined;
  yearMin: number | undefined;
  yearMax: number | undefined;
}

/** Discriminant utilisé par `removeOne` depuis l'ActiveFiltersBar pour pointer
 *  un seul élément dans une liste multi-select. */
export type RemovableKind = "genre" | "tag" | "platform" | "studio" | "franchise" | "year";

interface UseBrowseFiltersReturn {
  // ---- LIVE (alimente useGamesInfinite, lit/écrit l'URL) ----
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
  /** Live : SearchBar tape directement dans l'URL (debouncé 500ms). */
  search: string;
  setSearch: (v: string) => void;
  /** Live : le SortMenu pousse directement vers l'URL. */
  setOrdering: (o: Ordering) => void;
  /** Live : retire un seul élément (depuis ActiveFiltersBar). */
  removeOne: (kind: RemovableKind, id?: number) => void;
  /** Live : reset complet (depuis ActiveFiltersBar ou drawer footer). */
  clearAll: () => void;

  // ---- PENDING (édité dans le drawer, bufferisé) ----
  pending: FilterState;
  togglePendingGenre: (id: number) => void;
  togglePendingTag: (id: number) => void;
  togglePendingPlatform: (id: number) => void;
  togglePendingStudio: (id: number) => void;
  setPendingFranchise: (id: number | undefined) => void;
  setPendingYearRange: (range: { min?: number; max?: number }) => void;
  /** Force pending = applied (à appeler à l'ouverture du drawer). */
  syncPendingFromApplied: () => void;
  /** Pousse pending → URL (apply via le bouton du drawer). */
  apply: () => void;
  hasPendingChanges: boolean;
}

// --------------------------------------------------------------------------
// Helpers de parsing URL
// --------------------------------------------------------------------------

function parseInt32(raw: string | null | undefined): number | undefined {
  if (raw == null || raw === "") return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
}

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

function parseOrdering(raw: string | null): Ordering {
  if (raw && VALID_ORDERINGS.has(raw as Ordering)) return raw as Ordering;
  return DEFAULT_ORDERING;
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

function writeApplied(state: FilterState): URLSearchParams {
  const out = new URLSearchParams();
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

function statesEqual(a: FilterState, b: FilterState): boolean {
  if (a.ordering !== b.ordering) return false;
  if (a.franchiseId !== b.franchiseId) return false;
  if (a.yearMin !== b.yearMin) return false;
  if (a.yearMax !== b.yearMax) return false;
  if (!arraysEqual(a.genreIds, b.genreIds)) return false;
  if (!arraysEqual(a.tagIds, b.tagIds)) return false;
  if (!arraysEqual(a.platformIds, b.platformIds)) return false;
  if (!arraysEqual(a.studioIds, b.studioIds)) return false;
  return true;
}

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Retire un élément d'un FilterState. Utilisé deux fois par removeOne :
 *  une fois sur l'applied (URL) et une fois sur le pending (pour que le
 *  drawer reflète immédiatement le retrait depuis l'ActiveFiltersBar). */
function removeFromState(
  state: FilterState,
  kind: RemovableKind,
  id: number | undefined,
): FilterState {
  switch (kind) {
    case "genre":
      return id !== undefined
        ? { ...state, genreIds: state.genreIds.filter((x) => x !== id) }
        : state;
    case "tag":
      return id !== undefined ? { ...state, tagIds: state.tagIds.filter((x) => x !== id) } : state;
    case "platform":
      return id !== undefined
        ? { ...state, platformIds: state.platformIds.filter((x) => x !== id) }
        : state;
    case "studio":
      return id !== undefined
        ? { ...state, studioIds: state.studioIds.filter((x) => x !== id) }
        : state;
    case "franchise":
      return { ...state, franchiseId: undefined };
    case "year":
      return { ...state, yearMin: undefined, yearMax: undefined };
  }
}

// --------------------------------------------------------------------------
// Hook
// --------------------------------------------------------------------------

/** Centralise la logique de filtrage du browse :
 *  - L'URL est la source de vérité du state appliqué (refresh-safe, deep-link).
 *  - Le drawer édite un `pending` bufferisé. Apply pousse pending → URL.
 *  - Search et Ordering écrivent live dans l'URL (pas de buffer).
 *  - L'ActiveFiltersBar retire des éléments live via `removeOne`.
 *
 *  Note : aucun strip d'URL — la nouvelle UI n'utilise plus la convention
 *  "lien depuis fiche détail puis state local". Les liens entrants restent
 *  dans l'URL, c'est l'état attendu. */
export function useBrowseFilters(): UseBrowseFiltersReturn {
  const [searchParams, setSearchParams] = useSearchParams();

  // applied dérive directement de l'URL.
  const applied = useMemo<FilterState>(() => readApplied(searchParams), [searchParams]);

  // Search est volontairement HORS de l'URL : un keystroke = un re-render mais
  // pas une navigation react-router (qui crée un Request cassant les tests
  // jsdom + msw + router v7). Hydraté depuis ?search= au mount uniquement
  // pour permettre un deep-link "/browse?search=foo".
  const [searchInput, setSearchInput] = useState(() => searchParams.get("search") ?? "");
  const debouncedSearch = useDebounced(searchInput, 500);

  // Pending state — édité par le drawer. Initialisé depuis applied.
  const [pending, setPending] = useState<FilterState>(applied);

  const syncPendingFromApplied = useCallback(() => {
    setPending(applied);
  }, [applied]);

  // Mutateurs sur pending uniquement
  const togglePendingGenre = useCallback((id: number) => {
    setPending((p) => ({ ...p, genreIds: toggleId(p.genreIds, id) }));
  }, []);
  const togglePendingTag = useCallback((id: number) => {
    setPending((p) => ({ ...p, tagIds: toggleId(p.tagIds, id) }));
  }, []);
  const togglePendingPlatform = useCallback((id: number) => {
    setPending((p) => ({ ...p, platformIds: toggleId(p.platformIds, id) }));
  }, []);
  const togglePendingStudio = useCallback((id: number) => {
    setPending((p) => ({ ...p, studioIds: toggleId(p.studioIds, id) }));
  }, []);
  const setPendingFranchise = useCallback((id: number | undefined) => {
    setPending((p) => ({ ...p, franchiseId: id }));
  }, []);
  const setPendingYearRange = useCallback((range: { min?: number; max?: number }) => {
    setPending((p) => ({ ...p, yearMin: range.min, yearMax: range.max }));
  }, []);

  // Actions live (URL-write)
  const apply = useCallback(() => {
    setSearchParams(writeApplied(pending), { replace: false });
  }, [pending, setSearchParams]);

  const setOrdering = useCallback(
    (o: Ordering) => {
      setSearchParams(writeApplied({ ...applied, ordering: o }), { replace: false });
    },
    [applied, setSearchParams],
  );

  const clearAll = useCallback(() => {
    const empty: FilterState = {
      ordering: DEFAULT_ORDERING,
      genreIds: [],
      tagIds: [],
      platformIds: [],
      studioIds: [],
      franchiseId: undefined,
      yearMin: undefined,
      yearMax: undefined,
    };
    setPending(empty);
    setSearchInput("");
    setSearchParams(writeApplied(empty), { replace: false });
    toast.success("Filtres effacés");
  }, [setSearchParams]);

  const removeOne = useCallback(
    (kind: RemovableKind, id?: number) => {
      // Mutation simultanée applied (URL → re-fetch grille) ET pending
      // (drawer reflète immédiatement le retrait, sinon la checkbox du
      // filtre supprimé via × resterait cochée jusqu'au syncPendingFromApplied
      // suivant).
      setSearchParams((current) => writeApplied(removeFromState(readApplied(current), kind, id)));
      setPending((p) => removeFromState(p, kind, id));
    },
    [setSearchParams],
  );

  // filters → useGamesInfinite (mémoïsé pour éviter les re-fetch redondants).
  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      ordering: applied.ordering,
      genres: applied.genreIds.length > 0 ? applied.genreIds : undefined,
      tags: applied.tagIds.length > 0 ? applied.tagIds : undefined,
      platforms: applied.platformIds.length > 0 ? applied.platformIds : undefined,
      companies: applied.studioIds.length > 0 ? applied.studioIds : undefined,
      franchise: applied.franchiseId,
      year_min: applied.yearMin,
      year_max: applied.yearMax,
    }),
    [applied, debouncedSearch],
  );

  const hasActiveFilters =
    searchInput.length > 0 ||
    applied.genreIds.length > 0 ||
    applied.tagIds.length > 0 ||
    applied.platformIds.length > 0 ||
    applied.studioIds.length > 0 ||
    applied.franchiseId !== undefined ||
    applied.yearMin !== undefined ||
    applied.yearMax !== undefined;

  const hasPendingChanges = !statesEqual(pending, applied);

  return {
    applied,
    filters,
    hasActiveFilters,
    search: searchInput,
    setSearch: setSearchInput,
    setOrdering,
    removeOne,
    clearAll,
    pending,
    togglePendingGenre,
    togglePendingTag,
    togglePendingPlatform,
    togglePendingStudio,
    setPendingFranchise,
    setPendingYearRange,
    syncPendingFromApplied,
    apply,
    hasPendingChanges,
  };
}
