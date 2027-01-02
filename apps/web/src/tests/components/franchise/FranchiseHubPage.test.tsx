/**
 * Tests FranchiseHubPage — formatYearRange, yearsSpan, états isLoading/isError,
 * erreur des jeux, jeux sans slug filtrés, gamesCount=0, panorama.
 *
 * Composant à props uniquement (pas de fetch) → rendu direct + MemoryRouter.
 */

import type { Game } from "@gamestackr/api-client";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { FranchiseHubPage } from "@/components/franchise/FranchiseHubPage";
import { buildFakeGame } from "../../utils";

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
const gameWithSlug = buildFakeGame({
  name: "Breath of the Wild",
  slug: "breath-of-the-wild",
  first_release_year: 2017,
});

/** Jeu sans slug — doit être filtré de la grille. */
const gameWithoutSlug = { ...gameWithSlug, id: 2, name: "Jeu sans slug", slug: undefined };

function gamesPage(...results: Game[]) {
  return {
    data: { count: results.length, results },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  };
}

/** Rendu par défaut dans un MemoryRouter (composant contient des <Link>). */
function renderHub(props: Partial<React.ComponentProps<typeof FranchiseHubPage>> = {}) {
  const defaults = {
    slug: "zelda",
    franchise: baseFranchise as never,
    gamesQuery: gamesPage(gameWithSlug),
    isLoading: false,
    isError: false,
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
  it("isLoading=true → squelette de la fiche", () => {
    renderHub({ isLoading: true, franchise: undefined });
    expect(screen.getByRole("status", { name: "Chargement de la franchise" })).toBeInTheDocument();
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
  it("échec des jeux → EmptyState 'Erreur de chargement' (PAS 'Aucun jeu')", () => {
    renderHub({ gamesQuery: { ...gamesPage(), isError: true, data: undefined } });
    expect(screen.getByText("Erreur de chargement")).toBeInTheDocument();
    expect(screen.queryByText("Aucun jeu pour le moment")).not.toBeInTheDocument();
  });

  it("hors connexion, propose de réessayer au lieu d’annoncer un catalogue vide", async () => {
    const user = userEvent.setup();
    const gamesQuery = { ...gamesPage(), data: undefined, isPaused: true };
    renderHub({ gamesQuery });
    expect(screen.getByRole("alert")).toHaveTextContent("Connexion interrompue");
    expect(screen.queryByText("Aucun jeu pour le moment")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(gamesQuery.refetch).toHaveBeenCalledOnce();
  });

  it("games vides (et pas d'erreur) → EmptyState 'Aucun jeu pour le moment'", () => {
    renderHub({ gamesQuery: gamesPage() });
    expect(screen.getByText("Aucun jeu pour le moment")).toBeInTheDocument();
  });

  it("jeu avec slug → rendu dans la grille", () => {
    renderHub({ gamesQuery: gamesPage(gameWithSlug) });
    // Le nom peut apparaître plusieurs fois dans la card (image placeholder + <p>)
    expect(screen.getAllByText("Breath of the Wild").length).toBeGreaterThan(0);
  });

  it("jeu sans slug → filtré de la grille (hasSlug)", () => {
    renderHub({ gamesQuery: gamesPage(gameWithoutSlug) });
    expect(screen.queryByText("Jeu sans slug")).not.toBeInTheDocument();
    // La grille est vide → EmptyState attendu
    expect(screen.getByText("Aucun jeu pour le moment")).toBeInTheDocument();
  });

  it("mix jeux avec/sans slug → seul le jeu avec slug apparaît", () => {
    renderHub({ gamesQuery: gamesPage(gameWithSlug, gameWithoutSlug) });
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
// Le panorama reste décoratif et ne masque pas le titre en cas d'erreur.
// ---------------------------------------------------------------------------

describe("FranchiseHubPage — panorama", () => {
  it("privilégie le visuel du jeu principal et non celui d'un DLC apparu en premier", () => {
    const dlc = buildFakeGame({
      id: 2,
      slug: "dlc",
      category: "DLC",
      assets: [{ type: "HERO", image: "/dlc.jpg" } as never],
    });
    const main = buildFakeGame({ assets: [{ type: "BANNER", image: "/main.jpg" } as never] });
    const { container } = renderHub({ gamesQuery: gamesPage(dlc, main) });
    const image = container.querySelector("header img");
    expect(image).toHaveAttribute("src", "/main.jpg");
    expect(image).toHaveAttribute("alt", "");
    expect(screen.queryByText("T")).not.toBeInTheDocument();
  });

  it("réutilise un décor local si aucun jeu n'a de visuel", () => {
    const { container } = renderHub({ gamesQuery: gamesPage() });
    expect(container.querySelector("header img")?.getAttribute("src")).toMatch(/^\/art\//);
  });
});

describe("FranchiseHubPage — exploration", () => {
  const gamesQuery = gamesPage(
    buildFakeGame({ name: "Épisode 1", slug: "debut", first_release_year: 1992 }),
    buildFakeGame({
      id: 2,
      name: "Bonus",
      slug: "bonus",
      category: "DLC",
      first_release_year: 2002,
    }),
    buildFakeGame({ id: 3, name: "Épisode 2", slug: "suite", first_release_year: 2009 }),
    buildFakeGame({ id: 4, name: "À venir", slug: "avenir", first_release_year: null }),
  );
  const gameLinks = () =>
    screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"))
      .filter((url) => url?.startsWith("/games/"));

  it("affiche les types présents, combine tri et filtre et conserve les jeux sans date à la fin", async () => {
    const user = userEvent.setup();
    renderHub({ gamesQuery });
    expect(screen.queryByRole("button", { name: /Extensions/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Jeux principaux/ }));
    await user.click(screen.getByRole("button", { name: "Récents" }));
    expect(gameLinks()).toEqual(["/games/suite", "/games/debut", "/games/avenir"]);
    await user.click(screen.getByRole("button", { name: "Affichage en liste" }));
    expect(screen.getByRole("heading", { level: 3, name: "Épisode 2" })).toBeInTheDocument();
    expect(gameLinks()).toEqual(["/games/suite", "/games/debut", "/games/avenir"]);
    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrer par type" }), "DLC");
    expect(gameLinks()).toEqual(["/games/bonus"]);
  });

  it("cherche sans accents et permet de repartir de zéro au clavier", async () => {
    const user = userEvent.setup();
    renderHub({ gamesQuery });
    const input = screen.getByRole("searchbox", { name: /franchise/ });
    await user.type(input, "episode");
    await screen.findByText("2 résultats");
    expect(gameLinks()).toEqual(["/games/debut", "/games/suite"]);
    await user.click(screen.getByRole("button", { name: /DLC/ }));
    await user.click(await screen.findByRole("button", { name: "Effacer les filtres" }));
    expect(input).toHaveFocus();
    expect(gameLinks()).toHaveLength(4);
  });

  it("conserve l’illustration d’un jeu quand le tri inverse deux jaquettes de substitution", async () => {
    const user = userEvent.setup();
    const { container } = renderHub({
      gamesQuery: gamesPage(
        buildFakeGame({ id: 1, slug: "a", name: "A", first_release_year: 1992 }),
        buildFakeGame({ id: 2, slug: "y", name: "Y", first_release_year: 2002 }),
      ),
    });
    const cover = () => container.querySelector('a[href="/games/y"] img')?.getAttribute("src");
    const initial = cover();
    expect(initial).toMatch(/^\/art\/cover-/);
    await user.click(screen.getByRole("button", { name: "Récents" }));
    expect(cover()).toBe(initial);
  });

  it("allège la fiche si elle ne contient qu'un jeu", () => {
    renderHub({ franchise: { ...baseFranchise, games_count: 1 } });
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Trier les jeux" })).not.toBeInTheDocument();
    expect(gameLinks()).toEqual(["/games/breath-of-the-wild"]);
    expect(
      screen.getByRole("heading", { level: 3, name: "Breath of the Wild" }),
    ).toBeInTheDocument();
  });
});
