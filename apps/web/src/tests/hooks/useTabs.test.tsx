/**
 * Tests useTabs — state machine (active initial, select, isActive).
 */

import { useTabs } from "@gamestackr/api-client";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("useTabs", () => {
  it("démarre sur le premier onglet par défaut", () => {
    const { result } = renderHook(() => useTabs(["one", "two", "three"] as const));
    expect(result.current.active).toBe("one");
    expect(result.current.isActive("one")).toBe(true);
    expect(result.current.isActive("two")).toBe(false);
  });

  it("respecte l'argument initial", () => {
    const { result } = renderHook(() => useTabs(["one", "two", "three"] as const, "two"));
    expect(result.current.active).toBe("two");
  });

  it("change d'onglet via select()", () => {
    const { result } = renderHook(() => useTabs(["one", "two", "three"] as const));
    act(() => result.current.select("three"));
    expect(result.current.active).toBe("three");
    expect(result.current.isActive("three")).toBe(true);
    expect(result.current.isActive("one")).toBe(false);
  });
});
