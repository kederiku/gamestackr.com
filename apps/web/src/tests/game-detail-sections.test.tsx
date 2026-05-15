import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SectionDetails } from "@/components/game-detail/SectionDetails";
import { SectionPlaylists } from "@/components/game-detail/SectionPlaylists";
import { SectionVersions } from "@/components/game-detail/SectionVersions";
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
// SectionDetails (anciennement TabAbout)
// ---------------------------------------------------------------------------

describe("SectionDetails", () => {
  // Note (vague 2 refonte) : Genres, Franchise, Studio & éditeur, Acronymes
  // et "Aussi disponible dans" ont migré vers <GameMetaSidebar> (sidebar
  // méta sticky desktop / accordion mobile). Leurs tests sont désormais
  // dans game-meta-sidebar.test.tsx.

  it("rend la section Tags quand non vide", () => {
    const game = buildGame({
      tags: [{ id: 3, name: "Histoire", slug: "histoire" }],
    });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    expect(screen.getByText("Tags")).toBeInTheDocument();
    expect(screen.getByText("Histoire")).toBeInTheDocument();
  });

  it("replie les tags au-delà de 10 et déplie via '+N autres'", async () => {
    const user = userEvent.setup();
    const tags = Array.from({ length: 12 }, (_, i) => ({
      id: i + 1,
      name: `Tag ${i + 1}`,
      slug: `tag-${i + 1}`,
    }));
    render(withQueryClientAndRouter(<SectionDetails game={buildGame({ tags })} />));

    // 10 visibles initialement
    expect(screen.getByText("Tag 1")).toBeInTheDocument();
    expect(screen.getByText("Tag 10")).toBeInTheDocument();
    expect(screen.queryByText("Tag 11")).not.toBeInTheDocument();
    // Bouton "+2 autres"
    const expandBtn = screen.getByRole("button", { name: /\+2 autres/ });
    await user.click(expandBtn);
    expect(screen.getByText("Tag 11")).toBeInTheDocument();
    expect(screen.getByText("Tag 12")).toBeInTheDocument();
  });

  it("rend la classification détaillée (descriptors) quand age_ratings fourni avec descriptors", () => {
    // Déplacée depuis SectionVersions : la classification détaillée est une
    // donnée éditoriale du jeu, pas une donnée de release.
    const game = buildGame({
      age_ratings: [
        {
          age_rating: {
            id: 1,
            organization: { code: "PEGI", name: "PEGI" },
            code: "18",
            label: "PEGI 18",
            image: null,
            slug: "pegi-18",
          },
          descriptors: [
            { id: 1, label: "Violence" },
            { id: 2, label: "Bad Language" },
          ],
        },
      ],
    });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    expect(screen.getByText("Classification détaillée")).toBeInTheDocument();
    expect(screen.getByText("PEGI 18")).toBeInTheDocument();
    expect(screen.getByText("Violence, Bad Language")).toBeInTheDocument();
  });

  // Note : "Classification détaillée" était auparavant dans SectionVersions —
  // déplacée ici car c'est une donnée éditoriale du jeu, pas d'une release.

  it("rend la section DLC & extensions quand children fourni", () => {
    const game = buildGame({
      children: [
        { id: 10, slug: "dlc-1", name: "DLC One", category: "DLC", assets: [] },
        { id: 11, slug: "exp-1", name: "Big Expansion", category: "EXPANSION", assets: [] },
      ],
    });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    expect(screen.getByText("DLC & extensions")).toBeInTheDocument();
    // On cible le `<Link>` plutôt que le texte brut : avec le nouveau visuel
    // "card éditoriale", le nom du DLC apparaît à la fois dans le placeholder
    // cover (fallback de GameImage quand assets vide) ET dans le `<p>` à
    // droite — donc 2 fois dans le DOM. Le link a un href stable.
    expect(screen.getByRole("link", { name: /DLC One/ })).toHaveAttribute(
      "href",
      "/games/dlc-1",
    );
    expect(screen.getByRole("link", { name: /Big Expansion/ })).toHaveAttribute(
      "href",
      "/games/exp-1",
    );
    // Catégories traduites en français (vs raw enum value).
    expect(screen.getByText("Extension")).toBeInTheDocument();
  });

  // ---------------- Section "Aussi connu sous" ----------------

  it("rend les sous-sections 'Dans d'autres langues' et 'Anciennement' (acronymes en sidebar)", () => {
    const game = buildGame({
      name: "Baldur's Gate 3",
      alternative_names: [
        // Les ALIAS sont rendus dans GameMetaSidebar — ils n'apparaissent
        // plus ici. La section reste si LOCALIZED ou HISTORICAL existe.
        { name: "BG3", kind: "ALIAS", language: "", comment: "Acronyme communautaire" },
        { name: "Baldur's Gate III", kind: "LOCALIZED", language: "fr", comment: "" },
        {
          name: "Baldur's Gate III: Beta",
          kind: "HISTORICAL",
          language: "",
          comment: "Nom du build pré-release",
        },
      ],
    });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    expect(screen.getByText("Aussi connu sous")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dans d'autres langues" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Anciennement" })).toBeInTheDocument();
    // Les acronymes ne sont plus rendus ici (la sous-section "Acronymes" est
    // supprimée — ils vivent dans la sidebar).
    expect(screen.queryByRole("heading", { name: "Acronymes" })).not.toBeInTheDocument();
    expect(screen.queryByText("BG3")).not.toBeInTheDocument();
  });

  it("rend les LOCALIZATIONS avec guillemets typographiques + meta lowercase", () => {
    const game = buildGame({
      alternative_names: [
        {
          name: "Wiedźmin 3: Dziki Gon",
          kind: "ORIGINAL",
          language: "pl",
          comment: "Titre polonais original",
        },
      ],
    });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    // Le titre étranger est encadré de guillemets « »
    expect(screen.getByText("« Wiedźmin 3: Dziki Gon »")).toBeInTheDocument();
    // Le kind + langue est rendu en lowercase (style discret « nom original · pl »)
    expect(screen.getByText(/nom original.*pl/i)).toBeInTheDocument();
    // Le commentaire est visible (vs tooltip pour les ALIAS)
    expect(screen.getByText(/Titre polonais original/i)).toBeInTheDocument();
  });

  it("rend les HISTORICAL avec guillemets + comment inline", () => {
    const game = buildGame({
      alternative_names: [
        {
          name: "Counter-Strike: Global Offensive",
          kind: "HISTORICAL",
          language: "",
          comment: "Nom de l'app jusqu'au 27 septembre 2023",
        },
      ],
    });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    expect(screen.getByText("« Counter-Strike: Global Offensive »")).toBeInTheDocument();
    expect(screen.getByText(/Nom de l'app jusqu'au 27 septembre 2023/i)).toBeInTheDocument();
  });

  it("ne rend PAS la section 'Aussi connu sous' quand seuls des ALIAS existent (acronymes en sidebar)", () => {
    const game = buildGame({
      alternative_names: [{ name: "BG3", kind: "ALIAS", language: "", comment: "" }],
    });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    // Les aliases ne déclenchent plus l'apparition de la section ici : ils
    // ont migré dans GameMetaSidebar. La section "Aussi connu sous"
    // n'apparaît que pour LOCALIZED / HISTORICAL / OTHER.
    expect(screen.queryByText("Aussi connu sous")).not.toBeInTheDocument();
  });

  it("ne rend PAS la section 'Aussi connu sous' quand aucun alias", () => {
    const game = buildGame({ alternative_names: [] });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    expect(screen.queryByText("Aussi connu sous")).not.toBeInTheDocument();
  });

  it("ne rend PAS la section 'Aussi connu sous' quand alternative_names est absent (legacy API)", () => {
    // Régression : avant l'ajout du champ sur le serializer, alternative_names
    // pouvait être absent. Le composant ne doit pas crasher ni afficher la section.
    const game = buildGame({});
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    expect(screen.queryByText("Aussi connu sous")).not.toBeInTheDocument();
  });

  it("affiche correctement un alias japonais (kanji) entre guillemets", () => {
    const game = buildGame({
      alternative_names: [
        {
          name: "ゼルダの伝説 ティアーズ オブ ザ キングダム",
          kind: "ORIGINAL",
          language: "ja",
          comment: "Titre japonais original",
        },
      ],
    });
    render(withQueryClientAndRouter(<SectionDetails game={game} />));
    expect(
      screen.getByText("« ゼルダの伝説 ティアーズ オブ ザ キングダム »"),
    ).toBeInTheDocument();
    expect(screen.getByText(/nom original.*ja/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// SectionPlaylists (anciennement TabPlaylists)
// ---------------------------------------------------------------------------

describe("SectionPlaylists", () => {
  it("affiche un empty state quand aucun Let's Play (handler MSW retourne [])", async () => {
    render(withQueryClientAndRouter(<SectionPlaylists gameId={1} />));
    await waitFor(() => {
      expect(screen.getByText("Pas encore de Let's Play")).toBeInTheDocument();
    });
    expect(screen.getByText(/Aucun creator n'a partagé de Let's Play/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// SectionVersions (anciennement TabVersions)
// ---------------------------------------------------------------------------

describe("SectionVersions", () => {
  it("affiche 'Aucune version référencée' quand releases vide", () => {
    render(withQueryClientAndRouter(<SectionVersions game={buildGame()} />));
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
    render(withQueryClientAndRouter(<SectionVersions game={game} />));
    // 2 group headers : PS5 et PC
    expect(screen.getAllByText("PS5").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("PlayStation 5")).toBeInTheDocument();
    // "PC" est à la fois l'abréviation et le name de la plateforme PC, donc
    // il apparaît 2x dans le header de groupe.
    expect(screen.getAllByText("PC").length).toBeGreaterThanOrEqual(2);
  });

  // Note (vague 2) : "Classification détaillée" est désormais rendue par
  // SectionDetails (cf. test dans le describe SectionDetails ci-dessus) —
  // c'est de la méta éditoriale, pas une donnée de release.
});
