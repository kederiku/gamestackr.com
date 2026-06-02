/**
 * Hook de filtrage/groupement de la page d'index `/studios`.
 *
 * Fin wrapper autour de `useTaxonomyIndexFilter` (logique mutualisée avec
 * `useFranchisesFilter`) : injecte le matcher spécifique studios (recherche
 * nom + nom du pays) et ré-expose les clés sous des noms métier (`topStudios`,
 * `grouped[].studios`) attendus par la page et les tests.
 */

import type { components } from "@gamestackr/api-types";
import { useTaxonomyIndexFilter } from "./useTaxonomyIndexFilter";

type Company = components["schemas"]["Company"];

export interface UseStudiosFilterResult {
  sorted: ReadonlyArray<Company & { slug: string }>;
  topStudios: ReadonlyArray<Company & { slug: string }>;
  grouped: ReadonlyArray<{ letter: string; studios: ReadonlyArray<Company & { slug: string }> }>;
  matchesSearch: (s: Company & { slug: string }) => boolean;
  matchCount: number;
  showTopSection: boolean;
  searchInput: string;
  setSearchInput: (value: string) => void;
  deferredSearch: string;
}

export function useStudiosFilter(
  items: Company[] | undefined,
  topCount: number,
): UseStudiosFilterResult {
  const base = useTaxonomyIndexFilter<Company>(
    items,
    topCount,
    // Recherche dans le nom ET le nom du pays ("japon" → studios JP).
    (s, q) =>
      s.name.toLowerCase().includes(q) || (s.country?.name?.toLowerCase().includes(q) ?? false),
  );

  return {
    sorted: base.sorted,
    topStudios: base.top,
    grouped: base.grouped.map((g) => ({ letter: g.letter, studios: g.items })),
    matchesSearch: base.matchesSearch,
    matchCount: base.matchCount,
    showTopSection: base.showTopSection,
    searchInput: base.searchInput,
    setSearchInput: base.setSearchInput,
    deferredSearch: base.deferredSearch,
  };
}
