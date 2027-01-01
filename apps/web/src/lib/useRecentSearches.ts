import { useCallback } from "react";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { createPersistedList } from "@/lib/usePersistedList";

/** Recherche persistée dans localStorage. Snapshot minimal : juste le
 *  texte saisi + timestamp pour ordering. Pas de résultats stockés
 *  (volumineux et obsolètes vite). */
export interface RecentSearch {
  query: string;
  /** ISO timestamp du moment où la recherche a été soumise. */
  searchedAt: string;
}

const STORAGE_KEY = STORAGE_KEYS.recentSearches;
const MAX_ENTRIES = 5;
/** TTL 14 jours : au-delà, la recherche est probablement périmée pour
 *  l'utilisateur ("ah oui c'était quoi déjà ce que je cherchais ?"). */
const RECENT_TTL_MS = 14 * 24 * 60 * 60 * 1000;

/** Validation métier des entrées parsées : shape + TTL. Module-level
 *  (stabilité requise par `createPersistedList`). */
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

const useStoredSearches = createPersistedList(STORAGE_KEY, sanitize);

/** Hook recherches récentes pour la GlobalSearch modal. État vide au
 *  focus = on affiche les 5 dernières recherches faites par l'utilisateur
 *  (raccourci pour reprendre une session). Cross-tab sync via storage event
 *  (scaffolding partagé : `createPersistedList`).
 *
 *  Workflow :
 *  - `add(query)` quand l'utilisateur soumet (Enter ou click résultat)
 *  - `remove(query)` pour le bouton X par item
 *  - `clear()` pour vider entièrement
 */
export function useRecentSearches() {
  const [items, setItems] = useStoredSearches();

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

  return { items, add, remove, clear };
}
