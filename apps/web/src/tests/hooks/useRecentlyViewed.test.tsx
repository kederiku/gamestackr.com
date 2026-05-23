/**
 * Tests useRecentlyViewed — add/dedup/cap/cross-tab/TTL.
 */

import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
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
          {
            id: 99,
            name: "Other Tab",
            slug: "other",
            assets: [],
            viewedAt: new Date().toISOString(),
          },
        ]),
      );
      window.dispatchEvent(new StorageEvent("storage", { key: "gamestackr.recently-viewed" }));
    });
    expect(result.current.items.length).toBe(1);
    expect(result.current.items[0]?.slug).toBe("other");
  });

  it("filtre les entries > TTL (7 jours)", () => {
    const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    localStorage.setItem(
      "gamestackr.recently-viewed",
      JSON.stringify([{ id: 1, name: "Vieux", slug: "vieux", assets: [], viewedAt: oldDate }]),
    );
    const { result } = renderHook(() => useRecentlyViewed());
    expect(result.current.items).toEqual([]);
  });
});
