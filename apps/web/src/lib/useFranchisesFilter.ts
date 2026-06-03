/**
 * Hook de filtrage/groupement de la page d'index `/franchises`.
 *
 * Fin wrapper autour de `useTaxonomyIndexFilter` (logique mutualisée avec
 * `useStudiosFilter`) : injecte le matcher spécifique franchises (recherche
 * nom uniquement) et ré-expose les clés sous des noms métier (`topFranchises`,
 * `grouped[].franchises`) attendus par la page et les tests.
 */

import type { components } from "@gamestackr/api-types";
import { useTaxonomyIndexFilter } from "./useTaxonomyIndexFilter";

type Franchise = components["schemas"]["Franchise"];

/** Matcher franchises : recherche dans le nom uniquement (pas de country/year —
 *  un icontains d'année serait trompeur). Défini au niveau module (fonction
 *  pure) pour garder une référence stable et éviter de ré-invalider le memo
 *  `matchCount` de `useTaxonomyIndexFilter` à chaque render. */
const matchFranchise = (f: Franchise & { slug: string }, q: string): boolean =>
  f.name.toLowerCase().includes(q);

export interface UseFranchisesFilterResult {
  sorted: ReadonlyArray<Franchise & { slug: string }>;
  topFranchises: ReadonlyArray<Franchise & { slug: string }>;
  grouped: ReadonlyArray<{
    letter: string;
    franchises: ReadonlyArray<Franchise & { slug: string }>;
  }>;
  matchesSearch: (f: Franchise & { slug: string }) => boolean;
  matchCount: number;
  showTopSection: boolean;
  searchInput: string;
  setSearchInput: (value: string) => void;
  deferredSearch: string;
}

export function useFranchisesFilter(
  items: Franchise[] | undefined,
  topCount: number,
): UseFranchisesFilterResult {
  const base = useTaxonomyIndexFilter<Franchise>(items, topCount, matchFranchise);

  return {
    sorted: base.sorted,
    topFranchises: base.top,
    grouped: base.grouped.map((g) => ({ letter: g.letter, franchises: g.items })),
    matchesSearch: base.matchesSearch,
    matchCount: base.matchCount,
    showTopSection: base.showTopSection,
    searchInput: base.searchInput,
    setSearchInput: base.setSearchInput,
    deferredSearch: base.deferredSearch,
  };
}
