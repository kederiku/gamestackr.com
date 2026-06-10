/**
 * Hook générique de filtrage/groupement d'une page d'index taxonomie (studios,
 * franchises, …).
 *
 * WHY : les pages `/studios` et `/franchises` partagent exactement la même
 *   logique dérivée (tri alpha FR, top N par games_count, groupage A-Z avec
 *   bucket "#", recherche client-side via `useDeferredValue`). Mutualisé ici
 *   pour éviter de dupliquer l'algorithme — seule la fonction de match diffère
 *   d'une taxonomie à l'autre (injectée via `matcher`).
 * STRUCTURE : voir le type `TaxonomyIndexFilter`. Les clés sont neutres
 *   (`top`, `grouped[].items`) ; les pages (`StudiosIndexPage`,
 *   `FranchisesIndexPage`) branchent le hook directement avec leur matcher
 *   défini au niveau module (référence stable).
 */

import { useDeferredValue, useMemo, useState } from "react";

/** Forme minimale attendue d'un item taxonomie. */
export interface TaxonomyItem {
  id: number;
  name: string;
  slug?: string;
  games_count?: number | null;
}

export interface TaxonomyIndexFilter<T extends TaxonomyItem> {
  sorted: ReadonlyArray<T & { slug: string }>;
  top: ReadonlyArray<T & { slug: string }>;
  grouped: ReadonlyArray<{ letter: string; items: ReadonlyArray<T & { slug: string }> }>;
  matchesSearch: (item: T & { slug: string }) => boolean;
  matchCount: number;
  showTopSection: boolean;
  searchInput: string;
  setSearchInput: (value: string) => void;
  deferredSearch: string;
}

/**
 * @param items   Items bruts (depuis la route) — filtrés sur slug valide.
 * @param topCount Taille de la section "Top".
 * @param matcher  Prédicat de recherche : `(item, deferredSearch) => boolean`.
 *   `deferredSearch` est déjà trim + lowercase. Appelé uniquement quand une
 *   recherche est active (chaîne non vide).
 */
export function useTaxonomyIndexFilter<T extends TaxonomyItem>(
  items: T[] | undefined,
  topCount: number,
  matcher: (item: T & { slug: string }, deferredSearch: string) => boolean,
): TaxonomyIndexFilter<T> {
  const [searchInput, setSearchInput] = useState("");
  // useDeferredValue : sur une grande liste (200+), le filter n'est pas
  // bloquant — la frappe reste fluide.
  const deferredSearch = useDeferredValue(searchInput.trim().toLowerCase());

  // Items avec slug valide, triés alpha FR. Source des dérivés top + A-Z.
  const sorted = useMemo<Array<T & { slug: string }>>(
    () =>
      (items ?? [])
        .filter((it): it is T & { slug: string } => Boolean(it.slug))
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [items],
  );

  // Top par games_count décroissant, ties cassés alpha pour un ordre
  // déterministe. `?? 0` pour les items sans annotation (tests).
  const top = useMemo(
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

  // Skip le top si la liste A-Z déborde déjà visuellement (seuil topCount×1.5).
  const showTopSection = sorted.length > topCount * 1.5;

  // Groupes A-Z. Items commençant par un chiffre/caractère spécial → "#".
  const grouped = useMemo(() => {
    const map = new Map<string, Array<T & { slug: string }>>();
    for (const item of sorted) {
      const firstChar = item.name[0]?.toUpperCase() ?? "#";
      const letter = /^[A-Z]$/.test(firstChar) ? firstChar : "#";
      const arr = map.get(letter) ?? [];
      arr.push(item);
      map.set(letter, arr);
    }
    const letters = Array.from(map.keys()).sort((a, b) => {
      if (a === "#") return -1;
      if (b === "#") return 1;
      return a.localeCompare(b);
    });
    return letters.map((letter) => ({ letter, items: map.get(letter) ?? [] }));
  }, [sorted]);

  const matchesSearch = (item: T & { slug: string }): boolean => {
    if (!deferredSearch) return true;
    return matcher(item, deferredSearch);
  };

  // Mémoïsé sur les vraies deps (`sorted`, `deferredSearch`, `matcher`) — on
  // recalcule le filtre inline plutôt que de dépendre de `matchesSearch`, qui
  // est recréée à chaque render et invaliderait le memo (recompte O(N) inutile).
  const matchCount = useMemo(
    () =>
      deferredSearch
        ? sorted.filter((item) => matcher(item, deferredSearch)).length
        : sorted.length,
    [sorted, deferredSearch, matcher],
  );

  return {
    sorted,
    top,
    grouped,
    matchesSearch,
    matchCount,
    showTopSection,
    searchInput,
    setSearchInput,
    deferredSearch,
  };
}
