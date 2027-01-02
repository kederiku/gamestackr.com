import type { components } from "@gamestackr/api-types";
import { render, screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { HeroContent } from "@/components/home/hero/HeroContent";
import { server } from "../../../msw/server";
import { withQueryClientAndRouter } from "../../../utils";

type GameList = components["schemas"]["Game"];
type Franchise = components["schemas"]["Franchise"];

/** Jeu minimal — on override uniquement ce dont le test a besoin. */
function makeGame(overrides: Partial<GameList> = {}): GameList {
  return {
    id: 1,
    name: "Test Game",
    slug: "test-game",
    genres: [],
    assets: [],
    platforms: [],
    primary_age_rating: null,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    ...overrides,
  } as unknown as GameList;
}

function makeFranchise(overrides: Partial<Franchise> = {}): Franchise {
  return {
    id: 10,
    name: "Test Franchise",
    slug: "test-franchise",
    games_count: 3,
    first_release_year: 2010,
    last_release_year: 2024,
    ...overrides,
  } as Franchise;
}

beforeEach(() => {
  // Visiteur anonyme par défaut (FavoriteButton ne fait pas de requête réseau).
  server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
});

describe("HeroContent — identification du jeu", () => {
  it("annonce le titre sans attribuer un classement au jeu", () => {
    const game = makeGame({ first_release_year: 2000 });
    render(withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={null} />));
    expect(screen.getByRole("heading", { level: 1, name: game.name })).toBeVisible();
    expect(screen.queryByText(/Tendance/)).not.toBeInTheDocument();
  });

  it("affiche les minutes des séries de moins d'une heure", () => {
    render(
      withQueryClientAndRouter(<HeroContent current={makeGame()} totalDurationSeconds={18 * 60} />),
    );
    expect(screen.getByText("18 min de Let's Play")).toBeVisible();
  });
});

describe("HeroContent — CTA primaire", () => {
  it("affiche le lien 'Voir la fiche' quand le jeu a un slug", () => {
    const game = makeGame({ slug: "hollow-knight" });
    render(withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={null} />));
    const link = screen.getByRole("link", { name: /Voir la fiche/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/games/hollow-knight");
  });

  it("masque le lien 'Voir la fiche' si le jeu n'a pas de slug", () => {
    // Sans slug → hasSlug() renvoie false → CTA primaire absent.
    const game = makeGame({ slug: undefined });
    render(withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={null} />));
    expect(screen.queryByRole("link", { name: /Voir la fiche/i })).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// CTA secondaire
// ---------------------------------------------------------------------------

describe("HeroContent — CTA secondaire", () => {
  it("pointe vers /franchises/<slug> si une franchise est fournie", () => {
    const game = makeGame();
    const franchise = makeFranchise({ slug: "dark-souls", name: "Dark Souls" });
    render(
      withQueryClientAndRouter(
        <HeroContent current={game} totalDurationSeconds={null} primaryFranchise={franchise} />,
      ),
    );
    const link = screen.getByRole("link", { name: "Découvrir la franchise Dark Souls" });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/franchises/dark-souls");
  });

  it("pointe vers /browse 'Explorer le catalogue' si pas de franchise", () => {
    const game = makeGame();
    render(withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={null} />));
    const link = screen.getByRole("link", { name: /Explorer le catalogue/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/browse");
  });

  it("remplace CTA Browse par CTA Franchise quand les deux conditions coexistent", () => {
    const game = makeGame();
    const franchise = makeFranchise({ slug: "metroid", name: "Metroid" });
    render(
      withQueryClientAndRouter(
        <HeroContent current={game} totalDurationSeconds={null} primaryFranchise={franchise} />,
      ),
    );
    expect(screen.queryByRole("link", { name: /Explorer le catalogue/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Découvrir la franchise/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// HeroMetaLine
// ---------------------------------------------------------------------------

describe("HeroContent — HeroMetaLine", () => {
  it("affiche l'année si first_release_year est défini", () => {
    const game = makeGame({ first_release_year: 2019 });
    render(withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={null} />));
    expect(screen.getByText("2019")).toBeInTheDocument();
  });

  it("n'affiche PAS 'Xh de Let's Play' si totalDurationSeconds est null", () => {
    const game = makeGame({ first_release_year: 2019 });
    render(withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={null} />));
    expect(screen.queryByText(/de Let's Play/)).not.toBeInTheDocument();
  });

  it("n'affiche PAS 'Xh de Let's Play' si totalDurationSeconds est 0", () => {
    const game = makeGame({ first_release_year: 2019 });
    render(withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={0} />));
    expect(screen.queryByText(/de Let's Play/)).not.toBeInTheDocument();
  });

  it("affiche aussi les minutes d’une série de plus d’une heure", () => {
    render(
      withQueryClientAndRouter(
        <HeroContent current={makeGame()} totalDurationSeconds={7 * 3600 + 47 * 60} />,
      ),
    );
    expect(screen.getByText("7h 47min de Let's Play")).toBeInTheDocument();
  });

  it("affiche 'Xh de Let's Play' si totalDurationSeconds > 0", () => {
    const game = makeGame({ first_release_year: 2019 });
    render(
      withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={42 * 3600} />),
    );
    expect(screen.getByText(/42h de Let's Play/)).toBeInTheDocument();
  });

  it("affiche le ageRatingLabel si fourni", () => {
    const game = makeGame();
    render(
      withQueryClientAndRouter(
        <HeroContent current={game} totalDurationSeconds={null} ageRatingLabel="PEGI 18" />,
      ),
    );
    expect(screen.getByText("PEGI 18")).toBeInTheDocument();
  });

  it("affiche le developer si fourni", () => {
    const game = makeGame();
    render(
      withQueryClientAndRouter(
        <HeroContent current={game} totalDurationSeconds={null} developer="FromSoftware" />,
      ),
    );
    expect(screen.getByText("FromSoftware")).toBeVisible();
  });

  it("retourne null (pas de meta line) si toutes les parts sont vides", () => {
    // Jeu sans année, pas de developer, totalDurationSeconds null, pas d'ageRatingLabel.
    const game = makeGame({ first_release_year: undefined });
    const { container } = render(
      withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={null} />),
    );
    // La meta line est un <div> avec des <span>. Vérifier l'absence du texte «·».
    // On cherche directement : aucun séparateur «·» visible dans le rendu.
    const separators = container.querySelectorAll("[aria-hidden='true']");
    // Aucun séparateur «·» ne doit être rendu.
    const dotSeparators = Array.from(separators).filter((el) => el.textContent?.trim() === "·");
    expect(dotSeparators.length).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Description
// ---------------------------------------------------------------------------

describe("HeroContent — description", () => {
  it("affiche la description si non nulle", () => {
    const game = makeGame();
    render(
      withQueryClientAndRouter(
        <HeroContent
          current={game}
          totalDurationSeconds={null}
          description="Un jeu indépendant magnifique."
        />,
      ),
    );
    expect(screen.getByText(/Un jeu indépendant magnifique/)).toHaveClass("min-h-[2lh]");
  });

  it("n'affiche pas de <p> si description est null", () => {
    const game = makeGame();
    const { container } = render(
      withQueryClientAndRouter(
        <HeroContent current={game} totalDurationSeconds={null} description={null} />,
      ),
    );
    // Pas de paragraphe de description (seul le meta line peut créer des éléments inline).
    // On cherche un <p> dans le container.
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs.length).toBe(0);
  });

  it("n'affiche pas de <p> si description est undefined", () => {
    const game = makeGame();
    const { container } = render(
      withQueryClientAndRouter(<HeroContent current={game} totalDurationSeconds={null} />),
    );
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs.length).toBe(0);
  });
});
