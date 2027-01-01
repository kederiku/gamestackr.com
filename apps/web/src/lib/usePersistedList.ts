import { useSyncExternalStore } from "react";

/** Une liste par clé, créée au niveau du module consommateur. Les boutons
 * et écrans du même onglet partagent le dernier état, y compris si deux
 * actions se suivent avant le prochain rendu. Les autres onglets reçoivent
 * l'événement natif de stockage. */
export function createPersistedList<T>(key: string, sanitize: (parsed: unknown[]) => T[]) {
  const empty: T[] = [];
  const listeners = new Set<() => void>();
  let snapshot: T[] | undefined;

  function getSnapshot() {
    snapshot ??= readPersistedList(key, sanitize);
    return snapshot;
  }

  function publish(next: T[]) {
    snapshot = next;
    for (const listener of listeners) listener();
  }

  function onStorage(event: StorageEvent) {
    // Une clé nulle indique un clear() du stockage.
    if (event.key === key || event.key === null) publish(readPersistedList(key, sanitize));
  }

  function subscribe(listener: () => void) {
    if (!listeners.size) window.addEventListener("storage", onStorage);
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
    const current = snapshot ?? readPersistedList(key, sanitize);
    const next = updater(current);
    if (next === current) return;
    writePersistedList(key, next);
    if (listeners.size) publish(next);
    else snapshot = undefined;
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
