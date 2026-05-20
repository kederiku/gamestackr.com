/**
 * Tests ActiveFiltersBar — pills par catégorie + clear all + visibilité.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { withQueryClientAndRouter } from "../../utils";

describe("ActiveFiltersBar — removeOne par catégorie", () => {
  const buildHook = (applied: Record<string, unknown>) => {
    const removeOne = vi.fn();
    const clearAll = vi.fn();
    return {
      filters: {
        applied: {
          ordering: "-created_at",
          genreIds: [],
          tagIds: [],
          platformIds: [],
          studioIds: [],
          franchiseId: undefined,
          yearMin: undefined,
          yearMax: undefined,
          ...applied,
        },
        hasActiveFilters: true,
        removeOne,
        clearAll,
      } as never,
      removeOne,
      clearAll,
    };
  };

  it("clic sur pill Genre déclenche removeOne('genre', id)", async () => {
    const user = userEvent.setup();
    const { filters, removeOne } = buildHook({ genreIds: [1] });
    render(
      withQueryClientAndRouter(<ActiveFiltersBar filters={filters} />),
    );
    await waitFor(() => expect(screen.getByText("Genre")).toBeInTheDocument());
    const pill = screen.getByText("Genre").closest("button");
    if (pill) await user.click(pill);
    expect(removeOne).toHaveBeenCalledWith("genre", 1);
  });

  it("clic sur pill Tag déclenche removeOne('tag', id)", async () => {
    const user = userEvent.setup();
    const { filters, removeOne } = buildHook({ tagIds: [1] });
    render(withQueryClientAndRouter(<ActiveFiltersBar filters={filters} />));
    await waitFor(() => expect(screen.getByText("Tag")).toBeInTheDocument());
    const pill = screen.getByText("Tag").closest("button");
    if (pill) await user.click(pill);
    expect(removeOne).toHaveBeenCalledWith("tag", 1);
  });

  it("clic sur pill Plateforme déclenche removeOne('platform', id)", async () => {
    const user = userEvent.setup();
    const { filters, removeOne } = buildHook({ platformIds: [1] });
    render(withQueryClientAndRouter(<ActiveFiltersBar filters={filters} />));
    await waitFor(() => expect(screen.getByText("Plateforme")).toBeInTheDocument());
    const pill = screen.getByText("Plateforme").closest("button");
    if (pill) await user.click(pill);
    expect(removeOne).toHaveBeenCalledWith("platform", 1);
  });

  it("clic sur pill Studio déclenche removeOne('studio', id)", async () => {
    const user = userEvent.setup();
    const { filters, removeOne } = buildHook({ studioIds: [1] });
    render(withQueryClientAndRouter(<ActiveFiltersBar filters={filters} />));
    await waitFor(() => expect(screen.getByText("Studio")).toBeInTheDocument());
    const pill = screen.getByText("Studio").closest("button");
    if (pill) await user.click(pill);
    expect(removeOne).toHaveBeenCalledWith("studio", 1);
  });

  it("clic sur pill Franchise déclenche removeOne('franchise')", async () => {
    const user = userEvent.setup();
    const { filters, removeOne } = buildHook({ franchiseId: 1 });
    render(withQueryClientAndRouter(<ActiveFiltersBar filters={filters} />));
    await waitFor(() => expect(screen.getByText("Franchise")).toBeInTheDocument());
    const pill = screen.getByText("Franchise").closest("button");
    if (pill) await user.click(pill);
    expect(removeOne).toHaveBeenCalledWith("franchise");
  });

  it("clic sur pill Année déclenche removeOne('year')", async () => {
    const user = userEvent.setup();
    const { filters, removeOne } = buildHook({ yearMin: 2020, yearMax: 2024 });
    render(withQueryClientAndRouter(<ActiveFiltersBar filters={filters} />));
    await waitFor(() => expect(screen.getByText("Année")).toBeInTheDocument());
    const pill = screen.getByText("Année").closest("button");
    if (pill) await user.click(pill);
    expect(removeOne).toHaveBeenCalledWith("year");
  });
});

// ---------------------------------------------------------------------------
// ActiveFiltersBar — pills affichées + visibilité
// ---------------------------------------------------------------------------

describe("ActiveFiltersBar — pills affichées", () => {
  const buildFiltersHook = (
    overrides: { applied?: Record<string, unknown>; [k: string]: unknown } = {},
  ) => {
    const { applied = {}, ...rest } = overrides;
    return {
      applied: {
        ordering: "-created_at",
        genreIds: [],
        tagIds: [],
        platformIds: [],
        studioIds: [],
        franchiseId: undefined,
        yearMin: undefined,
        yearMax: undefined,
        ...applied,
      },
      hasActiveFilters: true,
      removeOne: vi.fn(),
      clearAll: vi.fn(),
      ...rest,
    } as never;
  };

  it("ne rend rien si zéro pill (pas de filtre actif)", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <ActiveFiltersBar filters={buildFiltersHook({ hasActiveFilters: false })} />,
      ),
    );
    expect(container.firstChild).toBeNull();
  });

  it("rend la pill 'Année' avec range", async () => {
    render(
      withQueryClientAndRouter(
        <ActiveFiltersBar
          filters={buildFiltersHook({
            applied: { yearMin: 2015, yearMax: 2024 },
          })}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText(/2015 — 2024/)).toBeInTheDocument());
    expect(screen.getByText("Année")).toBeInTheDocument();
  });

  it("rend bouton 'Tout effacer' qui appelle clearAll", async () => {
    const user = userEvent.setup();
    const clearAll = vi.fn();
    render(
      withQueryClientAndRouter(
        <ActiveFiltersBar
          filters={buildFiltersHook({
            applied: { yearMin: 2020 },
            clearAll,
          })}
        />,
      ),
    );
    await user.click(screen.getByRole("button", { name: /tout effacer/i }));
    expect(clearAll).toHaveBeenCalled();
  });
});
