/**
 * Tests P0 de persistance du Browse — URL filters + viewMode persistant.
 *
 * Le hook `useBrowseFilters` est déjà testé en isolation (cf.
 * useBrowseFilters.test.tsx) pour l'hydration URL. Ce fichier teste
 * l'intégration au niveau route : le filtre URL produit-il visiblement
 * des pills + une grille filtrée ? Le viewMode (store `prefs` persistant)
 * survit-il entre sessions, y compris depuis l'ancienne clé RAW (migration
 * douce) ?
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { migrateLegacyDisplayPrefs, useDisplayPrefsStore } from "@/prefs/store";
import BrowseRoute from "@/routes/browse";
import { mockLocalStorageFailure, renderRoute } from "../utils";

const LEGACY_VIEW_MODE_KEY = STORAGE_KEYS.browseViewMode;

describe("Browse — deep link URL filters (P0)", () => {
  it("/browse?search=celeste hydrate le filtre et filtre la grille via MSW", async () => {
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse?search=celeste"],
    });

    // MSW filtre côté backend sur `search`. Seul Celeste apparaît.
    await waitFor(() => expect(screen.getAllByText("Celeste").length).toBeGreaterThan(0), {
      timeout: 2000,
    });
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

describe("Browse — viewMode persistance (store prefs) (P0)", () => {
  beforeEach(() => {
    // Le store est un singleton module-level : on remet la pref au défaut
    // entre les tests (pattern des tests de stores existants). setState AVANT
    // clear : le middleware persist écrit à chaque set.
    useDisplayPrefsStore.setState({ browseViewMode: "grid" });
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

  it("démarre en mode 'list' si l'ancienne clé RAW contient 'list' (migration douce)", async () => {
    // Simule un utilisateur d'avant le store prefs : ancienne clé RAW posée,
    // puis premier chargement (= migration au module-load + réhydratation).
    localStorage.setItem(LEGACY_VIEW_MODE_KEY, "list");
    migrateLegacyDisplayPrefs();
    await useDisplayPrefsStore.persist.rehydrate();

    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /affichage en liste/i })).toBeInTheDocument(),
    );
    const listBtn = screen.getByRole("button", { name: /affichage en liste/i });
    expect(listBtn.getAttribute("aria-pressed")).toBe("true");
    // La clé RAW a été absorbée puis supprimée.
    expect(localStorage.getItem(LEGACY_VIEW_MODE_KEY)).toBeNull();
  });

  it("toggle viewMode → écriture persist immédiate (simulate refresh)", async () => {
    const user = userEvent.setup();
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /affichage en liste/i })).toBeInTheDocument(),
    );
    // Click "liste" → state + persistance sous la clé unique du store.
    await user.click(screen.getByRole("button", { name: /affichage en liste/i }));
    await waitFor(() => {
      const raw = localStorage.getItem(STORAGE_KEYS.displayPrefs);
      expect(raw).toBeTruthy();
      const persisted = JSON.parse(raw ?? "{}") as { state?: { browseViewMode?: string } };
      expect(persisted.state?.browseViewMode).toBe("list");
    });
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
        expect(screen.getByRole("heading", { name: /catalogue/i, level: 1 })).toBeInTheDocument(),
      );
      // Mode par défaut "grid" (fallback safe quand localStorage throw).
      // Note : le ViewModeToggle existe ; on vérifie son rendu sans crash.
      expect(screen.getByRole("group", { name: /mode d'affichage/i })).toBeInTheDocument();
    } finally {
      restore();
    }
  });
});
