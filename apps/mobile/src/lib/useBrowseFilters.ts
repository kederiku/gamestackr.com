import {
  appliedToInfiniteFilters,
  type BrowseFilterState,
  computeHasActiveFilters,
  emptyBrowseFilterState as emptyState,
  type Ordering,
  parseFilterInt as parseInt32,
  type RemovableKind,
  removeFromBrowseState as removeFromState,
  toggleId,
  useDebounced,
} from "@gamestackr/api-client";
import { SEARCH_DEBOUNCE_MS } from "@gamestackr/constants";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/Toast";

// Logique pure (types + helpers) mutualisée avec le web dans
// `@gamestackr/api-client` (cf. browseFilters.ts). Ré-exporté pour les
// composants browse qui importent ces types depuis le hook.
export type { Ordering, RemovableKind };
/** Snapshot des filtres structurés appliqués (alias du type partagé). */
export type FilterState = BrowseFilterState;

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

  // Search en local state (debounce SEARCH_DEBOUNCE_MS avant d'alimenter `filters`).
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, SEARCH_DEBOUNCE_MS);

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
    () => appliedToInfiniteFilters(applied, debouncedSearch),
    [applied, debouncedSearch],
  );

  const hasActiveFilters = computeHasActiveFilters(applied, search);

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
