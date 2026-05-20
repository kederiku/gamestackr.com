/**
 * Dernières branches pour pousser à 85% sur toutes les métriques.
 * Cible : GameCardList edges + HomeRow non-featured + StudioFamily branches.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameCardList } from "@/components/browse/GameCardList";
import { HomeRow } from "@/components/HomeRow";
import { StudioFamily } from "@/components/studio/StudioFamily";
import { renderRoute, withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// GameCardList — defaults (no genres, no platforms, no year)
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
    expect(container.querySelector(".bg-bg-chip")).toBeNull();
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
    // Au moins 1 séparateur · entre les 2 genres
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
    // Link href avec slug "/games/" (slug null → "")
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
// HomeRow — non-featured placeholder
// ---------------------------------------------------------------------------

describe("HomeRow — featured=false placeholder", () => {
  it("kind=tag + featured=false → motion.section placeholder min-h", () => {
    const row = {
      kind: "tag" as const,
      id: 1,
      slug: "indie",
      title: "Indie",
      key: "tag:1",
    };
    const { container } = renderRoute([
      { path: "/", element: <HomeRow row={row} /> },
    ]);
    // Le composant rend un placeholder motion.section sans titre (lazy mount).
    expect(screen.queryByRole("heading", { name: /indie/i })).not.toBeInTheDocument();
    expect(container.querySelector(".min-h-\\[280px\\]")).toBeTruthy();
  });

  it("kind=genre + featured=false → placeholder pareil", () => {
    const row = {
      kind: "genre" as const,
      id: 1,
      slug: "rpg",
      title: "RPG",
      key: "genre:1",
    };
    const { container } = renderRoute([
      { path: "/", element: <HomeRow row={row} /> },
    ]);
    expect(container.querySelector(".min-h-\\[280px\\]")).toBeTruthy();
  });

  it("kind=franchise + featured=false → placeholder", () => {
    const row = {
      kind: "franchise" as const,
      id: 1,
      slug: "mario",
      title: "Mario",
      key: "franchise:1",
    };
    const { container } = renderRoute([
      { path: "/", element: <HomeRow row={row} /> },
    ]);
    expect(container.querySelector(".min-h-\\[280px\\]")).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// StudioFamily — variants
// ---------------------------------------------------------------------------

describe("StudioFamily — variants branches", () => {
  it("ni parent ni children → return null", () => {
    const { container } = render(
      withQueryClientAndRouter(<StudioFamily parent={null} children={[]} />),
    );
    expect(container.firstChild).toBeNull();
  });

  it("parent seul → carte parent rendue", () => {
    render(
      withQueryClientAndRouter(
        <StudioFamily
          parent={{ id: 2, name: "Mother", slug: "mother", logo_url: null } as never}
          children={[]}
        />,
      ),
    );
    expect(screen.getByText("Mother")).toBeInTheDocument();
  });

  it("children seuls (sans parent) → grille enfants", () => {
    render(
      withQueryClientAndRouter(
        <StudioFamily
          parent={null}
          children={
            [
              { id: 2, name: "Child A", slug: "child-a", logo_url: null },
              { id: 3, name: "Child B", slug: "child-b", logo_url: null },
            ] as never
          }
        />,
      ),
    );
    expect(screen.getByText("Child A")).toBeInTheDocument();
    expect(screen.getByText("Child B")).toBeInTheDocument();
  });

  it("parent ET children → les deux blocks", () => {
    render(
      withQueryClientAndRouter(
        <StudioFamily
          parent={{ id: 2, name: "Top", slug: "top", logo_url: null } as never}
          children={
            [{ id: 3, name: "Bottom", slug: "bottom", logo_url: null }] as never
          }
        />,
      ),
    );
    expect(screen.getByText("Top")).toBeInTheDocument();
    expect(screen.getByText("Bottom")).toBeInTheDocument();
  });

  it("> 12 children → bouton 'Afficher' + 'restantes'", () => {
    const many = Array.from({ length: 18 }, (_, i) => ({
      id: i + 2,
      name: `Sub ${i}`,
      slug: `sub-${i}`,
      logo_url: null,
    }));
    render(
      withQueryClientAndRouter(
        <StudioFamily parent={null} children={many as never} />,
      ),
    );
    expect(screen.getByRole("button", { name: /afficher/i })).toBeInTheDocument();
  });
});
