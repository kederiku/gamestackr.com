/**
 * Tests pour la page d'index `/franchises` refactorée (Phase post-audit).
 *
 * Couvre FranchisesIndexPage + sous-composants (TopCard, ListCard,
 * IndexLetterSection en variante franchises) + le hook générique
 * useTaxonomyIndexFilter via l'orchestrateur. Pattern identique aux tests
 * de StudiosIndexPage (jumeau).
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FranchisesIndexPage } from "@/components/FranchisesIndexPage";
import { FranchisesIndexListCard } from "@/components/franchise/FranchisesIndexListCard";
import { FranchisesIndexTopCard } from "@/components/franchise/FranchisesIndexTopCard";
import { IndexLetterSection } from "@/components/taxonomy/IndexLetterSection";
import { withQueryClientAndRouter } from "../utils";

// biome-ignore lint/suspicious/noExplicitAny: fixture minimale
const buildFranchise = (overrides: Record<string, unknown> = {}): any => ({
  id: 1,
  name: "Hollow Knight",
  slug: "hollow-knight",
  description: "",
  games_count: 3,
  first_release_year: 2017,
  last_release_year: 2024,
  ...overrides,
});

describe("FranchisesIndexTopCard", () => {
  it("affiche le nom, les années et le nombre de jeux sans doubler le rang avec une initiale", () => {
    render(withQueryClientAndRouter(<FranchisesIndexTopCard franchise={buildFranchise()} />));
    expect(screen.queryByText("H")).not.toBeInTheDocument();
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.getByText("2017 → 2024")).toBeInTheDocument();
    // Stat games_count split en 2 spans (chiffre `font-display` + label
    // mono uppercase) — pattern signature "fact panel" du DS.
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("jeux")).toBeInTheDocument();
  });

  it("affiche année unique quand first == last", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexTopCard
          franchise={buildFranchise({ first_release_year: 2020, last_release_year: 2020 })}
        />,
      ),
    );
    expect(screen.getByText("2020")).toBeInTheDocument();
  });

  it("singular 'jeu' (pas 'jeux') quand games_count == 1", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexTopCard franchise={buildFranchise({ games_count: 1 })} />,
      ),
    );
    expect(screen.getByText("1")).toBeInTheDocument();
    // Singulier : "jeu" sans s.
    expect(screen.getByText("jeu")).toBeInTheDocument();
  });

  it("ne rend pas de year range si first et last sont null", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <FranchisesIndexTopCard
          franchise={buildFranchise({
            first_release_year: null,
            last_release_year: null,
          })}
        />,
      ),
    );
    expect(container.textContent).not.toMatch(/→/);
  });
});

describe("FranchisesIndexListCard", () => {
  it("rend la card horizontale avec year range + count", () => {
    render(withQueryClientAndRouter(<FranchisesIndexListCard franchise={buildFranchise()} />));
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.getByText("2017 → 2024")).toBeInTheDocument();
    expect(screen.getByText("3 jeux")).toBeInTheDocument();
  });

  it("omet le count quand games_count == 0", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexListCard franchise={buildFranchise({ games_count: 0 })} />,
      ),
    );
    expect(screen.queryByText(/jeux?$/i)).not.toBeInTheDocument();
  });
});

describe("IndexLetterSection (variante franchises)", () => {
  const franchises = [
    buildFranchise({ id: 1, name: "Halo", slug: "halo" }),
    buildFranchise({ id: 2, name: "Hollow Knight", slug: "hollow-knight" }),
  ];

  it("rend la lettre header + les cards", () => {
    render(
      withQueryClientAndRouter(
        <IndexLetterSection
          letter="H"
          items={franchises}
          matchesSearch={() => true}
          hasSearch={false}
          countLabel="franchise"
          renderCard={(franchise) => <FranchisesIndexListCard franchise={franchise} />}
        />,
      ),
    );
    expect(screen.getByRole("heading", { name: /H/, level: 3 })).toBeInTheDocument();
    expect(screen.getByText("Halo")).toBeInTheDocument();
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
  });

  it("masque la section si zéro match dans le groupe avec hasSearch=true", () => {
    render(
      withQueryClientAndRouter(
        <IndexLetterSection
          letter="H"
          items={franchises}
          matchesSearch={() => false}
          hasSearch={true}
          countLabel="franchise"
          renderCard={(franchise) => <FranchisesIndexListCard franchise={franchise} />}
        />,
      ),
    );
    expect(screen.getByText("Halo")).not.toBeVisible();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("FranchisesIndexPage — orchestrator", () => {
  it("réutilise les fiches et les statistiques pendant une recherche, même sans résultat", async () => {
    const user = userEvent.setup();
    const readYear = vi.fn(() => 2000);
    const items = Array.from({ length: 200 }, (_, id) => ({
      id,
      slug: `serie-${id}`,
      name: `Série ${id}`,
      games_count: 1,
      get first_release_year() {
        return readYear();
      },
      last_release_year: 2020,
    }));
    render(
      withQueryClientAndRouter(
        <FranchisesIndexPage items={items} isLoading={false} isError={false} />,
      ),
    );
    const last = screen.getByText("Série 199").closest("a");
    readYear.mockClear();
    const input = screen.getByRole("searchbox");
    await user.type(input, "199");
    expect(screen.getByRole("status")).toHaveTextContent("1 résultat");
    expect(readYear).toHaveBeenCalledTimes(0);
    await user.type(input, "x");
    expect(screen.getByText("Aucune franchise trouvée")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(input).toHaveFocus();
    expect(screen.getByText("Série 199").closest("a")).toBe(last);
    expect(last).toBeVisible();
  });

  it("réserve la hauteur du répertoire au chargement, même pour une seule fiche", () => {
    const { container, rerender } = render(
      withQueryClientAndRouter(<FranchisesIndexPage items={undefined} isLoading isError={false} />),
    );
    const loading = screen.getByRole("status", { name: /chargement/i });
    expect(loading).toHaveClass("min-h-[65svh]");
    expect(loading.querySelectorAll(".rounded-card")).toHaveLength(3);
    rerender(
      withQueryClientAndRouter(
        <FranchisesIndexPage items={[buildFranchise()]} isLoading={false} isError={false} />,
      ),
    );
    expect(container.firstElementChild).toHaveClass("min-h-[65svh]");
    expect(screen.getByRole("link", { name: /Hollow Knight/ })).toBeVisible();
  });

  it("rend toutes les ancres et les liens des fiches en HTML avant l’hydratation", () => {
    const items = [
      buildFranchise({ name: "Éclipse", slug: "eclipse" }),
      buildFranchise({ id: 2, name: "2 étoiles", slug: "2-etoiles" }),
    ];
    const html = renderToString(
      withQueryClientAndRouter(
        <FranchisesIndexPage items={items} isLoading={false} isError={false} />,
      ),
    );
    for (const id of ["section-num", "section-E"]) {
      expect(html).toContain(`href="#${id}"`);
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('href="/franchises/eclipse"');
    expect(html).toContain('href="/franchises/2-etoiles"');
  });

  it("error state affiche EmptyState", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexPage items={undefined} isLoading={false} isError={true} />,
      ),
    );
    expect(screen.getByText(/erreur de chargement/i)).toBeInTheDocument();
  });

  it("empty items affiche EmptyState 'Aucune franchise'", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexPage items={[]} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByText(/aucune franchise/i)).toBeInTheDocument();
  });

  it("rend le h1 + liste A-Z avec données", () => {
    const items = Array.from({ length: 5 }, (_, i) => ({
      id: i + 1,
      name: `Franchise ${String.fromCharCode(65 + i)}`,
      slug: `franchise-${i}`,
      description: "",
      games_count: 3,
      first_release_year: 2010,
      last_release_year: 2020,
    }));
    render(
      withQueryClientAndRouter(
        <FranchisesIndexPage items={items as never} isLoading={false} isError={false} />,
      ),
    );
    expect(screen.getByRole("heading", { name: /^franchises$/i, level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Franchise A")).toBeInTheDocument();
  });

  it("section 'Plus prolifiques' visible si assez de franchises", () => {
    const items = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      name: `Franchise ${i}`,
      slug: `franchise-${i}`,
      description: "",
      games_count: 20 - i,
      first_release_year: 2010,
      last_release_year: 2020,
    }));
    render(
      withQueryClientAndRouter(
        <FranchisesIndexPage items={items as never} isLoading={false} isError={false} />,
      ),
    );
    // showTopSection = sorted.length > TOP_COUNT * 1.5 → > 18. Ici on a 20.
    expect(screen.getByRole("heading", { name: /plus prolifiques/i })).toBeInTheDocument();
  });

  it("recherche client-side filtre les résultats", async () => {
    const user = userEvent.setup();
    const items = [
      buildFranchise({ id: 1, name: "Halo", slug: "halo" }),
      buildFranchise({ id: 2, name: "Witcher", slug: "witcher" }),
    ];
    render(
      withQueryClientAndRouter(
        <FranchisesIndexPage items={items as never} isLoading={false} isError={false} />,
      ),
    );
    const input = screen.getByRole("searchbox", { name: /rechercher une franchise/i });
    await user.type(input, "halo");

    // Le texte "1 résultat pour …" apparaît.
    await waitFor(() => expect(screen.getByText(/1 résultat/i)).toBeInTheDocument());
  });
});
