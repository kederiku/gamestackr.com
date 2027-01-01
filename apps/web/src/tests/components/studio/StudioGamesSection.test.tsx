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
 *  6. Recherche active → toutes les décennies ouvertes, repliables sans persistance
 *  7. decadeFilter actif → seule cette décennie est rendue
 *
 * Stratégie : le vrai StudioGamesDecadeBlock est rendu. On l'identifie via les
 * boutons « Années <decade> » (aria-expanded) qu'il expose, et on supprime les
 * sous-requêtes fetch en utilisant MSW.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { StudioGamesSection } from "@/components/studio/StudioGamesSection";
import { studioGamesDecadesKey } from "@/lib/storageKeys";
import { server } from "../../msw/server";
import { mockLocalStorageFailure, withQueryClient, withQueryClientAndRouter } from "../../utils";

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
  const section = (
    // biome-ignore lint/a11y/useValidAriaRole: rôle métier du studio
    <StudioGamesSection slug="team-cherry" role="DEVELOPER" title="Développés" totalCount={1} />
  );
  const endpoint = "*/v1/companies/team-cherry/games-decades/";

  it("annonce le chargement, puis permet de réessayer sans perdre la section", async () => {
    const user = userEvent.setup();
    server.use(http.get(endpoint, () => HttpResponse.error(), { once: true }));
    render(withQueryClient(section));
    const title = screen.getByRole("heading", { name: /Développés/ });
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
    const restore = mockLocalStorageFailure();
    try {
      render(withQueryClient(section));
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
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
        <StudioGamesSection
          slug="team-cherry"
          role="DEVELOPER"
          title="Développés par Team Cherry"
          totalCount={0}
        />,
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
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: rôle métier du studio
        <StudioGamesSection
          slug="team-cherry"
          role="DEVELOPER"
          title="Développés"
          totalCount={8}
        />,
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
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
        <StudioGamesSection
          slug="team-cherry"
          role="DEVELOPER"
          title="Développés"
          totalCount={8}
        />,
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
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
        <StudioGamesSection slug="team-cherry" role="PUBLISHER" title="Édités" totalCount={3} />,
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
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
        <StudioGamesSection
          slug="team-cherry"
          role="DEVELOPER"
          title="Développés"
          totalCount={8}
        />,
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
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
        <StudioGamesSection
          slug="team-cherry"
          role="DEVELOPER"
          title="Développés"
          totalCount={8}
        />,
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
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
        <StudioGamesSection
          slug="team-cherry"
          role="DEVELOPER"
          title="Développés"
          totalCount={8}
        />,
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
        withQueryClient(
          // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
          <StudioGamesSection
            slug="team-cherry"
            role="DEVELOPER"
            title="Développés"
            totalCount={8}
          />,
        ),
      );
    }).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Cas 6 — recherche active → toutes les décennies ouvertes par défaut
// ---------------------------------------------------------------------------

describe("StudioGamesSection — recherche", () => {
  it("ouvre les décennies et permet de les replier sans écraser les préférences", async () => {
    const user = userEvent.setup();
    mockDecades();

    render(
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
        <StudioGamesSection
          slug="team-cherry"
          role="DEVELOPER"
          title="Développés"
          totalCount={8}
        />,
      ),
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /années 2010/i })).toBeInTheDocument();
    });

    // Avant search : 2020 ouverte, 2010 fermée
    expect(screen.getByRole("button", { name: /années 2010/i }).getAttribute("aria-expanded")).toBe(
      "false",
    );

    // Saisir dans le champ de recherche
    const searchInput = screen.getByRole("searchbox", {
      name: "Rechercher dans les jeux du studio",
    });
    await user.type(searchInput, "hollow");

    // Après debounce (250ms) : les deux décennies doivent être ouvertes
    await waitFor(
      () => {
        expect(
          screen.getByRole("button", { name: /années 2010/i }).getAttribute("aria-expanded"),
        ).toBe("true");
      },
      { timeout: 2000 },
    );

    const latest = screen.getByRole("button", { name: /années 2020/i });
    expect(latest).toHaveAttribute("aria-expanded", "true");
    await user.click(latest);
    expect(latest).toHaveAttribute("aria-expanded", "false");
    await user.click(screen.getByRole("button", { name: "Effacer la recherche" }));
    expect(searchInput).toHaveFocus();
    await waitFor(() => expect(latest).toHaveAttribute("aria-expanded", "true"));
    expect(screen.getByRole("button", { name: /années 2010/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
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
      withQueryClient(
        // biome-ignore lint/a11y/useValidAriaRole: `role` est un prop custom typé (DEVELOPER|PUBLISHER), pas un rôle ARIA HTML
        <StudioGamesSection
          slug="team-cherry"
          role="DEVELOPER"
          title="Développés"
          totalCount={8}
        />,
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
