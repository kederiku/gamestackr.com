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

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FavoriteButton } from "@/components/FavoriteButton";
import type { FavoriteEntry } from "@/favorites/useFavorites";
import { notify } from "@/lib/toast";
import { server } from "../msw/server";
import { withQueryClient } from "../utils";

const STORAGE_KEY = "gamestackr.favorites";

vi.mock("@/lib/toast", () => ({ notify: { error: vi.fn() } }));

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
  vi.mocked(notify.error).mockClear();
  // Visiteur anonyme par défaut → useFavorites bascule sur le path localStorage.
  server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
});

// ---------------------------------------------------------------------------
// Path anonyme (localStorage)
// ---------------------------------------------------------------------------

describe("FavoriteButton — anonyme (localStorage)", () => {
  it("ignore le deuxième clic d’un double clic local", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} />));
    const btn = await screen.findByRole("button", { name: "Sauvegarder", busy: false });
    await userEvent.dblClick(btn);
    expect(btn).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);
  });

  it("toggle : ajout → aria-pressed true, label 'Sauvegardé', localStorage 1 entrée", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder", busy: false });
    expect(btn).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(btn);

    const active = await screen.findByRole("button", { name: "Sauvegardé", busy: false });
    expect(active).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);
  });

  it("toggle inverse : re-clic retire le favori, aria-pressed false, localStorage vide", async () => {
    // Pré-charger un favori existant.
    localStorage.setItem(STORAGE_KEY, JSON.stringify([gameEntry]));
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    // L'état initial reflète le localStorage → bouton déjà actif.
    const active = await screen.findByRole("button", { name: "Sauvegardé", busy: false });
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

    const btn = await screen.findByRole("button", { name: "Ajouter à ma file", busy: false });
    expect(btn).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(btn);

    const active = await screen.findByRole("button", { name: "Dans ma file" });
    expect(active).toHaveAttribute("aria-pressed", "true");
  });

  it("activation clavier (Enter) — même comportement que le clic", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder", busy: false });
    btn.focus();
    await userEvent.keyboard("{Enter}");

    await screen.findByRole("button", { name: "Sauvegardé" });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);
  });

  it("activation clavier (Space) — même comportement que le clic", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder", busy: false });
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

  it("attend l’identité et le chargement de la file avant toute écriture", async () => {
    render(withQueryClient(<FavoriteButton entry={gameEntry} />));
    const btn = screen.getByRole("button", { name: "Sauvegarder", busy: true });
    fireEvent.click(btn);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(await screen.findByRole("button", { busy: false })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("réessaie la lecture sans inverser un favori dont l’état est inconnu", async () => {
    const write = vi.fn();
    server.use(
      http.get("*/v1/me/favorites/", () => HttpResponse.error()),
      http.post("*/v1/me/favorites/toggle/", () => {
        write();
        return HttpResponse.json({ favorited: false });
      }),
    );
    render(withQueryClient(<FavoriteButton entry={gameEntry} />));
    const button = await screen.findByRole("button", { name: /réessayer.*file/i });
    expect(button).not.toHaveAttribute("aria-pressed");
    server.use(http.get("*/v1/me/favorites/", () => HttpResponse.json(fakeFavoritesListWithGame)));
    await userEvent.click(button);
    await screen.findByRole("button", { name: "Sauvegardé", busy: false });
    expect(button).toHaveFocus();
    expect(write).not.toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("n’utilise pas le stockage visiteur pour une session en échec", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    server.use(http.get("*/v1/me/", () => HttpResponse.error()));
    render(
      <QueryClientProvider client={client}>
        <FavoriteButton entry={gameEntry} variant="icon" />
      </QueryClientProvider>,
    );
    const button = await screen.findByRole("button", { name: /réessayer.*file/i });
    server.use(http.get("*/v1/me/", () => HttpResponse.json({ id: 1 })));
    await userEvent.click(button);
    expect(await screen.findByRole("button", { name: "Sauvegarder", busy: false })).toHaveFocus();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("état optimiste : aria-pressed flip immédiat avant résolution réseau", async () => {
    // Handler toggle qui résout après un délai artificiel (pour observer l'état optimiste).
    // `!` (definite assignment) : l'executor de Promise s'exécute de façon synchrone.
    let resolveToggle!: () => void;
    const togglePromise = new Promise<void>((resolve) => {
      resolveToggle = resolve;
    });

    const sent = vi.fn();
    server.use(
      http.post("*/v1/me/favorites/toggle/", async () => {
        sent();
        await togglePromise;
        return HttpResponse.json({ favorited: true });
      }),
    );

    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder", busy: false });
    expect(btn).toHaveAttribute("aria-pressed", "false");

    // Clic → optimistic update immédiat (pas besoin d'attendre la réponse réseau).
    await userEvent.dblClick(btn);
    await userEvent.keyboard("{Enter}");

    // L'état optimiste doit flipper immédiatement.
    expect(btn).toHaveAccessibleName("Sauvegardé");
    expect(btn).toHaveAttribute("aria-pressed", "true");
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(btn).toHaveAttribute("aria-disabled", "true");
    expect(btn).toHaveFocus();
    expect(sent).toHaveBeenCalledTimes(1);

    // Résoudre la mutation réseau + invalider le cache.
    server.use(http.get("*/v1/me/favorites/", () => HttpResponse.json(fakeFavoritesListWithGame)));
    resolveToggle();

    // Après invalidation, l'état reste "Sauvegardé" (pas de flicker).
    await screen.findByRole("button", { name: "Sauvegardé", busy: false });
    expect(btn).toHaveAttribute("aria-pressed", "true");
    expect(btn).not.toHaveAttribute("aria-disabled", "true");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("annule une sauvegarde refusée et autorise un nouvel essai", async () => {
    let attempts = 0;
    server.use(
      http.post("*/v1/me/favorites/toggle/", () => {
        attempts += 1;
        if (attempts === 1) return HttpResponse.json({}, { status: 503 });
        return HttpResponse.json({ favorited: true });
      }),
    );
    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="icon" />));
    const btn = await screen.findByRole("button", { name: "Sauvegarder", busy: false });
    await userEvent.click(btn);
    await waitFor(() => expect(notify.error).toHaveBeenCalled());
    expect(btn).toHaveAccessibleName("Sauvegarder");
    expect(btn).toHaveAttribute("aria-pressed", "false");
    expect(btn).not.toHaveAttribute("aria-disabled", "true");
    expect(btn).toHaveFocus();
    server.use(http.get("*/v1/me/favorites/", () => HttpResponse.json(fakeFavoritesListWithGame)));
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("button", { name: "Sauvegardé", busy: false });
    expect(attempts).toBe(2);
  });

  it("signale le refus même si le panorama a démonté le bouton avant la réponse", async () => {
    let finish!: () => void;
    const response = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.post("*/v1/me/favorites/toggle/", async () => {
        await response;
        return HttpResponse.json({}, { status: 503 });
      }),
    );
    const client = new QueryClient();
    const { rerender } = render(<FavoriteButton key={5} entry={gameEntry} variant="icon" />, {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    const first = await screen.findByRole("button", { name: "Sauvegarder", busy: false });
    await userEvent.click(first);
    expect(client.isMutating()).toBe(1);
    rerender(<FavoriteButton key={6} entry={{ ...gameEntry, targetId: 6 }} variant="icon" />);
    expect(first).not.toBeInTheDocument();
    finish();
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(notify.error).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Sauvegarder", busy: false })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("ne reporte pas la sauvegarde en cours sur la cible suivante du lecteur", async () => {
    let finish!: () => void;
    const response = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.post("*/v1/me/favorites/toggle/", async () => {
        await response;
        return HttpResponse.json({ favorited: true });
      }),
    );
    const client = new QueryClient();
    const { rerender } = render(<FavoriteButton entry={videoEntry} />, {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    const btn = await screen.findByRole("button", { name: "Ajouter à ma file", busy: false });
    await userEvent.click(btn);
    expect(btn).toHaveAccessibleName("Dans ma file");
    rerender(<FavoriteButton entry={{ ...videoEntry, targetId: 43 }} />);
    finish();
    expect(screen.getByRole("button", { name: "Ajouter à ma file" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await waitFor(() => expect(client.isMutating()).toBe(0));
  });

  it("le toggle appelle POST /v1/me/favorites/toggle/ avec le bon payload", async () => {
    let capturedBody: unknown = null;
    server.use(
      http.post("*/v1/me/favorites/toggle/", async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json({ favorited: true });
      }),
      http.get("*/v1/me/favorites/", () =>
        HttpResponse.json(capturedBody ? fakeFavoritesListWithGame : fakeFavoritesList),
      ),
    );

    render(withQueryClient(<FavoriteButton entry={gameEntry} variant="pill" />));

    const btn = await screen.findByRole("button", { name: "Sauvegarder", busy: false });
    await userEvent.click(btn);

    await waitFor(() => {
      expect(capturedBody).toMatchObject({ type: "game", id: 5 });
    });
  });
});
