/**
 * Tests interactifs du modal `GlobalSearch` (Phase 5 coverage).
 *
 * Couvre GlobalSearch.tsx + components/search/* (panel lazy, modal, empty
 * state, results, internals). Un seul test "ouvre + tape + voit résultats"
 * couvre la majeure partie de la branche modal qui était à 16% avant.
 *
 * NOTE lazy : depuis le split perf, le panneau (GlobalSearchPanel) est chargé
 * via React.lazy à la première ouverture — toute query post-ouverture passe
 * par `findBy*` / `waitFor` (jamais `getBy*` synchrone) pour attendre la
 * résolution du chunk dynamique.
 */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { GlobalSearch } from "@/components/GlobalSearch";
import BrowseRoute from "@/routes/browse";
import { mockApiError, renderRoute } from "../utils";

// jsdom ne fournit pas scrollIntoView — le useEffect d'auto-scroll du modal
// (GlobalSearchPanel ligne 176) appelle el?.scrollIntoView() quand highlightedIdx
// change. Sans ce stub, chaque ArrowDown crashe React avec TypeError.
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

/** Ouvre le modal + tape la query + attend les résultats (facteur commun). */
async function openModalAndSearch(
  user: ReturnType<typeof userEvent.setup>,
  query: string,
  routes: Parameters<typeof renderRoute>[0] = [],
) {
  const result = renderRoute([{ path: "/", element: <GlobalSearch /> }, ...routes]);
  await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
  const input = await screen.findByRole("combobox", { name: /recherche globale/i });
  await user.type(input, query);
  // Attend que les résultats soient rendus (la section "Jeux" apparaît).
  await waitFor(() => expect(screen.getByText("Jeux")).toBeInTheDocument(), { timeout: 3000 });
  return result;
}

describe("GlobalSearch — interaction modal", () => {
  it("laisse les raccourcis avec d’autres modificateurs et la composition au navigateur", () => {
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    const trigger = screen.getByRole("button", { name: /rechercher un jeu/i });
    for (const modifier of [{ shiftKey: true }, { altKey: true }, { isComposing: true }]) {
      expect(fireEvent.keyDown(trigger, { key: "k", ctrlKey: true, ...modifier })).toBe(true);
    }
  });

  it("annonce les deux raccourcis clavier acceptés", () => {
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    expect(
      screen.getByRole("button", { name: "Rechercher un jeu, studio, créateur ou franchise" }),
    ).toHaveAttribute("aria-keyshortcuts", "Control+k Meta+k");
  });

  it("clic sur le trigger ouvre le modal centré", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    const trigger = screen.getByRole("button", { name: /rechercher un jeu/i });
    await user.click(trigger);
    // La première ouverture attend aussi l'import dynamique du panneau.
    expect(
      await screen.findByRole("dialog", { name: /recherche globale/i }, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it("affiche l'empty state au mount (pas de query, pas d'historique)", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    expect(await screen.findByText(/que cherches-tu/i)).toBeInTheDocument();
  });

  it("taper dans l'input déclenche la recherche et affiche des résultats", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveAccessibleDescription(/2 caractères/i);
    await user.type(input, "hollow");
    await waitFor(
      () => {
        // "Jeux" est le label de la section results — apparaît quand on a des matches
        expect(screen.getByText("Jeux")).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);
    expect(screen.getByRole("group", { name: /jeux/i })).toBeVisible();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("4 suggestions"));
    await user.clear(input);
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).not.toHaveAttribute("aria-controls");
  });

  it("erreur sur les endpoints de recherche → message d'erreur dans le corps du modal", async () => {
    // Tous les endpoints de recherche échouent → ni résultats ni no-results :
    // sans feedback d'erreur, le corps du modal serait entièrement vide.
    mockApiError("get", "/v1/games/", 500);
    mockApiError("get", "/v1/companies/", 500);
    mockApiError("get", "/v1/creators/", 500);
    mockApiError("get", "/v1/franchises/", 500);
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    await user.type(input, "hollow");
    await waitFor(() => expect(screen.getByText(/erreur de chargement/i)).toBeInTheDocument(), {
      timeout: 3000,
    });
  });

  it("relance la partie manquante de la recherche et conserve les jeux reçus", async () => {
    const { http, HttpResponse } = await import("msw");
    const { server } = await import("../msw/server");
    server.use(
      http.get("*/v1/companies/", () => new HttpResponse(null, { status: 503 }), { once: true }),
    );
    const user = userEvent.setup();
    await openModalAndSearch(user, "hollow");
    expect(await screen.findByRole("alert")).toHaveTextContent(/résultats incomplets/i);
    expect(screen.getByText("Jeux")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Studios")).toBeVisible();
    expect(screen.getByRole("combobox")).toHaveValue("hollow");
    expect(screen.getByRole("combobox")).toHaveFocus();
  });

  it("ferme sans clavier et rend le focus au bouton de recherche", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    const trigger = screen.getByRole("button", { name: /rechercher un jeu/i });
    await user.click(trigger);
    await user.click(await screen.findByRole("button", { name: "Fermer la recherche" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("Escape ferme le modal", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("bouton clear vide la query quand non-vide", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = (await screen.findByRole("combobox", {
      name: /recherche globale/i,
    })) as HTMLInputElement;
    await user.type(input, "test");
    expect(input.value).toBe("test");
    await user.click(screen.getByRole("button", { name: /effacer la recherche/i }));
    expect(input.value).toBe("");
  });
});

describe("GlobalSearch — navigation depuis un résultat (P0)", () => {
  it("clic sur résultat ferme le modal", async () => {
    const user = userEvent.setup();
    // Routes avec destination existante /games/:slug pour que navigate ne
    // crash pas (sinon "No route matches URL").
    renderRoute([
      { path: "/", element: <GlobalSearch /> },
      { path: "/games/:slug", element: <div>Page jeu</div> },
    ]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    await user.type(input, "hollow");

    // Attendre les résultats. "Hollow Knight" apparaît à la fois dans la
    // section Jeux et dans Franchises (cf. MSW handlers), donc on a 2+
    // options avec ce nom. On click la première (le jeu).
    await waitFor(
      () =>
        expect(screen.getAllByRole("option", { name: /hollow knight/i }).length).toBeGreaterThan(0),
      { timeout: 3000 },
    );

    const firstOption = screen.getAllByRole("option", { name: /hollow knight/i })[0];
    if (firstOption) await user.click(firstOption);

    // Le modal doit se fermer après navigation (close() interne).
    await waitFor(
      () =>
        expect(
          screen.queryByRole("dialog", { name: /recherche globale/i }),
        ).not.toBeInTheDocument(),
      { timeout: 2000 },
    );
  });

  it("Ctrl+K ouvre le modal depuis n'importe où", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    // Le keyboard handler est attaché à window — fonctionne sans focus initial.
    await user.keyboard("{Control>}k{/Control}");
    expect(await screen.findByRole("dialog", { name: /recherche globale/i })).toBeInTheDocument();
  });

  it("Ctrl+K ne superpose pas la recherche à un dialogue déjà ouvert", () => {
    renderRoute([
      {
        path: "/",
        element: (
          <>
            <GlobalSearch />
            <div role="dialog" aria-modal="true" aria-label="Confirmation">
              <button type="button">Annuler</button>
            </div>
          </>
        ),
      },
    ]);
    const button = screen.getByRole("button", { name: "Annuler" });
    button.focus();
    expect(fireEvent.keyDown(button, { key: "k", ctrlKey: true })).toBe(true);
    expect(button).toHaveFocus();
  });

  it("⌘K (Meta) ouvre aussi le modal", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.keyboard("{Meta>}k{/Meta}");
    expect(await screen.findByRole("dialog", { name: /recherche globale/i })).toBeInTheDocument();
  });
});

describe("GlobalSearch — focus management (P1)", () => {
  it("input search reçoit le focus à l'ouverture du modal", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));

    await waitFor(() => {
      const input = screen.getByRole("combobox", { name: /recherche globale/i });
      expect(document.activeElement).toBe(input);
    });
  });

  it("Escape ferme et restaure le focus au trigger", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    const trigger = screen.getByRole("button", { name: /rechercher un jeu/i });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("verrouille le scroll du body à l'ouverture, le restaure à la fermeture", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    expect(document.body.style.overflow).not.toBe("hidden");
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    await screen.findByRole("dialog", { name: /recherche globale/i });
    expect(document.body.style.overflow).toBe("hidden");
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /recherche globale/i })).not.toBeInTheDocument(),
    );
    // La restauration de l'overflow se fait dans le cleanup d'un useEffect au
    // démontage du modal, qui peut se flusher un tick APRÈS le retrait du dialog
    // du DOM → assertion en waitFor (sinon flaky en CI, plus lente).
    await waitFor(() => expect(document.body.style.overflow).not.toBe("hidden"));
  });

  it("focus trap garde le focus dans le dialog au Tab", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    await waitFor(() => expect(document.activeElement).toBe(input));

    // Tape qq chars pour faire apparaître le bouton clear (focusable de plus
    // dans le dialog, garantit >= 2 focusables).
    await user.type(input, "x");

    // Tab depuis input. Le focus trap garantit qu'on reste dans le dialog
    // (jamais sur body ou un élément externe au modal).
    await user.tab();
    const dialog = screen.getByRole("dialog");
    expect(document.activeElement).not.toBe(document.body);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });
});

describe("GlobalSearch — navigation clavier dans les résultats", () => {
  it("rejoint les résultats à la validation même quand le catalogue est déjà ouvert", async () => {
    const user = userEvent.setup();
    renderRoute(
      [
        {
          path: "/browse",
          element: (
            <>
              <GlobalSearch />
              <BrowseRoute />
            </>
          ),
        },
      ],
      { initialEntries: ["/browse"] },
    );
    const results = await screen.findByRole("region", { name: "Résultats du catalogue" });
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    await user.type(input, "hollow{Enter}");
    await waitFor(() => expect(results).toHaveFocus());
  });
  /**
   * Depuis le champ, les flèches déplacent la sélection et Entrée ouvre le résultat.
   * aria-activedescendant + aria-selected sont les signaux accessibles.
   */

  it("réserve les suggestions aux flèches et laisse Tab atteindre les actions", async () => {
    const user = userEvent.setup();
    await openModalAndSearch(user, "hollow");
    const input = screen.getByRole("combobox");
    await user.keyboard("{ArrowDown}");
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { selected: true }).id,
    );
    await user.tab();
    expect(screen.getByRole("button", { name: "Effacer la recherche" })).toHaveFocus();
    expect(input).not.toHaveAttribute("aria-activedescendant");
    await user.tab();
    expect(screen.getByRole("button", { name: "Fermer la recherche" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Voir tous les résultats" })).toHaveFocus();
    await user.tab();
    expect(input).toHaveFocus();
  });

  it("conserve le studio sélectionné quand les jeux arrivent après les autres résultats", async () => {
    const { http, HttpResponse } = await import("msw");
    const { server } = await import("../msw/server");
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.get("*/v1/games/", async () => {
        await pending;
        return HttpResponse.json({
          results: [
            { name: "Jeu sans fiche", assets: [] },
            { name: "Hollow Knight", slug: "hollow-knight", assets: [] },
          ],
        });
      }),
    );
    const user = userEvent.setup();
    const { router } = renderRoute([
      { path: "/", element: <GlobalSearch /> },
      { path: "/studios/:slug", element: <p>Page studio</p> },
      { path: "/games/:slug", element: <p>Page jeu</p> },
    ]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox");
    await user.type(input, "hollow");
    try {
      await screen.findByRole("option", { name: "Team Cherry" });
      await user.keyboard("{ArrowDown}");
      expect(screen.getByRole("option", { selected: true })).toHaveAccessibleName("Team Cherry");
    } finally {
      finish();
    }
    await screen.findByText("Jeux");
    expect(screen.queryByRole("option", { name: "Jeu sans fiche" })).toBeNull();
    const selected = screen.getByRole("option", { selected: true });
    expect(selected).toHaveAccessibleName("Team Cherry");
    expect(input).toHaveAttribute("aria-activedescendant", selected.id);
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Page studio")).toBeVisible();
    expect(router.state.location.pathname).toBe("/studios/team-cherry");
  });

  it("ArrowDown déplace le highlight vers le bas (aria-activedescendant + aria-selected)", async () => {
    const user = userEvent.setup();
    await openModalAndSearch(user, "hollow", [{ path: "/games/:slug", element: <div /> }]);

    const input = screen.getByRole("combobox", { name: /recherche globale/i });
    // Avant navigation : pas d'item highlighted.
    expect(input.getAttribute("aria-activedescendant")).toBeNull();

    // Première flèche bas : highlight sur le 1er item (index 0).
    await user.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(input.getAttribute("aria-activedescendant")).toMatch(/-option-0$/);
      const firstOption = screen.getAllByRole("option")[0];
      expect(firstOption?.getAttribute("aria-selected")).toBe("true");
    });
  });

  it("ArrowDown clampé à flatItems.length-1 : ne dépasse pas le dernier item", async () => {
    const user = userEvent.setup();
    await openModalAndSearch(user, "hollow", [{ path: "/games/:slug", element: <div /> }]);

    const input = screen.getByRole("combobox", { name: /recherche globale/i });
    const options = screen.getAllByRole("option");
    const lastIdx = options.length - 1;

    // Descend bien au-delà du nombre d'items.
    for (let i = 0; i <= lastIdx + 5; i++) {
      await user.keyboard("{ArrowDown}");
    }

    await waitFor(() => {
      expect(input.getAttribute("aria-activedescendant")).toMatch(
        new RegExp(`-option-${lastIdx}$`),
      );
    });
  });

  it("ArrowUp depuis -1 reste à -1 (clamp bas)", async () => {
    const user = userEvent.setup();
    await openModalAndSearch(user, "hollow", [{ path: "/games/:slug", element: <div /> }]);

    const input = screen.getByRole("combobox", { name: /recherche globale/i });
    // Pas de descente préalable : on est à -1.
    await user.keyboard("{ArrowUp}");

    // Un tick après, aria-activedescendant doit rester absent (idx reste à -1).
    await new Promise((r) => setTimeout(r, 50));
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
  });

  it("ArrowDown puis ArrowUp revient sur le premier item", async () => {
    const user = userEvent.setup();
    await openModalAndSearch(user, "hollow", [{ path: "/games/:slug", element: <div /> }]);

    const input = screen.getByRole("combobox", { name: /recherche globale/i });

    // Descend de deux crans.
    await user.keyboard("{ArrowDown}");
    await user.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(input.getAttribute("aria-activedescendant")).toMatch(/-option-1$/);
    });

    // Remonte d'un cran.
    await user.keyboard("{ArrowUp}");
    await waitFor(() => {
      expect(input.getAttribute("aria-activedescendant")).toMatch(/-option-0$/);
    });
  });

  it("Enter avec item highlighted déclenche la navigation (modal se ferme, recent-search ajouté)", async () => {
    const user = userEvent.setup();
    const { router } = await openModalAndSearch(user, "hollow", [
      { path: "/games/:slug", element: <div data-testid="game-page" /> },
      { path: "/browse", element: <div data-testid="browse-page" /> },
    ]);

    // Descend sur le 1er item (Hollow Knight — kind=game).
    await user.keyboard("{ArrowDown}");
    await waitFor(() => {
      const input = screen.getByRole("combobox", { name: /recherche globale/i });
      expect(input.getAttribute("aria-activedescendant")).toMatch(/-option-0$/);
    });

    // Enter → navigateTo() → close() + navigate(). Le modal doit se fermer.
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: /recherche globale/i })).not.toBeInTheDocument();
    });
    expect(await screen.findByTestId("game-page")).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: "/games/hollow-knight" });
    // La query "hollow" a été ajoutée dans les recherches récentes.
    const raw = localStorage.getItem("gamestackr.recent-searches");
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string) as Array<{ query: string }>;
    expect(parsed.some((e) => e.query === "hollow")).toBe(true);
  });

  it("Enter sans highlight (idx=-1) avec query → ferme le modal et ajoute la query en recent", async () => {
    const user = userEvent.setup();
    const { router } = renderRoute([
      { path: "/", element: <GlobalSearch /> },
      { path: "/browse", element: <div data-testid="browse-page" /> },
    ]);

    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    await user.type(input, "hollow");

    // Attend que le footer "Voir tous les résultats" soit visible (signe que
    // hasAnyResult=true et la query est active).
    await waitFor(() => expect(screen.getByText(/voir tous les résultats/i)).toBeInTheDocument(), {
      timeout: 3000,
    });

    // idx=-1 (pas de ArrowDown) → Enter soumet la recherche globale.
    await user.keyboard("{Enter}");

    // Le modal se ferme.
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: /recherche globale/i })).not.toBeInTheDocument();
    });
    expect(await screen.findByTestId("browse-page")).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: "/browse", search: "?search=hollow" });
    // La query est persistée dans les recherches récentes.
    await waitFor(() => {
      const raw = localStorage.getItem("gamestackr.recent-searches");
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw as string) as Array<{ query: string }>;
      expect(parsed.some((e) => e.query === "hollow")).toBe(true);
    });
  });

  it("Enter sans highlight ajoute la query dans les recherches récentes (localStorage)", async () => {
    const user = userEvent.setup();
    renderRoute([
      { path: "/", element: <GlobalSearch /> },
      { path: "/browse", element: <div /> },
    ]);

    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    await user.type(input, "celeste");

    await waitFor(() => expect(screen.getByText(/voir tous les résultats/i)).toBeInTheDocument(), {
      timeout: 3000,
    });

    await user.keyboard("{Enter}");

    // La query doit être persistée dans le localStorage (useRecentSearches).
    await waitFor(() => {
      const raw = localStorage.getItem("gamestackr.recent-searches");
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw as string) as Array<{ query: string }>;
      expect(parsed.some((e) => e.query === "celeste")).toBe(true);
    });
  });

  it("bouton 'Voir tous les résultats' ferme le modal et ajoute la query en recent", async () => {
    const user = userEvent.setup();
    const { router } = renderRoute([
      { path: "/", element: <GlobalSearch /> },
      { path: "/browse", element: <div data-testid="browse-page" /> },
    ]);

    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    await user.type(input, "hollow");

    const voirBtn = await screen.findByRole("button", { name: /voir tous les résultats/i });
    await user.click(voirBtn);

    // Le modal se ferme après navigate + onClose().
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: /recherche globale/i })).not.toBeInTheDocument();
    });
    expect(await screen.findByTestId("browse-page")).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: "/browse", search: "?search=hollow" });
    // La query est persistée dans les recherches récentes (addRecent dans submitGlobalSearch).
    const raw = localStorage.getItem("gamestackr.recent-searches");
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string) as Array<{ query: string }>;
    expect(parsed.some((e) => e.query === "hollow")).toBe(true);
  });

  it("reset du highlight quand la query change (aria-activedescendant disparaît)", async () => {
    const user = userEvent.setup();
    await openModalAndSearch(user, "hollow", [{ path: "/games/:slug", element: <div /> }]);

    const input = screen.getByRole("combobox", { name: /recherche globale/i });

    // Highlight un item.
    await user.keyboard("{ArrowDown}");
    await waitFor(() => {
      expect(input.getAttribute("aria-activedescendant")).toMatch(/-option-0$/);
    });

    // Retape dans l'input → la query debouncée change → highlight réinitialisé.
    await user.type(input, "x");
    await waitFor(
      () => {
        // Quand debouncedQuery change, highlightedIdx repasse à -1.
        expect(input.getAttribute("aria-activedescendant")).toBeNull();
      },
      { timeout: 3000 },
    );
  });

  it("état 'Aucun résultat' quand MSW renvoie des listes vides pour tous les endpoints", async () => {
    // Tous les endpoints retournent des résultats vides.
    const { server: mswServer } = await import("../msw/server");
    const { HttpResponse, http } = await import("msw");
    mswServer.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.get("*/v1/companies/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.get("*/v1/creators/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.get("*/v1/franchises/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );

    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));
    const input = await screen.findByRole("combobox", { name: /recherche globale/i });
    await user.type(input, "zzznomatch");

    await waitFor(() => expect(screen.getByText(/aucun résultat/i)).toBeInTheDocument(), {
      timeout: 3000,
    });
    // La query est affichée dans le message.
    expect(screen.getByText(/zzznomatch/)).toBeInTheDocument();
  });

  it("empty state initial : pick d'une recherche récente remplit l'input", async () => {
    // Précharge une recherche récente dans le localStorage.
    const key = "gamestackr.recent-searches";
    localStorage.setItem(
      key,
      JSON.stringify([{ query: "witcher", searchedAt: new Date().toISOString() }]),
    );

    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));

    // Attend l'empty state avec les recherches récentes.
    await screen.findByText("witcher");

    screen.getByRole("button", { name: /^witcher$/i }).focus();
    await user.keyboard("{Enter}");

    const input = screen.getByRole("combobox", { name: /recherche globale/i });
    expect(input).toHaveValue("witcher");
    expect(input).toHaveFocus();
  });

  it("empty state initial : croix retire la recherche récente du localStorage", async () => {
    const key = "gamestackr.recent-searches";
    localStorage.setItem(
      key,
      JSON.stringify([{ query: "witcher", searchedAt: new Date().toISOString() }]),
    );

    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /rechercher un jeu/i }));

    await screen.findByText("witcher");

    // Supprime via le bouton X de la recherche récente.
    await user.click(screen.getByRole("button", { name: /supprimer la recherche/i }));

    await waitFor(() => {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Array<{ query: string }>;
        expect(parsed.some((e) => e.query === "witcher")).toBe(false);
      } else {
        // Clé absente = liste vide = entrée bien supprimée.
        expect(raw).toBeNull();
      }
    });
    // La recherche n'est plus visible dans l'UI.
    expect(screen.queryByText("witcher")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveFocus();
  });
});

it("la touche Entrée sur Effacer ne valide pas la recherche", async () => {
  const user = userEvent.setup();
  const { router } = await openModalAndSearch(user, "hollow", [
    { path: "/browse", element: <p>Catalogue</p> },
  ]);
  screen.getByRole("button", { name: "Effacer la recherche" }).focus();
  await user.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/");
  expect(screen.getByRole("combobox")).toHaveValue("");
  expect(screen.getByRole("combobox")).toHaveFocus();
});
