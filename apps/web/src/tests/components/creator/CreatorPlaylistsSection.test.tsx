/**
 * Tests CreatorPlaylistsSection — sort + autocomplete + filter banner + empty state.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CreatorPlaylistsSection } from "@/components/creator/CreatorPlaylistsSection";
import { withQueryClientAndRouter } from "../../utils";

describe("CreatorPlaylistsSection — autocomplete + sort", () => {
  const uniqueGames = [
    { id: 1, name: "Hollow Knight", slug: "hollow-knight" },
    { id: 2, name: "Hades", slug: "hades" },
    { id: 3, name: "Dead Cells", slug: "dead-cells" },
  ];

  const baseProps = {
    playlists: [] as never,
    uniqueGames,
    totalCount: 0,
    sort: "recent" as const,
    onSortChange: () => {},
    gameFilter: null,
    onGameFilterChange: () => {},
    hasNextPage: false,
    isFetchingNextPage: false,
    onLoadMore: () => {},
  };

  it("réserve le champ de filtrage annoncé sans offrir de contrôle inactif", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection {...baseProps} uniqueGames={[]} loadingFilter />,
      ),
    );
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(container.querySelector("header [aria-hidden=true].h-12")).toHaveClass("md:w-80");
  });

  it("réserve la hauteur d’une seule carte si le créateur n’a qu’une playlist", () => {
    render(
      withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} totalCount={1} isLoading />),
    );
    const list = screen.getByRole("status", { name: "Chargement des playlists" });
    expect(list.children).toHaveLength(1);
    expect(list.firstElementChild).toHaveClass("h-[98px]", "sm:h-[118px]");
  });

  it("rend toolbar avec 3 sort buttons + autocomplete", () => {
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    expect(screen.getByRole("button", { name: /récents/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /a → z/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /durée/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/filtrer par jeu/i)).toBeInTheDocument();
  });

  it("click sort button → onSortChange appelé", async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection {...baseProps} onSortChange={onSortChange} />,
      ),
    );
    await user.click(screen.getByRole("button", { name: /a → z/i }));
    expect(onSortChange).toHaveBeenCalledWith("alpha");
  });

  it("autocomplete tape 'hollow' → suggestion + Enter → onGameFilterChange(1)", async () => {
    const user = userEvent.setup();
    const onGameFilterChange = vi.fn();
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection {...baseProps} onGameFilterChange={onGameFilterChange} />,
      ),
    );
    const input = screen.getByPlaceholderText(/filtrer par jeu/i) as HTMLInputElement;
    await user.click(input);
    await user.type(input, "hollow");
    await waitFor(() => expect(screen.getByText("Hollow Knight")).toBeInTheDocument());
    await user.keyboard("{Enter}");
    expect(onGameFilterChange).toHaveBeenCalledWith(1);
  });

  it("autocomplete ArrowDown change highlightedIdx", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "h");
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBeGreaterThan(0));
    await user.keyboard("{ArrowDown}");
    const options = screen.getAllByRole("option");
    expect(options[0]?.getAttribute("aria-selected")).toBe("true");
  });

  it("ArrowUp puis ArrowDown navigue les options", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "h");
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");
    expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
  });

  it("Escape ferme le dropdown", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "h");
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBeGreaterThan(0));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBe(0));
  });

  it("search sans match → 'Aucun jeu correspondant'", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "zzzzzzzz");
    await waitFor(() => expect(screen.getByText(/aucun jeu correspondant/i)).toBeInTheDocument());
  });

  it("X button clear query", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    const input = screen.getByPlaceholderText(/filtrer par jeu/i) as HTMLInputElement;
    await user.type(input, "hollow");
    expect(input.value).toBe("hollow");
    await user.click(screen.getByRole("button", { name: /effacer la recherche/i }));
    expect(input.value).toBe("");
  });

  it("gameFilter actif → banner + click 'Retirer le filtre' clear", async () => {
    const user = userEvent.setup();
    const onGameFilterChange = vi.fn();
    const playlists = [
      {
        id: 1,
        name: "P1",
        creator: { id: 1, name: "Sq", slug: "sq", avatar_url: null },
        game: { id: 1, name: "Hollow Knight", slug: "hollow-knight", assets: [] },
        videos: [],
        created_at: "2024-01-01",
      },
    ];
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection
          {...baseProps}
          playlists={playlists as never}
          gameFilter={1}
          totalCount={5}
          onGameFilterChange={onGameFilterChange}
        />,
      ),
    );
    expect(screen.getByText(/· 5 playlists/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /retirer le filtre/i }));
    expect(onGameFilterChange).toHaveBeenCalledWith(null);
  });

  it("gameFilter actif + totalCount=1 → 'playlist' singulier", () => {
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection {...baseProps} gameFilter={2} totalCount={1} />,
      ),
    );
    expect(screen.getByText(/· 1 playlist\b/i)).toBeInTheDocument();
  });

  it("indique une recherche vide avec une seule action pour retirer le filtre", () => {
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection {...baseProps} gameFilter={1} totalCount={0} />,
      ),
    );
    expect(screen.getByText(/essaie un autre jeu/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retirer le filtre/i })).toBeVisible();
  });

  it("empty state sans activeGame → message standard", () => {
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    expect(screen.getByText(/aucun résultat pour cette combinaison/i)).toBeInTheDocument();
  });

  it("uniqueGames.length <= 1 → autocomplete masqué", () => {
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection
          {...baseProps}
          uniqueGames={[{ id: 1, name: "Solo", slug: "solo" }]}
        />,
      ),
    );
    expect(screen.queryByPlaceholderText(/filtrer par jeu/i)).not.toBeInTheDocument();
  });

  it("click-outside ferme l'autocomplete", async () => {
    const user = userEvent.setup();
    render(
      withQueryClientAndRouter(
        <div>
          <CreatorPlaylistsSection {...baseProps} />
          <div data-testid="outside">outside</div>
        </div>,
      ),
    );
    const input = screen.getByPlaceholderText(/filtrer par jeu/i);
    await user.click(input);
    await user.type(input, "h");
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBeGreaterThan(0));
    fireEvent.mouseDown(screen.getByTestId("outside"));
    await waitFor(() => expect(screen.queryAllByRole("option").length).toBe(0));
  });
});

// ---------------------------------------------------------------------------
// CreatorPlaylistsSection — empty/data (from more-coverage)
// ---------------------------------------------------------------------------

describe("CreatorPlaylistsSection — empty/data", () => {
  const baseEmptyProps = {
    playlists: [],
    uniqueGames: [],
    totalCount: 0,
    sort: "recent" as const,
    onSortChange: vi.fn(),
    gameFilter: null,
    onGameFilterChange: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    onLoadMore: vi.fn(),
  };

  it("rend toolbar sort + filtre même avec zéro playlist", () => {
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseEmptyProps} />));
    expect(screen.getByRole("button", { name: /récents/i })).toBeInTheDocument();
  });

  it("banner 'Filtré :' visible quand un gameFilter est actif", () => {
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection
          {...baseEmptyProps}
          uniqueGames={[{ id: 99, name: "Hollow Knight", slug: "hollow-knight" }]}
          gameFilter={99}
          totalCount={3}
        />,
      ),
    );
    expect(screen.getByText(/hollow knight/i)).toBeInTheDocument();
  });
});
