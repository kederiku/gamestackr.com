import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useIndexSearch } from "@/lib/useIndexSearch";

it("réutilise le texte des entrées valides et le remplace si les données changent", () => {
  const entries = [{ name: "Éclipse", slug: "eclipse" }, { name: "Incomplet" }];
  const getText = vi.fn((entry: { name: string }) => entry.name);
  const { result, rerender } = renderHook((items) => useIndexSearch(items, getText), {
    initialProps: entries,
  });
  act(() => result.current.setQuery("e"));
  act(() => result.current.setQuery("ec"));
  act(() => result.current.setQuery("ÉCL"));
  expect(result.current.results).toEqual([entries[0]]);
  expect(getText).toHaveBeenCalledTimes(1);
  rerender([{ name: "Image", slug: "image" }]);
  expect(result.current.results).toEqual([]);
  expect(result.current.total).toBe(1);
  expect(getText).toHaveBeenCalledTimes(2);
});
