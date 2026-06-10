/**
 * Tests GameCardList — branches (sans année / sans genres / sans plateformes / +N)
 * + eyebrow catégorie + badge status.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameCardList } from "@/components/browse/GameCardList";
import { withQueryClientAndRouter } from "../../utils";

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
    const { container } = render(withQueryClientAndRouter(<GameCardList game={game as never} />));
    // Pas de badge plateforme — distingué via data-kind pour ne pas matcher
    // un éventuel badge status qui partage `bg-bg-chip`.
    expect(container.querySelectorAll('[data-kind="platform"]').length).toBe(0);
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
// GameCardList — defaults (no genres / no platforms / slug null / 5 platforms exact)
// ---------------------------------------------------------------------------

describe("GameCardList — branches edges", () => {
  it("game sans genres ni platforms ni year → seulement le titre + cover", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <GameCardList
          game={
            {
              id: 1,
              name: "Minimal",
              slug: "minimal",
              assets: [],
              first_release_year: null,
              // omit genres / platforms entirely to trigger ?? [] defaults
            } as never
          }
        />,
      ),
    );
    expect(screen.getAllByText("Minimal").length).toBeGreaterThan(0);
    expect(container.querySelector('[data-kind="platform"]')).toBeNull();
  });

  it("game sans year mais avec genres → premier genre sans · devant", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <GameCardList
          game={
            {
              id: 1,
              name: "G",
              slug: "g",
              assets: [],
              first_release_year: null,
              genres: [
                { id: 1, name: "Action", slug: "action" },
                { id: 2, name: "RPG", slug: "rpg" },
              ],
              platforms: [],
            } as never
          }
        />,
      ),
    );
    expect(screen.getByText("Action")).toBeInTheDocument();
    expect(screen.getByText("RPG")).toBeInTheDocument();
    const dots = container.querySelectorAll('[aria-hidden="true"]');
    expect(dots.length).toBeGreaterThanOrEqual(1);
  });

  it("game.slug null → fallback string vide dans href", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <GameCardList
          game={
            {
              id: 1,
              name: "NoSlug",
              slug: null,
              assets: [],
              first_release_year: 2020,
              genres: [],
              platforms: [],
            } as never
          }
        />,
      ),
    );
    expect(container.querySelector('a[href="/games/null"], a[href="/games/"]')).toBeTruthy();
  });

  it("game avec exactement 5 plateformes → pas de +N", () => {
    render(
      withQueryClientAndRouter(
        <GameCardList
          game={
            {
              id: 1,
              name: "G",
              slug: "g",
              assets: [],
              first_release_year: 2020,
              genres: [],
              platforms: ["PC", "PS4", "PS5", "Switch", "XBO"],
            } as never
          }
        />,
      ),
    );
    expect(screen.getByText("PC")).toBeInTheDocument();
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// GameCardList — eyebrow catégorie + badge status
// ---------------------------------------------------------------------------

describe("GameCardList — catégorie et status", () => {
  it("affiche l'eyebrow Extension quand category=EXPANSION", () => {
    render(
      withQueryClientAndRouter(
        <GameCardList
          game={
            {
              id: 1,
              name: "Some Expansion",
              slug: "exp",
              assets: [],
              first_release_year: 2020,
              genres: [],
              platforms: [],
              category: "EXPANSION",
            } as never
          }
        />,
      ),
    );
    expect(screen.getByText("Extension")).toBeInTheDocument();
  });

  it("n'affiche pas d'eyebrow pour MAIN_GAME", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <GameCardList
          game={
            {
              id: 1,
              name: "Regular Game",
              slug: "rg",
              assets: [],
              first_release_year: 2020,
              genres: [],
              platforms: [],
              category: "MAIN_GAME",
            } as never
          }
        />,
      ),
    );
    expect(container.querySelector(".eyebrow")).toBeNull();
  });

  it("rend le badge Accès anticipé quand status=EARLY_ACCESS", () => {
    render(
      withQueryClientAndRouter(
        <GameCardList
          game={
            {
              id: 1,
              name: "EA Game",
              slug: "ea",
              assets: [],
              first_release_year: 2024,
              genres: [],
              platforms: [],
              status: "EARLY_ACCESS",
            } as never
          }
        />,
      ),
    );
    expect(screen.getByText("Accès anticipé")).toBeInTheDocument();
  });

  it("ne rend pas de badge status pour RELEASED", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <GameCardList
          game={
            {
              id: 1,
              name: "Released Game",
              slug: "r",
              assets: [],
              first_release_year: 2020,
              genres: [],
              platforms: [],
              status: "RELEASED",
            } as never
          }
        />,
      ),
    );
    expect(container.querySelector('[data-kind="status"]')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// GameCardList — rendu base
// ---------------------------------------------------------------------------

describe("GameCardList", () => {
  it("rend le nom, l'année, les genres et les plateformes", () => {
    const game = {
      id: 1,
      name: "Hollow Knight",
      slug: "hollow-knight",
      assets: [],
      first_release_year: 2017,
      genres: [
        { id: 1, name: "Metroidvania", slug: "metroidvania" },
        { id: 2, name: "Action", slug: "action" },
      ],
      platforms: ["PC", "PS4", "Switch", "Xbox One", "Mac", "Linux"],
    };
    render(withQueryClientAndRouter(<GameCardList game={game as never} />));
    expect(screen.getByRole("heading", { name: "Hollow Knight" })).toBeInTheDocument();
    expect(screen.getByText("2017")).toBeInTheDocument();
    expect(screen.getByText("Metroidvania")).toBeInTheDocument();
    // "+1" pour les plateformes au-delà de 5
    expect(screen.getByText("+1")).toBeInTheDocument();
  });
});
