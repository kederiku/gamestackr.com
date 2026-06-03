/**
 * Tests useScrollSpyTab — initial fallback, isActive, select+scrollIntoView,
 * URL ?tab=, aliases, paramName custom.
 */

import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScrollSpyTab } from "@/lib/useScrollSpyTab";

function wrapperRouter({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>;
}

describe("useScrollSpyTab", () => {
  it("initial active = fallback si URL vide", () => {
    const { result } = renderHook(() => useScrollSpyTab(["details", "playlists"] as const), {
      wrapper: wrapperRouter,
    });
    expect(result.current.active).toBe("details");
  });

  it("isActive retourne true/false correctement", () => {
    const { result } = renderHook(() => useScrollSpyTab(["details", "playlists"] as const), {
      wrapper: wrapperRouter,
    });
    expect(result.current.isActive("details")).toBe(true);
    expect(result.current.isActive("playlists")).toBe(false);
  });

  it("select(id) change active + tente scrollIntoView", () => {
    const target = document.createElement("section");
    target.id = "section-playlists";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    const { result } = renderHook(() => useScrollSpyTab(["details", "playlists"] as const), {
      wrapper: wrapperRouter,
    });
    act(() => result.current.select("playlists"));
    expect(result.current.active).toBe("playlists");
    expect(target.scrollIntoView).toHaveBeenCalled();
    document.body.removeChild(target);
  });

  it("select sur ID sans <section> ne crash pas", () => {
    const { result } = renderHook(() => useScrollSpyTab(["details", "playlists"] as const), {
      wrapper: wrapperRouter,
    });
    expect(() => act(() => result.current.select("playlists"))).not.toThrow();
  });

  it("URL ?tab=playlists au mount → active=playlists", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=playlists"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(() => useScrollSpyTab(["details", "playlists"] as const), {
      wrapper: router,
    });
    expect(result.current.active).toBe("playlists");
  });

  it("URL ?tab=unknown → fallback", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=unknown"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(() => useScrollSpyTab(["details", "playlists"] as const), {
      wrapper: router,
    });
    expect(result.current.active).toBe("details");
  });

  it("aliases mappent un ancien id vers un nouveau", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=about"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () =>
        useScrollSpyTab(["details", "playlists"] as const, {
          aliases: { about: "details" },
        }),
      { wrapper: router },
    );
    expect(result.current.active).toBe("details");
  });

  it("aliases vers id absent → fallback", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=oldnav"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () =>
        useScrollSpyTab(["details", "playlists"] as const, {
          aliases: { oldnav: "absent" as never },
        }),
      { wrapper: router },
    );
    expect(result.current.active).toBe("details");
  });

  it("paramName custom (?section=foo)", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?section=playlists"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () =>
        useScrollSpyTab(["details", "playlists"] as const, {
          paramName: "section",
        }),
      { wrapper: router },
    );
    expect(result.current.active).toBe("playlists");
  });

  it("fallback custom override tabs[0]", () => {
    const { result } = renderHook(
      () =>
        useScrollSpyTab(["a", "b", "c"] as const, {
          fallback: "b",
        }),
      { wrapper: wrapperRouter },
    );
    expect(result.current.active).toBe("b");
  });

  describe("deep-link scroll = montage uniquement (anti rubber-band)", () => {
    let ioCallback: IntersectionObserverCallback | null = null;

    beforeEach(() => {
      ioCallback = null;
      vi.useFakeTimers();
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(cb: IntersectionObserverCallback) {
            ioCallback = cb;
          }
          observe() {}
          unobserve() {}
          disconnect() {}
          takeRecords() {
            return [];
          }
        },
      );
    });

    afterEach(() => {
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
      vi.unstubAllGlobals();
      document.body.innerHTML = "";
    });

    function makeSection(id: string) {
      const el = document.createElement("section");
      el.id = `section-${id}`;
      el.scrollIntoView = vi.fn();
      document.body.appendChild(el);
      return el;
    }

    it("ne re-scrolle PAS quand le scroll-spy met l'URL à jour (régression)", () => {
      const details = makeSection("details");
      const playlists = makeSection("playlists");

      // Montage avec URL vide → active = fallback (details), aucun deep-link.
      renderHook(() => useScrollSpyTab(["details", "playlists"] as const), {
        wrapper: wrapperRouter,
      });
      act(() => {
        vi.advanceTimersByTime(60);
      });
      expect(details.scrollIntoView).not.toHaveBeenCalled();

      // L'observer "voit" la section playlists en scrollant → l'active change
      // et l'URL passe à ?tab=playlists. L'effet deep-link NE DOIT PAS
      // re-déclencher de scrollIntoView (sinon l'utilisateur est ramené en
      // arrière pendant son scroll).
      act(() => {
        ioCallback?.(
          [
            {
              isIntersecting: true,
              target: playlists,
              boundingClientRect: { top: 100 },
            } as unknown as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        );
      });
      act(() => {
        vi.advanceTimersByTime(60);
      });

      expect(playlists.scrollIntoView).not.toHaveBeenCalled();
      expect(details.scrollIntoView).not.toHaveBeenCalled();
    });

    it("scrolle UNE fois au montage si l'URL deep-linke une section", () => {
      const playlists = makeSection("playlists");
      const router = ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={["/?tab=playlists"]}>{children}</MemoryRouter>
      );
      renderHook(() => useScrollSpyTab(["details", "playlists"] as const), { wrapper: router });
      act(() => {
        vi.advanceTimersByTime(60);
      });
      expect(playlists.scrollIntoView).toHaveBeenCalledTimes(1);
    });

    it("active la section la plus BASSE entrée dans la bande (anti-lag d'indicateur)", () => {
      const details = makeSection("details");
      const playlists = makeSection("playlists");
      const { result } = renderHook(() => useScrollSpyTab(["details", "playlists"] as const), {
        wrapper: wrapperRouter,
      });

      // Les deux sections intersectent la bande : details scrollée au-dessus
      // (top négatif) et playlists dont le titre vient d'entrer (top positif).
      // C'est playlists (la plus basse / plus grand top) qui doit être active —
      // l'ancien comportement gardait details (la plus haute), d'où le lag.
      act(() => {
        ioCallback?.(
          [
            {
              isIntersecting: true,
              target: details,
              boundingClientRect: { top: -200 },
            } as unknown as IntersectionObserverEntry,
            {
              isIntersecting: true,
              target: playlists,
              boundingClientRect: { top: 150 },
            } as unknown as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        );
      });

      expect(result.current.active).toBe("playlists");
    });
  });
});
