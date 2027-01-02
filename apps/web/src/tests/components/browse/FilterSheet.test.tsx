/**
 * Tests FilterSheet — open/close + Escape + scroll lock (P1).
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { withQueryClientAndRouter } from "../../utils";

const noopFilters = {
  applied: {
    ordering: "-created_at" as const,
    genreIds: [],
    tagIds: [],
    platformIds: [],
    studioIds: [],
    franchiseId: undefined,
    yearMin: undefined,
    yearMax: undefined,
  },
  filters: {
    search: undefined,
    ordering: "-created_at" as const,
    genres: undefined,
    tags: undefined,
    platforms: undefined,
    companies: undefined,
    franchise: undefined,
    year_min: undefined,
    year_max: undefined,
  },
  hasActiveFilters: false,
  search: "",
  setSearch: vi.fn(),
  setOrdering: vi.fn(),
  toggleGenre: vi.fn(),
  toggleTag: vi.fn(),
  togglePlatform: vi.fn(),
  toggleStudio: vi.fn(),
  setFranchise: vi.fn(),
  setYearRange: vi.fn(),
  removeOne: vi.fn(),
  clearAll: vi.fn(),
};

describe("FilterSheet — open/close (P1)", () => {
  it("ne rend rien quand open=false", () => {
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={false} onClose={vi.fn()} />,
      ),
    );
    expect(screen.queryByRole("dialog", { name: /filtres/i })).not.toBeInTheDocument();
  });

  it("rend le dialog quand open=true avec h2 'Filtres'", () => {
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={vi.fn()} />,
      ),
    );
    expect(screen.getByRole("dialog", { name: /filtres/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^filtres$/i })).toBeInTheDocument();
  });

  it("click sur close button → onClose appelé", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={onClose} />,
      ),
    );
    await user.click(screen.getByRole("button", { name: /fermer les filtres/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Escape ferme via onClose", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={onClose} />,
      ),
    );
    // Le focus-trap pose le focus initial dans le dialog (bouton fermer) —
    // Escape bubble alors jusqu'au listener du conteneur.
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /fermer les filtres/i })).toHaveFocus(),
    );
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("focus-trap : restaure le focus au déclencheur à la fermeture", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Ouvrir filtres
          </button>
          <FilterSheet filters={noopFilters as never} open={open} onClose={() => setOpen(false)} />
        </>
      );
    }
    render(withQueryClientAndRouter(<Harness />));
    const trigger = screen.getByRole("button", { name: /ouvrir filtres/i });
    trigger.focus();
    await user.click(trigger);
    // Focus initial dans le dialog.
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /fermer les filtres/i })).toHaveFocus(),
    );
    await user.keyboard("{Escape}");
    // Démontage → focus restauré sur le trigger.
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("Échap efface d’abord la recherche locale puis referme le panneau", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(withQueryClientAndRouter(<FilterSheet filters={noopFilters} open onClose={onClose} />));
    await user.click(await screen.findByText("Genre"));
    const input = screen.getByLabelText("Chercher un genre");
    await user.type(input, "met");
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("la tabulation entre dans une section ouverte et boucle après la dernière action", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={vi.fn()} />,
      ),
    );
    const close = screen.getByRole("button", { name: /fermer les filtres/i });
    await waitFor(() => expect(close).toHaveFocus());
    await user.click(await screen.findByText("Genre"));
    await user.tab();
    expect(screen.getByRole("searchbox", { name: "Chercher un genre" })).toHaveFocus();
    screen.getByRole("button", { name: /voir les jeux/i }).focus();
    await user.tab();
    expect(close).toHaveFocus();
  });

  it("body overflow lock à l'ouverture, restore à la fermeture", () => {
    const originalOverflow = document.body.style.overflow;
    const { rerender } = render(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={true} onClose={vi.fn()} />,
      ),
    );
    expect(document.body.style.overflow).toBe("hidden");
    rerender(
      withQueryClientAndRouter(
        <FilterSheet filters={noopFilters as never} open={false} onClose={vi.fn()} />,
      ),
    );
    // Au cleanup du useEffect, le body overflow est restauré.
    expect(document.body.style.overflow).toBe(originalOverflow);
  });
});
