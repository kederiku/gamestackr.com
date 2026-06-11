/**
 * Tests FranchiseHubPage — formatYearRange, yearsSpan, états isLoading/isError,
 * gamesError, jeux sans slug filtrés, gamesCount=0, initiale du badge.
 *
 * Composant à props uniquement (pas de fetch) → rendu direct + MemoryRouter.
 */

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { FranchiseHubPage } from "@/components/franchise/FranchiseHubPage";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/** Franchise minimale valide. */
const baseFranchise = {
  id: 1,
  name: "The Legend of Zelda",
  slug: "zelda",
  description: "Franchise emblématique de Nintendo.",
  games_count: 20,
  first_release_year: 1986,
  last_release_year: 2023,
};

/** Jeu minimal avec slug — doit apparaître dans la grille. */
const gameWithSlug = {
  id: 1,
  name: "Breath of the Wild",
  slug: "breath-of-the-wild",
  assets: [],
  first_release_year: 2017,
  category: "MAIN_GAME" as const,
  description: "",
  genres: [],
  franchises: [],
  tags: [],
  platforms: [],
  companies: [],
  releases: [],
  age_ratings: [],
  external_links: [],
  children: [],
  included_games: [],
  part_of_collections: [],
  playlists_count: 0,
  total_playlists_duration_seconds: 0,
  parent_game: null,
  created_at: "2017-01-01T00:00:00Z",
};

/** Jeu sans slug — doit être filtré de la grille. */
const gameWithoutSlug = { ...gameWithSlug, id: 2, name: "Jeu sans slug", slug: undefined };

/** Rendu par défaut dans un MemoryRouter (composant contient des <Link>). */
function renderHub(props: Partial<React.ComponentProps<typeof FranchiseHubPage>> = {}) {
  const defaults = {
    slug: "zelda",
    franchise: baseFranchise as never,
    games: [gameWithSlug] as never,
    isLoading: false,
    isError: false,
    gamesError: false,
  };
  return render(
    <MemoryRouter>
      <FranchiseHubPage {...defaults} {...props} />
    </MemoryRouter>,
  );
}

// ---------------------------------------------------------------------------
// États de chargement et d'erreur
// ---------------------------------------------------------------------------

describe("FranchiseHubPage — états isLoading / isError", () => {
  it("isLoading=true → spinner rendu, pas de contenu franchise", () => {
    renderHub({ isLoading: true, franchise: undefined });
    // LoadingSpinner rend un élément role=status ou un div de spinner
    expect(screen.queryByText("The Legend of Zelda")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /zelda/i })).not.toBeInTheDocument();
  });

  it("isError=true → EmptyState 'Franchise introuvable'", () => {
    renderHub({ isError: true, franchise: undefined });
    expect(screen.getByText("Franchise introuvable")).toBeInTheDocument();
  });

  it("franchise undefined (name manquant) → EmptyState même sans isError", () => {
    renderHub({ franchise: undefined, isError: false });
    expect(screen.getByText("Franchise introuvable")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Rendu nominal
// ---------------------------------------------------------------------------

describe("FranchiseHubPage — rendu nominal", () => {
  it("nom de la franchise rendu en h1", () => {
    renderHub();
    expect(
      screen.getByRole("heading", { level: 1, name: "The Legend of Zelda" }),
    ).toBeInTheDocument();
  });

  it("description rendue quand présente", () => {
    renderHub();
    expect(screen.getByText("Franchise emblématique de Nintendo.")).toBeInTheDocument();
  });

  it("description absente → pas de paragraphe description", () => {
    renderHub({
      franchise: { ...baseFranchise, description: null } as never,
    });
    // Le nom est présent mais aucun texte "description"
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Franchise emblématique de Nintendo.")).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// formatYearRange — label temporel
// ---------------------------------------------------------------------------

describe("FranchiseHubPage — formatYearRange", () => {
  it("first != last → '1986 → 2023'", () => {
    renderHub();
    expect(screen.getByText("1986 → 2023")).toBeInTheDocument();
  });

  it("first === last → année unique '2000'", () => {
    renderHub({
      franchise: { ...baseFranchise, first_release_year: 2000, last_release_year: 2000 } as never,
    });
    // L'année 2000 doit apparaître ; pas de flèche →
    expect(screen.getAllByText("2000").length).toBeGreaterThan(0);
    expect(screen.queryByText(/→/)).not.toBeInTheDocument();
  });

  it("first seul → 'Depuis 1986'", () => {
    renderHub({
      franchise: {
        ...baseFranchise,
        first_release_year: 1986,
        last_release_year: null,
      } as never,
    });
    expect(screen.getByText("Depuis 1986")).toBeInTheDocument();
  });

  it("last seul → 'Jusqu'à 2023'", () => {
    renderHub({
      franchise: {
        ...baseFranchise,
        first_release_year: null,
        last_release_year: 2023,
      } as never,
    });
    expect(screen.getByText(/Jusqu'à 2023/)).toBeInTheDocument();
  });

  it("first et last null → pas de label temporel", () => {
    renderHub({
      franchise: {
        ...baseFranchise,
        first_release_year: null,
        last_release_year: null,
      } as never,
    });
    expect(screen.queryByText(/→/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Depuis/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Jusqu'à/)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// yearsSpan — « N années d'histoire »
// ---------------------------------------------------------------------------

describe("FranchiseHubPage — yearsSpan", () => {
  it("last > first → 'N années d'histoire' (pluriel)", () => {
    // 2023 - 1986 = 37 années
    renderHub();
    expect(screen.getByText(/37.*année.*d'histoire/)).toBeInTheDocument();
  });

  it("singulier quand yearsSpan === 1", () => {
    renderHub({
      franchise: {
        ...baseFranchise,
        first_release_year: 2022,
        last_release_year: 2023,
      } as never,
    });
    expect(screen.getByText(/1 année d'histoire/)).toBeInTheDocument();
  });

  it("last === first → pas de yearsSpan (span = 0, non affiché)", () => {
    renderHub({
      franchise: {
        ...baseFranchise,
        first_release_year: 2020,
        last_release_year: 2020,
      } as never,
    });
    expect(screen.queryByText(/année.*d'histoire/)).not.toBeInTheDocument();
  });

  it("first ou last null → pas de yearsSpan", () => {
    renderHub({
      franchise: {
        ...baseFranchise,
        first_release_year: null,
        last_release_year: 2020,
      } as never,
    });
    expect(screen.queryByText(/année.*d'histoire/)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Section jeux
// ---------------------------------------------------------------------------

describe("FranchiseHubPage — section jeux", () => {
  it("gamesError=true → EmptyState 'Erreur de chargement' (PAS 'Aucun jeu')", () => {
    renderHub({ gamesError: true, games: [] as never });
    expect(screen.getByText("Erreur de chargement")).toBeInTheDocument();
    expect(screen.queryByText("Aucun jeu pour le moment")).not.toBeInTheDocument();
  });

  it("games vides (et pas d'erreur) → EmptyState 'Aucun jeu pour le moment'", () => {
    renderHub({ games: [] as never });
    expect(screen.getByText("Aucun jeu pour le moment")).toBeInTheDocument();
  });

  it("jeu avec slug → rendu dans la grille", () => {
    renderHub({ games: [gameWithSlug] as never });
    // Le nom peut apparaître plusieurs fois dans la card (image placeholder + <p>)
    expect(screen.getAllByText("Breath of the Wild").length).toBeGreaterThan(0);
  });

  it("jeu sans slug → filtré de la grille (hasSlug)", () => {
    renderHub({ games: [gameWithoutSlug] as never });
    expect(screen.queryByText("Jeu sans slug")).not.toBeInTheDocument();
    // La grille est vide → EmptyState attendu
    expect(screen.getByText("Aucun jeu pour le moment")).toBeInTheDocument();
  });

  it("mix jeux avec/sans slug → seul le jeu avec slug apparaît", () => {
    renderHub({ games: [gameWithSlug, gameWithoutSlug] as never });
    // Jeu avec slug visible (peut apparaître plusieurs fois dans la card)
    expect(screen.getAllByText("Breath of the Wild").length).toBeGreaterThan(0);
    expect(screen.queryByText("Jeu sans slug")).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// gamesCount et compteur dans le h2
// ---------------------------------------------------------------------------

describe("FranchiseHubPage — gamesCount et compteur h2", () => {
  it("gamesCount > 0 → compteur '(N)' dans le h2 'Jeux de la franchise'", () => {
    renderHub();
    // Le h2 contient "(20)" (games_count de baseFranchise)
    const heading = screen.getByRole("heading", { level: 2, name: /Jeux de la franchise/ });
    expect(heading.textContent).toContain("(20)");
  });

  it("gamesCount = 0 → pas de compteur '(N)' dans le h2", () => {
    renderHub({ franchise: { ...baseFranchise, games_count: 0 } as never });
    const heading = screen.getByRole("heading", { level: 2, name: /Jeux de la franchise/ });
    expect(heading.textContent).not.toMatch(/\(\d+\)/);
  });

  it("gamesCount = 0 → pas de compteur jeux dans la meta line", () => {
    renderHub({ franchise: { ...baseFranchise, games_count: 0 } as never });
    // Pas de "0 jeu" ni "0 jeux" dans la meta line
    expect(screen.queryByText(/0 jeu/)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Badge initiale
// ---------------------------------------------------------------------------

describe("FranchiseHubPage — badge initiale", () => {
  it("initiale = première lettre uppercase du nom", () => {
    renderHub();
    // Le badge affiche "T" (The Legend of Zelda)
    // aria-hidden=true, on cherche par texte dans le container
    expect(screen.getByText("T")).toBeInTheDocument();
  });

  it("nom commençant par une minuscule → initiale uppercase", () => {
    renderHub({ franchise: { ...baseFranchise, name: "mario" } as never });
    expect(screen.getByText("M")).toBeInTheDocument();
  });
});
