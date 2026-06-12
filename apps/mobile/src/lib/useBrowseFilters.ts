import {
  appliedToInfiniteFilters,
  type BrowseFilterState,
  computeHasActiveFilters,
  emptyBrowseFilterState as emptyState,
  type Ordering,
  parseFilterInt as parseInt32,
  parseOrdering,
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

// ---------------------------------------------------------------------------
// Hydratation des query params (deep links gamestackr://browse?...)
// ---------------------------------------------------------------------------

/** Valeur brute d'un query param expo-router (param répété → string[]). */
type ParamValue = string | string[] | undefined;

/** Params hydratables — mêmes clés que le `readApplied` web (multi-valeurs
 *  CSV `?genre=1,2` ou répétées `?genre=1&genre=2`, plus les scalaires). */
const PARAM_KEYS = [
  "genre",
  "tag",
  "studio",
  "platform",
  "franchise",
  "year_min",
  "year_max",
  "ordering",
] as const;
type ParamKey = (typeof PARAM_KEYS)[number];

type BrowseParams = Partial<Record<ParamKey, string | string[]>>;

/** Première valeur d'un param potentiellement répété (scalaires). */
function firstParam(value: ParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Lit `?genre=1,2` et/ou `?genre=1&genre=2` → [1, 2] (parité avec le
 *  `parseIdList` web — les deux formes sont acceptées en entrée). */
function parseIdsParam(value: ParamValue): number[] {
  if (value === undefined) return [];
  const raws = Array.isArray(value) ? value : [value];
  const ids: number[] = [];
  for (const raw of raws) {
    for (const part of raw.split(",")) {
      const n = parseInt32(part);
      if (n !== undefined) ids.push(n);
    }
  }
  return ids;
}

/** Signature stable d'un param brut — sert à détecter un VRAI changement
 *  d'URL (cf. `lastHydrated`) sans dépendre de l'identité des arrays que
 *  expo-router peut recréer à chaque render. */
function paramSignature(value: ParamValue): string {
  if (value === undefined) return "";
  return Array.isArray(value) ? value.join(",") : value;
}

function computeSignatures(params: BrowseParams): Record<ParamKey, string> {
  const out = {} as Record<ParamKey, string>;
  for (const key of PARAM_KEYS) out[key] = paramSignature(params[key]);
  return out;
}

/** Patch d'état produit par l'hydratation d'UN param. Patch vide = param
 *  absent ou invalide (on ne touche pas à l'état en place). */
const PARAM_HYDRATORS: Record<ParamKey, (value: ParamValue) => Partial<FilterState>> = {
  genre: (v) => {
    const ids = parseIdsParam(v);
    return ids.length > 0 ? { genreIds: ids } : {};
  },
  tag: (v) => {
    const ids = parseIdsParam(v);
    return ids.length > 0 ? { tagIds: ids } : {};
  },
  studio: (v) => {
    const ids = parseIdsParam(v);
    return ids.length > 0 ? { studioIds: ids } : {};
  },
  platform: (v) => {
    const ids = parseIdsParam(v);
    return ids.length > 0 ? { platformIds: ids } : {};
  },
  franchise: (v) => {
    const id = parseInt32(firstParam(v));
    return id !== undefined ? { franchiseId: id } : {};
  },
  year_min: (v) => {
    const year = parseInt32(firstParam(v));
    return year !== undefined ? { yearMin: year } : {};
  },
  year_max: (v) => {
    const year = parseInt32(firstParam(v));
    return year !== undefined ? { yearMax: year } : {};
  },
  ordering: (v) => {
    const raw = firstParam(v);
    return raw ? { ordering: parseOrdering(raw) } : {};
  },
};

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
 *  - Hydratation URL : tous les params du `readApplied` web sont supportés —
 *    multi-valeurs (`?genre=1,2` ou `?genre=1&genre=2`) pour genre / tag /
 *    studio / platform, scalaires pour franchise / year_min / year_max /
 *    ordering. Re-déclenchée quand les params changent VRAIMENT (utilisateur
 *    navigue vers une nouvelle URL), pas après clearAll qui laisse les params
 *    en place sur expo-router.
 *  - search reste en local state (typing transient, sans URL push). */
export function useBrowseFilters(options: UseBrowseFiltersOptions = {}): UseBrowseFiltersReturn {
  const { onParamsHydrated } = options;
  const params = useLocalSearchParams() as BrowseParams;
  const toast = useToast();

  const [applied, setApplied] = useState<FilterState>(() => {
    let state = emptyState();
    for (const key of PARAM_KEYS) {
      state = { ...state, ...PARAM_HYDRATORS[key](params[key]) };
    }
    return state;
  });

  // Track les dernières signatures d'URL hydratées pour ne ré-hydrater que
  // sur un VRAI changement de param. Sans ce garde-fou, après clearAll le
  // useEffect re-déclencherait l'hydration et le filtre reviendrait —
  // expo-router ne strippe pas les params à la consommation. Comparer des
  // signatures (strings) rend aussi l'effet sûr alors que expo-router peut
  // recréer l'objet params (et ses arrays) à chaque render : l'effet
  // re-tourne mais ne patche l'état que sur un VRAI delta.
  const lastHydrated = useRef<Record<ParamKey, string>>(computeSignatures(params));

  useEffect(() => {
    let patch: Partial<FilterState> = {};
    let hydrated = false;
    for (const key of PARAM_KEYS) {
      const signature = paramSignature(params[key]);
      if (signature === lastHydrated.current[key]) continue;
      lastHydrated.current[key] = signature;
      const partial = PARAM_HYDRATORS[key](params[key]);
      if (Object.keys(partial).length > 0) {
        patch = { ...patch, ...partial };
        hydrated = true;
      }
    }
    if (hydrated) {
      setApplied((s) => ({ ...s, ...patch }));
      onParamsHydrated?.();
    }
  }, [params, onParamsHydrated]);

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
