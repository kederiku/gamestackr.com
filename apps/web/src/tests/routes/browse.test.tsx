/**
 * Tests BrowseRoute — empty state branches (catalogue vide vs filtres actifs)
 * + toggle viewMode + ouverture du FilterSheet mobile.
 */

import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { useCookieNoticeStore } from "@/consent/store";
import BrowseRoute from "@/routes/browse";
import { server } from "../msw/server";
import { mockApiError, renderRoute } from "../utils";

describe("BrowseRoute — pagination", () => {
  it("réserve la ligne d’un filtre lent pendant que les autres deviennent utilisables", async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.get("*/v1/companies/", async () => {
        await pending;
        return HttpResponse.json({ results: [{ id: 1, name: "Team Cherry" }], next: null });
      }),
    );
    renderRoute([{ path: "/browse", Component: BrowseRoute }], { initialEntries: ["/browse"] });
    const sidebar = within(screen.getByRole("complementary", { name: "Filtres" }));
    try {
      const genre = await sidebar.findByText("Genre");
      const status = sidebar.queryByRole("status", { name: "Chargement des filtres" });
      expect(status).toBeInTheDocument();
      expect(sidebar.queryByText("Studio / Éditeur")).toBeNull();
      await userEvent.setup().click(genre);
      expect(await sidebar.findByRole("searchbox", { name: "Chercher un genre" })).toBeVisible();
    } finally {
      finish();
    }
    await sidebar.findByText("Studio / Éditeur");
    expect(sidebar.queryByRole("status", { name: "Chargement des filtres" })).toBeNull();
    expect(sidebar.getByRole("searchbox", { name: "Chercher un genre" })).toBeVisible();
  });

  it("annonce les jeux en attente sans signaler de résultat vide", async () => {
    server.use(http.get("*/v1/games/", () => HttpResponse.json({ results: [], next: null })));
    renderRoute([{ path: "/browse", Component: BrowseRoute }], { initialEntries: ["/browse"] });
    expect(screen.getByRole("status", { name: "Chargement des jeux" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.queryByText("Aucun jeu trouvé")).toBeNull();
    expect(await screen.findByText("Aucun jeu trouvé")).toBeVisible();
  });

  it("relance les filtres manquants sans effacer les résultats", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/genres/", () => new HttpResponse(null, { status: 503 }), { once: true }),
    );
    renderRoute([{ path: "/browse", Component: BrowseRoute }], { initialEntries: ["/browse"] });
    expect(await screen.findByText(/certains filtres/i)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Genre")).toBeVisible();
    expect(screen.getByRole("link", { name: /hollow knight/i })).toBeVisible();
  });
  it("conserve la première page quand la suite échoue et permet de la redemander", async () => {
    const user = userEvent.setup();
    let intersect: (() => void) | undefined;
    class Observer extends IntersectionObserver {
      constructor(private callback: IntersectionObserverCallback) {
        super(callback);
      }

      override observe = (target: Element) => {
        if (target.getAttribute("data-load-more") === "jeux") {
          intersect = () =>
            this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this);
        }
      };
    }

    let releaseRetry!: () => void;
    const pendingRetry = new Promise<void>((resolve) => {
      releaseRetry = resolve;
    });
    vi.stubGlobal("IntersectionObserver", Observer);
    try {
      let failed = false;
      const first = { id: 1, name: "Celeste", slug: "celeste", assets: [] };
      const second = { id: 2, name: "Hades", slug: "hades", assets: [] };
      server.use(
        http.get("*/v1/games/", async ({ request }) => {
          if (!new URL(request.url).searchParams.has("cursor")) {
            return HttpResponse.json({ results: [first], next: "/v1/games/?cursor=page2" });
          }
          if (!failed) {
            failed = true;
            return new HttpResponse(null, { status: 503 });
          }
          await pendingRetry;
          return HttpResponse.json({ results: [second], next: null });
        }),
      );
      renderRoute([{ path: "/browse", Component: BrowseRoute }], {
        initialEntries: ["/browse?year_min=2010"],
      });

      await screen.findByRole("link", { name: /celeste/i });
      if (!intersect) throw new Error("Sentinelle de pagination absente");
      act(intersect);
      const retry = await screen.findByRole("button", { name: /réessayer/i });
      expect(screen.getByRole("link", { name: /celeste/i })).toBeInTheDocument();
      await user.click(retry);
      await screen.findByRole("status", { name: "Chargement" });
      expect(screen.queryByRole("button", { name: /réessayer/i })).not.toBeInTheDocument();
      releaseRetry();
      expect(await screen.findByRole("link", { name: /hades/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /celeste/i })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /réessayer/i })).not.toBeInTheDocument();
    } finally {
      releaseRetry();
      vi.unstubAllGlobals();
    }
  });
});

describe("BrowseRoute — filtres au clavier", () => {
  it.each([
    "haut",
    "bas",
  ])("rend le focus au titre si le bouton du %s est masqué pendant l’ouverture du panneau", async (position) => {
    const user = userEvent.setup();
    const { dismissed } = useCookieNoticeStore.getState();
    useCookieNoticeStore.setState({ dismissed: true });
    vi.stubGlobal("scrollY", 500);
    const { unmount } = renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    try {
      const [top, bottom] = screen.getAllByRole("button", { name: "Filtres" });
      if (!top || !bottom?.parentElement) throw new Error("Boutons de filtre absents");
      await user.click(position === "haut" ? top : bottom);
      const close = screen.getByRole("button", { name: "Fermer les filtres" });
      expect(close).toHaveFocus();
      const title = screen.getByRole("heading", { name: "Catalogue" });
      const focus = vi.spyOn(title, "focus");
      // JSDOM n’applique pas les règles responsives lg:hidden et md:hidden.
      if (position === "haut") {
        top.style.display = "none";
        await user.click(close);
      } else {
        bottom.parentElement.style.display = "none";
        await user.keyboard("{Escape}");
      }
      expect(title).toHaveFocus();
      // Au bas d'une longue liste, le titre peut être hors écran après la rotation.
      expect(focus).not.toHaveBeenCalledWith({ preventScroll: true });
    } finally {
      unmount();
      vi.unstubAllGlobals();
      useCookieNoticeStore.setState({ dismissed });
    }
  });

  it("permet de passer les filtres pour atteindre les résultats du catalogue", async () => {
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1"],
    });
    const skip = screen.getByRole("link", { name: "Aller aux jeux" });
    const results = screen.getByRole("region", { name: "Résultats du catalogue" });
    expect(results).toHaveAttribute("tabindex", "-1");
    expect(skip).toHaveAttribute("href", `#${results.id}`);
    expect(await within(results).findByRole("link", { name: /hollow knight/i })).toBeVisible();
  });

  it("conserve le volet et le focus quand on décoche le dernier genre", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1"],
    });
    const genre = await screen.findByRole("checkbox", { name: "Metroidvania" });
    genre.focus();
    await user.keyboard("[Space]");
    await waitFor(() => expect(genre).not.toBeChecked());
    expect(genre).toBeVisible();
    expect(genre).toHaveFocus();
  });

  it("réinitialise les filtres sans quitter la barre latérale", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1"],
    });
    const sidebar = within(screen.getByRole("complementary", { name: "Filtres" }));
    const reset = sidebar.getByRole("button", { name: "Réinitialiser" });
    reset.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(reset).not.toBeInTheDocument());
    expect(sidebar.getByRole("heading", { name: "Filtres" })).toHaveFocus();
  });

  it("dans le panneau mobile, réinitialiser laisse le focus sur Voir les jeux", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1"],
    });
    await user.click(screen.getByRole("button", { name: "Filtres" }));
    const dialog = within(screen.getByRole("dialog"));
    const reset = dialog.getByRole("button", { name: "Réinitialiser" });
    reset.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(reset).not.toBeInTheDocument());
    expect(dialog.getByRole("button", { name: "Voir les jeux" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(screen.getByRole("region", { name: "Résultats du catalogue" })).toHaveFocus(),
    );
    await user.tab();
    expect(screen.getByRole("link", { name: /hollow knight/i })).toHaveFocus();
  });

  it("affiche le nombre de jeux dans le panneau mobile et le met à jour après effacement", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?search=celeste"],
    });
    await user.click(screen.getByRole("button", { name: "Filtres" }));
    const dialog = within(screen.getByRole("dialog"));
    const count = dialog.getByRole("status", { name: "Jeux trouvés" });
    await waitFor(() => expect(count).toHaveTextContent("1 jeu"));
    await user.click(dialog.getByRole("button", { name: "Réinitialiser" }));
    await waitFor(() => expect(count).toHaveTextContent("2 jeux"));
  });
});

describe("BrowseRoute — empty state branches", () => {
  it("zéro jeu sans filtre → EmptyState 'catalogue vide'", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() => expect(screen.getByText(/aucun jeu trouvé/i)).toBeInTheDocument());
    expect(screen.getByText(/catalogue est vide/i)).toBeInTheDocument();
  });

  it("500 sur /v1/games/ → EmptyState d'erreur (pas 'aucun jeu trouvé')", async () => {
    mockApiError("get", "/v1/games/", 500);
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() => expect(screen.getByText(/erreur de chargement/i)).toBeInTheDocument());
    expect(screen.queryByText(/^0 jeux?$/)).toBeNull();
    expect(screen.getByRole("link", { name: "Classifications" })).toHaveAttribute(
      "href",
      "/age-ratings",
    );
    // Le faux "aucun jeu trouvé" ne doit PAS apparaître sur une erreur réseau.
    expect(screen.queryByText(/aucun jeu trouvé/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /réessayer/i })).toBeInTheDocument();
  });

  it("zéro jeu avec filtre actif → message 'aucun jeu correspond aux critères' + clear button", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1"],
    });
    await waitFor(() => expect(screen.getByText(/aucun jeu ne correspond/i)).toBeInTheDocument());
    // Bouton clearAll présent quand des filtres sont actifs.
    expect(screen.getByRole("button", { name: /effacer tous les filtres/i })).toBeInTheDocument();
  });

  it("conserve le focus sur le filtre suivant puis sur le titre du catalogue", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1&tag=2"],
    });
    const first = await screen.findByRole("button", { name: /Retirer le filtre Genre/ });
    first.focus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Retirer le filtre Tag/ })).toHaveFocus(),
    );
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("heading", { name: "Catalogue" })).toHaveFocus());
  });

  it("toggle viewMode grid → liste switche le render des cards", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /affichage en liste/i })).toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: /affichage en liste/i }));
    const results = within(screen.getByRole("region", { name: "Résultats du catalogue" }));
    expect(await results.findByRole("heading", { name: "Hollow Knight", level: 3 })).toBeVisible();
    expect(
      results.getByRole("heading", { name: "Résultats du catalogue", level: 2 }),
    ).toBeInTheDocument();
    // Le bouton reste rendu avec aria-pressed=true → mode liste actif.
    expect(
      screen.getByRole("button", { name: /affichage en liste/i }).getAttribute("aria-pressed"),
    ).toBe("true");
    // En mode liste, le bouton "Affichage en grille" passe à aria-pressed=false
    // (le toggle est réversible — le mode a effectivement changé).
    expect(
      screen.getByRole("button", { name: /affichage en grille/i }).getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("ouvre + ferme FilterSheet via bouton Filtres mobile", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /catalogue/i, level: 1 })).toBeInTheDocument(),
    );
    // 2 boutons "Filtres" (mobile + MobileBottomBar quand scrolled), on click le premier.
    const filtersBtns = screen.getAllByRole("button", { name: /^filtres$/i });
    // Garde défensive : si le bouton disparaît, le test échoue explicitement.
    const firstFiltersBtn = filtersBtns[0];
    if (!firstFiltersBtn) throw new Error("Bouton Filtres introuvable");
    await user.click(firstFiltersBtn);
    // Le dialog FilterSheet s'ouvre.
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: /filtres/i })).toBeInTheDocument(),
    );
    // Click fermer.
    await user.click(screen.getByRole("button", { name: /fermer les filtres/i }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /filtres/i })).not.toBeInTheDocument(),
    );
  });
});
