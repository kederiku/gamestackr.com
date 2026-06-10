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

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { GlobalSearch } from "@/components/GlobalSearch";
import { mockApiError, renderRoute } from "../../utils";

describe("GlobalSearch — interaction modal", () => {
  it("clic sur le trigger ouvre le modal centré", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    const trigger = screen.getByRole("button", { name: /ouvrir la recherche/i });
    await user.click(trigger);
    expect(await screen.findByRole("dialog", { name: /recherche globale/i })).toBeInTheDocument();
  });

  it("affiche l'empty state au mount (pas de query, pas d'historique)", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    expect(await screen.findByText(/que cherches-tu/i)).toBeInTheDocument();
  });

  it("taper dans l'input déclenche la recherche et affiche des résultats", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    const input = await screen.findByRole("searchbox", { name: /recherche globale/i });
    await user.type(input, "hollow");
    await waitFor(
      () => {
        // "Jeux" est le label de la section results — apparaît quand on a des matches
        expect(screen.getByText("Jeux")).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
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
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    const input = await screen.findByRole("searchbox", { name: /recherche globale/i });
    await user.type(input, "hollow");
    await waitFor(() => expect(screen.getByText(/erreur de chargement/i)).toBeInTheDocument(), {
      timeout: 3000,
    });
  });

  it("Escape ferme le modal", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("bouton clear vide la query quand non-vide", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    const input = (await screen.findByRole("searchbox", {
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
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    const input = await screen.findByRole("searchbox", { name: /recherche globale/i });
    await user.type(input, "hollow");

    // Attendre les résultats. "Hollow Knight" apparaît à la fois dans la
    // section Jeux et dans Franchises (cf. MSW handlers), donc on a 2+
    // options avec ce nom. On click la première (le jeu).
    await waitFor(
      () =>
        expect(screen.getAllByRole("option", { name: /hollow knight/i }).length).toBeGreaterThan(0),
      { timeout: 3000 },
    );

    // Click sur le 1er résultat — onMouseDown préventDefault sert à éviter
    // blur de l'input avant le navigate. userEvent.click déclenche
    // mousedown + click, donc le flux fonctionne en test.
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
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));

    // Focus management : l'input search est focusé au mount (cf. useEffect
    // setTimeout 50ms dans GlobalSearchModal).
    await waitFor(() => {
      const input = screen.getByRole("searchbox", { name: /recherche globale/i });
      expect(document.activeElement).toBe(input);
    });
  });

  it("Escape ferme et restaure le focus au trigger", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    const trigger = screen.getByRole("button", { name: /ouvrir la recherche/i });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // Le previousActiveRef du modal capture le trigger à l'ouverture et
    // le restaure au démontage (cleanup du useEffect).
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("verrouille le scroll du body à l'ouverture, le restaure à la fermeture", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/", element: <GlobalSearch /> }]);
    expect(document.body.style.overflow).not.toBe("hidden");
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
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
    await user.click(screen.getByRole("button", { name: /ouvrir la recherche/i }));
    const input = await screen.findByRole("searchbox", { name: /recherche globale/i });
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
