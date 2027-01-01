/**
 * Tests FavoriteButton — rendu, variantes, toggle, path anonyme et connecté.
 *
 * Fusion des gaps 25 et 48 de l'audit.
 * Cas couverts :
 *   - Toggle inverse (ajout puis retrait → localStorage revient à 0 entrée)
 *   - Variant "icon" : pas de <span> label, mais aria-label + title présents
 *   - Type "video" : labels "Ajouter à ma file" / "Dans ma file"
 *   - Activation clavier (Enter/Space) en plus du clic
 *   - Path connecté (MSW /v1/me/ 200 + /v1/me/favorites/ + /v1/me/favorites/toggle/)
 *     : état optimiste flippe immédiatement puis se réaligne après invalidation
 *   - Date ISO réaliste dans la fixture (addedAt non vide)
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { FavoriteButton } from "@/components/FavoriteButton";
import type { FavoriteEntry } from "@/favorites/useFavorites";
import { server } from "../msw/server";
import { withQueryClient } from "../utils";

const STORAGE_KEY = "gamestackr.favorites";

// Fixture avec date ISO réaliste (addedAt non vide pour ne pas masquer un tri par date).
const gameEntry: FavoriteEntry = {
  type: "game",
  targetId: 5,
  addedAt: "2026-01-15T10:00:00Z",
  serverId: null,
  game: {
    id: 5,
    slug: "hollow-knight",
    name: "Hollow Knight",
    assets: [],
    first_release_year: 2017,
    category: "MAIN_GAME",
  } as never,
  video: null,
};

const videoEntry: FavoriteEntry = {
  type: "video",
  targetId: 42,
  addedAt: "2026-01-14T10:00:00Z",
  serverId: null,
  game: null,
  video: {
    id: 42,
    youtube_id: "vid123",
    name: "Celeste — Chapitre 1",
    thumbnail_url: null,
    playlist_id: 7,
    game_name: "Celeste",
    game_slug: "celeste",
  } as never,
};

beforeEach(() => {
  localStorage.clear();
  // Visiteur anonyme par défaut → useFavorites bascule sur le path localStorage.
  server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
});

// ---------------------------------------------------------------------------
// Path anonyme (localStorage)
// ---------------------------------------------------------------------------

describe("FavoriteButton — anonyme (localStorage)", () => {
  it("toggle : ajout → aria-pressed true, label 'Sauvegardé', localStorage 1 entrée", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder" });
    expect(btn).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(btn);

    const active = await screen.findByRole("button", { name: "Sauvegardé" });
    expect(active).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);
  });

  it("toggle inverse : re-clic retire le favori, aria-pressed false, localStorage vide", async () => {
    // Pré-charger un favori existant.
    localStorage.setItem(STORAGE_KEY, JSON.stringify([gameEntry]));
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    // L'état initial reflète le localStorage → bouton déjà actif.
    const active = await screen.findByRole("button", { name: "Sauvegardé" });
    expect(active).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(active);

    const inactive = await screen.findByRole("button", { name: "Sauvegarder" });
    expect(inactive).toHaveAttribute("aria-pressed", "false");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(0);
  });

  it("variant 'icon' : pas de <span> label visible, mais aria-label et title présents", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="icon" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder" });
    // aria-label porte le label (accessible, pas visible).
    expect(btn).toHaveAttribute("aria-label", "Sauvegarder");
    // title porte le même label (tooltip).
    expect(btn).toHaveAttribute("title", "Sauvegarder");
    // Pas de texte visible (<span> label) dans le bouton icon.
    expect(btn.querySelector("span")).toBeNull();
  });

  it("variant 'icon' actif : aria-label 'Sauvegardé'", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([gameEntry]));
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="icon" />));

    const btn = await screen.findByRole("button", { name: "Sauvegardé" });
    expect(btn).toHaveAttribute("aria-label", "Sauvegardé");
    expect(btn).toHaveAttribute("title", "Sauvegardé");
  });

  it("type video → labels 'Ajouter à ma file' / 'Dans ma file'", async () => {
    render(withQueryClient(<FavoriteButton entry={videoEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Ajouter à ma file" });
    expect(btn).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(btn);

    const active = await screen.findByRole("button", { name: "Dans ma file" });
    expect(active).toHaveAttribute("aria-pressed", "true");
  });

  it("activation clavier (Enter) — même comportement que le clic", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder" });
    btn.focus();
    await userEvent.keyboard("{Enter}");

    await screen.findByRole("button", { name: "Sauvegardé" });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);
  });

  it("activation clavier (Space) — même comportement que le clic", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder" });
    btn.focus();
    await userEvent.keyboard(" ");

    await screen.findByRole("button", { name: "Sauvegardé" });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Path connecté (API)
// ---------------------------------------------------------------------------

describe("FavoriteButton — connecté (API)", () => {
  // Réponse de la liste favoris (vide initialement).
  const fakeFavoritesList = { count: 0, next: null, previous: null, results: [] };

  // Réponse de la liste après ajout du jeu (un résultat).
  const fakeFavoritesListWithGame = {
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        id: 99,
        type: "game",
        created_at: "2026-01-15T10:00:00Z",
        game: {
          id: 5,
          slug: "hollow-knight",
          name: "Hollow Knight",
          assets: [],
          first_release_year: 2017,
          category: "MAIN_GAME",
        },
        video: null,
      },
    ],
  };

  beforeEach(() => {
    // Utilisateur connecté.
    server.use(
      http.get("*/v1/me/", () =>
        HttpResponse.json({
          id: 1,
          username: "testuser",
          email: "test@example.com",
          is_staff: false,
          two_factor_enabled: false,
        }),
      ),
      http.get("*/v1/me/favorites/", () => HttpResponse.json(fakeFavoritesList)),
    );
  });

  it("état optimiste : aria-pressed flip immédiat avant résolution réseau", async () => {
    // Handler toggle qui résout après un délai artificiel (pour observer l'état optimiste).
    // `!` (definite assignment) : l'executor de Promise s'exécute de façon synchrone.
    let resolveToggle!: () => void;
    const togglePromise = new Promise<void>((resolve) => {
      resolveToggle = resolve;
    });

    server.use(
      http.post("*/v1/me/favorites/toggle/", async () => {
        await togglePromise;
        return HttpResponse.json({ favorited: true });
      }),
    );

    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder" });
    expect(btn).toHaveAttribute("aria-pressed", "false");

    // Clic → optimistic update immédiat (pas besoin d'attendre la réponse réseau).
    await userEvent.click(btn);

    // L'état optimiste doit flipper immédiatement.
    await screen.findByRole("button", { name: "Sauvegardé" });
    expect(screen.getByRole("button", { name: "Sauvegardé" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Résoudre la mutation réseau + invalider le cache.
    server.use(http.get("*/v1/me/favorites/", () => HttpResponse.json(fakeFavoritesListWithGame)));
    resolveToggle();

    // Après invalidation, l'état reste "Sauvegardé" (pas de flicker).
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Sauvegardé" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });

  it("le toggle appelle POST /v1/me/favorites/toggle/ avec le bon payload", async () => {
    let capturedBody: unknown = null;
    server.use(
      http.post("*/v1/me/favorites/toggle/", async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json({ favorited: true });
      }),
      // Après invalidation, la liste contient le jeu ajouté.
      http.get("*/v1/me/favorites/", () => HttpResponse.json(fakeFavoritesListWithGame)),
    );

    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder" });
    await userEvent.click(btn);

    await waitFor(() => {
      expect(capturedBody).toMatchObject({ type: "game", id: 5 });
    });
  });
});
