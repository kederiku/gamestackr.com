import { useDebounced } from "@gamestackr/api-client";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/Toast";

export type Ordering = "name" | "-created_at";

interface UseBrowseFiltersOptions {
  /** Appelé quand un nouveau genre/franchise/tag est hydraté depuis les
   *  query params (typiquement quand le user clique un chip depuis la fiche
   *  détail et arrive sur Browse). Le caller s'en sert pour scroll-to-top. */
  onParamsHydrated?: () => void;
}

interface UseBrowseFiltersReturn {
  search: string;
  setSearch: (v: string) => void;
  genreIds: number[];
  toggleGenre: (id: number) => void;
  franchiseId: number | undefined;
  setFranchiseId: (id: number | undefined) => void;
  tagIds: number[];
  toggleTag: (id: number) => void;
  ordering: Ordering;
  toggleOrdering: () => void;
  clearAllFilters: () => void;
  /** Objet stable (memoized) prêt à passer à `useGamesInfinite`. */
  filters: {
    search: string | undefined;
    genres: number[] | undefined;
    franchise: number | undefined;
    tags: number[] | undefined;
    ordering: Ordering;
  };
  hasActiveFilters: boolean;
}

function parseIdParam(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
}

/** Centralise la logique de filtrage de la route /browse mobile (parité avec
 * apps/web/src/lib/useBrowseFilters.ts). Différences vs web :
 *
 * - useLocalSearchParams (expo-router) au lieu de useSearchParams (react-router).
 * - useToast (composant local) au lieu de `sonner`.
 * - Mobile ne strippe pas les query params de l'URL après consommation —
 *   l'UX nav est différente (pas de bouton Back navigateur, expo-router gère
 *   la stack).
 *
 * Le scroll-to-top sur changement de params reste à la charge du caller
 * via le callback `onParamsHydrated`. */
export function useBrowseFilters(options: UseBrowseFiltersOptions = {}): UseBrowseFiltersReturn {
  const { onParamsHydrated } = options;
  const params = useLocalSearchParams<{ genre?: string; franchise?: string; tag?: string }>();

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 500);
  const [genreIds, setGenreIds] = useState<number[]>(() => {
    const id = parseIdParam(params.genre);
    return id !== undefined ? [id] : [];
  });
  const [franchiseId, setFranchiseId] = useState<number | undefined>(() =>
    parseIdParam(params.franchise),
  );
  const [tagIds, setTagIds] = useState<number[]>(() => {
    const id = parseIdParam(params.tag);
    return id !== undefined ? [id] : [];
  });
  const [ordering, setOrdering] = useState<Ordering>("-created_at");
  const toast = useToast();

  // On track la dernière valeur d'URL hydratée pour ne ré-hydrater que sur
  // un VRAI changement de param. Sans ce garde-fou, après clearAllFilters
  // le useEffect re-déclenchait l'hydration et le filtre revenait — mobile
  // ne strippe pas les params de l'URL après consommation, donc params.X
  // reste la valeur d'origine.
  const lastHydrated = useRef({
    genre: parseIdParam(params.genre),
    franchise: parseIdParam(params.franchise),
    tag: parseIdParam(params.tag),
  });

  useEffect(() => {
    const id = parseIdParam(params.genre);
    if (id !== undefined && id !== lastHydrated.current.genre) {
      lastHydrated.current.genre = id;
      setGenreIds([id]);
      onParamsHydrated?.();
    }
  }, [params.genre, onParamsHydrated]);

  useEffect(() => {
    const id = parseIdParam(params.franchise);
    if (id !== undefined && id !== lastHydrated.current.franchise) {
      lastHydrated.current.franchise = id;
      setFranchiseId(id);
      onParamsHydrated?.();
    }
  }, [params.franchise, onParamsHydrated]);

  useEffect(() => {
    const id = parseIdParam(params.tag);
    if (id !== undefined && id !== lastHydrated.current.tag) {
      lastHydrated.current.tag = id;
      setTagIds([id]);
      onParamsHydrated?.();
    }
  }, [params.tag, onParamsHydrated]);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      genres: genreIds.length > 0 ? genreIds : undefined,
      franchise: franchiseId,
      tags: tagIds.length > 0 ? tagIds : undefined,
      ordering,
    }),
    [debouncedSearch, genreIds, franchiseId, tagIds, ordering],
  );

  const toggleGenre = useCallback((id: number) => {
    setGenreIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  }, []);

  const toggleTag = useCallback((id: number) => {
    setTagIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  }, []);

  const toggleOrdering = useCallback(() => {
    setOrdering((o) => (o === "-created_at" ? "name" : "-created_at"));
  }, []);

  const clearAllFilters = useCallback(() => {
    setSearch("");
    setGenreIds([]);
    setFranchiseId(undefined);
    setTagIds([]);
    toast.show("Filtres effacés", "success");
  }, [toast]);

  const hasActiveFilters =
    search.length > 0 || genreIds.length > 0 || franchiseId !== undefined || tagIds.length > 0;

  return {
    search,
    setSearch,
    genreIds,
    toggleGenre,
    franchiseId,
    setFranchiseId,
    tagIds,
    toggleTag,
    ordering,
    toggleOrdering,
    clearAllFilters,
    filters,
    hasActiveFilters,
  };
}
