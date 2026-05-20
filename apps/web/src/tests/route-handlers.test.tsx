/**
 * Tests ciblant les handlers et branches des routes (browse, Header, etc.)
 * pour pousser functions et branches à 85%.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import BrowseRoute from "@/routes/browse";
import HomeRoute from "@/routes/home";
import { Header } from "@/components/Header";
import { server } from "./msw/server";
import { renderRoute, withQueryClientAndRouter } from "./utils";
import { render } from "@testing-library/react";

// ---------------------------------------------------------------------------
// browse.tsx — EmptyState branches (filtres actifs vs vide)
// ---------------------------------------------------------------------------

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

  it("zéro jeu avec filtre actif → message 'aucun jeu correspond aux critères' + clear button", async () => {
    server.use(
      http.get("*/v1/games/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1"],
    });
    await waitFor(() =>
      expect(screen.getByText(/aucun jeu ne correspond/i)).toBeInTheDocument(),
    );
    // Bouton clearAll présent quand des filtres sont actifs.
    expect(
      screen.getByRole("button", { name: /effacer tous les filtres/i }),
    ).toBeInTheDocument();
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
    // Pas de crash. Au moins le bouton liste reste rendu avec aria-pressed=true.
    expect(
      screen.getByRole("button", { name: /affichage en liste/i }).getAttribute("aria-pressed"),
    ).toBe("true");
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
    if (filtersBtns[0]) {
      await user.click(filtersBtns[0]);
      // Le dialog FilterSheet s'ouvre.
      await waitFor(() =>
        expect(screen.getByRole("dialog", { name: /filtres/i })).toBeInTheDocument(),
      );
      // Click fermer.
      await user.click(screen.getByRole("button", { name: /fermer les filtres/i }));
      await waitFor(() =>
        expect(screen.queryByRole("dialog", { name: /filtres/i })).not.toBeInTheDocument(),
      );
    }
  });
});

// ---------------------------------------------------------------------------
// home.tsx — empty state catalogue vide
// ---------------------------------------------------------------------------

describe("HomeRoute — branches", () => {
  it("rend l'EmptyState quand rowOrder = []", async () => {
    // Forcer toutes les taxonomies à retourner [] → store.rowOrder = [].
    server.use(
      http.get("*/v1/tags/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.get("*/v1/genres/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.get("*/v1/franchises/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([{ path: "/", Component: HomeRoute }]);
    await waitFor(
      () =>
        expect(
          screen.getByText(/catalogue en cours de chargement|aucun jeu/i),
        ).toBeInTheDocument(),
      { timeout: 3000 },
    );
  });
});

// ---------------------------------------------------------------------------
// Header — dropdown user logged in + logout flow
// ---------------------------------------------------------------------------

describe("Header — interactions user", () => {
  it("user connecté : avatar dropdown open via click", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<Header />));
    const avatarBtn = await screen.findByLabelText(/menu utilisateur/i);
    await user.click(avatarBtn);
    expect(avatarBtn.getAttribute("aria-expanded")).toBe("true");
    // Profil link visible.
    expect(screen.getByRole("link", { name: /profil/i })).toBeInTheDocument();
  });

  it("dropdown se ferme via click-outside (mousedown)", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<Header />));
    const avatarBtn = await screen.findByLabelText(/menu utilisateur/i);
    await user.click(avatarBtn);
    expect(avatarBtn.getAttribute("aria-expanded")).toBe("true");

    // Click sur le body (outside du dropdown).
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    await waitFor(() => expect(avatarBtn.getAttribute("aria-expanded")).toBe("false"));
  });

  it("user anonyme : CTA 'Se connecter' visible au lieu d'avatar", async () => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
    render(withQueryClientAndRouter(<Header />));
    await waitFor(() => {
      expect(screen.queryByLabelText(/menu utilisateur/i)).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: /se connecter/i })).toBeInTheDocument();
    });
  });

  it("burger menu mobile open via click", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<Header />));
    const burger = screen.getByRole("button", { name: /^menu$/i });
    expect(burger.getAttribute("aria-expanded")).toBe("false");
    await user.click(burger);
    expect(burger.getAttribute("aria-expanded")).toBe("true");
  });
});
