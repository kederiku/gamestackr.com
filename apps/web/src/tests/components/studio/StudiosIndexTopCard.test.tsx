/**
 * Tests StudiosIndexTopCard — variants (logo, fallback initiale, pluralisation).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { withQueryClientAndRouter } from "../../utils";

describe("StudiosIndexTopCard — variants", () => {
  it("rend l'initiale fallback quand pas de logo", () => {
    const studio = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      games_count: 5,
    };
    render(withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />));
    expect(screen.getByText("T")).toBeInTheDocument();
    expect(screen.getByText("Team Cherry")).toBeInTheDocument();
    // Stat games_count split en 2 spans (chiffre `font-display` + label
    // mono uppercase). Les tests matchent les 2 nœuds séparément.
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("jeux")).toBeInTheDocument();
  });

  it("rend l'image du logo quand logo_url présent", () => {
    const studio = {
      id: 1,
      name: "Naughty Dog",
      slug: "naughty-dog",
      logo_url: "https://example.com/nd.png",
      games_count: 12,
    };
    const { container } = render(
      withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />),
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://example.com/nd.png");
  });

  it("singular 'jeu' quand games_count=1", () => {
    const studio = {
      id: 1,
      name: "Solo Studio",
      slug: "solo",
      logo_url: null,
      games_count: 1,
    };
    render(withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />));
    expect(screen.getByText("1")).toBeInTheDocument();
    // Singulier : "jeu" sans s.
    expect(screen.getByText("jeu")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// StudiosIndexTopCard — base (from quick-coverage)
// ---------------------------------------------------------------------------

describe("StudiosIndexTopCard", () => {
  it("rend le studio avec count jeux et fallback initiale si pas de logo", () => {
    const studio = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      games_count: 5,
    };
    render(withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />));
    expect(screen.getByText("Team Cherry")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("jeux")).toBeInTheDocument();
    // Initiale "T" en fallback
    expect(screen.getByText("T")).toBeInTheDocument();
  });
});
