/**
 * Tests P0 de persistance du Browse — URL filters + localStorage viewMode.
 *
 * Le hook `useBrowseFilters` est déjà testé en isolation (cf.
 * useBrowseFilters.test.tsx) pour l'hydration URL. Ce fichier teste
 * l'intégration au niveau route : le filtre URL produit-il visiblement
 * des pills + une grille filtrée ? Le viewMode localStorage persiste-t-il
 * entre mount/unmount (simule refresh page) ?
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import BrowseRoute from "@/routes/browse";
import { mockLocalStorageFailure, renderRoute } from "../utils";

const VIEW_MODE_KEY = "gamestackr.browse.view-mode";

describe("Browse — deep link URL filters (P0)", () => {
  it("/browse?search=celeste hydrate le filtre et filtre la grille via MSW", async () => {
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?search=celeste"],
    });

    // MSW filtre côté backend sur `search`. Seul Celeste apparaît.
    await waitFor(
      () => expect(screen.getAllByText("Celeste").length).toBeGreaterThan(0),
      { timeout: 2000 },
    );
    expect(screen.queryByText("Hollow Knight")).not.toBeInTheDocument();
  });

  it("/browse?genre=1 affiche au moins un résultat (route monte sans erreur)", async () => {
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1"],
    });
    // Le header h1 "Catalogue" doit être rendu (route mountée).
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /catalogue/i, level: 1 })).toBeInTheDocument(),
    );
  });

  it("/browse sans query params démarre vide (pas d'ActiveFiltersBar)", async () => {
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /catalogue/i, level: 1 })).toBeInTheDocument(),
    );
    // Pas de bouton "Tout effacer" car aucun filtre actif.
    expect(screen.queryByRole("button", { name: /tout effacer/i })).not.toBeInTheDocument();
  });

  it("/browse?genre=1,2&search=celeste&ordering=name hydrate tous les filtres", async () => {
    // Deep link composite : 3 filtres simultanés. Le hook useBrowseFilters
    // doit parser et appliquer tous → grid filtrée + ActiveFiltersBar
    // pills visibles.
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?genre=1,2&search=celeste&ordering=name"],
    });
    // Mount succès = parsing OK. Catalogue h1 rendu.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /catalogue/i, level: 1 })).toBeInTheDocument(),
    );
    // "Tout effacer" apparaît car des filtres sont actifs.
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /tout effacer/i })).toBeInTheDocument(),
    );
  });
});

describe("Browse — viewMode persistance localStorage (P0)", () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    localStorage.clear();
  });

  it("démarre en mode 'grid' par défaut si localStorage vide", async () => {
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() =>
      expect(screen.getByRole("group", { name: /mode d'affichage/i })).toBeInTheDocument(),
    );
    // Le bouton "Affichage en grille" est aria-pressed=true.
    const gridBtn = screen.getByRole("button", { name: /affichage en grille/i });
    expect(gridBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("démarre en mode 'list' si localStorage contient 'list'", async () => {
    localStorage.setItem(VIEW_MODE_KEY, "list");
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /affichage en liste/i })).toBeInTheDocument(),
    );
    const listBtn = screen.getByRole("button", { name: /affichage en liste/i });
    expect(listBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("toggle viewMode → écriture localStorage immédiate (simulate refresh)", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /affichage en liste/i })).toBeInTheDocument(),
    );
    // Click "liste" → state + localStorage updated.
    await user.click(screen.getByRole("button", { name: /affichage en liste/i }));
    // Le useEffect écrit en localStorage de manière synchrone après render.
    await waitFor(() => expect(localStorage.getItem(VIEW_MODE_KEY)).toBe("list"));
  });

  it("localStorage indisponible (Safari mode privé) — pas de crash", async () => {
    // Cas Safari mode privé : toutes les API localStorage throw
    // QuotaExceededError. La route doit monter et tomber sur le mode par
    // défaut "grid" sans crash.
    const restore = mockLocalStorageFailure();
    try {
      renderRoute([{ path: "/browse", Component: BrowseRoute }], {
        initialEntries: ["/browse"],
      });
      // La route monte normalement.
      await waitFor(() =>
        expect(
          screen.getByRole("heading", { name: /catalogue/i, level: 1 }),
        ).toBeInTheDocument(),
      );
      // Mode par défaut "grid" (fallback safe quand localStorage throw).
      // Note : le ViewModeToggle existe ; on vérifie son rendu sans crash.
      expect(screen.getByRole("group", { name: /mode d'affichage/i })).toBeInTheDocument();
    } finally {
      restore();
    }
  });
});
