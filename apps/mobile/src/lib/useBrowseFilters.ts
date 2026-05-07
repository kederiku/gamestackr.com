import { useDebounced } from "@gamestackr/api-client";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/Toast";

/** Options de tri exposées par le SortMenu (parité backend ordering_fields). */
export type Ordering =
  | "-created_at"
  | "name"
  | "-name"
  | "-first_release_year"
  | "first_release_year";

const DEFAULT_ORDERING: Ordering = "-created_at";

/** Snapshot complet des filtres structurés appliqués. Sur mobile, l'état est
 *  en React state (pas dans l'URL — l'URL n'est utilisée qu'à l'hydratation
 *  initiale via deep-link depuis un chip cliqué sur la fiche détail).
 *
 *  `search` est géré séparément en local state (typing transient). */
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

export type RemovableKind = "genre" | "tag" | "platform" | "studio" | "franchise" | "year";

interface UseBrowseFiltersOptions {
  /** Appelé quand un nouveau genre/franchise/tag est hydraté depuis les query
   *  params (typiquement quand l'utilisateur clique un chip depuis la fiche
   *  détail et arrive sur Browse). Le caller s'en sert pour scroll-to-top. */
  onParamsHydrated?: () => void;
}

interface UseBrowseFiltersReturn {
  applied: FilterState;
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
  search: string;
  setSearch: (v: string) => void;
  setOrdering: (o: Ordering) => void;
  toggleGenre: (id: number) => void;
  toggleTag: (id: number) => void;
  togglePlatform: (id: number) => void;
  toggleStudio: (id: number) => void;
  setFranchise: (id: number | undefined) => void;
  setYearRange: (range: { min?: number; max?: number }) => void;
  removeOne: (kind: RemovableKind, id?: number) => void;
  clearAll: () => void;
}

function parseInt32(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
}

function emptyState(): FilterState {
  return {
    ordering: DEFAULT_ORDERING,
    genreIds: [],
    tagIds: [],
    platformIds: [],
    studioIds: [],
    franchiseId: undefined,
    yearMin: undefined,
    yearMax: undefined,
  };
}

function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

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

/** Centralise la logique de filtrage de la route /browse mobile (parité avec
 *  apps/web/src/lib/useBrowseFilters.ts).
 *
 *  - Toutes les mutations sont live : un toggle re-fetch immédiatement la grille.
 *  - Hydratation URL : `?genre=5` à l'arrivée → applied.genreIds = [5].
 *    Re-déclenché quand les params changent VRAIMENT (utilisateur navigue
 *    vers une nouvelle URL), pas après clearAll qui laisse les params en
 *    place sur expo-router.
 *  - search reste en local state (typing transient, sans URL push). */
export function useBrowseFilters(options: UseBrowseFiltersOptions = {}): UseBrowseFiltersReturn {
  const { onParamsHydrated } = options;
  const params = useLocalSearchParams<{
    genre?: string;
    franchise?: string;
    tag?: string;
    studio?: string;
  }>();
  const toast = useToast();

  const [applied, setApplied] = useState<FilterState>(() => {
    const state = emptyState();
    const g = parseInt32(params.genre);
    const f = parseInt32(params.franchise);
    const t = parseInt32(params.tag);
    const s = parseInt32(params.studio);
    if (g !== undefined) state.genreIds = [g];
    if (f !== undefined) state.franchiseId = f;
    if (t !== undefined) state.tagIds = [t];
    if (s !== undefined) state.studioIds = [s];
    return state;
  });

  // Track les dernières valeurs d'URL hydratées pour ne ré-hydrater que sur
  // un VRAI changement de param. Sans ce garde-fou, après clearAll le useEffect
  // re-déclencherait l'hydration et le filtre reviendrait — expo-router ne
  // strippe pas les params à la consommation.
  const lastHydrated = useRef({
    genre: parseInt32(params.genre),
    franchise: parseInt32(params.franchise),
    tag: parseInt32(params.tag),
    studio: parseInt32(params.studio),
  });

  useEffect(() => {
    const id = parseInt32(params.genre);
    if (id !== undefined && id !== lastHydrated.current.genre) {
      lastHydrated.current.genre = id;
      setApplied((s) => ({ ...s, genreIds: [id] }));
      onParamsHydrated?.();
    }
  }, [params.genre, onParamsHydrated]);

  useEffect(() => {
    const id = parseInt32(params.franchise);
    if (id !== undefined && id !== lastHydrated.current.franchise) {
      lastHydrated.current.franchise = id;
      setApplied((s) => ({ ...s, franchiseId: id }));
      onParamsHydrated?.();
    }
  }, [params.franchise, onParamsHydrated]);

  useEffect(() => {
    const id = parseInt32(params.tag);
    if (id !== undefined && id !== lastHydrated.current.tag) {
      lastHydrated.current.tag = id;
      setApplied((s) => ({ ...s, tagIds: [id] }));
      onParamsHydrated?.();
    }
  }, [params.tag, onParamsHydrated]);

  useEffect(() => {
    const id = parseInt32(params.studio);
    if (id !== undefined && id !== lastHydrated.current.studio) {
      lastHydrated.current.studio = id;
      setApplied((s) => ({ ...s, studioIds: [id] }));
      onParamsHydrated?.();
    }
  }, [params.studio, onParamsHydrated]);

  // Search en local state (debounce 500ms avant d'alimenter `filters`).
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 500);

  // Live mutators
  const toggleGenre = useCallback((id: number) => {
    setApplied((s) => ({ ...s, genreIds: toggleId(s.genreIds, id) }));
  }, []);
  const toggleTag = useCallback((id: number) => {
    setApplied((s) => ({ ...s, tagIds: toggleId(s.tagIds, id) }));
  }, []);
  const togglePlatform = useCallback((id: number) => {
    setApplied((s) => ({ ...s, platformIds: toggleId(s.platformIds, id) }));
  }, []);
  const toggleStudio = useCallback((id: number) => {
    setApplied((s) => ({ ...s, studioIds: toggleId(s.studioIds, id) }));
  }, []);
  const setFranchise = useCallback((id: number | undefined) => {
    setApplied((s) => ({ ...s, franchiseId: id }));
  }, []);
  const setYearRange = useCallback((range: { min?: number; max?: number }) => {
    setApplied((s) => ({ ...s, yearMin: range.min, yearMax: range.max }));
  }, []);
  const setOrdering = useCallback((o: Ordering) => {
    setApplied((s) => ({ ...s, ordering: o }));
  }, []);
  const removeOne = useCallback((kind: RemovableKind, id?: number) => {
    setApplied((s) => removeFromState(s, kind, id));
  }, []);

  const clearAll = useCallback(() => {
    setApplied(emptyState());
    setSearch("");
    toast.show("Filtres effacés", "success");
  }, [toast]);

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
    search.length > 0 ||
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
