import { HydrationBoundary } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeHero } from "@/components/home/HomeHero";
import { prefetchHome } from "@/lib/routeData";
import { server } from "../../msw/server";
import { renderRoute, withQueryClientAndRouter } from "../../utils";

// Fixture : 3 jeux avec HERO assets pour alimenter le carrousel.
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

afterEach(() => {
  vi.unstubAllGlobals();
});

const recentGames = http.get("*/v1/games/", () =>
  HttpResponse.json({ count: 3, next: null, previous: null, results: gamesWithHero }),
);

async function renderCarousel() {
  server.use(recentGames);
  renderRoute([{ path: "/", element: <HomeHero /> }]);
  return screen.findByRole("tabpanel", { name: /Hollow Knight/i });
}

describe("HomeHero — rendu et carrousel", () => {
  it("livre un panorama statique avec son lien de fiche dès le rendu serveur", async () => {
    server.use(
      recentGames,
      http.get("*/v1/games/hollow-knight/", () => HttpResponse.json(gamesWithHero[0])),
    );
    const { dehydratedState } = await prefetchHome();
    const html = renderToString(
      withQueryClientAndRouter(
        <HydrationBoundary state={dehydratedState}>
          <HomeHero />
        </HydrationBoundary>,
      ),
    );
    expect(html).toContain("Hollow Knight</h1>");
    expect(html).toContain('href="/games/hollow-knight"');
    expect(html).not.toContain("Mettre en pause");
  });

  it("rend le hero avec la première slide", async () => {
    await renderCarousel();
    expect(screen.getByRole("heading", { name: /hollow knight/i, level: 1 })).toBeVisible();
  });

  it("change la cible du marque-page sans revérifier la session à chaque rotation", async () => {
    let checks = 0;
    server.use(
      http.get("*/v1/me/", () => {
        checks++;
        return HttpResponse.json({}, { status: 401 });
      }),
      http.post("*/v1/auth/web/refresh/", () => HttpResponse.json({}, { status: 401 })),
    );
    const user = userEvent.setup();
    await renderCarousel();
    const button = screen.getByRole("button", { name: "Sauvegarder" });
    await waitFor(() => expect(button).toHaveAttribute("aria-busy", "false"));
    await user.click(screen.getByRole("tab", { name: /Celeste/ }));
    expect(screen.getByRole("link", { name: /Voir la fiche de Celeste/i })).toHaveAttribute(
      "href",
      "/games/celeste",
    );
    expect(checks).toBe(1);
    expect(screen.getByRole("button", { name: "Sauvegarder" })).toBe(button);
  });

  it("affiche région avec aria-roledescription 'carrousel'", async () => {
    await renderCarousel();
    const region = screen.getByRole("region", { name: /jeux à découvrir/i });
    expect(region).toHaveAttribute("aria-roledescription", "carrousel");
  });

  it("CTA 'Voir la fiche' navigue vers /games/:slug du slide courant", async () => {
    await renderCarousel();
    expect(screen.getByRole("link", { name: /Voir la fiche/i })).toHaveAttribute(
      "href",
      "/games/hollow-knight",
    );
  });

  it("bouton 'Mettre en pause' bascule en 'Reprendre' au click", async () => {
    const user = userEvent.setup();
    await renderCarousel();
    await user.click(screen.getByRole("button", { name: /mettre en pause le carrousel/i }));
    expect(screen.getByRole("button", { name: /reprendre le carrousel/i })).toBeVisible();
  });

  it("met en pause au survol de la souris et reprend à sa sortie", async () => {
    const user = userEvent.setup();
    const panel = await renderCarousel();
    await user.hover(panel);
    expect(panel).toHaveAttribute("aria-live", "polite");
    await user.unhover(panel);
    expect(panel).toHaveAttribute("aria-live", "off");
  });

  it("suspend toute la section hors écran et conserve la pause manuelle au retour", async () => {
    let report: (entries: { isIntersecting: boolean }[]) => void;
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof report) {
          report = callback;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    server.use(recentGames);
    const { unmount } = renderRoute([{ path: "/", element: <HomeHero /> }]);
    const panel = await screen.findByRole("tabpanel");
    const section = screen.getByRole("region", { name: /jeux à découvrir/i });
    expect(observe).toHaveBeenCalledWith(section);
    act(() => report([{ isIntersecting: false }]));
    expect(panel).toHaveAttribute("aria-live", "polite");
    act(() => report([{ isIntersecting: true }]));
    expect(panel).toHaveAttribute("aria-live", "off");

    fireEvent.click(screen.getByRole("button", { name: /mettre en pause/i }));
    fireEvent.click(screen.getByRole("tab", { name: /Celeste/i }));
    act(() => report([{ isIntersecting: false }]));
    act(() => report([{ isIntersecting: true }]));
    expect(panel).toHaveAttribute("aria-live", "polite");
    fireEvent.click(screen.getByRole("button", { name: /reprendre le carrousel/i }));
    expect(panel).toHaveAttribute("aria-live", "off");
    expect(observe).toHaveBeenCalledTimes(1);
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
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
    expect(screen.getByRole("region", { name: "Jeux à découvrir" })).not.toHaveAttribute(
      "aria-roledescription",
    );
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pause le carrousel/i })).not.toBeInTheDocument();
  });

  it("garde un titre de page au chargement et quand le panorama est vide", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([{ path: "/", element: <HomeHero /> }]);
    expect(screen.getByRole("heading", { name: "Accueil", level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
    expect(screen.queryByRole("region", { name: "Jeux à découvrir" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Accueil", level: 1 })).toBeInTheDocument();
  });
});

it("permet de choisir le jeu à la une avec les flèches du clavier", async () => {
  const user = userEvent.setup();
  const panel = await renderCarousel();
  const first = screen.getByRole("tab", { name: /Hollow Knight/i });
  act(() => first.focus());
  await user.keyboard("{ArrowLeft}");
  const last = screen.getByRole("tab", { name: /Stardew Valley/i });
  expect(last).toHaveFocus();
  expect(last).toHaveAttribute("aria-selected", "true");
  expect(panel).toHaveAttribute("aria-live", "polite");
  expect(first).toHaveAttribute("tabindex", "-1");
  await user.keyboard("{Home}");
  expect(first).toHaveFocus();
});

it("propose d’abord la pause, puis la sélection et la fiche choisie sans intercepter Alt+flèche", async () => {
  const user = userEvent.setup();
  await renderCarousel();
  await user.tab();
  expect(screen.getByRole("button", { name: /mettre en pause/i })).toHaveFocus();
  await user.tab();
  const first = screen.getByRole("tab", { name: /Hollow Knight/i });
  expect(first).toHaveFocus();
  await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");
  expect(first).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  await user.tab();
  expect(screen.getByRole("link", { name: "Voir la fiche de Celeste" })).toHaveFocus();
});

it("change de fiche au balayage horizontal et préserve le défilement vertical", async () => {
  const panel = await renderCarousel();
  const swipe = (x: number, y: number) => {
    fireEvent.touchStart(panel, { touches: [{ clientX: 120, clientY: 100 }] });
    expect(panel).toHaveAttribute("aria-live", "polite");
    fireEvent.touchEnd(panel, { changedTouches: [{ clientX: x, clientY: y }] });
    expect(panel).toHaveAttribute("aria-live", "off");
  };
  swipe(55, 240);
  expect(screen.getByRole("heading", { name: "Hollow Knight" })).toBeVisible();
  swipe(20, 98);
  expect(screen.getByRole("tab", { name: /Celeste/i })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("link", { name: /Voir la fiche/i })).toHaveAttribute(
    "href",
    "/games/celeste",
  );
  swipe(238, 102);
  swipe(238, 102);
  expect(screen.getByRole("heading", { name: "Stardew Valley" })).toBeVisible();
});

it("ignore les gestes interrompus et ceux commencés sur un lien", async () => {
  const panel = await renderCarousel();
  const link = screen.getByRole("link", { name: /Voir la fiche/i });
  fireEvent.touchStart(link, { touches: [{ clientX: 120, clientY: 100 }] });
  fireEvent.touchEnd(link, { changedTouches: [{ clientX: 20, clientY: 100 }] });
  fireEvent.touchStart(panel, { touches: [{ clientX: 120, clientY: 100 }] });
  fireEvent.touchCancel(panel);
  expect(panel).toHaveAttribute("aria-live", "off");
  expect(screen.getByRole("heading", { name: "Hollow Knight" })).toBeVisible();
});

function mockMotionPreference() {
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => media);
  return (reduced: boolean) => {
    act(() => {
      media.matches = reduced;
      media.dispatchEvent(new Event("change"));
    });
  };
}

it("transfère le focus de Pause à l’onglet actif si le mouvement est réduit", async () => {
  const setReduced = mockMotionPreference();
  const user = userEvent.setup();
  const panel = await renderCarousel();
  act(() => screen.getByRole("tab", { name: /Hollow Knight/i }).focus());
  await user.keyboard("{ArrowRight}");
  const selected = screen.getByRole("tab", { name: /Celeste/i });
  await user.tab({ shift: true });
  expect(screen.getByRole("button", { name: /mettre en pause/i })).toHaveFocus();

  setReduced(true);
  expect.soft(selected).toHaveFocus();
  await user.tab({ shift: true });
  setReduced(false);
  expect(panel).toHaveAttribute("aria-live", "off");
});

it("garde la sélection manuelle quand le mouvement est réduit en cours de lecture", async () => {
  const setReduced = mockMotionPreference();
  const panel = await renderCarousel();
  expect(panel).toHaveAttribute("aria-live", "off");
  setReduced(true);
  expect(document.body).toHaveFocus();
  expect(panel).toHaveAttribute("aria-live", "polite");
  expect(screen.queryByRole("button", { name: /pause le carrousel/i })).toBeNull();
  fireEvent.click(screen.getByRole("tab", { name: /Celeste/i }));
  expect(screen.getByRole("heading", { name: "Celeste" })).toBeVisible();
});
