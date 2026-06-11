import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

/**
 * Factory de store de liste persistée en AsyncStorage — équivalent mobile du
 * scaffolding web `apps/web/src/lib/usePersistedList.ts`, socle partagé de
 * `useRecentlyViewed` et `useRecentSearches`.
 *
 * WHY : AsyncStorage est asynchrone (contrairement à localStorage) — un hook à
 *   lecture lazy synchrone est impossible en RN. Le pattern du repo pour ça est
 *   un store Zustand + hydratation explicite (cf. `preferences.ts`). La logique
 *   métier (TTL, caps, dédup) reste dans chaque hook consommateur, injectée via
 *   `sanitize`, exactement comme côté web.
 * STRUCTURE :
 *   - `hydrate()` : lecture défensive (parse + `Array.isArray` + `sanitize`,
 *     catch silencieux — le storage est hors de notre contrôle), idempotente et
 *     dédupliquée (un seul read même si plusieurs composants montent en même
 *     temps). Appelée par les hooks au mount.
 *   - `setItems(updater)` : update fonctionnel + write fire-and-forget.
 *   - mutations AVANT la fin de l'hydratation : appliquées optimistiquement ET
 *     rejouées sur les données persistées une fois lues — sinon un `add()` au
 *     mount (cas réel : tracking d'une fiche jeu) serait écrasé par la relecture.
 * CONTRAT : `sanitize` doit être une fonction module-level stable. Elle reçoit
 *   le tableau parsé brut et retourne les entrées valides (shape + TTL). Le
 *   format stocké est un tableau JSON nu, identique au format web (pas
 *   d'enveloppe `{ state, version }` du middleware persist).
 */

export interface PersistedListState<T> {
  items: T[];
  /** Passe à true une fois la lecture AsyncStorage terminée (succès ou échec). */
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setItems: (updater: (current: T[]) => T[]) => void;
}

export function createPersistedListStore<T>(
  storageKey: string,
  sanitize: (parsed: unknown[]) => T[],
) {
  // Mutations arrivées avant la fin de l'hydratation, à rejouer sur les
  // données persistées (cf. STRUCTURE ci-dessus).
  let pendingUpdaters: Array<(current: T[]) => T[]> = [];
  // Promesse d'hydratation en vol : dédoublonne les appels concurrents.
  let hydration: Promise<void> | null = null;

  return create<PersistedListState<T>>((set, get) => ({
    items: [],
    hydrated: false,
    hydrate: () => {
      if (get().hydrated) return Promise.resolve();
      hydration ??= (async () => {
        let items = await readPersistedList(storageKey, sanitize);
        if (pendingUpdaters.length > 0) {
          for (const updater of pendingUpdaters) items = updater(items);
          pendingUpdaters = [];
          writePersistedList(storageKey, items);
        }
        set({ items, hydrated: true });
        // Remise à null : permet une ré-hydratation si l'état est reset
        // (tests) — en usage normal le early-return `hydrated` court-circuite.
        hydration = null;
      })();
      return hydration;
    },
    setItems: (updater) => {
      if (!get().hydrated) {
        pendingUpdaters.push(updater);
        set({ items: updater(get().items) });
        return;
      }
      const current = get().items;
      const next = updater(current);
      // No-op (même référence retournée) → pas d'écriture : évite de
      // réécrire le storage sans changement (même garde que le web).
      if (next === current) return;
      set({ items: next });
      writePersistedList(storageKey, next);
    },
  }));
}

/** Lecture défensive : parse + validation. Tolère un payload corrompu ou
 *  absent — la persistance n'est pas critique. */
async function readPersistedList<T>(
  storageKey: string,
  sanitize: (parsed: unknown[]) => T[],
): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return sanitize(parsed);
  } catch {
    return [];
  }
}

/** Écriture fire-and-forget : un échec (storage plein, indisponible) ne doit
 *  jamais faire crasher le flux UI. */
function writePersistedList<T>(storageKey: string, items: T[]): void {
  AsyncStorage.setItem(storageKey, JSON.stringify(items)).catch(() => undefined);
}
