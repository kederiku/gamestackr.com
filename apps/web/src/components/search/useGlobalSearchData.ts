/**
 * Hook de données du modal `GlobalSearch` — agrégation des 4 queries + résultats.
 *
 * WHY : extraction de la logique de data fetching depuis le modal. Sépare
 *   les concerns : le FETCH vit dans la factory partagée
 *   (`api.useGlobalSearch` — clés `queryKeys.search.*`, staleTime partagé,
 *   cf. `packages/api-client/src/hooks/search.ts`), ce hook ne garde que
 *   l'AGRÉGATION spécifique au panel (results typés par catégorie + flat
 *   items pour la nav clavier), le modal gère la STATE locale (query input,
 *   highlightedIdx) + UI. Permet aussi un test unitaire isolé de la logique
 *   d'agrégation (sans monter le DOM).
 * STRUCTURE :
 *   - `api.useGlobalSearch` : 4 queries (games, companies, creators,
 *     franchises), chaque endpoint a son propre cache TanStack
 *   - `enabled: isSearching` → pas de fetch tant que la query est < 2 chars
 *   - `results` mémoizé : tableaux typés par catégorie
 *   - `flatItems` mémoizé : liste plate `{kind, slug}[]` pour la nav clavier
 *     (↑↓ Enter doit fonctionner across toutes les sections, on a besoin
 *     d'un index linéaire)
 * RETOURNE :
 *   - `results: SearchResults` (4 arrays par catégorie)
 *   - `flatItems: {kind, slug}[]` (pour la nav clavier indexée)
 *   - `isFetching: boolean` (au moins un endpoint fetch en cours)
 *   - `isError: boolean` (au moins un endpoint a échoué — réseau / 5xx)
 *   - `hasAnyResult: boolean` (au moins un item dans n'importe quelle section)
 * DEPS : `api.useGlobalSearch` (@gamestackr/api-client), types API.
 */

import type { Game } from "@gamestackr/api-client";
import { useMemo } from "react";
import { api } from "@/api/queries";

export interface SearchResults {
  games: Array<Game & { slug: string }>;
  companies: Array<{ slug: string; name: string }>;
  creators: Array<{ slug: string; name: string }>;
  franchises: Array<{ slug: string; name: string }>;
}

// Une fiche sans URL ne doit décaler ni la liste visible ni la sélection clavier.
function hasSlug<T extends { slug?: string }>(item: T): item is T & { slug: string } {
  return Boolean(item.slug);
}

export interface FlatItem {
  kind: "game" | "company" | "creator" | "franchise";
  slug: string;
}

export function useGlobalSearchData(debouncedQuery: string, isSearching: boolean) {
  // 4 fetches en parallèle via la factory. Chaque endpoint a son propre
  // throttle / cache TanStack. Le composant ne se ré-rend qu'une fois que
  // les 4 reviennent (ou qu'on a un état partiel).
  const queries = api.useGlobalSearch(debouncedQuery, isSearching);

  const isFetching = queries.some((q) => q.isFetching);
  // Au moins un des 4 endpoints a échoué (réseau / 5xx). Permet au modal
  // d'afficher un feedback d'erreur plutôt qu'un corps entièrement vide.
  const missing = queries.filter((q) => q.isError || q.isPaused);
  const isError = missing.length > 0;
  function retryFailed() {
    for (const query of missing) void query.refetch();
  }

  const results: SearchResults = useMemo(
    () => ({
      games: queries[0].data?.results.filter(hasSlug) ?? [],
      companies: queries[1].data?.results.filter(hasSlug) ?? [],
      creators: queries[2].data?.results.filter(hasSlug) ?? [],
      franchises: queries[3].data?.results.filter(hasSlug) ?? [],
    }),
    [queries],
  );

  // Liste plate des items navigables pour gérer ↑↓ across sections.
  // Chaque entrée a un `kind` + `slug` pour piloter la navigation à
  // l'Enter, et un ordre de hover stable.
  const flatItems = useMemo<FlatItem[]>(() => {
    const items: FlatItem[] = [];
    for (const g of results.games) items.push({ kind: "game", slug: g.slug });
    for (const c of results.companies) items.push({ kind: "company", slug: c.slug });
    for (const c of results.creators) items.push({ kind: "creator", slug: c.slug });
    for (const f of results.franchises) items.push({ kind: "franchise", slug: f.slug });
    return items;
  }, [results]);

  const hasAnyResult = flatItems.length > 0;
  // Pour le no-results : on attend que la 1ère query ait des data (sinon
  // `!hasAnyResult` serait true en debut de fetch et flasherait le no-results).
  const firstQueryHasData = Boolean(queries[0]?.data);

  return { results, flatItems, isFetching, isError, hasAnyResult, firstQueryHasData, retryFailed };
}
