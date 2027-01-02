import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useReducedMotion } from "@/lib/useReducedMotion";

describe("préférence de mouvement", () => {
  it("réagit immédiatement à un changement de réglage et libère son abonnement", () => {
    const media = Object.assign(new EventTarget(), { matches: false });
    const remove = vi.spyOn(media, "removeEventListener");
    const stub = vi.spyOn(window, "matchMedia").mockReturnValue(media as unknown as MediaQueryList);
    try {
      const { result, unmount } = renderHook(useReducedMotion);
      expect(stub).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
      expect(result.current).toBe(false);
      for (const value of [true, false]) {
        act(() => {
          media.matches = value;
          media.dispatchEvent(new Event("change"));
        });
        expect(result.current).toBe(value);
      }
      unmount();
      expect(remove).toHaveBeenCalledWith("change", expect.any(Function));
    } finally {
      stub.mockRestore();
    }
  });
  it("réserve le rendu statique au serveur et à l’hydratation", () => {
    function Motion() {
      return useReducedMotion() ? "fixe" : "animé";
    }
    expect(renderToString(<Motion />)).toBe("fixe");
  });
});
