/**
 * Tests useScrollSpyTab — initial fallback, isActive, select+scrollIntoView,
 * URL ?tab=, aliases, paramName custom.
 */

import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useScrollSpyTab } from "@/lib/useScrollSpyTab";

function wrapperRouter({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>;
}

describe("useScrollSpyTab", () => {
  it("initial active = fallback si URL vide", () => {
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: wrapperRouter },
    );
    expect(result.current.active).toBe("details");
  });

  it("isActive retourne true/false correctement", () => {
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: wrapperRouter },
    );
    expect(result.current.isActive("details")).toBe(true);
    expect(result.current.isActive("playlists")).toBe(false);
  });

  it("select(id) change active + tente scrollIntoView", () => {
    const target = document.createElement("section");
    target.id = "section-playlists";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: wrapperRouter },
    );
    act(() => result.current.select("playlists"));
    expect(result.current.active).toBe("playlists");
    expect(target.scrollIntoView).toHaveBeenCalled();
    document.body.removeChild(target);
  });

  it("select sur ID sans <section> ne crash pas", () => {
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: wrapperRouter },
    );
    expect(() => act(() => result.current.select("playlists"))).not.toThrow();
  });

  it("URL ?tab=playlists au mount → active=playlists", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=playlists"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: router },
    );
    expect(result.current.active).toBe("playlists");
  });

  it("URL ?tab=unknown → fallback", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=unknown"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: router },
    );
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
});
