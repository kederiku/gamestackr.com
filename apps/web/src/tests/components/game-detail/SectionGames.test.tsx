/**
 * Tests SectionGames — pluralisation (1 jeu / N jeux) + branches collections.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SectionGames } from "@/components/game-detail/SectionGames";
import { withQueryClientAndRouter } from "../../utils";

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
