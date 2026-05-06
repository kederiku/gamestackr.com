import { countryFlagEmoji, useTabs, useTripleBuffer } from "@gamestackr/api-client";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------
// countryFlagEmoji — pure helper
// ---------------------------------------------------------------------------

describe("countryFlagEmoji", () => {
  it("convertit un code ISO valide en emoji", () => {
    expect(countryFlagEmoji("FR")).toBe("\u{1F1EB}\u{1F1F7}"); // 🇫🇷
    expect(countryFlagEmoji("US")).toBe("\u{1F1FA}\u{1F1F8}"); // 🇺🇸
    expect(countryFlagEmoji("CA")).toBe("\u{1F1E8}\u{1F1E6}"); // 🇨🇦
  });

  it("upper-case automatiquement le code", () => {
    expect(countryFlagEmoji("fr")).toBe("\u{1F1EB}\u{1F1F7}");
  });

  it("retourne le code tel quel si invalide", () => {
    expect(countryFlagEmoji("FRANCE")).toBe("FRANCE");
    expect(countryFlagEmoji("X")).toBe("X");
    expect(countryFlagEmoji("")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// useTabs — state machine wrapper
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// useTripleBuffer — data prep mémoïsée
// ---------------------------------------------------------------------------

describe("useTripleBuffer", () => {
  it("retourne les items tels quels en mode pagination (isLooping=false)", () => {
    const items = [1, 2, 3];
    const { result } = renderHook(() => useTripleBuffer(items, false));
    expect(result.current.renderedItems).toEqual([1, 2, 3]);
    expect(result.current.blockSize).toBe(3);
    expect(result.current.isLooping).toBe(false);
  });

  it("triple le tableau en mode loop avec items.length > 0", () => {
    const items = ["a", "b"];
    const { result } = renderHook(() => useTripleBuffer(items, true));
    expect(result.current.renderedItems).toEqual(["a", "b", "a", "b", "a", "b"]);
    expect(result.current.blockSize).toBe(2);
    expect(result.current.isLooping).toBe(true);
  });

  it("ne loop pas quand items est vide même si isLooping=true", () => {
    const { result } = renderHook(() => useTripleBuffer<number>([], true));
    expect(result.current.renderedItems).toEqual([]);
    expect(result.current.blockSize).toBe(0);
    expect(result.current.isLooping).toBe(false);
  });

  it("mémoïse sur la référence de items", () => {
    const items = [1, 2, 3];
    const { result, rerender } = renderHook(({ arr }) => useTripleBuffer(arr, true), {
      initialProps: { arr: items },
    });
    const first = result.current.renderedItems;
    rerender({ arr: items }); // même référence
    expect(result.current.renderedItems).toBe(first); // identité préservée
  });
});
