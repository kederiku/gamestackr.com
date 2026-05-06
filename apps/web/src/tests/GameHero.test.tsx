import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { GameHero } from "@/components/game-detail/GameHero";
import { withQueryClientAndRouter } from "./utils";

// biome-ignore lint/suspicious/noExplicitAny: helper de fixture
const buildGame = (overrides: Record<string, unknown> = {}): any => ({
  id: 1,
  slug: "test-game",
  name: "Test Game",
  description: undefined,
  category: "MAIN_GAME",
  first_release_year: undefined,
  parent_game: null,
  genres: [],
  franchises: [],
  tags: [],
  companies: [],
  releases: [],
  age_ratings: [],
  assets: [],
  children: [],
  ...overrides,
});

describe("GameHero", () => {
  it("affiche le titre du jeu en h1", () => {
    render(withQueryClientAndRouter(<GameHero game={buildGame({ name: "Cyberpunk 2077" })} />));
    expect(screen.getByRole("heading", { level: 1, name: "Cyberpunk 2077" })).toBeInTheDocument();
  });

  it("affiche année + studio principal sur la ligne meta", () => {
    const game = buildGame({
      first_release_year: 2020,
      companies: [
        { role: "DEVELOPER", company: { id: 1, name: "CD Projekt Red", slug: "cd-projekt-red" } },
        { role: "PUBLISHER", company: { id: 2, name: "CD Projekt", slug: "cd-projekt" } },
      ],
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.getByText("2020")).toBeInTheDocument();
    expect(screen.getByText("CD Projekt Red")).toBeInTheDocument();
    // L'éditeur (publisher) n'est pas affiché dans le hero — seul le studio principal.
    expect(screen.queryByText("CD Projekt", { exact: true })).not.toBeInTheDocument();
  });

  it("affiche le lien retour vers le parent quand category=DLC", () => {
    const game = buildGame({
      category: "DLC",
      parent_game: { id: 99, name: "Elden Ring", slug: "elden-ring" },
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.getByRole("button", { name: /DLC de Elden Ring/i })).toBeInTheDocument();
  });

  it("affiche 'Remake de X' pour category=REMAKE", () => {
    const game = buildGame({
      category: "REMAKE",
      parent_game: { id: 50, name: "Resident Evil 4", slug: "resident-evil-4" },
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    expect(screen.getByRole("button", { name: /Remake de Resident Evil 4/i })).toBeInTheDocument();
  });

  it("rend la description avec un bouton 'Voir plus' qui bascule en 'Voir moins'", async () => {
    const user = userEvent.setup();
    const game = buildGame({
      description: "Open-world futuriste à Night City avec implants cybernétiques.",
    });
    render(withQueryClientAndRouter(<GameHero game={game} />));
    const toggle = screen.getByRole("button", { name: "Voir plus" });
    expect(toggle).toBeInTheDocument();
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Voir moins" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Voir moins" }));
    expect(screen.getByRole("button", { name: "Voir plus" })).toBeInTheDocument();
  });

  it("ne rend pas la description si game.description est null/undefined", () => {
    render(withQueryClientAndRouter(<GameHero game={buildGame({ description: null })} />));
    expect(screen.queryByRole("button", { name: /Voir plus/ })).not.toBeInTheDocument();
  });
});
