/**
 * Tests usePersistedList — socle générique des listes persistées (lazy-init,
 * write try-catch, sanitize injecté, cross-tab sync, no-op sans écriture).
 * La logique métier (TTL, caps…) est testée dans les hooks consommateurs
 * (useRecentSearches, useRecentlyViewed, useFavorites, useContinueWatching).
 */

import { act, renderHook } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPersistedList, removePersistedList } from "@/lib/usePersistedList";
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

const useTestList = createPersistedList(STORAGE_KEY, sanitize);

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("lib/usePersistedList", () => {
  it("démarre vide quand le storage est vide", () => {
    const { result } = renderHook(useTestList);
    expect(result.current[0]).toEqual([]);
  });

  it("lazy-init : lit et sanitize le storage au mount", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 1 }, { bad: true }, { id: 2 }]));
    const { result } = renderHook(useTestList);
    expect(result.current[0]).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it("conserve la référence du premier rendu si le stockage est inchangé", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 1 }]));
    let firstItems: Item[] | undefined;
    const { result } = renderHook(() => {
      const [items] = useTestList();
      firstItems ??= items;
      return items;
    });
    expect(result.current).toBe(firstItems);
  });

  it("setItemsAndPersist met à jour le state ET le localStorage", () => {
    const { result } = renderHook(useTestList);
    act(() => result.current[1]((current) => [{ id: 7 }, ...current]));
    expect(result.current[0]).toEqual([{ id: 7 }]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual([{ id: 7 }]);
  });

  it("updater no-op (même référence) → aucune écriture storage", () => {
    const { result } = renderHook(useTestList);
    act(() => result.current[1]((current) => current));
    // Pas d'écriture : la clé n'existe toujours pas.
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("payload non-tableau ou JSON corrompu → []", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: 1 }));
    const { result: r1, unmount } = renderHook(useTestList);
    expect(r1.current[0]).toEqual([]);
    unmount();

    localStorage.setItem(STORAGE_KEY, "{not valid json");
    const { result: r2 } = renderHook(useTestList);
    expect(r2.current[0]).toEqual([]);
  });

  it("relit le stockage après une dernière écriture au démontage du lecteur", () => {
    const { result, unmount } = renderHook(useTestList);
    const update = result.current[1];
    unmount();
    update(() => [{ id: 8 }]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual([{ id: 8 }]);
    localStorage.removeItem(STORAGE_KEY);
    expect(renderHook(useTestList).result.current[0]).toEqual([]);
  });

  it("propage la purge après connexion aux lecteurs encore montés", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 1 }]));
    const { result } = renderHook(useTestList);
    expect(result.current[0]).toEqual([{ id: 1 }]);
    act(() => removePersistedList(STORAGE_KEY));
    expect(result.current[0]).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("prend en compte une purge entre le rendu et le premier abonnement", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 1 }]));
    const { result } = renderHook(() => {
      const list = useTestList();
      useLayoutEffect(() => removePersistedList(STORAGE_KEY), []);
      return list;
    });

    expect(result.current[0]).toEqual([]);
    act(() => result.current[1]((current) => [{ id: 2 }, ...current]));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual([{ id: 2 }]);
  });

  it("storage event sur la clé (cross-tab) déclenche un re-read", () => {
    const { result } = renderHook(useTestList);
    expect(result.current[0]).toEqual([]);
    act(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 42 }]));
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    });
    expect(result.current[0]).toEqual([{ id: 42 }]);
  });

  it("storage event sur une AUTRE clé est ignoré", () => {
    const { result } = renderHook(useTestList);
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
      const { result } = renderHook(useTestList);
      expect(result.current[0]).toEqual([]);
      // L'écriture throw côté storage mais le state mémoire avance quand même.
      act(() => result.current[1](() => [{ id: 1 }]));
      expect(result.current[0]).toEqual([{ id: 1 }]);
    } finally {
      restore();
    }
  });
});
