import { useDebounced } from "@gamestackr/api-client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { notify } from "@/lib/toast";

/** Options de tri exposées par le SortMenu (parité backend ordering_fields). */
export type Ordering =
  | "-created_at"
  | "name"
  | "-name"
  | "-first_release_year"
  | "first_release_year";

const DEFAULT_ORDERING: Ordering = "-created_at";

const VALID_ORDERINGS: ReadonlySet<Ordering> = new Set([
  "-created_at",
  "name",
  "-name",
  "-first_release_year",
  "first_release_year",
]);

/** Snapshot complet des filtres structurés appliqués (= source de vérité,
 *  dérivée de l'URL). Pas de buffer pending — chaque mutation s'applique
 *  immédiatement et déclenche le re-fetch de la grille.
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
  /** SearchBar — debouncé 500ms avant push dans `filters.search`. */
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

function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Retire un élément d'un FilterState (factorisation removeOne / cleanups). */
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
 *  - L'URL est la source de vérité (refresh-safe, deep-link).
 *  - Toutes les mutations sont live : chaque toggle pousse vers l'URL et
 *    déclenche le re-fetch de la grille via React Query.
 *  - Search reste en local state (pas de push URL — la combinaison
 *    react-router v7 + jsdom + msw casse Request à chaque navigation, et
 *    les keystrokes pollueraient l'historique). Hydraté depuis ?search= au
 *    mount uniquement pour deep-link "/browse?search=foo". */
export function useBrowseFilters(): UseBrowseFiltersReturn {
  const [searchParams, setSearchParams] = useSearchParams();

  const applied = useMemo<FilterState>(() => readApplied(searchParams), [searchParams]);

  const [searchInput, setSearchInput] = useState(() => searchParams.get("search") ?? "");
  const debouncedSearch = useDebounced(searchInput, 500);

  // Ref qui mémorise la dernière URL qu'on a poussée nous-mêmes
  // (via toggle filtre, sort, etc.). Sert au useEffect ci-dessous à
  // distinguer une nav INTERNE (notre mutation) d'une nav EXTERNE
  // (Explorer link, GlobalSearch Enter, deep-link onglet voisin).
  // Si on ne distinguait pas, toggler un filtre pendant qu'on tape
  // dans le SearchBar clobberait le typing.
  const lastInternalParamsRef = useRef<string | null>(null);

  // Helper interne : lit l'état courant de l'URL, applique le mutator,
  // re-écrit l'URL. Marque la mutation comme "interne" via la ref pour
  // que le useEffect de sync l'ignore.
  const mutateApplied = useCallback(
    (mutator: (s: FilterState) => FilterState) => {
      setSearchParams(
        (current) => {
          const next = writeApplied(mutator(readApplied(current)));
          lastInternalParamsRef.current = next.toString();
          return next;
        },
        // Filter toggles : on reste sur /browse, on ne veut pas que
        // ScrollRestoration remette le scroll à 0 à chaque check de
        // checkbox — l'utilisateur scrutait peut-être la liste.
        { preventScrollReset: true },
      );
    },
    [setSearchParams],
  );

  // Sync depuis l'URL quand on détecte une nav EXTERNE :
  // - GlobalSearch Enter → /browse?search=witcher (besoin : adopter search)
  // - Click "Explorer" → /browse (besoin : clear search)
  // - Deep-link / back-forward → adopter ce que l'URL dit
  // On compare l'URL courante à `lastInternalParamsRef` : si ça matche,
  // c'est nous (filter toggle/sort) → skip pour ne pas tuer le typing.
  // Sinon → sync searchInput sur ce que l'URL dit (potentiellement "").
  const urlParamsString = searchParams.toString();
  useEffect(() => {
    if (urlParamsString === lastInternalParamsRef.current) return;
    setSearchInput(searchParams.get("search") ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlParamsString, searchParams.get]);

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
    setSearchInput("");
    setSearchParams(new URLSearchParams(), { replace: false, preventScrollReset: true });
    notify.success("Filtres effacés");
  }, [setSearchParams]);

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

  return {
    applied,
    filters,
    hasActiveFilters,
    search: searchInput,
    setSearch: setSearchInput,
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
