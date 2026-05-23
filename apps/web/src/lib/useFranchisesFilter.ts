/**
 * Hook de filtrage et groupement de la page d'index `/franchises`.
 *
 * WHY : la `FranchisesIndexPage` a la même structure dérivée que la page
 *   /studios (tri alpha, top par games_count, groupage A-Z, recherche
 *   client-side). Extraite ici pour tester sans monter de DOM et garder
 *   le composant lisible. `useDeferredValue` garde la frappe fluide même
 *   avec 100+ franchises à filtrer.
 *   Pattern jumeau de `useStudiosFilter` — les deux pages partagent la
 *   même structure éditoriale (hero + top + A-Z) mais les types diffèrent
 *   (Franchise n'a pas `country`/`logo_url`, donc on duplique plutôt que
 *   de génériciser prématurément).
 * STRUCTURE :
 *   - `sorted` : items filtrés sur slug valide + tri alpha FR (mémo `items`)
 *   - `topFranchises` : top N par games_count (mémo `sorted`)
 *   - `grouped` : sections lettrées A-Z + bucket "#" en tête (mémo `sorted`)
 *   - `matchesSearch(f)` : helper, match dans nom uniquement (pas de pays)
 *   - `matchCount` : nb de franchises qui matchent la recherche
 *   - `showTopSection` : `sorted.length > topCount × 1.5` (skip si trop peu)
 *   - `searchInput` / `setSearchInput` : input contrôlé + `deferredSearch`
 * USAGE : `const filter = useFranchisesFilter(items, 12);` dans la route.
 * DEPS : `useDeferredValue` + `useMemo` + `useState` React.
 */

import type { components } from "@gamestackr/api-types";
import { useDeferredValue, useMemo, useState } from "react";

type Franchise = components["schemas"]["Franchise"];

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
  const [searchInput, setSearchInput] = useState("");
  const deferredSearch = useDeferredValue(searchInput.trim().toLowerCase());

  const sorted = useMemo<Array<Franchise & { slug: string }>>(
    () =>
      (items ?? [])
        .filter((it): it is Franchise & { slug: string } => Boolean(it.slug))
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [items],
  );

  // Top par games_count décroissant, ties cassés alphabétiquement pour
  // un ordre déterministe. `?? 0` pour tests sans annotation.
  const topFranchises = useMemo(
    () =>
      [...sorted]
        .sort((a, b) => {
          const diff = (b.games_count ?? 0) - (a.games_count ?? 0);
          if (diff !== 0) return diff;
          return a.name.localeCompare(b.name, "fr");
        })
        .slice(0, topCount),
    [sorted, topCount],
  );

  // Skip le top si la liste A-Z déborde déjà visuellement la section.
  const showTopSection = sorted.length > topCount * 1.5;

  const grouped = useMemo(() => {
    const map = new Map<string, Array<Franchise & { slug: string }>>();
    for (const franchise of sorted) {
      const firstChar = franchise.name[0]?.toUpperCase() ?? "#";
      const letter = /^[A-Z]$/.test(firstChar) ? firstChar : "#";
      const arr = map.get(letter) ?? [];
      arr.push(franchise);
      map.set(letter, arr);
    }
    const letters = Array.from(map.keys()).sort((a, b) => {
      if (a === "#") return -1;
      if (b === "#") return 1;
      return a.localeCompare(b);
    });
    return letters.map((letter) => ({ letter, franchises: map.get(letter) ?? [] }));
  }, [sorted]);

  // Match nom uniquement — pas de country/year search pour rester simple
  // (la frappe d'année se prêterait mal à un icontains : "2010" matcherait
  // "20100 ans de gaming" etc.). Si besoin futur, ajouter un filtre dédié.
  const matchesSearch = (f: Franchise & { slug: string }): boolean => {
    if (!deferredSearch) return true;
    return f.name.toLowerCase().includes(deferredSearch);
  };

  const matchCount = useMemo(
    () => (deferredSearch ? sorted.filter(matchesSearch).length : sorted.length),
    // biome-ignore lint/correctness/useExhaustiveDependencies: matchesSearch closes over deferredSearch
    [sorted, deferredSearch, matchesSearch],
  );

  return {
    sorted,
    topFranchises,
    grouped,
    matchesSearch,
    matchCount,
    showTopSection,
    searchInput,
    setSearchInput,
    deferredSearch,
  };
}
