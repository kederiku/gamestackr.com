/**
 * Tests useTripleBuffer — pagination vs loop mode + mémo sur reference.
 */

import { useTripleBuffer } from "@gamestackr/api-client";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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
