import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TabAbout } from "@/components/game-detail/TabAbout";
import { TabPlaylists } from "@/components/game-detail/TabPlaylists";
import { TabVersions } from "@/components/game-detail/TabVersions";
import { withQueryClientAndRouter } from "./utils";

// biome-ignore lint/suspicious/noExplicitAny: helpers de fixture — on construit
// la forme minimale exigée par chaque composant, le typage strict serait du
// bruit ici (les composants ne lisent que quelques champs).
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

// ---------------------------------------------------------------------------
// TabAbout
// ---------------------------------------------------------------------------

describe("TabAbout", () => {
  it("affiche les sections Genres, Franchise, Tags si non vides", () => {
    const game = buildGame({
      genres: [{ id: 1, name: "RPG", slug: "rpg" }],
      franchises: [{ id: 2, name: "The Witcher", slug: "the-witcher" }],
      tags: [{ id: 3, name: "Histoire", slug: "histoire" }],
    });
    render(withQueryClientAndRouter(<TabAbout game={game} />));
    expect(screen.getByText("Genres")).toBeInTheDocument();
    expect(screen.getByText("RPG")).toBeInTheDocument();
    expect(screen.getByText("The Witcher")).toBeInTheDocument();
    expect(screen.getByText("Histoire")).toBeInTheDocument();
  });

  it("replie les tags au-delà de 6 et déplie via '+N autres'", async () => {
    const user = userEvent.setup();
    const tags = Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      name: `Tag ${i + 1}`,
      slug: `tag-${i + 1}`,
    }));
    render(withQueryClientAndRouter(<TabAbout game={buildGame({ tags })} />));

    // 6 visibles initialement
    expect(screen.getByText("Tag 1")).toBeInTheDocument();
    expect(screen.getByText("Tag 6")).toBeInTheDocument();
    expect(screen.queryByText("Tag 7")).not.toBeInTheDocument();
    // Bouton "+4 autres"
    const expandBtn = screen.getByRole("button", { name: /\+4 autres/ });
    await user.click(expandBtn);
    expect(screen.getByText("Tag 7")).toBeInTheDocument();
    expect(screen.getByText("Tag 10")).toBeInTheDocument();
  });

  it("affiche 'Développé par X · Édité par Y' quand companies fourni", () => {
    const game = buildGame({
      companies: [
        { role: "DEVELOPER", company: { id: 1, name: "FromSoftware", slug: "fromsoft" } },
        { role: "PUBLISHER", company: { id: 2, name: "Bandai Namco", slug: "bandai" } },
      ],
    });
    render(withQueryClientAndRouter(<TabAbout game={game} />));
    expect(screen.getByText("Studio & éditeur")).toBeInTheDocument();
    // Studios + publishers sont des <Link> (pas des button) — on vérifie qu'ils
    // pointent bien vers /browse?studio={id} (param URL exposé par
    // useBrowseFilters côté browse, qui mappe ensuite sur companies API).
    const fromsoft = screen.getByRole("link", { name: "FromSoftware" });
    expect(fromsoft).toHaveAttribute("href", "/browse?studio=1");
    const bandai = screen.getByRole("link", { name: "Bandai Namco" });
    expect(bandai).toHaveAttribute("href", "/browse?studio=2");
  });

  it("rend la section DLC & extensions quand children fourni", () => {
    const game = buildGame({
      children: [
        { id: 10, slug: "dlc-1", name: "DLC One", category: "DLC" },
        { id: 11, slug: "exp-1", name: "Big Expansion", category: "EXPANSION" },
      ],
    });
    render(withQueryClientAndRouter(<TabAbout game={game} />));
    expect(screen.getByText("DLC & extensions")).toBeInTheDocument();
    expect(screen.getByText("DLC One")).toBeInTheDocument();
    expect(screen.getByText("Big Expansion")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// TabPlaylists
// ---------------------------------------------------------------------------

describe("TabPlaylists", () => {
  it("affiche un empty state quand aucune playlist (handler MSW retourne []) ", async () => {
    render(withQueryClientAndRouter(<TabPlaylists gameId={1} />));
    await waitFor(() => {
      expect(screen.getByText("Pas encore de playlists")).toBeInTheDocument();
    });
    expect(screen.getByText(/Aucun creator n'a partagé de playlist/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// TabVersions
// ---------------------------------------------------------------------------

describe("TabVersions", () => {
  it("affiche 'Aucune version référencée' quand releases vide", () => {
    render(withQueryClientAndRouter(<TabVersions game={buildGame()} />));
    expect(screen.getByText(/Aucune version référencée/i)).toBeInTheDocument();
  });

  it("groupe les releases par plateforme et affiche l'abréviation", () => {
    const game = buildGame({
      releases: [
        {
          id: 1,
          edition: "",
          release_date: "2020-12-10",
          is_worldwide: true,
          countries: [],
          status: "RELEASED",
          covers: [],
          platform: { id: 1, name: "PlayStation 5", abbreviation: "PS5" },
        },
        {
          id: 2,
          edition: "",
          release_date: "2020-12-10",
          is_worldwide: true,
          countries: [],
          status: "RELEASED",
          covers: [],
          platform: { id: 1, name: "PlayStation 5", abbreviation: "PS5" },
        },
        {
          id: 3,
          edition: "",
          release_date: "2020-12-10",
          is_worldwide: true,
          countries: [],
          status: "RELEASED",
          covers: [],
          platform: { id: 2, name: "PC", abbreviation: "PC" },
        },
      ],
    });
    render(withQueryClientAndRouter(<TabVersions game={game} />));
    // 2 group headers : PS5 et PC
    expect(screen.getAllByText("PS5").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("PlayStation 5")).toBeInTheDocument();
    // "PC" est à la fois l'abréviation et le name de la plateforme PC, donc
    // il apparaît 2x dans le header de groupe.
    expect(screen.getAllByText("PC").length).toBeGreaterThanOrEqual(2);
  });

  it("rend la classification détaillée quand age_ratings fourni", () => {
    const game = buildGame({
      age_ratings: [
        {
          age_rating: { id: 1, organization: "PEGI", code: "18", label: "PEGI 18", image: null },
          descriptors: [
            { id: 1, label: "Violence" },
            { id: 2, label: "Bad Language" },
          ],
        },
      ],
    });
    render(withQueryClientAndRouter(<TabVersions game={game} />));
    expect(screen.getByText("Classification détaillée")).toBeInTheDocument();
    expect(screen.getByText("PEGI 18")).toBeInTheDocument();
    expect(screen.getByText("Violence, Bad Language")).toBeInTheDocument();
  });
});
