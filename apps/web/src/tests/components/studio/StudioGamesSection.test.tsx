/**
 * Tests StudioGamesSection — orchestrateur des jeux d'une fiche studio.
 *
 * Cas couverts :
 *  1. totalCount===0 → rend null (pas de section)
 *  2. Filtre par rôle : seules les décennies correspondant au rôle apparaissent,
 *     triées DESC (2020 avant 2010)
 *  3. Ouverture par défaut de la décennie la plus récente quand localStorage vierge
 *  4. Persistance localStorage : toggle d'une décennie → la clé studioGamesDecadesKey
 *     contient le nouvel état
 *  5. loadDecadeState ne crashe pas sur JSON corrompu (branche try/catch → {})
 *  6. Recherche sur tout le catalogue sans modifier les préférences
 *  7. decadeFilter actif → seule cette décennie est rendue
 *
 * Stratégie : le vrai StudioGamesDecadeBlock est rendu. On l'identifie via les
 * boutons « Années <decade> » (aria-expanded) qu'il expose, et on supprime les
 * sous-requêtes fetch en utilisant MSW.
 */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { StudioGamesSection } from "@/components/studio/StudioGamesSection";
import { studioGamesDecadesKey } from "@/lib/storageKeys";
import { server } from "../../msw/server";
import { mockLocalStorageFailure, renderRoute, withQueryClientAndRouter } from "../../utils";

// ---------------------------------------------------------------------------
// Fixtures MSW
// ---------------------------------------------------------------------------

/** Répond 0 résultats aux endpoints de jeux (évite des erreurs réseau dans
 *  les sous-requêtes des blocks ouverts). */
function mockEmptyGames() {
  const empty = { count: 0, next: null, previous: null, results: [] };
  server.use(
    http.get("*/v1/companies/*/developed-games/", () => HttpResponse.json(empty)),
    http.get("*/v1/companies/*/published-games/", () => HttpResponse.json(empty)),
  );
}

/** Renvoie les décennies factices pour le slug donné. */
function mockDecades(slug = "team-cherry") {
  server.use(
    http.get(`*/v1/companies/${slug}/games-decades/`, () =>
      HttpResponse.json([
        { decade: 2020, role: "DEVELOPER", count: 3 },
        { decade: 2010, role: "DEVELOPER", count: 5 },
        { decade: 2010, role: "PUBLISHER", count: 2 },
        { decade: 2000, role: "PUBLISHER", count: 1 },
      ]),
    ),
  );
}

beforeEach(() => {
  localStorage.clear();
  mockEmptyGames();
});

describe("StudioGamesSection — chargement des décennies", () => {
  const section = <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />;
  const endpoint = "*/v1/companies/team-cherry/games-decades/";

  it("annonce le chargement, puis permet de réessayer sans perdre la section", async () => {
    const user = userEvent.setup();
    mockDecades();
    server.use(http.get(endpoint, () => HttpResponse.error(), { once: true }));
    render(withQueryClientAndRouter(section));
    const title = screen.getByRole("heading", { name: /Jeux développés/i });
    expect(screen.getByRole("status", { name: /chargement des jeux/i })).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("button", { name: /Années 2010/ })).toBeVisible();
    expect(title).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("présente les jeux sans filtre de décennie si aucune année n’est renseignée", async () => {
    server.use(
      http.get(endpoint, () => HttpResponse.json([])),
      http.get("*/v1/companies/team-cherry/developed-games/", ({ request }) => {
        expect(new URL(request.url).searchParams.has("decade")).toBe(false);
        return HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [{ id: 1, name: "Hades", slug: "hades", assets: [], first_release_year: null }],
        });
      }),
    );
    render(withQueryClientAndRouter(section));
    expect(await screen.findByRole("link", { name: /Hades/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Années/ })).toBeNull();
  });

  it("laisse les décennies consultables quand le stockage est bloqué", async () => {
    mockDecades();
    const restore = mockLocalStorageFailure();
    try {
      render(withQueryClientAndRouter(section));
      expect(await screen.findByRole("button", { name: /Années 2010/ })).toBeVisible();
    } finally {
      restore();
    }
  });
});

// ---------------------------------------------------------------------------
// Cas 1 — totalCount===0 → rend null
// ---------------------------------------------------------------------------

describe("StudioGamesSection — totalCount===0", () => {
  it("ne rend rien quand totalCount est 0", () => {
    mockDecades();
    const { container } = render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={0} publishedCount={0} />,
      ),
    );
    expect(container.firstChild).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Cas 2 — filtre par rôle, tri DESC
// ---------------------------------------------------------------------------

describe("StudioGamesSection — filtre par rôle et tri DESC", () => {
  it("Anciens présente la première décennie puis Récents respecte les replis explicites", async () => {
    const user = userEvent.setup();
    mockDecades();
    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
      ),
    );
    const latest = await screen.findByRole("button", { name: /Années 2020/ });
    const oldest = screen.getByRole("button", { name: /Années 2010/ });
    await user.click(screen.getByRole("button", { name: "Anciens" }));
    expect(screen.getAllByRole("button", { name: /Années / })[0]).toBe(oldest);
    expect(oldest).toHaveAttribute("aria-expanded", "true");
    expect(latest).toHaveAttribute("aria-expanded", "false");
    await user.click(oldest);
    await user.click(screen.getByRole("button", { name: "Récents" }));
    expect(screen.getAllByRole("button", { name: /Années / })[0]).toBe(latest);
    expect(latest).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("button", { name: "Anciens" }));
    expect(oldest).toHaveAttribute("aria-expanded", "false");
  });

  it("seules les décennies DEVELOPER apparaissent, triées 2020 avant 2010", async () => {
    mockDecades();

    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
      ),
    );

    // Le vrai StudioGamesDecadeBlock rend un bouton "Années <decade>"
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /années 2020/i })).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /années 2010/i })).toBeInTheDocument();

    // Aucune décennie PUBLISHER (2000) ne doit apparaître
    expect(screen.queryByRole("button", { name: /années 2000/i })).not.toBeInTheDocument();

    // Vérifier l'ordre DOM : 2020 précède 2010
    const buttons = screen.getAllByRole("button", { name: /années \d{4}/i });
    expect(buttons[0]).toHaveTextContent("2020");
    expect(buttons[1]).toHaveTextContent("2010");
  });

  it("seules les décennies PUBLISHER apparaissent pour le rôle PUBLISHER", async () => {
    mockDecades();

    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={0} publishedCount={3} />,
      ),
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /années 2010/i })).toBeInTheDocument();
    });

    // 2000 (PUBLISHER) présent, 2020 (DEVELOPER only) absent
    expect(screen.getByRole("button", { name: /années 2000/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /années 2020/i })).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Cas 3 — ouverture par défaut de la décennie la plus récente
// ---------------------------------------------------------------------------

describe("StudioGamesSection — ouverture par défaut", () => {
  it("la décennie la plus récente (2020) est ouverte quand localStorage vierge", async () => {
    mockDecades();

    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
      ),
    );

    // Attendre que les boutons soient rendus
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /années 2020/i })).toBeInTheDocument();
    });

    const btn2020 = screen.getByRole("button", { name: /années 2020/i });
    const btn2010 = screen.getByRole("button", { name: /années 2010/i });

    // 2020 ouverte par défaut
    expect(btn2020.getAttribute("aria-expanded")).toBe("true");
    // 2010 fermée par défaut
    expect(btn2010.getAttribute("aria-expanded")).toBe("false");
  });
});

// ---------------------------------------------------------------------------
// Cas 4 — persistance localStorage
// ---------------------------------------------------------------------------

describe("StudioGamesSection — persistance localStorage", () => {
  it("toggler une décennie persiste son état dans studioGamesDecadesKey", async () => {
    const user = userEvent.setup();
    mockDecades();

    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
      ),
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /années 2010/i })).toBeInTheDocument();
    });

    // Toggle la décennie 2010 (fermée par défaut → ouverte)
    await user.click(screen.getByRole("button", { name: /années 2010/i }));

    // Le localStorage doit contenir la clé mise à jour
    const key = studioGamesDecadesKey("team-cherry", "DEVELOPER");
    await waitFor(() => {
      const stored = localStorage.getItem(key);
      if (stored === null) throw new Error("clé localStorage absente");
      const parsed = JSON.parse(stored);
      // 2010 a été togglée → doit être true
      expect(parsed[2010]).toBe(true);
    });
  });

  it("un remount lit l'état persisté — décennie 2010 forcée ouverte", async () => {
    mockDecades();

    // Pré-remplir le localStorage comme si l'utilisateur avait précédemment
    // ouvert la décennie 2010
    const key = studioGamesDecadesKey("team-cherry", "DEVELOPER");
    localStorage.setItem(key, JSON.stringify({ 2010: true, 2020: false }));

    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
      ),
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /années 2010/i })).toBeInTheDocument();
    });

    const btn2010 = screen.getByRole("button", { name: /années 2010/i });
    const btn2020 = screen.getByRole("button", { name: /années 2020/i });

    // 2010 a été sauvegardée comme ouverte
    expect(btn2010.getAttribute("aria-expanded")).toBe("true");
    // 2020 a été sauvegardée comme fermée (pas de défaut automatique car déjà stocké)
    expect(btn2020.getAttribute("aria-expanded")).toBe("false");
  });
});

// ---------------------------------------------------------------------------
// Cas 5 — JSON corrompu en localStorage → pas de crash
// ---------------------------------------------------------------------------

describe("StudioGamesSection — JSON corrompu en localStorage", () => {
  it("ne plante pas quand le localStorage contient du JSON invalide", () => {
    const key = studioGamesDecadesKey("team-cherry", "DEVELOPER");
    localStorage.setItem(key, "{{invalid json{{");

    mockDecades();

    // Le mount ne doit pas lancer d'exception — loadDecadeState retourne {} sur erreur
    expect(() => {
      render(
        withQueryClientAndRouter(
          <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
        ),
      );
    }).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Cas 6 — une seule requête, même en présence de plusieurs décennies.

describe("StudioGamesSection — recherche", () => {
  it("annonce une seule fois les recherches vides et restitue les décennies à l’effacement", async () => {
    const user = userEvent.setup();
    mockDecades();
    const searches: string[] = [];
    server.use(
      http.get("*/v1/companies/team-cherry/developed-games/", ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get("q")) searches.push(params.get("decade") ?? "toutes");
        return HttpResponse.json({ count: 0, results: [], next: null, previous: null });
      }),
    );
    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
      ),
    );
    const decade = await screen.findByRole("button", { name: /Années 2010/ });
    await user.click(decade);
    const input = screen.getByRole("searchbox", { name: "Rechercher dans les jeux du studio" });
    await user.type(input, "hollow");
    await screen.findByText("Aucun jeu ne correspond à « hollow ».");
    expect(searches).toEqual(["toutes"]);
    expect(screen.queryByRole("button", { name: /Années 2010/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Effacer la recherche" }));
    expect(input).toHaveFocus();
    expect(await screen.findByRole("button", { name: /Années 2010/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("limite la recherche à la période choisie", async () => {
    const user = userEvent.setup();
    mockDecades();
    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
      ),
    );
    await user.click(await screen.findByRole("button", { name: /^2010/ }));
    await user.type(screen.getByRole("searchbox"), "silk");
    expect(await screen.findByText(/« silk » dans cette décennie/)).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Cas 7 — decadeFilter actif → seule cette décennie est rendue
// ---------------------------------------------------------------------------

describe("StudioGamesSection — decadeFilter", () => {
  it("cliquer sur le chip '2010' ne rend que la décennie 2010", async () => {
    const user = userEvent.setup();
    mockDecades();

    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
      ),
    );

    // Attendre que les deux décennies soient rendues
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /années 2020/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /années 2010/i })).toBeInTheDocument();
    });

    const filter = screen.getByRole("button", { name: /^2010/ });
    await user.click(filter);
    expect(screen.queryByRole("button", { name: /années 2020/i })).not.toBeInTheDocument();
    const decade = screen.getByRole("button", { name: /années 2010/i });
    expect(decade).toHaveAttribute("aria-expanded", "true");
    await user.click(decade);
    expect(decade).toHaveAttribute("aria-expanded", "false");
    await user.click(screen.getByRole("button", { name: "Toutes" }));
    expect(decade).toHaveAttribute("aria-expanded", "false");
    await user.click(filter);
    expect(decade).toHaveAttribute("aria-expanded", "true");
  });
});

describe("Un seul catalogue par studio", () => {
  it("partage les outils, charge uniquement le rôle actif et sépare les préférences", async () => {
    const user = userEvent.setup();
    mockDecades();
    const requests: string[] = [];
    server.use(
      http.get("*/v1/companies/team-cherry/published-games/", ({ request }) => {
        requests.push(new URL(request.url).searchParams.get("decade") ?? "toutes");
        return HttpResponse.json({ count: 0, results: [], next: null, previous: null });
      }),
    );
    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={3} />,
      ),
    );
    const developed = screen.getByRole("button", { name: /Développés.*8/i });
    const published = screen.getByRole("button", { name: /Édités.*3/i });
    expect(developed).toHaveAttribute("aria-pressed", "true");
    const newest = await screen.findByRole("button", { name: /années 2020/i });
    await user.click(newest);
    expect(requests).toEqual([]);
    await user.click(published);
    expect(published).toHaveFocus();
    expect(published).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(requests).toEqual(["2010"]));
    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /années 2020/i })).toBeNull();
    await user.click(developed);
    expect(screen.getByRole("button", { name: /années 2020/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("un titre unique se consulte directement sans tri, recherche ni décennie", async () => {
    mockDecades();
    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={1} publishedCount={0} />,
      ),
    );
    expect(screen.getByRole("heading", { name: /jeu développé/i })).toBeVisible();
    expect(await screen.findByText("Aucun jeu à afficher.")).toBeVisible();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /récents|années/i })).toBeNull();
  });

  it.each([
    { count: 9, sort: false },
    { count: 8, sort: true },
  ])("inclut les jeux sans année ou trie tout le catalogue (total $count)", async ({
    count,
    sort,
  }) => {
    const user = userEvent.setup();
    mockDecades();
    server.use(
      http.get("*/v1/companies/team-cherry/developed-games/", ({ request }) => {
        const params = new URL(request.url).searchParams;
        const global = !params.has("decade") && (!sort || params.get("ordering") === "name");
        return HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: global
            ? [{ id: 9, name: "Hades", slug: "hades", assets: [], first_release_year: null }]
            : [],
        });
      }),
    );
    render(
      withQueryClientAndRouter(
        <StudioGamesSection slug="team-cherry" developedCount={count} publishedCount={0} />,
      ),
    );
    if (sort) await user.click(await screen.findByRole("button", { name: "A → Z" }));
    expect(await screen.findByRole("link", { name: /Hades/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: /années/i })).toBeNull();
  });
});

it("restaure le rôle, la période, le tri et la recherche en revenant d’un jeu", async () => {
  mockDecades();
  const user = userEvent.setup();
  const { router } = renderRoute(
    [
      {
        path: "/studios/:slug",
        element: <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={3} />,
      },
      { path: "/games/:slug", element: <p>Fiche du jeu</p> },
    ],
    { initialEntries: ["/studios/team-cherry?source=test"] },
  );
  await user.click(screen.getByRole("button", { name: /Édités 3/ }));
  await user.click(await screen.findByRole("button", { name: /^2000/ }));
  await user.click(screen.getByRole("button", { name: "Anciens" }));
  await user.type(screen.getByRole("searchbox"), "hollow");
  await waitFor(() => expect(router.state.location.search).toContain("search=hollow"));
  expect(router.state.location.search).toContain("source=test");
  expect(router.state.historyAction).toBe("REPLACE");
  await act(async () => {
    await router.navigate("/games/hollow-knight");
  });
  await act(async () => {
    await router.navigate(-1);
  });
  expect(await screen.findByRole("button", { name: /Édités 3/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByRole("button", { name: /^2000/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Anciens" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("searchbox")).toHaveValue("hollow");
  await user.click(screen.getByRole("button", { name: /Développés 8/ }));
  expect(router.state.location.search).not.toContain("decade=");
  expect(screen.getByRole("searchbox")).toHaveValue("hollow");
});

it("combine deux sélections rapides avant la fin de la navigation", async () => {
  mockDecades();
  const { router } = renderRoute([
    {
      path: "/",
      element: <StudioGamesSection slug="team-cherry" developedCount={8} publishedCount={0} />,
    },
  ]);
  const period = await screen.findByRole("combobox", { name: "Filtrer par décennie" });
  const sort = screen.getByRole("combobox", { name: "Trier les jeux" });
  act(() => {
    fireEvent.change(period, { target: { value: "2010" } });
    fireEvent.change(sort, { target: { value: "oldest" } });
  });
  await waitFor(() => expect(router.state.location.search).toContain("sort=oldest"));
  expect(router.state.location.search).toContain("decade=2010");
});

it("ignore les filtres inapplicables sur la fiche d’un seul jeu", async () => {
  renderRoute(
    [
      {
        path: "/",
        element: <StudioGamesSection slug="team-cherry" developedCount={1} publishedCount={0} />,
      },
    ],
    { initialEntries: ["/?role=publisher&search=inconnu&decade=1990"] },
  );
  expect(await screen.findByText("Aucun jeu à afficher.")).toBeVisible();
  expect(screen.getByRole("heading", { name: /jeu développé/i })).toBeVisible();
});
