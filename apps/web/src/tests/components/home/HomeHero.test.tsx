/**
 * Tests approfondis du HomeHero — carousel auto-slide + interactions.
 *
 * Le composant HomeHero était à 45% de couverture après Phase 5. Cibles :
 * - Rendu des slides quand games présents
 * - Auto-rotation (mock setInterval / fast-forward)
 * - Pause manuelle / hover
 * - Dots nav + boutons prev/next
 * - Empty state (pas de jeux avec HERO asset)
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { HomeHero } from "@/components/home/HomeHero";
import { server } from "../../msw/server";
import { renderRoute } from "../../utils";

// Fixture : 3 jeux avec HERO assets pour alimenter le carousel.
const gamesWithHero = [
  {
    id: 1,
    name: "Hollow Knight",
    slug: "hollow-knight",
    description: "Metroidvania",
    category: "MAIN_GAME",
    first_release_year: 2017,
    assets: [{ id: 1, type: "HERO", image: "https://example.com/hk-hero.jpg", alt_text: null }],
  },
  {
    id: 2,
    name: "Celeste",
    slug: "celeste",
    description: "Plateformer",
    category: "MAIN_GAME",
    first_release_year: 2018,
    assets: [
      { id: 2, type: "HERO", image: "https://example.com/celeste-hero.jpg", alt_text: null },
    ],
  },
  {
    id: 3,
    name: "Stardew Valley",
    slug: "stardew-valley",
    description: "Farming sim",
    category: "MAIN_GAME",
    first_release_year: 2016,
    assets: [{ id: 3, type: "HERO", image: "https://example.com/sdv-hero.jpg", alt_text: null }],
  },
];

describe("HomeHero — rendu et carousel", () => {
  it("rend le hero avec la première slide", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 3, next: null, previous: null, results: gamesWithHero }),
      ),
    );
    renderRoute([{ path: "/", element: <HomeHero /> }]);
    // Le titre du 1er jeu apparaît dans le hero featured.
    await waitFor(
      () =>
        expect(
          screen.getByRole("heading", { name: /hollow knight/i, level: 1 }),
        ).toBeInTheDocument(),
      { timeout: 3000 },
    );
  });

  it("affiche région avec aria-roledescription 'carousel'", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 3, next: null, previous: null, results: gamesWithHero }),
      ),
    );
    renderRoute([{ path: "/", element: <HomeHero /> }]);
    await waitFor(() => {
      const region = screen.getByRole("region", { name: /jeux à découvrir/i });
      expect(region.getAttribute("aria-roledescription")).toBe("carousel");
    });
  });

  it("CTA 'Voir la fiche' navigue vers /games/:slug du slide courant", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 3, next: null, previous: null, results: gamesWithHero }),
      ),
    );
    renderRoute([{ path: "/", element: <HomeHero /> }]);
    await waitFor(
      () =>
        expect(
          screen.getByRole("heading", { name: /hollow knight/i, level: 1 }),
        ).toBeInTheDocument(),
      { timeout: 3000 },
    );
    // Au moins un lien vers la fiche jeu existe (CTA principal).
    const links = screen.getAllByRole("link");
    expect(links.length).toBeGreaterThan(0);
    expect(links.some((l) => l.getAttribute("href")?.includes("/games/hollow-knight"))).toBe(true);
  });

  it("bouton 'Mettre en pause' bascule en 'Reprendre' au click", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 3, next: null, previous: null, results: gamesWithHero }),
      ),
    );
    renderRoute([{ path: "/", element: <HomeHero /> }]);
    await waitFor(
      () =>
        expect(
          screen.getByRole("button", { name: /mettre en pause le carousel/i }),
        ).toBeInTheDocument(),
      { timeout: 3000 },
    );
    await user.click(screen.getByRole("button", { name: /mettre en pause le carousel/i }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /reprendre le carousel/i })).toBeInTheDocument(),
    );
  });

  it("affiche le hero avec un seul jeu (slides.length=1 cas dégénéré)", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [gamesWithHero[0]] }),
      ),
    );
    renderRoute([{ path: "/", element: <HomeHero /> }]);
    await waitFor(
      () =>
        expect(
          screen.getByRole("heading", { name: /hollow knight/i, level: 1 }),
        ).toBeInTheDocument(),
      { timeout: 3000 },
    );
    // Pas de prev/next quand slides.length <= 1.
    expect(screen.queryByRole("button", { name: /jeu précédent/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /jeu suivant/i })).not.toBeInTheDocument();
  });

  it("rend un fallback si pas de jeux avec HERO asset", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([{ path: "/", element: <HomeHero /> }]);
    // Pas de heading featured car aucune slide.
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /hollow knight/i })).not.toBeInTheDocument();
    });
  });
});

it("permet de choisir le jeu à la une avec les flèches du clavier", async () => {
  server.use(
    http.get("*/v1/games/", () =>
      HttpResponse.json({ count: 3, next: null, previous: null, results: gamesWithHero }),
    ),
  );
  const user = userEvent.setup();
  renderRoute([{ path: "/", element: <HomeHero /> }]);
  const first = await screen.findByRole("tab", { name: /Hollow Knight/i });
  first.focus();
  await user.keyboard("{ArrowLeft}");
  const last = screen.getByRole("tab", { name: /Stardew Valley/i });
  expect(last).toHaveFocus();
  expect(last).toHaveAttribute("aria-selected", "true");
  expect(first).toHaveAttribute("tabindex", "-1");
  await user.keyboard("{Home}");
  expect(first).toHaveFocus();
});
