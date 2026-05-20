/**
 * Tests P2 des hooks `useRecentlyViewed` + `useRecentSearches`.
 *
 * Couvre les edge cases storage : cross-tab sync via `storage` event,
 * localStorage indisponible (Safari mode privé), TTL des entries
 * expirées, et la limite MAX_ENTRIES.
 */

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useRecentSearches } from "@/lib/useRecentSearches";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("useRecentSearches — cross-tab + edge cases (P2)", () => {
  it("add écrit dans localStorage avec timestamp", () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => result.current.add("witcher"));
    const raw = localStorage.getItem("gamestackr.recent-searches");
    expect(raw).toBeTruthy();
    const items = JSON.parse(raw ?? "[]");
    expect(items[0]?.query).toBe("witcher");
    expect(items[0]?.searchedAt).toBeTruthy();
  });

  it("cap à 5 entries (MAX_ENTRIES)", () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => {
      for (let i = 0; i < 10; i++) {
        result.current.add(`query-${i}`);
      }
    });
    expect(result.current.items.length).toBe(5);
    // Le plus récent en tête.
    expect(result.current.items[0]?.query).toBe("query-9");
  });

  it("storage event externe (cross-tab) déclenche un re-read", () => {
    const { result } = renderHook(() => useRecentSearches());
    expect(result.current.items.length).toBe(0);

    // Simule un autre onglet qui écrit en localStorage. L'event 'storage'
    // est dispatché côté nous → le hook re-lit.
    act(() => {
      localStorage.setItem(
        "gamestackr.recent-searches",
        JSON.stringify([
          { query: "from-other-tab", searchedAt: new Date().toISOString() },
        ]),
      );
      window.dispatchEvent(
        new StorageEvent("storage", { key: "gamestackr.recent-searches" }),
      );
    });

    expect(result.current.items.length).toBe(1);
    expect(result.current.items[0]?.query).toBe("from-other-tab");
  });

  it("filtre les entries expirées (TTL 14 jours)", () => {
    // Pré-écrit une entry vieille de 30 jours dans localStorage.
    const oldDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const recentDate = new Date(Date.now() - 1 * 60 * 1000).toISOString();
    localStorage.setItem(
      "gamestackr.recent-searches",
      JSON.stringify([
        { query: "vieux", searchedAt: oldDate },
        { query: "récent", searchedAt: recentDate },
      ]),
    );
    const { result } = renderHook(() => useRecentSearches());
    // Le hook filtre au mount → seul "récent" survit.
    expect(result.current.items.length).toBe(1);
    expect(result.current.items[0]?.query).toBe("récent");
  });

  it("payload JSON corrompu dans localStorage → retourne []", () => {
    localStorage.setItem("gamestackr.recent-searches", "{not valid json");
    const { result } = renderHook(() => useRecentSearches());
    // Le try/catch dans readStorage gère le JSON.parse error.
    expect(result.current.items).toEqual([]);
  });

  it("clear vide tout (memory + localStorage)", () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => {
      result.current.add("a");
      result.current.add("b");
    });
    expect(result.current.items.length).toBe(2);
    act(() => result.current.clear());
    expect(result.current.items.length).toBe(0);
    const raw = localStorage.getItem("gamestackr.recent-searches");
    expect(raw).toBe("[]");
  });
});

describe("useRecentlyViewed — cross-tab + TTL (P2)", () => {
  // biome-ignore lint/suspicious/noExplicitAny: helper de fixture
  const buildGame = (overrides: Record<string, unknown> = {}): any => ({
    id: 1,
    name: "Test",
    slug: "test",
    assets: [],
    ...overrides,
  });

  it("add insère et écrit en localStorage", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.add(buildGame({ name: "Hollow Knight", slug: "hk" })));
    expect(result.current.items.length).toBe(1);
    expect(result.current.items[0]?.slug).toBe("hk");
    const raw = localStorage.getItem("gamestackr.recently-viewed");
    expect(raw).toBeTruthy();
  });

  it("dedup par slug : ajouter le même jeu deux fois ne le dédouble pas", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => {
      result.current.add(buildGame({ name: "Hollow Knight", slug: "hk" }));
      result.current.add(buildGame({ name: "Celeste", slug: "celeste" }));
      result.current.add(buildGame({ name: "Hollow Knight", slug: "hk" }));
    });
    expect(result.current.items.length).toBe(2);
    // L'ajout récent met "hk" en tête (la première occurrence est supprimée).
    expect(result.current.items[0]?.slug).toBe("hk");
  });

  it("cap à 10 entries (MAX_ENTRIES)", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => {
      for (let i = 0; i < 15; i++) {
        result.current.add(buildGame({ id: i, name: `G${i}`, slug: `g-${i}` }));
      }
    });
    expect(result.current.items.length).toBe(10);
  });

  it("ignore les games sans slug", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.add(buildGame({ name: "Sans slug", slug: undefined })));
    expect(result.current.items.length).toBe(0);
  });

  it("storage event externe sync les items", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    expect(result.current.items.length).toBe(0);
    act(() => {
      localStorage.setItem(
        "gamestackr.recently-viewed",
        JSON.stringify([
          { id: 99, name: "Other Tab", slug: "other", assets: [], viewedAt: new Date().toISOString() },
        ]),
      );
      window.dispatchEvent(
        new StorageEvent("storage", { key: "gamestackr.recently-viewed" }),
      );
    });
    expect(result.current.items.length).toBe(1);
    expect(result.current.items[0]?.slug).toBe("other");
  });

  it("filtre les entries > TTL (7 jours)", () => {
    const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    localStorage.setItem(
      "gamestackr.recently-viewed",
      JSON.stringify([
        { id: 1, name: "Vieux", slug: "vieux", assets: [], viewedAt: oldDate },
      ]),
    );
    const { result } = renderHook(() => useRecentlyViewed());
    expect(result.current.items).toEqual([]);
  });
});
