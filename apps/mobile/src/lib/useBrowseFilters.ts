import { useDebounced } from "@gamestackr/api-client";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/Toast";

/** 4 options de tri exposées par le SortMenu (parité backend ordering_fields). */
export type Ordering = "-created_at" | "name" | "-first_release_year" | "first_release_year";

const DEFAULT_ORDERING: Ordering = "-created_at";

/** Snapshot complet des filtres structurés (appliqués ou pending). Sur mobile,
 *  contrairement au web, l'état n'est pas persisté dans l'URL — il est en
 *  React state. L'URL n'est utilisée qu'à l'hydratation initiale (deep-link
 *  depuis un chip cliqué sur la fiche détail).
 *
 *  `search` est géré en local state séparé (typing transient). */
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
  // ---- LIVE (alimente useGamesInfinite) ----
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
  removeOne: (kind: RemovableKind, id?: number) => void;
  clearAll: () => void;

  // ---- Compat legacy (transitional, supprimé en C10) ----
  genreIds: number[];
  tagIds: number[];
  franchiseId: number | undefined;
  ordering: Ordering;
  toggleGenre: (id: number) => void;
  toggleTag: (id: number) => void;
  setFranchiseId: (id: number | undefined) => void;
  toggleOrdering: () => void;
  clearAllFilters: () => void;

  // ---- PENDING (édité dans la sheet, bufferisé) ----
  pending: FilterState;
  togglePendingGenre: (id: number) => void;
  togglePendingTag: (id: number) => void;
  togglePendingPlatform: (id: number) => void;
  togglePendingStudio: (id: number) => void;
  setPendingFranchise: (id: number | undefined) => void;
  setPendingYearRange: (range: { min?: number; max?: number }) => void;
  syncPendingFromApplied: () => void;
  apply: () => void;
  hasPendingChanges: boolean;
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

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function statesEqual(a: FilterState, b: FilterState): boolean {
  return (
    a.ordering === b.ordering &&
    a.franchiseId === b.franchiseId &&
    a.yearMin === b.yearMin &&
    a.yearMax === b.yearMax &&
    arraysEqual(a.genreIds, b.genreIds) &&
    arraysEqual(a.tagIds, b.tagIds) &&
    arraysEqual(a.platformIds, b.platformIds) &&
    arraysEqual(a.studioIds, b.studioIds)
  );
}

function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Centralise la logique de filtrage de la route /browse mobile (parité avec
 *  apps/web/src/lib/useBrowseFilters.ts).
 *
 *  - Applied / pending pattern : pending bufferisé dans la sheet, apply()
 *    pousse vers applied. removeOne / clearAll / setOrdering écrivent live.
 *  - Hydratation URL : `?genre=5` à l'arrivée → applied.genreIds = [5].
 *    Re-déclenché quand les params changent VRAIMENT (utilisateur navigue
 *    vers une nouvelle URL), pas après clearAll qui laisse les params en
 *    place sur expo-router.
 *  - search reste en local state (typing transient, sans URL push). */
export function useBrowseFilters(options: UseBrowseFiltersOptions = {}): UseBrowseFiltersReturn {
  const { onParamsHydrated } = options;
  const params = useLocalSearchParams<{ genre?: string; franchise?: string; tag?: string }>();
  const toast = useToast();

  const [applied, setApplied] = useState<FilterState>(() => {
    const state = emptyState();
    const g = parseInt32(params.genre);
    const f = parseInt32(params.franchise);
    const t = parseInt32(params.tag);
    if (g !== undefined) state.genreIds = [g];
    if (f !== undefined) state.franchiseId = f;
    if (t !== undefined) state.tagIds = [t];
    return state;
  });

  const [pending, setPending] = useState<FilterState>(applied);

  // Track les dernières valeurs d'URL hydratées pour ne ré-hydrater que sur
  // un VRAI changement de param. Sans ce garde-fou, après clearAll le useEffect
  // re-déclencherait l'hydration et le filtre reviendrait — expo-router ne
  // strippe pas les params à la consommation.
  const lastHydrated = useRef({
    genre: parseInt32(params.genre),
    franchise: parseInt32(params.franchise),
    tag: parseInt32(params.tag),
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

  // Search en local state (debounce 500ms avant d'alimenter `filters`).
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 500);

  const syncPendingFromApplied = useCallback(() => {
    setPending(applied);
  }, [applied]);

  // Pending mutators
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

  const apply = useCallback(() => {
    setApplied(pending);
  }, [pending]);

  const setOrdering = useCallback((o: Ordering) => {
    setApplied((s) => ({ ...s, ordering: o }));
  }, []);

  const clearAll = useCallback(() => {
    const empty = emptyState();
    setApplied(empty);
    setPending(empty);
    setSearch("");
    toast.show("Filtres effacés", "success");
  }, [toast]);

  const removeOne = useCallback((kind: RemovableKind, id?: number) => {
    setApplied((s) => {
      switch (kind) {
        case "genre":
          return id !== undefined ? { ...s, genreIds: s.genreIds.filter((x) => x !== id) } : s;
        case "tag":
          return id !== undefined ? { ...s, tagIds: s.tagIds.filter((x) => x !== id) } : s;
        case "platform":
          return id !== undefined
            ? { ...s, platformIds: s.platformIds.filter((x) => x !== id) }
            : s;
        case "studio":
          return id !== undefined ? { ...s, studioIds: s.studioIds.filter((x) => x !== id) } : s;
        case "franchise":
          return { ...s, franchiseId: undefined };
        case "year":
          return { ...s, yearMin: undefined, yearMax: undefined };
      }
    });
  }, []);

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

  const hasPendingChanges = !statesEqual(pending, applied);

  // ---- Compat legacy (live mutators, supprimés en C10) ----
  const toggleGenre = useCallback((id: number) => {
    setApplied((s) => ({ ...s, genreIds: toggleId(s.genreIds, id) }));
  }, []);
  const toggleTag = useCallback((id: number) => {
    setApplied((s) => ({ ...s, tagIds: toggleId(s.tagIds, id) }));
  }, []);
  const setFranchiseId = useCallback((id: number | undefined) => {
    setApplied((s) => ({ ...s, franchiseId: id }));
  }, []);
  const toggleOrdering = useCallback(() => {
    setApplied((s) => ({
      ...s,
      ordering: s.ordering === "-created_at" ? "name" : "-created_at",
    }));
  }, []);

  return {
    applied,
    filters,
    hasActiveFilters,
    search,
    setSearch,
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

    // Compat legacy (utilisé par browse.tsx avant C10)
    genreIds: applied.genreIds,
    tagIds: applied.tagIds,
    franchiseId: applied.franchiseId,
    ordering: applied.ordering,
    toggleGenre,
    toggleTag,
    setFranchiseId,
    toggleOrdering,
    clearAllFilters: clearAll,
  };
}
