/**
 * Tests des pages hub `/genres/<slug>`, `/tags/<slug>`, etc.
 *
 * Vérifie qu'elles :
 * - Fetch correctement (entité par slug + games filtrés par id)
 * - Rendent breadcrumbs visibles + JSON-LD CollectionPage + BreadcrumbList
 * - Affichent name (h1), description, gamesCount
 * - Maillent vers `/games/<slug>` pour chaque jeu
 */

import { taxonomyHubs } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { Outlet } from "react-router";
import { describe, expect, it } from "vitest";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import AgeRatingHubRoute from "@/routes/age-ratings.$slug";
import FranchiseHubRoute from "@/routes/franchises.$slug";
import GenreHubRoute, { meta as genreMeta } from "@/routes/genres.$slug";
import PlatformHubRoute from "@/routes/platforms.$slug";
import TagHubRoute from "@/routes/tags.$slug";
import { server } from "../msw/server";
import { buildFakeGame, mockApiError, renderRoute } from "../utils";

const fakeRpgGenre = {
  id: 1,
  name: "RPG",
  slug: "rpg",
  description: "Role-playing games où on incarne un personnage.",
  games_count: 2,
};

const fakeGamesByGenre = {
  count: 2,
  next: null,
  previous: null,
  results: [
    {
      id: 10,
      name: "The Witcher 3",
      slug: "the-witcher-3",
      description: "",
      genres: [],
      franchises: [],
      tags: [],
      assets: [],
      created_at: "2026-01-01T00:00:00Z",
    },
    {
      id: 11,
      name: "Elden Ring",
      slug: "elden-ring",
      description: "",
      genres: [],
      franchises: [],
      tags: [],
      assets: [],
      created_at: "2026-02-01T00:00:00Z",
    },
  ],
};

describe("Pagination des jeux", () => {
  it("complète la grille SSR à la demande en conservant filtre, tri et curseur", async () => {
    const user = userEvent.setup();
    const requests: string[] = [];
    const next = "/v1/games/?genre=1&ordering=-created_at&cursor=abc%3D";
    const [first, second] = fakeGamesByGenre.results;
    server.use(
      http.get("*/v1/genres/rpg/", () => HttpResponse.json(fakeRpgGenre)),
      http.get("*/v1/games/", ({ request }) => {
        const url = new URL(request.url);
        requests.push(url.pathname + url.search);
        return HttpResponse.json(
          url.searchParams.has("cursor")
            ? { next: null, results: [second] }
            : { next: `https://api.example.org${next}`, results: [first] },
        );
      }),
    );

    const { dehydratedState } = await prefetchTaxonomyHub(taxonomyHubs.genres, "rpg");
    renderRoute(
      [
        {
          element: (
            <HydrationBoundary state={dehydratedState}>
              <Outlet />
            </HydrationBoundary>
          ),
          children: [{ path: "/genres/:slug", Component: GenreHubRoute }],
        },
      ],
      { initialEntries: ["/genres/rpg"] },
    );

    expect(screen.getByRole("link", { name: /The Witcher 3/ })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 jeu sur 2");
    expect(requests).toEqual(["/v1/games/?genre=1&ordering=-created_at"]);
    await user.click(screen.getByRole("button", { name: /Voir plus de jeux/ }));
    expect(await screen.findByRole("link", { name: /Elden Ring/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /The Witcher 3/ })).toBeInTheDocument();
    expect(requests).toEqual(["/v1/games/?genre=1&ordering=-created_at", next]);
    expect(screen.getByRole("status")).toHaveTextContent("2 jeux sur 2");
    expect(screen.queryByRole("button", { name: /Voir plus de jeux/ })).not.toBeInTheDocument();
  });

  it("ordonne la franchise par année de sortie dès la première requête", async () => {
    const requests: string[] = [];
    server.use(
      http.get("*/v1/franchises/serie/", () =>
        HttpResponse.json({ id: 42, name: "Série", games_count: 2 }),
      ),
      http.get("*/v1/games/", ({ request }) => {
        requests.push(new URL(request.url).search);
        return HttpResponse.json(fakeGamesByGenre);
      }),
    );
    renderRoute([{ path: "/franchises/:slug", Component: FranchiseHubRoute }], {
      initialEntries: ["/franchises/serie"],
    });
    expect(await screen.findByRole("link", { name: /Elden Ring/ })).toBeInTheDocument();
    expect(requests).toEqual(["?franchise=42&ordering=first_release_year"]);
  });

  it("efface la recherche quand un lien rouvre la même franchise sans filtre", async () => {
    server.use(
      http.get("*/v1/franchises/serie/", () =>
        HttpResponse.json({ id: 42, name: "Série", games_count: 2 }),
      ),
      http.get("*/v1/games/", () => HttpResponse.json(fakeGamesByGenre)),
    );
    const { router } = renderRoute([{ path: "/franchises/:slug", Component: FranchiseHubRoute }], {
      initialEntries: ["/franchises/serie?search=elden"],
    });
    await screen.findByRole("link", { name: /Elden Ring/ });
    const search = screen.getByRole("searchbox", { name: /franchise/ });
    expect(search).toHaveValue("elden");
    expect(screen.queryByRole("link", { name: /Witcher/ })).not.toBeInTheDocument();
    await act(async () => {
      await router.navigate("/franchises/serie");
    });
    expect(search).toHaveValue("");
    expect(screen.getByRole("link", { name: /Witcher/ })).toBeInTheDocument();
  });

  it("cherche au-delà de la première page et suit le curseur filtré en vue liste", async () => {
    const user = userEvent.setup();
    const requests: URLSearchParams[] = [];
    server.use(
      http.get("*/v1/franchises/serie/", () =>
        HttpResponse.json({ id: 42, name: "Série", games_count: 40 }),
      ),
      http.get("*/v1/games/", ({ request }) => {
        const params = new URL(request.url).searchParams;
        requests.push(params);
        if (!params.has("category"))
          return HttpResponse.json({
            next: "/v1/games/?franchise=42&cursor=page2",
            results: [fakeGamesByGenre.results[0]],
          });
        const more = params.has("cursor");
        return HttpResponse.json({
          next: more
            ? null
            : "/v1/games/?franchise=42&category=DLC&ordering=name&search=bonus&cursor=suite",
          results: [
            buildFakeGame({
              id: more ? 4 : 3,
              name: more ? "Bonus B" : "Bonus A",
              slug: more ? "b" : "a",
              category: "DLC",
            }),
          ],
        });
      }),
    );
    renderRoute([{ path: "/franchises/:slug", Component: FranchiseHubRoute }], {
      initialEntries: ["/franchises/serie?category=DLC&sort=alpha&search=bonus&view=list"],
    });
    expect(await screen.findByRole("heading", { level: 3, name: "Bonus A" })).toBeInTheDocument();
    expect(screen.queryByText(/sur 40/)).not.toBeInTheDocument();
    expect(Object.fromEntries(requests[1] ?? [])).toEqual({
      franchise: "42",
      category: "DLC",
      ordering: "name",
      search: "bonus",
    });
    const more = screen.getByRole("button", { name: /Voir plus de jeux/ });
    more.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("link", { name: /Bonus B/ })).toHaveFocus();
    expect(requests[2]?.get("cursor")).toBe("suite");
  });

  it("garde la grille de franchise en cas d'échec et relance uniquement la page manquante", async () => {
    const user = userEvent.setup();
    const cursors: (string | null)[] = [];
    server.use(
      http.get("*/v1/franchises/serie/", () =>
        HttpResponse.json({ id: 42, name: "Série", games_count: 2 }),
      ),
      http.get("*/v1/games/", ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursors.push(cursor);
        if (!cursor)
          return HttpResponse.json({
            next: "/v1/games/?franchise=42&ordering=first_release_year&cursor=suite",
            results: [fakeGamesByGenre.results[0]],
          });
        if (cursors.length === 2) return new HttpResponse(null, { status: 503 });
        return HttpResponse.json({ next: null, results: [fakeGamesByGenre.results[1]] });
      }),
    );
    renderRoute([{ path: "/franchises/:slug", Component: FranchiseHubRoute }], {
      initialEntries: ["/franchises/serie"],
    });

    await user.click(await screen.findByRole("button", { name: /Voir plus de jeux/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de charger la suite");
    expect(screen.getByRole("link", { name: /The Witcher 3/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("link", { name: /Elden Ring/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(cursors).toEqual([null, "suite", "suite"]);
  });

  it("au clavier, place le focus sur le premier nouveau jeu de chaque page", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/age-ratings/pegi-18/", () =>
        HttpResponse.json({ id: 8, label: "PEGI 18", games_count: 3 }),
      ),
      http.get("*/v1/games/", ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get("age_rating") !== "8") return new HttpResponse(null, { status: 400 });
        const n = Number(params.get("cursor") ?? 1);
        return HttpResponse.json({
          next: n < 3 ? `/v1/games/?age_rating=8&ordering=-created_at&cursor=${n + 1}` : null,
          results: [buildFakeGame({ id: n, slug: `jeu-${n}`, name: `Jeu ${n}` })],
        });
      }),
    );
    renderRoute([{ path: "/age-ratings/:slug", Component: AgeRatingHubRoute }], {
      initialEntries: ["/age-ratings/pegi-18"],
    });

    (await screen.findByRole("button", { name: /Voir plus de jeux/ })).focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("link", { name: /Jeu 2/ })).toHaveFocus();
    await user.tab();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("link", { name: /Jeu 3/ })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("3 jeux sur 3");
  });

  it.each([
    ["platforms", PlatformHubRoute, "platform"],
    ["tags", TagHubRoute, "tag"],
  ] as const)("suit le curseur de %s même quand le compteur est périmé", async (path, Component, filter) => {
    const user = userEvent.setup();
    server.use(
      http.get(`*/v1/${path}/test/`, () =>
        HttpResponse.json({ id: 3, name: "Test", games_count: 1 }),
      ),
      http.get("*/v1/games/", ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get(filter) !== "3") return new HttpResponse(null, { status: 400 });
        return HttpResponse.json(
          params.has("cursor")
            ? {
                next: null,
                results: [fakeGamesByGenre.results[1], buildFakeGame({ slug: undefined })],
              }
            : {
                next: `/v1/games/?${filter}=3&ordering=-created_at&cursor=more`,
                results: [fakeGamesByGenre.results[0]],
              },
        );
      }),
    );
    renderRoute([{ path: `/${path}/:slug`, Component }], { initialEntries: [`/${path}/test`] });
    const button = await screen.findByRole("button", { name: /Voir plus de jeux/ });
    expect(screen.getByRole("status")).toHaveTextContent(/^1 jeu$/);
    await user.click(button);
    expect(await screen.findByRole("link", { name: /Elden Ring/ })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/^2 jeux$/);
    expect(screen.queryByRole("button", { name: /Voir plus de jeux/ })).not.toBeInTheDocument();
  });
});

describe("Genre hub page", () => {
  it("rend H1 + description + games_count + grid des jeux", async () => {
    server.use(
      http.get("*/v1/genres/rpg/", () => HttpResponse.json(fakeRpgGenre)),
      http.get("*/v1/games/", ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("genre") === "1") {
          return HttpResponse.json(fakeGamesByGenre);
        }
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );

    renderRoute([{ path: "/genres/:slug", Component: GenreHubRoute }], {
      initialEntries: ["/genres/rpg"],
    });

    // H1 = nom du genre
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("RPG");
    });

    // Description rendue
    expect(screen.getByText("Role-playing games où on incarne un personnage.")).toBeInTheDocument();

    // Compteur affiché
    expect(screen.getByText("2 jeux")).toBeInTheDocument();

    // Breadcrumbs visibles : Accueil > Explorer > Genres > RPG
    const nav = screen.getByRole("navigation", { name: "Fil d'Ariane" });
    expect(nav).toBeInTheDocument();
    expect(nav).toHaveTextContent("Accueil");
    expect(nav).toHaveTextContent("Catalogue");
    expect(nav).toHaveTextContent("Genres");

    // Maillage : chaque GameCard pointe vers /games/<slug>
    expect(await screen.findByRole("link", { name: /The Witcher 3/i })).toHaveAttribute(
      "href",
      "/games/the-witcher-3",
    );
    expect(screen.getByRole("link", { name: /Elden Ring/i })).toHaveAttribute(
      "href",
      "/games/elden-ring",
    );
  });

  it("permet de relancer la première page en cas d'erreur dans la section jeux", async () => {
    const user = userEvent.setup();
    // Le genre se charge mais les jeux échouent (500). On doit voir l'erreur
    // de section, pas le "aucun jeu rattaché" trompeur — et l'entité (H1)
    // reste affichée puisque seul le fetch secondaire a planté.
    server.use(http.get("*/v1/genres/rpg/", () => HttpResponse.json(fakeRpgGenre)));
    mockApiError("get", "/v1/games/", 500);

    renderRoute([{ path: "/genres/:slug", Component: GenreHubRoute }], {
      initialEntries: ["/genres/rpg"],
    });

    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("RPG"));
    await waitFor(() => expect(screen.getByText(/erreur de chargement/i)).toBeInTheDocument());
    expect(screen.queryByText(/aucun jeu pour le moment/i)).not.toBeInTheDocument();

    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.get("*/v1/games/", async () => {
        await pending;
        return HttpResponse.json(fakeGamesByGenre);
      }),
    );
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    try {
      expect(await screen.findByRole("status")).toHaveAccessibleName("Chargement des jeux");
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("RPG");
    } finally {
      finish();
    }
    expect(await screen.findByRole("link", { name: /The Witcher 3/ })).toBeInTheDocument();
    expect(screen.queryByText(/erreur de chargement/i)).not.toBeInTheDocument();
  });

  it("distingue la panne de la catégorie supprimée et permet de reprendre", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/genres/rpg/", () => new HttpResponse(null, { status: 503 }), { once: true }),
    );
    renderRoute([{ path: "/genres/:slug", Component: GenreHubRoute }], {
      initialEntries: ["/genres/rpg"],
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(/chargement/i);
    expect(screen.queryByText("Page introuvable")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Metroidvania" })).toBeVisible();
  });

  it("affiche EmptyState quand le genre n'existe pas (404)", async () => {
    server.use(http.get("*/v1/genres/inconnu/", () => HttpResponse.json(null, { status: 404 })));

    renderRoute([{ path: "/genres/:slug", Component: GenreHubRoute }], {
      initialEntries: ["/genres/inconnu"],
    });

    await waitFor(() => {
      expect(screen.getByText(/Page introuvable/i)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Genres/ })).toHaveAttribute("href", "/genres");
    });
  });

  it("expose le head via le `meta` export (title + description)", () => {
    // Le head est désormais émis AU BUILD via le `meta` export (rendu par
    // <Meta/>), plus par un effet client → on teste la fonction directement.
    const descriptors = genreMeta({
      data: { taxonomy: fakeRpgGenre, games: fakeGamesByGenre.results, dehydratedState: undefined },
      params: { slug: "rpg" },
    } as never);
    const title = descriptors.find((d) => "title" in d) as { title?: string } | undefined;
    expect(title?.title).toContain("RPG");
    expect(title?.title).toContain("Gamestackr");
    const desc = descriptors.find((d) => (d as { name?: string }).name === "description") as
      | { content?: string }
      | undefined;
    expect(desc?.content).toContain("Role-playing");
  });
});
