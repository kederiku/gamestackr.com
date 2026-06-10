/**
 * Tests usePersistedList — socle générique des listes persistées (lazy-init,
 * write try-catch, sanitize injecté, cross-tab sync, no-op sans écriture).
 * La logique métier (TTL, caps…) est testée dans les hooks consommateurs
 * (useRecentSearches, useRecentlyViewed, useFavorites, useContinueWatching).
 */

import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { usePersistedList } from "@/lib/usePersistedList";
import { mockLocalStorageFailure } from "../utils";

const STORAGE_KEY = "gamestackr.test-persisted-list";

interface Item {
  id: number;
}

/** Sanitize de référence : ne garde que les objets `{ id: number }`. */
function sanitize(parsed: unknown[]): Item[] {
  return parsed.filter(
    (it): it is Item =>
      typeof it === "object" && it !== null && typeof (it as Item).id === "number",
  );
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("lib/usePersistedList", () => {
  it("démarre vide quand le storage est vide", () => {
    const { result } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
    expect(result.current[0]).toEqual([]);
  });

  it("lazy-init : lit et sanitize le storage au mount", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 1 }, { bad: true }, { id: 2 }]));
    const { result } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
    expect(result.current[0]).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it("setItemsAndPersist met à jour le state ET le localStorage", () => {
    const { result } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
    act(() => result.current[1]((current) => [{ id: 7 }, ...current]));
    expect(result.current[0]).toEqual([{ id: 7 }]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual([{ id: 7 }]);
  });

  it("updater no-op (même référence) → aucune écriture storage", () => {
    const { result } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
    act(() => result.current[1]((current) => current));
    // Pas d'écriture : la clé n'existe toujours pas.
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("payload non-tableau ou JSON corrompu → []", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: 1 }));
    const { result: r1 } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
    expect(r1.current[0]).toEqual([]);

    localStorage.setItem(STORAGE_KEY, "{not valid json");
    const { result: r2 } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
    expect(r2.current[0]).toEqual([]);
  });

  it("storage event sur la clé (cross-tab) déclenche un re-read", () => {
    const { result } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
    expect(result.current[0]).toEqual([]);
    act(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 42 }]));
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    });
    expect(result.current[0]).toEqual([{ id: 42 }]);
  });

  it("storage event sur une AUTRE clé est ignoré", () => {
    const { result } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
    act(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 42 }]));
      window.dispatchEvent(new StorageEvent("storage", { key: "gamestackr.autre-cle" }));
    });
    // Pas de re-read : le state reste celui du mount.
    expect(result.current[0]).toEqual([]);
  });

  it("localStorage indisponible (mode privé Safari) → pas de crash, état mémoire OK", () => {
    const restore = mockLocalStorageFailure();
    try {
      const { result } = renderHook(() => usePersistedList<Item>(STORAGE_KEY, sanitize));
      expect(result.current[0]).toEqual([]);
      // L'écriture throw côté storage mais le state mémoire avance quand même.
      act(() => result.current[1](() => [{ id: 1 }]));
      expect(result.current[0]).toEqual([{ id: 1 }]);
    } finally {
      restore();
    }
  });
});
