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
  useDebounced,
} from "@gamestackr/api-client";
import { SEARCH_DEBOUNCE_MS } from "@gamestackr/constants";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  /** SearchBar — debouncé (`SEARCH_DEBOUNCE_MS`) avant push dans `filters.search`. */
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
  const debouncedSearch = useDebounced(searchInput, SEARCH_DEBOUNCE_MS);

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
    () => appliedToInfiniteFilters(applied, debouncedSearch),
    [applied, debouncedSearch],
  );

  // hasActiveFilters s'appuie sur `searchInput` (immédiat) et non le debounced
  // pour que la barre de filtres réagisse sans latence à la frappe.
  const hasActiveFilters = computeHasActiveFilters(applied, searchInput);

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
