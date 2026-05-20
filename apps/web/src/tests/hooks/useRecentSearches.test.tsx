/**
 * Tests useRecentSearches — add/remove/clear + cross-tab sync + TTL + corruption.
 */

import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useRecentSearches } from "@/lib/useRecentSearches";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("lib/useRecentSearches", () => {
  it("add insère une recherche et l'expose", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());
    act(() => result.current.clear());
    act(() => result.current.add("test query"));
    expect(result.current.items[0]?.query).toBe("test query");
    unmount();
  });

  it("add ignore les chaînes vides", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());
    act(() => result.current.clear());
    act(() => result.current.add("  "));
    expect(result.current.items.length).toBe(0);
    unmount();
  });

  it("add dédoublonne case-insensitive", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());
    act(() => result.current.clear());
    act(() => result.current.add("witcher"));
    act(() => result.current.add("WITCHER"));
    expect(result.current.items.length).toBe(1);
    unmount();
  });

  it("remove enlève la recherche", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());
    act(() => result.current.clear());
    act(() => result.current.add("a"));
    act(() => result.current.add("b"));
    act(() => result.current.remove("a"));
    expect(result.current.items.find((i) => i.query === "a")).toBeUndefined();
    expect(result.current.items.find((i) => i.query === "b")).toBeDefined();
    unmount();
  });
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
