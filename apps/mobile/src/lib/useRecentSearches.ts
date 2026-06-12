import { useCallback, useEffect } from "react";
import { createPersistedListStore } from "@/lib/persistedListStore";

/** Recherche persistée dans AsyncStorage. Snapshot minimal : juste le
 *  texte saisi + timestamp pour ordering. Pas de résultats stockés
 *  (volumineux et obsolètes vite) — même shape que le web
 *  (`apps/web/src/lib/useRecentSearches.ts`). */
export interface RecentSearch {
  query: string;
  /** ISO timestamp du moment où la recherche a été soumise. */
  searchedAt: string;
}

// Clé alignée sur la clé localStorage web (`STORAGE_KEYS.recentSearches`).
const STORAGE_KEY = "gamestackr.recent-searches";
const MAX_ENTRIES = 5;
/** TTL 14 jours : au-delà, la recherche est probablement périmée pour
 *  l'utilisateur ("ah oui c'était quoi déjà ce que je cherchais ?"). */
const RECENT_TTL_MS = 14 * 24 * 60 * 60 * 1000;

/** Validation métier des entrées parsées : shape + TTL. Module-level
 *  (stabilité requise par `createPersistedListStore`). Mêmes règles que le web. */
function sanitize(parsed: unknown[]): RecentSearch[] {
  const now = Date.now();
  return parsed.filter((it): it is RecentSearch => {
    return (
      typeof it === "object" &&
      it !== null &&
      typeof (it as RecentSearch).query === "string" &&
      typeof (it as RecentSearch).searchedAt === "string" &&
      now - new Date((it as RecentSearch).searchedAt).getTime() < RECENT_TTL_MS
    );
  });
}

/** Store module-level : exporté pour les tests (reset d'état) et un éventuel
 *  accès hors React. Passer par le hook `useRecentSearches` en usage normal. */
export const useRecentSearchesStore = createPersistedListStore<RecentSearch>(STORAGE_KEY, sanitize);

/** Hook recherches récentes, persisté en AsyncStorage — parité avec le hook
 *  web du même nom (max 5, TTL 14 jours, dédup case-insensitive avec remontée
 *  en tête). Destiné aux suggestions au focus de la SearchBar du Browse.
 *
 *  Workflow :
 *  - `add(query)` quand l'utilisateur soumet (onSubmitEditing ou tap résultat)
 *  - `remove(query)` pour le bouton X par item
 *  - `clear()` pour vider entièrement
 *
 *  `hydrated` (spécifique mobile, AsyncStorage est asynchrone) permet à l'UI
 *  de distinguer « pas encore lu » de « aucune recherche récente ».
 */
export function useRecentSearches() {
  const items = useRecentSearchesStore((s) => s.items);
  const hydrated = useRecentSearchesStore((s) => s.hydrated);
  const setItems = useRecentSearchesStore((s) => s.setItems);
  const hydrate = useRecentSearchesStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const add = useCallback(
    (rawQuery: string) => {
      const query = rawQuery.trim();
      if (!query) return;
      const entry: RecentSearch = {
        query,
        searchedAt: new Date().toISOString(),
      };
      setItems((current) => {
        // Si déjà présent : on supprime l'ancien pour le remettre en tête
        // (cas typique : on re-recherche le même terme → on veut le voir
        // remonter, pas dupliquer).
        const filtered = current.filter((it) => it.query.toLowerCase() !== query.toLowerCase());
        return [entry, ...filtered].slice(0, MAX_ENTRIES);
      });
    },
    [setItems],
  );

  const remove = useCallback(
    (query: string) => {
      setItems((current) => current.filter((it) => it.query !== query));
    },
    [setItems],
  );

  const clear = useCallback(() => {
    setItems(() => []);
  }, [setItems]);

  return { items, add, remove, clear, hydrated };
}
