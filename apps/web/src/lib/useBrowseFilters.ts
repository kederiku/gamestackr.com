import { useDebounced } from "@gamestackr/api-client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

export type Ordering = "name" | "-created_at";

interface UseBrowseFiltersReturn {
  // Inputs liés à la SearchBar et aux toggles UI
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
  // Outputs dérivés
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

function parseIdParam(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
}

/** Centralise toute la logique de filtrage de la route /browse :
 *
 * - State local : search (avec debounce 500ms), genres/tags multi-select,
 *   franchise unique, ordering.
 * - Hydratation URL : les params `?genre=` / `?franchise=` / `?tag=` sont
 *   lus au mount (et au changement, pour les liens depuis ChipsSection),
 *   puis strippés de l'URL pour que le bouton "Précédent" du browser ne
 *   les ré-applique pas.
 * - Helpers : toggle, clear, et `filters` mémoïsé pour `useGamesInfinite`.
 *
 * Sépare la route browse de sa mécanique de filtres → la route ne s'occupe
 * plus que du rendu visuel.
 */
export function useBrowseFilters(): UseBrowseFiltersReturn {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialGenre = parseIdParam(searchParams.get("genre"));
  const initialFranchise = parseIdParam(searchParams.get("franchise"));
  const initialTag = parseIdParam(searchParams.get("tag"));

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 500);
  const [genreIds, setGenreIds] = useState<number[]>(
    initialGenre !== undefined ? [initialGenre] : [],
  );
  const [franchiseId, setFranchiseId] = useState<number | undefined>(initialFranchise);
  const [tagIds, setTagIds] = useState<number[]>(initialTag !== undefined ? [initialTag] : []);
  const [ordering, setOrdering] = useState<Ordering>("-created_at");

  // Hydrate quand les params de navigation changent (chips depuis fiche détail).
  useEffect(() => {
    if (initialGenre !== undefined && !genreIds.includes(initialGenre)) {
      setGenreIds([initialGenre]);
    }
  }, [initialGenre, genreIds]);

  useEffect(() => {
    if (initialFranchise !== undefined) setFranchiseId(initialFranchise);
  }, [initialFranchise]);

  useEffect(() => {
    if (initialTag !== undefined && !tagIds.includes(initialTag)) {
      setTagIds([initialTag]);
    }
  }, [initialTag, tagIds]);

  // Strip les params de l'URL une fois consommés — sinon le bouton Back du
  // navigateur les réapplique en boucle.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only run on mount
  useEffect(() => {
    if (searchParams.has("genre") || searchParams.has("franchise") || searchParams.has("tag")) {
      const next = new URLSearchParams(searchParams);
      next.delete("genre");
      next.delete("franchise");
      next.delete("tag");
      setSearchParams(next, { replace: true });
    }
  }, []);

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
    toast.success("Filtres effacés");
  }, []);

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
