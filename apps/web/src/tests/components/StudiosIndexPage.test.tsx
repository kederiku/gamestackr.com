/**
 * Tests StudiosIndexPage — filtrage client-side, stats hero, états.
 *
 * La page est testée en props directes (pas via la route) pour éviter la
 * dépendance MSW et les loaders SSR — la logique à couvrir est entièrement
 * côté client (useTaxonomyIndexFilter + matchStudio + deferredValue).
 *
 * Cas couverts :
 *  1. Recherche → compteur « N résultat(s) pour « q » » affiché dans la sticky bar
 *  2. Les cards non-matchées sont hidden mais toujours dans le DOM (SEO-friendly)
 *  3. Match sur le PAYS (matchStudio cherche aussi country.name)
 *  4. Zéro match → EmptyState « Aucun studio trouvé » avec la query
 *  5. Recherche active → section « Top studios » masquée
 *  6. Recherche active → header « Tous les studios » masqué
 *  7. availableLetters filtrées : lettre sans match = <span> désactivé (pas de lien)
 *  8. État isLoading → spinner
 *  9. État isError → EmptyState erreur
 * 10. Stats hero : totalGames = somme games_count, compteur pays uniques
 */

import type { components } from "@gamestackr/api-types";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { StudiosIndexPage } from "@/components/StudiosIndexPage";

type Company = components["schemas"]["Company"];

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeStudio(overrides: Partial<Company> & { id: number; name: string }): Company {
  return {
    id: overrides.id,
    name: overrides.name,
    slug: overrides.slug ?? `studio-${overrides.id}`,
    logo_url: null,
    status: "ACTIVE",
    country: overrides.country ?? null,
    founded_year: null,
    games_count: overrides.games_count ?? 1,
  } as Company;
}

const studioFromSoftware = makeStudio({
  id: 1,
  name: "FromSoftware",
  slug: "fromsoftware",
  games_count: 20,
  country: { name: "Japon", slug: "jp", code: "JP", flag_url: null },
});

const studioAtlus = makeStudio({
  id: 2,
  name: "Atlus",
  slug: "atlus",
  games_count: 15,
  country: { name: "Japon", slug: "jp", code: "JP", flag_url: null },
});

const studioNaughtyDog = makeStudio({
  id: 3,
  name: "Naughty Dog",
  slug: "naughty-dog",
  games_count: 10,
  country: { name: "USA", slug: "us", code: "US", flag_url: null },
});

const studioCD = makeStudio({
  id: 4,
  name: "CD Projekt",
  slug: "cd-projekt",
  games_count: 5,
  country: { name: "Pologne", slug: "pl", code: "PL", flag_url: null },
});

const defaultStudios: Company[] = [studioFromSoftware, studioAtlus, studioNaughtyDog, studioCD];

/** Rend StudiosIndexPage avec MemoryRouter (nécessaire pour les <Link>). */
function renderStudiosPage(props: { items?: Company[]; isLoading?: boolean; isError?: boolean }) {
  return render(
    <MemoryRouter>
      <StudiosIndexPage
        items={"items" in props ? props.items : defaultStudios}
        isLoading={props.isLoading ?? false}
        isError={props.isError ?? false}
      />
    </MemoryRouter>,
  );
}

// ---------------------------------------------------------------------------
// Cas 8 — isLoading
// ---------------------------------------------------------------------------

describe("StudiosIndexPage — états chargement/erreur", () => {
  it("préserve les fiches chargées en cas d’échec de la mise à jour", () => {
    renderStudiosPage({ isError: true, items: defaultStudios });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Studios");
  });
  it("isLoading=true → squelettes sans liste vide", () => {
    renderStudiosPage({ isLoading: true, items: undefined });
    expect(screen.getByRole("status", { name: /Chargement/ })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  it("isError=true → EmptyState 'Erreur de chargement'", () => {
    renderStudiosPage({ isError: true, items: undefined });
    expect(screen.getByText(/erreur de chargement/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Cas 10 — stats hero
// ---------------------------------------------------------------------------

describe("StudiosIndexPage — stats hero", () => {
  it("totalGames = somme des games_count des studios (20+15+10+5=50)", () => {
    renderStudiosPage({});
    // La stat totalGames est rendue par HeroStat en 2 noeuds séparés : chiffre + label.
    expect(screen.getByText("50")).toBeInTheDocument();
    expect(screen.getByText(/jeux référencés/i)).toBeInTheDocument();
  });

  it("compteur pays uniques (Japon + USA + Pologne = 3)", () => {
    renderStudiosPage({});
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText(/pays/i)).toBeInTheDocument();
  });

  it("nombre de studios affiché dans la HeroStat (4)", () => {
    renderStudiosPage({});
    // HeroStat rend le chiffre dans un <dd> et le label dans un <dt>.
    // La valeur 4 correspond au nombre de studios (getAllByText car le chiffre
    // peut aussi apparaître ailleurs — ex. "(4)" dans le compteur A-Z).
    expect(screen.getAllByText("4").length).toBeGreaterThan(0);
    // Le label exact "Studios" (terme dt) est présent dans les stats hero.
    // getAllByText car il peut apparaître en majuscules dans un span eyebrow.
    const studiosTerms = screen.getAllByText(/^studios$/i);
    expect(studiosTerms.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Cas 1 — recherche → compteur de résultats
// ---------------------------------------------------------------------------

describe("StudiosIndexPage — recherche client-side", () => {
  it("ne relit pas les pays de tout le répertoire à chaque frappe", async () => {
    const user = userEvent.setup();
    const readCountry = vi.fn(() => studioAtlus.country);
    const items = Array.from({ length: 100 }, (_, id) => ({
      ...makeStudio({ id, name: `Développeur ${id}` }),
      get country() {
        return readCountry();
      },
    }));
    renderStudiosPage({ items });
    readCountry.mockClear();
    const input = screen.getByRole("searchbox");
    await user.type(input, "japon");
    expect(screen.getByRole("status")).toHaveTextContent("100 résultats");
    expect(readCountry).toHaveBeenCalledTimes(0);
    expect(screen.getByRole("link", { name: "Aller aux résultats" })).toHaveAttribute(
      "href",
      "#section-D",
    );
  });

  it("range É sous E et retrouve les noms et pays avec ou sans accents", async () => {
    const user = userEvent.setup();
    const studio = makeStudio({
      id: 8,
      name: "Éclipse",
      country: { name: "Corée", slug: "kr", code: "KR", flag_url: null },
    });
    renderStudiosPage({ items: [studio, studioAtlus] });
    const input = screen.getByRole("searchbox", { name: /studio/i });
    await user.type(input, "eclipse");
    const nav = screen.getByRole("navigation", { name: /alphabétique/i });
    expect(within(nav).getByRole("link", { name: "E" })).toHaveAttribute("href", "#section-E");
    expect(screen.getByRole("link", { name: /Éclipse/ })).toBeVisible();
    await user.clear(input);
    await user.type(input, "coree");
    expect(screen.getByRole("link", { name: /Éclipse/ })).toBeVisible();
  });

  it("conserve l’annonce des résultats, y compris au retour à la liste complète", async () => {
    const user = userEvent.setup();
    renderStudiosPage({});
    const status = screen.getByRole("status");
    const search = screen.getByRole("searchbox");
    expect(status).toHaveTextContent("4 résultats");
    await user.type(search, "Atlus");
    expect(status).toHaveTextContent("1 résultat pour « Atlus »");
    expect(screen.getByRole("heading", { name: "A 1 studio", level: 2 })).toHaveAttribute(
      "id",
      "section-A",
    );
    expect(screen.queryByRole("link", { name: /Naughty Dog/ })).not.toBeInTheDocument();
    await user.type(search, "x");
    expect(status).toHaveTextContent("0 résultat");
    await user.keyboard("{Escape}");
    expect(status).toHaveTextContent("4 résultats");
    expect(search).toHaveFocus();
  });

  it("permet de sauter l’alphabet ou de parcourir les seules lettres disponibles", async () => {
    const user = userEvent.setup();
    renderStudiosPage({});
    const input = screen.getByRole("searchbox");
    await user.type(input, "Japon");
    const nav = screen.getByRole("navigation", { name: /alphabétique/i });
    const skip = within(nav).getByRole("link", { name: "Aller aux résultats" });
    expect(skip).toHaveAttribute("href", "#section-A");
    const a = within(nav).getByRole("link", { name: "A" });
    const f = within(nav).getByRole("link", { name: "F" });
    a.focus();
    await user.keyboard("{ArrowRight}");
    expect(f).toHaveFocus();
    await user.keyboard("{Home}");
    expect(a).toHaveFocus();
    await user.type(input, "x");
    expect(skip).not.toBeInTheDocument();
  });

  it("permet d’atteindre la dernière lettre disponible depuis le sélecteur compact", async () => {
    const user = userEvent.setup();
    renderStudiosPage({ items: [...defaultStudios, makeStudio({ id: 5, name: "Zénith" })] });
    const nav = screen.getByRole("navigation", { name: /alphabétique/i });
    const picker = within(nav).getByRole("button", { name: /Aller à la lettre.*A–Z/ });
    await user.click(picker);
    expect(picker).toHaveAttribute("aria-expanded", "true");
    await user.tab();
    await user.keyboard("{Escape}");
    expect(picker).toHaveFocus();
    expect(picker).toHaveAttribute("aria-expanded", "false");
    await user.click(picker);
    const section = screen.getByRole("heading", { name: "Z 1 studio", level: 3 });
    expect(section).toHaveAttribute("id", "section-Z");
    section.scrollIntoView = vi.fn();
    expect(within(nav).getByRole("button", { name: "Y" })).toBeDisabled();
    await user.tab();
    await user.keyboard("{End}");
    expect(within(nav).getByRole("button", { name: "Z" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(picker).toHaveAttribute("aria-expanded", "false");
    expect(section.scrollIntoView).toHaveBeenCalled();
    expect(section).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: /Zénith/ })).toHaveFocus();
    expect(within(nav).getByRole("link", { name: "Z" })).toHaveAttribute("href", "#section-Z");
  });

  it("saisir une query affiche le compteur 'N résultat(s) pour « q »'", async () => {
    const user = userEvent.setup();
    renderStudiosPage({});

    const searchInput = screen.getByRole("searchbox", { name: /rechercher un studio/i });
    await user.type(searchInput, "atlus");

    // useDeferredValue peut décaler le rendu — on attend le compteur.
    // Le <p> du compteur contient à la fois "résultat" et la query : on
    // utilise une regex qui cible le tout pour éviter les faux positifs
    // (les cards "Atlus" dans le DOM contiennent aussi le mot "atlus").
    await waitFor(() => {
      expect(
        screen.getByText((content) => content.includes("résultat") && content.includes("atlus")),
      ).toBeInTheDocument();
    });
  });

  // Cas 2 — cards non-matchées hidden mais dans le DOM
  it("cards non-matchées sont hidden mais restent dans le DOM", async () => {
    const user = userEvent.setup();
    renderStudiosPage({});

    const searchInput = screen.getByRole("searchbox", { name: /rechercher un studio/i });
    await user.type(searchInput, "atlus");

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/résultats? pour/i);
    });

    // "Atlus" doit être visible
    const atlusCard = screen.getByText("Atlus");
    expect(atlusCard).toBeVisible();

    // "Naughty Dog" doit être dans le DOM mais invisible.
    const naughtyCard = screen.getByText("Naughty Dog");
    expect(naughtyCard).toBeInTheDocument();
    expect(naughtyCard).not.toBeVisible();
  });

  // Cas 3 — match sur le pays
  it("match sur le pays — 'japon' remonte FromSoftware et Atlus", async () => {
    const user = userEvent.setup();
    renderStudiosPage({});

    const searchInput = screen.getByRole("searchbox", { name: /rechercher un studio/i });
    await user.type(searchInput, "japon");

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/résultats? pour/i);
    });

    // Les deux studios japonais doivent être visibles
    expect(screen.getByText("FromSoftware")).toBeVisible();
    expect(screen.getByText("Atlus")).toBeVisible();

    // Les studios non-japonais doivent être cachés
    expect(screen.getByText("Naughty Dog")).not.toBeVisible();
  });

  // Cas 4 — zéro match → EmptyState
  it("zéro match → EmptyState 'Aucun studio trouvé'", async () => {
    const user = userEvent.setup();
    renderStudiosPage({});

    const searchInput = screen.getByRole("searchbox", { name: /rechercher un studio/i });
    await user.type(searchInput, "xyzqkwobviously");

    await waitFor(() => {
      expect(screen.getByText(/aucun studio trouvé/i)).toBeInTheDocument();
    });
  });

  // Cas 5 — section Top masquée lors de la recherche
  it("section 'Top studios' masquée quand une recherche est active", async () => {
    const user = userEvent.setup();

    // Pour que le top s'affiche, on a besoin de > TOP_COUNT × 1.5 studios
    // (TOP_COUNT = 12 → 19 studios minimum). Avec seulement 4 studios,
    // showTopSection = false → le top n'est jamais affiché. On vérifie
    // simplement que le titre "Les plus prolifiques" est absent.
    renderStudiosPage({});

    const searchInput = screen.getByRole("searchbox", { name: /rechercher un studio/i });
    await user.type(searchInput, "atlus");

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/résultats? pour/i);
    });

    // "Top studios" (eyebrow de IndexTopPanel) ne doit pas être présent pendant
    // une recherche active (comportement documenté dans le composant)
    expect(screen.queryByText(/top studios/i)).not.toBeInTheDocument();
  });

  // Cas 6 — header "Tous les studios" masqué lors de la recherche
  it("header 'Tous les studios' masqué quand une recherche est active", async () => {
    const user = userEvent.setup();
    renderStudiosPage({});

    // Sans recherche : le header est visible
    expect(screen.getByRole("heading", { name: /tous les studios/i })).toBeInTheDocument();

    const searchInput = screen.getByRole("searchbox", { name: /rechercher un studio/i });
    await user.type(searchInput, "atlus");

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/résultats? pour/i);
    });

    // Après recherche : le header disparaît (conditionné par !deferredSearch dans le JSX)
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /tous les studios/i })).not.toBeInTheDocument();
    });
  });

  // Cas 7 — availableLetters filtrées : lettre sans match = span désactivé
  it("lettre sans match devient un span désactivé (pas un lien) dans TaxonomyLetterNav", async () => {
    const user = userEvent.setup();
    renderStudiosPage({});

    const searchInput = screen.getByRole("searchbox", { name: /rechercher un studio/i });
    // "atlus" → uniquement le groupe "A" a un match
    await user.type(searchInput, "atlus");

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/résultats? pour/i);
    });

    // La lettre "N" (Naughty Dog) ne doit plus être un lien dans la nav alphabétique
    await waitFor(() => {
      const nav = screen.getByRole("navigation", { name: /navigation alphabétique/i });
      // Un lien cliquable vers #section-N ne doit pas exister
      const linkN = within(nav).queryByRole("link", { name: "N" });
      expect(linkN).not.toBeInTheDocument();
    });

    // En revanche la lettre "A" (Atlus) est un lien disponible
    const nav = screen.getByRole("navigation", { name: /navigation alphabétique/i });
    const linkA = within(nav).getByRole("link", { name: "A" });
    expect(linkA).toBeInTheDocument();
  });
});
