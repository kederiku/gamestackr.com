import { hasSlug } from "@gamestackr/api-client";
import { useState } from "react";

/** Les noms restent en français à l’écran, même pour une saisie sans accents. */
export function normalizeSearch(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/** Filtre les petites listes déjà disponibles dans le navigateur. */
export function useIndexSearch<T extends { slug?: string }>(
  items: T[] | undefined,
  searchText: (item: T) => string,
) {
  const [query, setQuery] = useState("");
  const all = (items ?? []).filter(hasSlug);
  const search = normalizeSearch(query);
  const results = search
    ? all.filter((item) => normalizeSearch(searchText(item)).includes(search))
    : all;
  return { query, setQuery, total: all.length, results };
}
