import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { useUrlTab } from "@/lib/useUrlTab";

const TABS = ["playlists", "about", "versions"] as const;
type Tab = (typeof TABS)[number];

function wrapper(initialEntries = ["/games/witcher"]): {
  Wrapper: ({ children }: { children: ReactNode }) => ReactNode;
  getLocation: () => string;
} {
  let captured = "";
  function LocationCapture() {
    const loc = useLocation();
    captured = loc.pathname + loc.search;
    return null;
  }
  return {
    Wrapper: ({ children }) => (
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route
            path="/games/:slug"
            element={
              <>
                <LocationCapture />
                {children}
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    ),
    getLocation: () => captured,
  };
}

describe("useUrlTab", () => {
  it("démarre sur le fallback (premier tab) quand l'URL ne contient pas de ?tab", () => {
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useUrlTab<Tab>(TABS), { wrapper: Wrapper });
    expect(result.current.active).toBe("playlists");
  });

  it("lit l'onglet actif depuis ?tab=<id>", () => {
    const { Wrapper } = wrapper(["/games/witcher?tab=about"]);
    const { result } = renderHook(() => useUrlTab<Tab>(TABS), { wrapper: Wrapper });
    expect(result.current.active).toBe("about");
  });

  it("écrit ?tab=<id> dans l'URL au select() d'un tab non-default", () => {
    const { Wrapper, getLocation } = wrapper();
    const { result } = renderHook(() => useUrlTab<Tab>(TABS), { wrapper: Wrapper });
    act(() => {
      result.current.select("versions");
    });
    expect(getLocation()).toBe("/games/witcher?tab=versions");
    expect(result.current.active).toBe("versions");
  });

  it("efface ?tab quand on revient sur le tab fallback (URL propre)", () => {
    const { Wrapper, getLocation } = wrapper(["/games/witcher?tab=about"]);
    const { result } = renderHook(() => useUrlTab<Tab>(TABS), { wrapper: Wrapper });
    act(() => {
      result.current.select("playlists");
    });
    expect(getLocation()).toBe("/games/witcher");
  });

  it("ignore un ?tab inconnu et retombe sur le fallback (pas de redirect)", () => {
    const { Wrapper, getLocation } = wrapper(["/games/witcher?tab=garbage"]);
    const { result } = renderHook(() => useUrlTab<Tab>(TABS), { wrapper: Wrapper });
    expect(result.current.active).toBe("playlists");
    // Pas de modification de l'URL — un ?tab inconnu reste en place jusqu'au
    // prochain select. Évite de casser les vieux liens.
    expect(getLocation()).toBe("/games/witcher?tab=garbage");
  });

  it("isActive() retourne true seulement pour le tab courant", () => {
    const { Wrapper } = wrapper(["/games/witcher?tab=about"]);
    const { result } = renderHook(() => useUrlTab<Tab>(TABS), { wrapper: Wrapper });
    expect(result.current.isActive("about")).toBe(true);
    expect(result.current.isActive("playlists")).toBe(false);
  });
});
