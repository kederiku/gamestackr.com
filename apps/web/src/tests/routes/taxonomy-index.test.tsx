import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import GenresIndexRoute from "@/routes/genres";
import StudiosIndexRoute from "@/routes/studios";
import TagsIndexRoute from "@/routes/tags";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

const genresPaginated = {
  count: 3,
  next: null,
  previous: null,
  results: [
    { id: 1, name: "Action", slug: "action" },
    { id: 2, name: "RPG", slug: "rpg", games_count: 21 },
    { id: 3, name: "Strategy", slug: "strategy" },
  ],
};

const studiosWithGames = {
  count: 2,
  next: null,
  previous: null,
  results: [
    { id: 10, name: "FromSoftware", slug: "fromsoftware" },
    { id: 11, name: "Bandai Namco", slug: "bandai-namco" },
  ],
};

describe("Genres index page", () => {
  it("permet de relancer la requête après une erreur", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/genres/", () => new HttpResponse(null, { status: 503 }), { once: true }),
      http.get("*/v1/genres/", () => HttpResponse.json(genresPaginated)),
    );
    renderRoute([{ path: "/genres", Component: GenresIndexRoute }], {
      initialEntries: ["/genres"],
    });
    await user.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("link", { name: "Action" })).toBeVisible();
  });

  it("distingue une recherche sans résultat et rétablit les genres avec Échap", async () => {
    const user = userEvent.setup();
    server.use(http.get("*/v1/genres/", () => HttpResponse.json(genresPaginated)));
    renderRoute([{ path: "/genres", Component: GenresIndexRoute }], {
      initialEntries: ["/genres"],
    });
    const input = await screen.findByRole("searchbox", { name: "Rechercher un genre" });
    await user.type(input, "fantôme");
    expect(screen.getByText("Aucun genre trouvé")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");
    expect(screen.getByRole("link", { name: "Action" })).toBeVisible();
  });

  it("liste tous les genres triés alphabétiquement avec liens vers les hubs", async () => {
    server.use(
      http.get("*/v1/genres/", ({ request }) => {
        // Le hook useGenres appelle /v1/genres/?ordering=name avec fetchAllPages.
        const url = new URL(request.url);
        if (url.searchParams.get("ordering") === "name") {
          return HttpResponse.json(genresPaginated);
        }
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );

    renderRoute([{ path: "/genres", Component: GenresIndexRoute }], {
      initialEntries: ["/genres"],
    });

    // H1
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Genres");
    });

    // Compteur
    expect(screen.getByText("3 genres")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "RPG 21 jeux" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Action" })).toBeVisible();

    // Tri alphabétique : Action vient avant RPG vient avant Strategy
    const links = screen.getAllByRole("link");
    const taxoLinks = links.filter((l) => l.getAttribute("href")?.startsWith("/genres/"));
    expect(taxoLinks.map((l) => l.getAttribute("href"))).toEqual([
      "/genres/action",
      "/genres/rpg",
      "/genres/strategy",
    ]);

    // Breadcrumbs visibles
    const nav = screen.getByRole("navigation", { name: "Fil d'Ariane" });
    expect(nav).toHaveTextContent("Accueil");
    expect(nav).toHaveTextContent("Genres");
  });
});

describe("Tags index page", () => {
  it("filtre localement sans accents, annonce le nombre de tags et redonne le focus après effacement", async () => {
    const user = userEvent.setup();
    const results = [
      { id: 1, name: "Réflexion", slug: "reflexion", games_count: 7 },
      { id: 2, name: "Solo", slug: "solo", games_count: 1 },
    ];
    server.use(http.get("*/v1/tags/", () => HttpResponse.json({ results, next: null, count: 2 })));
    renderRoute([{ path: "/tags", Component: TagsIndexRoute }], { initialEntries: ["/tags"] });
    const input = await screen.findByRole("searchbox", { name: "Rechercher un tag" });
    await user.type(input, " REFL ");
    expect(screen.getByRole("status")).toHaveTextContent("1 tag");
    expect(screen.getByRole("link", { name: /Réflexion/ })).toHaveAttribute(
      "href",
      "/tags/reflexion",
    );
    expect(screen.queryByRole("link", { name: /Solo/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Effacer la recherche" }));
    expect(input).toHaveFocus();
    expect(input).toHaveValue("");
    expect(screen.getByRole("status")).toHaveTextContent("2 tags");
    expect(screen.getByRole("link", { name: "Solo 1 jeu" })).toBeVisible();
  });
});

describe("Studios index page", () => {
  it("appelle /v1/companies/?has_games=true (filtre serveur)", async () => {
    let capturedHasGames: string | null = null;
    server.use(
      http.get("*/v1/companies/", ({ request }) => {
        const url = new URL(request.url);
        capturedHasGames = url.searchParams.get("has_games");
        return HttpResponse.json(studiosWithGames);
      }),
    );

    renderRoute([{ path: "/studios", Component: StudiosIndexRoute }], {
      initialEntries: ["/studios"],
    });

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Studios");
    });
    // Le filtre serveur a bien été passé : pas d'index avec studios orphelins.
    expect(capturedHasGames).toBe("true");
  });

  it("rend les studios triés alphabétiquement avec slugs corrects", async () => {
    server.use(http.get("*/v1/companies/", () => HttpResponse.json(studiosWithGames)));

    renderRoute([{ path: "/studios", Component: StudiosIndexRoute }], {
      initialEntries: ["/studios"],
    });

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /Bandai Namco/i })).toHaveAttribute(
        "href",
        "/studios/bandai-namco",
      );
    });
    // Bandai vient avant FromSoftware (alpha)
    const links = screen.getAllByRole("link");
    const studioHrefs = links
      .map((l) => l.getAttribute("href"))
      .filter((h): h is string => !!h && h.startsWith("/studios/"));
    expect(studioHrefs).toEqual(["/studios/bandai-namco", "/studios/fromsoftware"]);
  });
});
