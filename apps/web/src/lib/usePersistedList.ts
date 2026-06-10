import { useCallback, useEffect, useState } from "react";

/**
 * Hook générique de liste persistée en localStorage — socle partagé de
 * `useRecentSearches`, `useRecentlyViewed`, `useLocalFavorites` et
 * `useLocalContinueWatching`.
 *
 * WHY : les quatre hooks dupliquaient le même scaffolding (garde
 *   `typeof window`, `JSON.parse` + `Array.isArray` + validation, catch
 *   silencieux — localStorage est user-mutable et peut throw en mode privé
 *   Safari) et la même écoute `StorageEvent` de sync cross-tab. Seule la
 *   logique métier (TTL, caps, dérivations) diverge : elle reste dans chaque
 *   hook, injectée via `sanitize`.
 * STRUCTURE :
 *   - state lazy-init (lu une fois au mount, synchrone)
 *   - `setItemsAndPersist(updater)` — update fonctionnel + write try-catch
 *   - listener `storage` : si un autre onglet écrit la clé, on relit
 * CONTRAT : `sanitize` doit être STABLE (fonction module-level) — elle entre
 *   dans les deps du listener cross-tab. Elle reçoit le tableau parsé brut et
 *   retourne les entrées valides (filter + map éventuels : TTL, champs
 *   dérivés…). Les clés/formats localStorage des hooks consommateurs sont
 *   inchangés (zéro migration de données utilisateur).
 */
export function usePersistedList<T>(
  storageKey: string,
  sanitize: (parsed: unknown[]) => T[],
): readonly [T[], (updater: (current: T[]) => T[]) => void] {
  const [items, setItems] = useState<T[]>(() => readPersistedList(storageKey, sanitize));

  // Cross-tab sync : écouter les changements du localStorage depuis d'autres
  // onglets. Sans ça, l'onglet B garderait une vue stale jusqu'au reload.
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === storageKey) setItems(readPersistedList(storageKey, sanitize));
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [storageKey, sanitize]);

  const setItemsAndPersist = useCallback(
    (updater: (current: T[]) => T[]) => {
      setItems((current) => {
        const next = updater(current);
        // No-op (même référence retournée, ex. cible introuvable) → pas
        // d'écriture : évite de réécrire le storage sans changement.
        if (next !== current) writePersistedList(storageKey, next);
        return next;
      });
    },
    [storageKey],
  );

  return [items, setItemsAndPersist] as const;
}

/** Lecture défensive : garde SSR + parse + validation. Tolère un payload
 *  partiellement corrompu (localStorage est user-mutable). */
function readPersistedList<T>(storageKey: string, sanitize: (parsed: unknown[]) => T[]): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return sanitize(parsed);
  } catch {
    return [];
  }
}

function writePersistedList<T>(storageKey: string, items: T[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // localStorage plein ou désactivé (mode privé Safari) — échec
    // silencieux, la persistance n'est pas critique.
  }
}
