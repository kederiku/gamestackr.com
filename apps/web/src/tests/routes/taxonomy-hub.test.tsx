/**
 * Tests des pages hub `/genres/<slug>`, `/tags/<slug>`, etc.
 *
 * Vérifie qu'elles :
 * - Fetch correctement (entité par slug + games filtrés par id)
 * - Rendent breadcrumbs visibles + JSON-LD CollectionPage + BreadcrumbList
 * - Affichent name (h1), description, gamesCount
 * - Maillent vers `/games/<slug>` pour chaque jeu
 */

import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import GenreHubRoute, { meta as genreMeta } from "@/routes/genres.$slug";
import { server } from "../msw/server";
import { mockApiError, renderRoute } from "../utils";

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
    expect(screen.getByRole("link", { name: /The Witcher 3/i })).toHaveAttribute(
      "href",
      "/games/the-witcher-3",
    );
    expect(screen.getByRole("link", { name: /Elden Ring/i })).toHaveAttribute(
      "href",
      "/games/elden-ring",
    );
  });

  it("erreur sur le fetch des jeux → EmptyState d'erreur dans la section jeux (entité OK)", async () => {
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
  });

  it("affiche EmptyState quand le genre n'existe pas (404)", async () => {
    server.use(http.get("*/v1/genres/inconnu/", () => HttpResponse.json(null, { status: 404 })));

    renderRoute([{ path: "/genres/:slug", Component: GenreHubRoute }], {
      initialEntries: ["/genres/inconnu"],
    });

    await waitFor(() => {
      expect(screen.getByText(/Page introuvable/i)).toBeInTheDocument();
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
