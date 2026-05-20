/**
 * Tests additionnels visant les fichiers entre 30%-65% de couverture
 * pour atteindre l'objectif 85% lines.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { MobileBottomBar } from "@/components/browse/MobileBottomBar";
import { CreatorPlaylistsSection } from "@/components/creator/CreatorPlaylistsSection";
import { HeroPrimaryCTA } from "@/components/game-detail/HeroPrimaryCTA";
import { SectionGames } from "@/components/game-detail/SectionGames";
import { GlobalSearchEmptyState } from "@/components/search/GlobalSearchEmptyState";
import { StudioGamesToolbar } from "@/components/studio/StudioGamesToolbar";
import { StudioHero } from "@/components/studio/StudioHero";
import { withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// MobileBottomBar — scroll-triggered visibility
// ---------------------------------------------------------------------------

describe("MobileBottomBar — visibility + count", () => {
  it("ne rend rien tant que scrollY < threshold", () => {
    Object.defineProperty(window, "scrollY", { value: 0, writable: true });
    render(<MobileBottomBar count={10} onOpenFilters={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /filtres/i })).not.toBeInTheDocument();
  });

  it("apparaît au scroll > threshold avec count", async () => {
    render(<MobileBottomBar count={10} hasMore onOpenFilters={vi.fn()} />);
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    window.dispatchEvent(new Event("scroll"));
    const btn = await screen.findByRole("button", { name: /filtres/i });
    expect(btn).toBeInTheDocument();
    // "10 jeux+"
    expect(screen.getByText(/10 jeux\+/i)).toBeInTheDocument();
  });

  it("click sur bouton Filtres appelle onOpenFilters", async () => {
    const user = userEvent.setup();
    const onOpenFilters = vi.fn();
    render(<MobileBottomBar count={5} onOpenFilters={onOpenFilters} />);
    Object.defineProperty(window, "scrollY", { value: 500, writable: true });
    window.dispatchEvent(new Event("scroll"));
    const btn = await screen.findByRole("button", { name: /filtres/i });
    await user.click(btn);
    expect(onOpenFilters).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// GlobalSearchEmptyState — recents + viewed
// ---------------------------------------------------------------------------

describe("GlobalSearchEmptyState — recents + viewed", () => {
  it("rend hint 'Que cherches-tu' si pas de history", () => {
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[]}
          recentlyViewed={[]}
          onPickQuery={vi.fn()}
          onRemoveRecent={vi.fn()}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText(/que cherches-tu/i)).toBeInTheDocument();
  });

  it("rend la section 'Recherches récentes' avec items", () => {
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[{ query: "hollow" }, { query: "witcher" }]}
          recentlyViewed={[]}
          onPickQuery={vi.fn()}
          onRemoveRecent={vi.fn()}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText(/recherches récentes/i)).toBeInTheDocument();
    expect(screen.getByText("hollow")).toBeInTheDocument();
    expect(screen.getByText("witcher")).toBeInTheDocument();
  });

  it("click sur recherche → onPickQuery appelé", async () => {
    const user = userEvent.setup();
    const onPickQuery = vi.fn();
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[{ query: "hollow" }]}
          recentlyViewed={[]}
          onPickQuery={onPickQuery}
          onRemoveRecent={vi.fn()}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    await user.click(screen.getByText("hollow"));
    expect(onPickQuery).toHaveBeenCalledWith("hollow");
  });

  it("click sur X retire la recherche", async () => {
    const user = userEvent.setup();
    const onRemoveRecent = vi.fn();
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[{ query: "hollow" }]}
          recentlyViewed={[]}
          onPickQuery={vi.fn()}
          onRemoveRecent={onRemoveRecent}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    await user.click(screen.getByRole("button", { name: /supprimer la recherche/i }));
    expect(onRemoveRecent).toHaveBeenCalledWith("hollow");
  });

  it("rend la section 'Vus récemment' avec jeux", () => {
    render(
      withQueryClientAndRouter(
        <GlobalSearchEmptyState
          recentSearches={[]}
          recentlyViewed={[
            { slug: "hollow-knight", name: "Hollow Knight", assets: [] },
            { slug: "celeste", name: "Celeste", assets: [] },
          ]}
          onPickQuery={vi.fn()}
          onRemoveRecent={vi.fn()}
          onNavigateGame={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText(/vus récemment/i)).toBeInTheDocument();
    expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// ActiveFiltersBar — pills + clear all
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

// ---------------------------------------------------------------------------
// HeroPrimaryCTA — différents scénarios produit
// ---------------------------------------------------------------------------

describe("HeroPrimaryCTA — pickPrimary branches", () => {
  // biome-ignore lint/suspicious/noExplicitAny: fixture minimale
  const buildGame = (overrides: Record<string, unknown> = {}): any => ({
    id: 1,
    name: "Test",
    slug: "test",
    category: "MAIN_GAME",
    playlists_count: 0,
    included_games: [],
    releases: [],
    franchises: [],
    ...overrides,
  });

  it("COLLECTION avec included_games → 'Explorer les N jeux'", () => {
    const game = buildGame({
      category: "COLLECTION",
      included_games: [
        { id: 1, slug: "a", name: "A" },
        { id: 2, slug: "b", name: "B" },
      ],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    expect(screen.getByRole("button", { name: /explorer les 2 jeux/i })).toBeInTheDocument();
  });

  it("MAIN_GAME avec playlists → 'Voir les Let's Play'", () => {
    const game = buildGame({ playlists_count: 5 });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    expect(screen.getByRole("button", { name: /voir les let's play/i })).toBeInTheDocument();
  });

  it("Sans playlists mais avec franchise → 'Découvrir la franchise'", () => {
    const game = buildGame({
      franchises: [{ id: 1, name: "Witcher", slug: "witcher" }],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    // Au minimum 1 bouton (primaire) avec ce label.
    expect(
      screen.getAllByRole("button", { name: /découvrir la franchise/i }).length,
    ).toBeGreaterThan(0);
  });

  it("Sans playlists ni franchise mais avec releases → 'Voir les versions'", () => {
    const game = buildGame({
      releases: [{ id: 1, platform: { id: 1, name: "PC", abbreviation: "PC" } }],
    });
    render(withQueryClientAndRouter(<HeroPrimaryCTA game={game} />));
    expect(screen.getByRole("button", { name: /voir les versions/i })).toBeInTheDocument();
  });

  it("Game sans aucune signal → null (rien rendu)", () => {
    const { container } = render(
      withQueryClientAndRouter(<HeroPrimaryCTA game={buildGame()} />),
    );
    expect(container.firstChild).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// SectionGames — affichage si COLLECTION + included_games
// ---------------------------------------------------------------------------

describe("SectionGames — collections", () => {
  it("ne rend rien si included_games vide", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <SectionGames game={{ included_games: [] } as never} />,
      ),
    );
    expect(container.firstChild).toBeNull();
  });

  it("rend la description + grille quand included_games présents", () => {
    const game = {
      included_games: [
        { id: 1, slug: "a", name: "Game A", assets: [] },
        { id: 2, slug: "b", name: "Game B", assets: [] },
      ],
    };
    render(withQueryClientAndRouter(<SectionGames game={game as never} />));
    expect(screen.getByText(/compilation regroupe 2 jeu/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// StudioGamesToolbar — sort + search + chips
// ---------------------------------------------------------------------------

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
      withQueryClientAndRouter(
        <StudioGamesToolbar {...baseProps} onSortChange={onSortChange} />,
      ),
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
    const input = screen.getByPlaceholderText(/rechercher un jeu/i);
    await user.type(input, "h");
    expect(onSearchChange).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// StudioHero — variantes
// ---------------------------------------------------------------------------

describe("StudioHero — variantes display", () => {
  it("rend le nom + dates 'Depuis YYYY' si studio actif sans closed_year", () => {
    const company = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      country: null,
      status: "ACTIVE",
      founded_year: 2014,
      closed_year: null,
      parent: null,
      parent_relation: null,
      external_links: [],
    };
    render(withQueryClientAndRouter(<StudioHero company={company as never} />));
    expect(screen.getByRole("heading", { name: /team cherry/i, level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/depuis 2014/i)).toBeInTheDocument();
  });

  it("rend 'YYYY – YYYY' si closed_year présent", () => {
    const company = {
      id: 1,
      name: "Closed Studio",
      slug: "closed",
      logo_url: null,
      country: null,
      status: "CLOSED",
      founded_year: 2000,
      closed_year: 2015,
      parent: null,
      parent_relation: null,
      external_links: [],
    };
    render(withQueryClientAndRouter(<StudioHero company={company as never} />));
    expect(screen.getByText(/2000 – 2015/)).toBeInTheDocument();
  });

  it("rend CTA 'Site officiel' si external_links contient OFFICIAL", () => {
    const company = {
      id: 1,
      name: "X",
      slug: "x",
      logo_url: null,
      country: null,
      status: "ACTIVE",
      founded_year: 2020,
      closed_year: null,
      parent: null,
      parent_relation: null,
      external_links: [{ id: 1, kind: "OFFICIAL", url: "https://example.com" }],
    };
    render(withQueryClientAndRouter(<StudioHero company={company as never} />));
    const link = screen.getByRole("link", { name: /site officiel/i });
    expect(link.getAttribute("href")).toBe("https://example.com");
  });
});

// ---------------------------------------------------------------------------
// CreatorPlaylistsSection — banner filter + sort
// ---------------------------------------------------------------------------

describe("CreatorPlaylistsSection — empty/data", () => {
  const baseProps = {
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
    render(withQueryClientAndRouter(<CreatorPlaylistsSection {...baseProps} />));
    expect(screen.getByRole("button", { name: /récents/i })).toBeInTheDocument();
  });

  it("banner 'Filtré :' visible quand un gameFilter est actif", () => {
    render(
      withQueryClientAndRouter(
        <CreatorPlaylistsSection
          {...baseProps}
          uniqueGames={[{ id: 99, name: "Hollow Knight", slug: "hollow-knight" }]}
          gameFilter={99}
          totalCount={3}
        />,
      ),
    );
    expect(screen.getByText(/hollow knight/i)).toBeInTheDocument();
  });
});
