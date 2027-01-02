import { hasSlug } from "@gamestackr/api-client";
import { useDeferredValue, useMemo, useState } from "react";

/** Les noms restent en français à l’écran, même pour une saisie sans accents. */
export function normalizeSearch(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/** Préparer le texte une seule fois par liste. Le sélecteur doit être stable. */
export function useIndexSearch<T extends { slug?: string }>(
  items: T[] | undefined,
  searchText: (item: T) => string,
) {
  const [query, setQuery] = useState("");
  const all = useMemo(() => (items ?? []).filter(hasSlug), [items]);
  const terms = useMemo(
    () => all.map((item) => normalizeSearch(searchText(item))),
    [all, searchText],
  );
  const normalized = normalizeSearch(query);
  const search = useDeferredValue(normalized);
  const results = useMemo(() => {
    if (!search) return all;
    const matches = all.filter((_, index) => terms[index]?.includes(search));
    return matches.length === all.length ? all : matches;
  }, [all, terms, search]);
  return { query, setQuery, total: all.length, results, isPending: search !== normalized };
}
