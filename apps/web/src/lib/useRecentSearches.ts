import { useCallback, useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/storageKeys";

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

function readStorage(): RecentSearch[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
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
  } catch {
    return [];
  }
}

function writeStorage(items: RecentSearch[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // localStorage plein ou désactivé → silencieux, non critique.
  }
}

/** Hook recherches récentes pour la GlobalSearch modal. État vide au
 *  focus = on affiche les 5 dernières recherches faites par l'utilisateur
 *  (raccourci pour reprendre une session). Cross-tab sync via storage event.
 *
 *  Workflow :
 *  - `add(query)` quand l'utilisateur soumet (Enter ou click résultat)
 *  - `remove(query)` pour le bouton X par item
 *  - `clear()` pour vider entièrement
 */
export function useRecentSearches() {
  const [items, setItems] = useState<RecentSearch[]>(() => readStorage());

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setItems(readStorage());
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const add = useCallback((rawQuery: string) => {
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
      const next = [entry, ...filtered].slice(0, MAX_ENTRIES);
      writeStorage(next);
      return next;
    });
  }, []);

  const remove = useCallback((query: string) => {
    setItems((current) => {
      const next = current.filter((it) => it.query !== query);
      writeStorage(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    writeStorage([]);
    setItems([]);
  }, []);

  return { items, add, remove, clear };
}
