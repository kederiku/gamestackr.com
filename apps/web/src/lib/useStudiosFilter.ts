/**
 * Hook de filtrage et groupement de la page d'index `/studios`.
 *
 * WHY : la `StudiosIndexPage` a beaucoup de logique dérivée (tri alphabétique,
 *   top par games_count, groupage A-Z, recherche client-side, count match).
 *   Extraite ici pour libérer le composant et permettre des tests unitaires
 *   sans monter de DOM. `useDeferredValue` garde la frappe fluide même avec
 *   200+ studios à filtrer.
 * STRUCTURE :
 *   - `sorted` : items filtrés sur slug valide + tri alpha FR (mémo `items`)
 *   - `topStudios` : top N par games_count (mémo `sorted`)
 *   - `grouped` : sections lettrées A-Z + bucket "#" en tête (mémo `sorted`)
 *   - `matchesSearch(s)` : helper, match dans nom + nom du pays
 *   - `matchCount` : nb de studios qui matchent la recherche
 *   - `showTopSection` : `sorted.length > topCount × 1.5` (skip si trop peu)
 *   - `searchInput` / `setSearchInput` : input contrôlé + `deferredSearch`
 * USAGE : `const filter = useStudiosFilter(items, 12);` dans la route.
 * DEPS : `useDeferredValue` + `useMemo` + `useState` React, pas de query
 *   (les data viennent de la route via prop `items`).
 */

import type { components } from "@gamestackr/api-types";
import { useDeferredValue, useMemo, useState } from "react";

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
  const [searchInput, setSearchInput] = useState("");
  // useDeferredValue : si la liste est très grande (200+), le filter
  // n'est pas bloquant. La frappe reste fluide, le filter rattrape.
  const deferredSearch = useDeferredValue(searchInput.trim().toLowerCase());

  // Studios triés alphabétiquement avec slug valide. Calculé une seule
  // fois (mémoïsé par `items`) — sert de source pour top + groupes A-Z.
  const sorted = useMemo<Array<Company & { slug: string }>>(
    () =>
      (items ?? [])
        .filter((it): it is Company & { slug: string } => Boolean(it.slug))
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [items],
  );

  // Top par games_count — décroissant. Stable secondaire sur le nom pour
  // ne pas dépendre de l'ordre d'arrivée des ties (ex: 2 studios à 5 jeux
  // → alphabétique pour la lecture déterministe). `?? 0` pour les tests
  // / vieilles versions sans annotation.
  const topStudios = useMemo(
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

  // Le "Top studios" n'apporte rien si on a déjà tout dans la liste A-Z
  // sans avoir besoin de scroller. Seuil = topCount × 1.5 → si on a
  // 12-18 studios, on saute le top. Au-delà, on l'affiche.
  const showTopSection = sorted.length > topCount * 1.5;

  // Groupes A-Z. Studios commençant par un chiffre ou caractère spécial
  // → groupe "#". Tri stable (sorted est déjà alphabétique).
  const grouped = useMemo(() => {
    const map = new Map<string, Array<Company & { slug: string }>>();
    for (const studio of sorted) {
      const firstChar = studio.name[0]?.toUpperCase() ?? "#";
      const letter = /^[A-Z]$/.test(firstChar) ? firstChar : "#";
      const arr = map.get(letter) ?? [];
      arr.push(studio);
      map.set(letter, arr);
    }
    // Tri des groupes : # en premier (si présent), puis A-Z.
    const letters = Array.from(map.keys()).sort((a, b) => {
      if (a === "#") return -1;
      if (b === "#") return 1;
      return a.localeCompare(b);
    });
    return letters.map((letter) => ({ letter, studios: map.get(letter) ?? [] }));
  }, [sorted]);

  // Helper : un studio matche-t-il la recherche ? Recherche dans le nom
  // ET dans le nom du pays (pratique : "japon" → tous les studios JP).
  const matchesSearch = (s: Company & { slug: string }): boolean => {
    if (!deferredSearch) return true;
    if (s.name.toLowerCase().includes(deferredSearch)) return true;
    if (s.country?.name?.toLowerCase().includes(deferredSearch)) return true;
    return false;
  };

  const matchCount = useMemo(
    () => (deferredSearch ? sorted.filter(matchesSearch).length : sorted.length),
    // biome-ignore lint/correctness/useExhaustiveDependencies: matchesSearch closes over deferredSearch
    [sorted, deferredSearch, matchesSearch],
  );

  return {
    sorted,
    topStudios,
    grouped,
    matchesSearch,
    matchCount,
    showTopSection,
    searchInput,
    setSearchInput,
    deferredSearch,
  };
}
