import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudiosIndexTopCard } from "@/components/studio/StudiosIndexTopCard";
import { withQueryClientAndRouter } from "../../utils";

describe("StudiosIndexTopCard — variants", () => {
  it("affiche directement le nom et le compte quand le logo est absent", () => {
    const studio = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      games_count: 5,
    };
    render(withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />));
    expect(screen.queryByText("T")).not.toBeInTheDocument();
    expect(screen.getByText("Team Cherry")).toBeInTheDocument();
    // Stat games_count split en 2 spans (chiffre `font-display` + label
    // mono uppercase). Les tests matchent les 2 nœuds séparément.
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("jeux")).toBeInTheDocument();
  });

  it("garde le logo disponible et omet un logo introuvable", () => {
    const studio = {
      id: 1,
      name: "Naughty Dog",
      slug: "naughty-dog",
      logo_url: "https://example.com/nd.png",
      games_count: 12,
    };
    render(withQueryClientAndRouter(<StudiosIndexTopCard studio={studio as never} />));
    const img = screen.getByAltText("");
    expect(img).toHaveAttribute("src", "https://example.com/nd.png");
    fireEvent.error(img);
    expect(screen.queryByAltText("")).not.toBeInTheDocument();
    expect(screen.queryByText("N")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Naughty Dog/ })).toBeVisible();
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
