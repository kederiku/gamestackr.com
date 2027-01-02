import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { normalizeSearch } from "@/lib/useIndexSearch";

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

/** Les répertoires partagent le tri A–Z et la recherche par nom. Pour les
 * studios, un deuxième champ permet aussi de chercher par pays. */
export function useTaxonomyIndexFilter<T extends TaxonomyItem>(
  items: T[] | undefined,
  topCount: number,
  secondaryText?: (item: T & { slug: string }) => string | undefined,
): TaxonomyIndexFilter<T> {
  const [searchInput, setSearchInput] = useState("");
  // useDeferredValue : sur une grande liste (200+), le filter n'est pas
  // bloquant — la frappe reste fluide.
  const deferredSearch = useDeferredValue(normalizeSearch(searchInput));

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
  const { grouped, terms } = useMemo(() => {
    const terms = [];
    const map = new Map<string, Array<T & { slug: string }>>();
    for (const item of sorted) {
      const name = normalizeSearch(item.name);
      const extra = secondaryText?.(item);
      terms.push({ id: item.id, name, extra: extra ? normalizeSearch(extra) : "" });
      const firstChar = name[0]?.toUpperCase() ?? "#";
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
    const grouped = letters.map((letter) => ({ letter, items: map.get(letter) ?? [] }));
    return { grouped, terms };
  }, [sorted, secondaryText]);

  // Le compteur, l’alphabet et les cartes partagent les mêmes résultats.
  const matchingIds = useMemo(() => {
    if (!deferredSearch) return null;
    const ids = new Set<number>();
    for (const { id, name, extra } of terms) {
      if (name.includes(deferredSearch) || extra.includes(deferredSearch)) ids.add(id);
    }
    return ids.size === terms.length ? null : ids;
  }, [terms, deferredSearch]);
  const matchesSearch = useCallback((item: T) => matchingIds?.has(item.id) ?? true, [matchingIds]);

  return {
    sorted,
    top,
    grouped,
    matchesSearch,
    matchCount: matchingIds?.size ?? sorted.length,
    showTopSection,
    searchInput,
    setSearchInput,
    deferredSearch,
  };
}
