import { useDeferredValue, useMemo, useState } from "react";

/** Forme minimale attendue d'un item d'index taxonomy (mirror du
 *  `TaxonomyItem` web de lib/useTaxonomyIndexFilter.ts). */
export interface TaxonomyIndexItem {
  id: number;
  name: string;
  slug?: string;
  games_count?: number | null;
}

export interface TaxonomyIndexFilter<T extends TaxonomyIndexItem> {
  /** Items avec slug valide, triés alpha FR. */
  sorted: ReadonlyArray<T & { slug: string }>;
  /** `sorted` restreint aux matches quand une recherche est active. Sur
   *  mobile on filtre réellement la data (pas de `display:none` SEO web). */
  filtered: ReadonlyArray<T & { slug: string }>;
  /** Top N par games_count décroissant (ties alpha). */
  top: ReadonlyArray<T & { slug: string }>;
  /** Seuil web : top masqué si la liste ne déborde pas (≤ topCount×1.5). */
  showTopSection: boolean;
  searchInput: string;
  setSearchInput: (value: string) => void;
  /** Recherche différée trim + lowercase (vide = pas de recherche). */
  deferredSearch: string;
}

/**
 * Mirror RN du hook web `useTaxonomyIndexFilter` (apps/web/src/lib/) —
 * recherche client-side différée + tri alpha FR + top par games_count.
 *
 * Différence assumée vs web : `filtered` retire vraiment les items non
 * matchés (une FlatList native n'a pas d'enjeu SEO), et pas de groupage A-Z
 * (la nav alphabétique sticky n'est pas portée — cf. TaxonomyIndexScreen).
 *
 * @param matcher Prédicat de recherche, appelé uniquement quand une recherche
 *   est active. À définir au niveau module (référence stable) pour ne pas
 *   invalider les memos à chaque render.
 */
export function useTaxonomyIndexFilter<T extends TaxonomyIndexItem>(
  items: T[] | undefined,
  topCount: number,
  matcher: (item: T & { slug: string }, deferredSearch: string) => boolean,
): TaxonomyIndexFilter<T> {
  const [searchInput, setSearchInput] = useState("");
  // useDeferredValue : la frappe reste fluide même si le filter O(N) sur
  // 200+ items prend du temps (même choix que le web).
  const deferredSearch = useDeferredValue(searchInput.trim().toLowerCase());

  const sorted = useMemo<Array<T & { slug: string }>>(
    () =>
      (items ?? [])
        .filter((it): it is T & { slug: string } => Boolean(it.slug))
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [items],
  );

  const filtered = useMemo(
    () => (deferredSearch ? sorted.filter((it) => matcher(it, deferredSearch)) : sorted),
    [sorted, deferredSearch, matcher],
  );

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

  const showTopSection = sorted.length > topCount * 1.5;

  return { sorted, filtered, top, showTopSection, searchInput, setSearchInput, deferredSearch };
}
