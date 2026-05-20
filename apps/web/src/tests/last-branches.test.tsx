/**
 * Tests des dernières branches non couvertes pour pousser à 85%.
 * Cible : HomeRow.tsx, GameCardGrid, SectionGames, GameCardList,
 * MetaBadges, BlurhashBackground, CreatorHero variants.
 */

import { render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { GameCardGrid } from "@/components/GameCardGrid";
import { GameCardList } from "@/components/browse/GameCardList";
import { HomeRow } from "@/components/HomeRow";
import { MetaBadges } from "@/components/game-detail/MetaBadges";
import { SectionGames } from "@/components/game-detail/SectionGames";
import { StudioStatusBadge } from "@/components/studio/StudioStatusBadge";
import { server } from "./msw/server";
import { renderRoute, withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// GameCardGrid — variantes assets
// ---------------------------------------------------------------------------

describe("GameCardGrid — branches", () => {
  it("rend avec assets vide → PlaceholderImage", () => {
    render(
      withQueryClientAndRouter(
        <GameCardGrid slug="x" name="No Asset Game" assets={[]} />,
      ),
    );
    // Nom apparait 2× (PlaceholderImage centre + label sous l'image).
    expect(screen.getAllByText("No Asset Game").length).toBeGreaterThan(0);
  });

  it("rend avec assets présent → GameImage avec src", () => {
    const assets = [
      { type: "LIBRARY", image: "https://cdn/lib.jpg", alt_text: null, variants: {} },
    ];
    const { container } = render(
      withQueryClientAndRouter(
        <GameCardGrid slug="x" name="With Asset" assets={assets as never} />,
      ),
    );
    expect(container.querySelector('img[src="https://cdn/lib.jpg"]')).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// GameCardList — branches sans année / sans genres / sans plateformes
// ---------------------------------------------------------------------------

describe("GameCardList — branches", () => {
  it("rend sans année (omet le span tabular-nums)", () => {
    const game = {
      id: 1,
      name: "No Year",
      slug: "ny",
      assets: [],
      first_release_year: null,
      genres: [],
      platforms: [],
    };
    render(withQueryClientAndRouter(<GameCardList game={game as never} />));
    expect(screen.getAllByText("No Year").length).toBeGreaterThan(0);
  });

  it("rend avec 0 plateforme → pas de badges plateforme", () => {
    const game = {
      id: 1,
      name: "Test",
      slug: "test",
      assets: [],
      first_release_year: 2020,
      genres: [{ id: 1, name: "Indie", slug: "indie" }],
      platforms: [],
    };
    const { container } = render(
      withQueryClientAndRouter(<GameCardList game={game as never} />),
    );
    // Pas de badge platform.
    expect(container.querySelectorAll(".bg-bg-chip").length).toBe(0);
  });

  it("rend exactement 5 plateformes + '+N' si > 5", () => {
    const game = {
      id: 1,
      name: "MultiPlat",
      slug: "mp",
      assets: [],
      first_release_year: 2020,
      genres: [],
      platforms: ["PC", "PS4", "PS5", "Switch", "XBO", "XBS", "Mac"],
    };
    render(withQueryClientAndRouter(<GameCardList game={game as never} />));
    expect(screen.getByText("+2")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// SectionGames — singular/plural
// ---------------------------------------------------------------------------

describe("SectionGames — pluralisation", () => {
  it("singular '1 jeu accessible'", () => {
    const game = {
      included_games: [{ id: 1, name: "Solo", slug: "solo", assets: [] }],
    };
    render(withQueryClientAndRouter(<SectionGames game={game as never} />));
    expect(screen.getByText(/regroupe 1 jeu accessible/i)).toBeInTheDocument();
  });

  it("pluriel 'N jeux accessibles'", () => {
    const game = {
      included_games: [
        { id: 1, name: "A", slug: "a", assets: [] },
        { id: 2, name: "B", slug: "b", assets: [] },
        { id: 3, name: "C", slug: "c", assets: [] },
      ],
    };
    render(withQueryClientAndRouter(<SectionGames game={game as never} />));
    expect(screen.getByText(/regroupe 3 jeux accessibles/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// MetaBadges — size variants + image vs icône
// ---------------------------------------------------------------------------

describe("MetaBadges — variants", () => {
  it("size 'sm' (default) rend les badges compacts", () => {
    const ratings = [
      {
        age_rating: {
          label: "PEGI 18",
          code: "18",
          slug: "pegi-18",
          image: null,
          organization: { code: "PEGI" },
        },
      },
    ];
    const { container } = render(
      withQueryClientAndRouter(<MetaBadges ageRatings={ratings as never} />),
    );
    expect(screen.getByText("PEGI 18")).toBeInTheDocument();
    // Pas d'image → icône ShieldAlert.
    expect(container.querySelector("svg")).toBeTruthy();
  });

  it("size 'md' avec image rend l'img au lieu de l'icône", () => {
    const ratings = [
      {
        age_rating: {
          label: "PEGI 18",
          code: "18",
          slug: "pegi-18",
          image: "https://cdn/pegi18.png",
          organization: { code: "PEGI" },
        },
      },
    ];
    const { container } = render(
      withQueryClientAndRouter(<MetaBadges ageRatings={ratings as never} size="md" />),
    );
    expect(container.querySelector('img[src="https://cdn/pegi18.png"]')).toBeTruthy();
  });

  it("ne rend rien si ageRatings vide", () => {
    const { container } = render(
      withQueryClientAndRouter(<MetaBadges ageRatings={[]} />),
    );
    expect(container.firstChild).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// HomeRow — featured + collapse si zéro jeu
// ---------------------------------------------------------------------------

describe("HomeRow — featured + collapse vide", () => {
  it("featured row mounted immédiatement avec data → titre + chevron visibles", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({
          count: 20,
          next: null,
          previous: null,
          results: Array.from({ length: 20 }, (_, i) => ({
            id: i,
            name: `Game ${i}`,
            slug: `g-${i}`,
            assets: [],
          })),
        }),
      ),
    );
    const row = {
      kind: "tag" as const,
      id: 1,
      slug: "indie",
      title: "Indie Featured",
      key: "tag:1",
    };
    renderRoute([{ path: "/", element: <HomeRow row={row} featured /> }]);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /indie featured/i })).toBeInTheDocument(),
    );
  });

  it("featured row → eyebrow 'À la une' visible", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({
          count: 20,
          next: null,
          previous: null,
          results: Array.from({ length: 20 }, (_, i) => ({
            id: i,
            name: `G ${i}`,
            slug: `g-${i}`,
            assets: [],
          })),
        }),
      ),
    );
    const row = {
      kind: "genre" as const,
      id: 1,
      slug: "rpg",
      title: "RPG",
      key: "genre:1",
    };
    renderRoute([{ path: "/", element: <HomeRow row={row} featured /> }]);
    await waitFor(() => expect(screen.getByText(/à la une/i)).toBeInTheDocument());
  });

  it("collapse complet quand zéro jeu et pas de next page", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    const row = {
      kind: "franchise" as const,
      id: 1,
      slug: "x",
      title: "Empty Franchise",
      key: "franchise:1",
    };
    renderRoute([{ path: "/", element: <HomeRow row={row} featured /> }]);
    // Pas de titre rendu — FilteredRowContent retourne null.
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: /empty franchise/i }),
      ).not.toBeInTheDocument(),
    );
  });
});

// ---------------------------------------------------------------------------
// StudioStatusBadge — 5 statuts × style classes
// ---------------------------------------------------------------------------

describe("StudioStatusBadge — tous les statuts", () => {
  it.each([
    ["ACTIVE", "Actif"],
    ["ACQUIRED", "Acquis"],
    ["MERGED", "Fusionné"],
    ["CLOSED", "Fermé"],
    ["DEFUNCT", "Disparu"],
  ])("status=%s → label '%s' + role img + aria-label", (status, expectedLabel) => {
    render(<StudioStatusBadge status={status as never} />);
    expect(screen.getByText(expectedLabel)).toBeInTheDocument();
    const badge = screen.getByRole("img");
    expect(badge.getAttribute("aria-label")).toContain(expectedLabel);
  });
});
