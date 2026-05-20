import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameMetaSidebar } from "@/components/game-detail/GameMetaSidebar";
import { withQueryClientAndRouter } from "../../utils";

// biome-ignore lint/suspicious/noExplicitAny: helper fixture — on construit la
// forme minimale lue par la sidebar, le typage strict serait du bruit.
const buildGame = (overrides: Record<string, unknown> = {}): any => ({
  id: 1,
  slug: "test-game",
  name: "Test Game",
  description: "desc",
  category: "MAIN_GAME",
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

describe("GameMetaSidebar", () => {
  it("rend null quand le jeu n'a aucune méta connue", () => {
    const { container } = render(
      withQueryClientAndRouter(<GameMetaSidebar game={buildGame()} />),
    );
    expect(container.firstChild).toBeNull();
  });

  it("rend l'année de première sortie", () => {
    const game = buildGame({ first_release_year: 1999 });
    render(withQueryClientAndRouter(<GameMetaSidebar game={game} />));
    expect(screen.getByText("Première sortie")).toBeInTheDocument();
    expect(screen.getByText("1999")).toBeInTheDocument();
  });

  it("rend les studios développeurs en liens vers /studios/<slug>", () => {
    const game = buildGame({
      companies: [
        { role: "DEVELOPER", company: { id: 1, name: "FromSoftware", slug: "fromsoft" } },
        { role: "PUBLISHER", company: { id: 2, name: "Bandai Namco", slug: "bandai" } },
      ],
    });
    render(withQueryClientAndRouter(<GameMetaSidebar game={game} />));
    expect(screen.getByText("Studio")).toBeInTheDocument();
    expect(screen.getByText("Éditeur")).toBeInTheDocument();
    const fromsoft = screen.getByRole("link", { name: "FromSoftware" });
    expect(fromsoft).toHaveAttribute("href", "/studios/fromsoft");
    const bandai = screen.getByRole("link", { name: "Bandai Namco" });
    expect(bandai).toHaveAttribute("href", "/studios/bandai");
  });

  it("dédoublonne les plateformes par id depuis releases", () => {
    const game = buildGame({
      releases: [
        {
          id: 1,
          platform: { id: 1, name: "PlayStation 5", abbreviation: "PS5", slug: "ps5" },
        },
        {
          id: 2,
          // Doublon volontaire : même plateforme, autre édition.
          platform: { id: 1, name: "PlayStation 5", abbreviation: "PS5", slug: "ps5" },
        },
        {
          id: 3,
          platform: { id: 2, name: "PC", abbreviation: "PC", slug: "pc" },
        },
      ],
    });
    render(withQueryClientAndRouter(<GameMetaSidebar game={game} />));
    // Une seule pill PS5 (dédup) + une pill PC = 2 plateformes
    const ps5 = screen.getAllByRole("link", { name: /^PS5$/ });
    expect(ps5).toHaveLength(1);
    expect(ps5[0]).toHaveAttribute("href", "/platforms/ps5");
  });

  it("rend les genres en chips compactes pointant vers /genres/<slug>", () => {
    const game = buildGame({
      genres: [
        { id: 1, name: "RPG", slug: "rpg" },
        { id: 2, name: "Action", slug: "action" },
      ],
    });
    render(withQueryClientAndRouter(<GameMetaSidebar game={game} />));
    expect(screen.getByText("Genres")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "RPG" })).toHaveAttribute("href", "/genres/rpg");
    expect(screen.getByRole("link", { name: "Action" })).toHaveAttribute("href", "/genres/action");
  });

  it("rend la franchise principale en lien /franchises/<slug>", () => {
    const game = buildGame({
      franchises: [{ id: 1, name: "The Witcher", slug: "the-witcher" }],
    });
    render(withQueryClientAndRouter(<GameMetaSidebar game={game} />));
    expect(screen.getByText("Franchise")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "The Witcher" })).toHaveAttribute(
      "href",
      "/franchises/the-witcher",
    );
  });

  it("rend les acronymes (aliases) en pills monospace", () => {
    const game = buildGame({
      alternative_names: [
        { name: "BG3", kind: "ALIAS", language: "", comment: "Acronyme communautaire" },
        { name: "RDR2", kind: "ALIAS", language: "", comment: "" },
      ],
    });
    render(withQueryClientAndRouter(<GameMetaSidebar game={game} />));
    expect(screen.getByText("Acronymes")).toBeInTheDocument();
    const bg3 = screen.getByText("BG3");
    expect(bg3).toBeInTheDocument();
    expect(screen.getByText("RDR2")).toBeInTheDocument();
    // Le commentaire est passé en `title` (tooltip natif).
    expect(bg3).toHaveAttribute("title", "Acronyme communautaire");
  });

  it("ne rend PAS la section Acronymes quand seules des variantes non-alias existent", () => {
    const game = buildGame({
      alternative_names: [
        { name: "Wiedźmin", kind: "LOCALIZED", language: "pl", comment: "" },
      ],
    });
    render(withQueryClientAndRouter(<GameMetaSidebar game={game} />));
    expect(screen.queryByText("Acronymes")).not.toBeInTheDocument();
  });

  it("rend 'Aussi disponible dans' avec liens vers /games/<slug>", () => {
    const game = buildGame({
      part_of_collections: [
        { id: 10, slug: "compilation-jrpg", name: "Compilation JRPG" },
      ],
    });
    render(withQueryClientAndRouter(<GameMetaSidebar game={game} />));
    expect(screen.getByText("Aussi disponible dans")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Compilation JRPG" });
    expect(link).toHaveAttribute("href", "/games/compilation-jrpg");
  });
});
