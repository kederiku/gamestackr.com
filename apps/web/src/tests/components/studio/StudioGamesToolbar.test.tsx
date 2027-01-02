/**
 * Tests StudioGamesToolbar — sort + search + chips + interactions.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StudioGamesToolbar } from "@/components/studio/StudioGamesToolbar";
import { withQueryClientAndRouter } from "../../utils";

describe("StudioGamesToolbar — interactions", () => {
  const baseProps = {
    viewMode: "grid" as const,
    onViewModeChange: vi.fn(),
    sort: "recent" as const,
    onSortChange: vi.fn(),
    search: "",
    onSearchChange: vi.fn(),
    decadeFilter: null,
    onDecadeFilterChange: vi.fn(),
    availableDecades: [{ decade: 2010, count: 5 }],
  };

  it("rend les 3 sort buttons", () => {
    render(withQueryClientAndRouter(<StudioGamesToolbar {...baseProps} />));
    expect(screen.getByRole("button", { name: /récents/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /anciens/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /A → Z/i })).toBeInTheDocument();
  });

  it("click sort 'Anciens' appelle onSortChange", async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    render(
      withQueryClientAndRouter(<StudioGamesToolbar {...baseProps} onSortChange={onSortChange} />),
    );
    await user.click(screen.getByRole("button", { name: /anciens/i }));
    expect(onSortChange).toHaveBeenCalledWith("oldest");
  });

  it("ne rend pas les chips décennies si une seule disponible", () => {
    render(withQueryClientAndRouter(<StudioGamesToolbar {...baseProps} />));
    expect(screen.queryByRole("group", { name: /filtrer par décennie/i })).not.toBeInTheDocument();
  });

  it("rend les chips décennies si >= 2 disponibles + 'Toutes'", () => {
    render(
      withQueryClientAndRouter(
        <StudioGamesToolbar
          {...baseProps}
          availableDecades={[
            { decade: 2010, count: 5 },
            { decade: 2020, count: 3 },
          ]}
        />,
      ),
    );
    expect(screen.getByRole("group", { name: /filtrer par décennie/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /toutes/i })).toBeInTheDocument();
  });

  it("input search déclenche onSearchChange", async () => {
    const user = userEvent.setup();
    const onSearchChange = vi.fn();
    render(
      withQueryClientAndRouter(
        <StudioGamesToolbar {...baseProps} onSearchChange={onSearchChange} />,
      ),
    );
    const input = screen.getByRole("searchbox", { name: "Rechercher dans les jeux du studio" });
    await user.type(input, "h");
    expect(onSearchChange).toHaveBeenCalled();
  });

  it("propose le même tri et toutes les périodes dans les sélecteurs mobiles", async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    const onDecadeFilterChange = vi.fn();
    render(
      <StudioGamesToolbar
        {...baseProps}
        onSortChange={onSortChange}
        onDecadeFilterChange={onDecadeFilterChange}
        availableDecades={[
          { decade: 2020, count: 6 },
          { decade: 2010, count: 2 },
        ]}
      />,
    );
    await user.selectOptions(screen.getByRole("combobox", { name: "Trier les jeux" }), "alpha");
    expect(onSortChange).toHaveBeenCalledWith("alpha");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filtrer par décennie" }),
      "2010",
    );
    expect(onDecadeFilterChange).toHaveBeenCalledWith(2010);
  });
});
