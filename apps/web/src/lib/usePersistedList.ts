import { useSyncExternalStore } from "react";

/** Une liste par clé, créée au niveau du module consommateur. Les boutons
 * et écrans du même onglet partagent le dernier état, y compris si deux
 * actions se suivent avant le prochain rendu. Les autres onglets reçoivent
 * l'événement natif de stockage. */
export function createPersistedList<T>(key: string, sanitize: (parsed: unknown[]) => T[]) {
  const empty: T[] = [];
  const listeners = new Set<() => void>();
  let snapshot: T[] | undefined;
  let pending: { raw: string | null; items: T[] } | undefined;

  function getSnapshot() {
    if (snapshot) return snapshot;
    // Avant l'abonnement, même un rendu abandonné peut laisser un cache.
    // Garder la référence tant que le contenu du stockage n'a pas changé.
    const raw = readStorage(key);
    if (pending?.raw !== raw) pending = { raw, items: parsePersistedList(raw, sanitize) };
    return pending.items;
  }

  function publish(next: T[]) {
    snapshot = next;
    for (const listener of listeners) listener();
  }

  function onStorage(event: StorageEvent) {
    // Une clé nulle indique un clear() du stockage.
    if (event.key === key || event.key === null) {
      publish(parsePersistedList(readStorage(key), sanitize));
    }
  }

  function subscribe(listener: () => void) {
    if (!listeners.size) {
      window.addEventListener("storage", onStorage);
      snapshot = getSnapshot();
      pending = undefined;
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        window.removeEventListener("storage", onStorage);
        // Revalider notamment le délai de conservation au prochain montage.
        snapshot = undefined;
      }
    };
  }

  function update(updater: (items: T[]) => T[]) {
    // Le lecteur peut envoyer sa dernière position après la désinscription.
    // Sans abonné, une écriture ne doit pas laisser un cache sans écouteur.
    const current = getSnapshot();
    const next = updater(current);
    if (next === current) return;
    writePersistedList(key, next);
    if (listeners.size) publish(next);
    else pending = undefined;
  }

  return function usePersistedList() {
    // Aucune donnée propre au navigateur dans le HTML rendu côté serveur.
    const items = useSyncExternalStore(subscribe, getSnapshot, () => empty);
    return [items, update] as const;
  };
}

/** L'onglet qui effectue la suppression ne reçoit pas l'événement natif. */
export function removePersistedList(key: string) {
  try {
    window.localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent("storage", { key }));
  } catch {
    // Certains navigateurs refusent l'accès au stockage en mode privé.
  }
}

function readStorage(storageKey: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

/** Tolère un payload partiellement corrompu (localStorage est user-mutable). */
function parsePersistedList<T>(raw: string | null, sanitize: (parsed: unknown[]) => T[]): T[] {
  if (!raw) return [];
  try {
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
