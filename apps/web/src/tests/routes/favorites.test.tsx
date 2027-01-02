/** Tests page /favorites — deux sections séparées (Jeux / Let's Play), card
 * vidéo montrant le NOM DE LA VIDÉO (pas le nom de la playlist), retrait animé. */

import { queryKeys } from "@gamestackr/api-client";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notify } from "@/lib/toast";
import FavoritesRoute from "@/routes/favorites";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

const STORAGE_KEY = "gamestackr.favorites";

vi.mock("@/lib/toast", () => ({ notify: { error: vi.fn() } }));

const seed = [
  {
    type: "game",
    targetId: 5,
    addedAt: "2026-01-02T00:00:00Z",
    serverId: null,
    game: {
      id: 5,
      slug: "hollow-knight",
      name: "Hollow Knight",
      assets: [],
      first_release_year: 2017,
      category: "MAIN_GAME",
    },
    playlist: null,
  },
  {
    type: "video",
    targetId: 42,
    addedAt: "2026-01-01T00:00:00Z",
    serverId: null,
    game: null,
    video: {
      id: 42,
      youtube_id: "vid123",
      name: "Celeste — Chapitre 1 : Prologue", // nom de la VIDÉO
      thumbnail_url: "",
      playlist_id: 7,
      game_name: "Celeste",
      game_slug: "celeste",
    },
  },
] as const;

const twoGames = [
  seed[0],
  { ...seed[0], targetId: 6, game: { ...seed[0].game, id: 6, name: "Hades", slug: "hades" } },
];

function renderPage() {
  return renderRoute([{ path: "/favorites", Component: FavoritesRoute }], {
    initialEntries: ["/favorites"],
  });
}

beforeEach(() => {
  localStorage.clear();
  // Anonyme → path localStorage.
  server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
});

describe("FavoritesRoute (anonyme)", () => {
  it("réserve la grille avant de savoir si la file est vide", async () => {
    renderPage();
    const slot = screen.getByRole("status").closest(".personal-page");
    expect(slot).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/chargement de ta file/i);
    expect(screen.queryByText(/ta file est vide/i)).not.toBeInTheDocument();
    expect((await screen.findByText(/ta file est vide/i)).closest(".personal-page")).toBe(slot);
    expect(screen.queryByRole("link", { name: /aller aux let's play/i })).toBeNull();
  });

  it("sépare jeux et Let's Play en deux sections, sans mélange", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    renderPage();

    // Deux sections distinctes.
    expect(await screen.findByRole("heading", { name: "Jeux" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Let's Play" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /aller aux let's play/i })).toHaveAttribute(
      "href",
      "#videos",
    );
    expect(screen.getByRole("heading", { name: "Let's Play" })).toHaveAttribute("id", "videos");

    // Section Jeux : le jeu favori (le nom peut apparaître 2× : titre + fallback image).
    expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0);
  });

  it("la card vidéo affiche le nom de la VIDÉO + lien vers le lecteur", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    renderPage();

    // Nom de la vidéo (titre YouTube) affiché.
    expect(await screen.findByText(/Chapitre 1 : Prologue/i)).toBeInTheDocument();

    // Le lien mène au lecteur de cette vidéo précise (playlist_id + youtube_id).
    const videoLink = screen.getByRole("link", { name: /Regarder .*Chapitre 1/i });
    expect(videoLink).toHaveAttribute("href", "/playlists/7/videos/vid123");
  });

  it("retire un favori au clic sur la croix", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    renderPage();

    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /retirer/i })).toHaveLength(2),
    );
    const [firstRemove] = screen.getAllByRole("button", { name: /retirer/i });
    fireEvent.click(firstRemove as HTMLElement);
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /retirer/i })).toHaveLength(1),
    );
  });

  it("au clavier, garde le focus sur la commande suivante puis sur le catalogue", async () => {
    const user = userEvent.setup();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    renderPage();
    const first = await screen.findByRole("button", { name: /Retirer Hollow Knight/ });
    const next = screen.getByRole("button", { name: /Retirer Celeste/ });
    first.focus();
    await user.keyboard("{Enter}");
    expect(next).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent(/1 favori$/);
    await user.keyboard(" ");
    expect(screen.getByRole("link", { name: "Explorer le catalogue" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Ta file est vide");
  });

  it("écarte la carte en cours de retrait de la navigation et remonte à la précédente", async () => {
    const user = userEvent.setup();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(twoGames));
    renderPage();
    const last = await screen.findByRole("button", { name: /Retirer Hades/ });
    last.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: /Retirer Hollow Knight/ })).toHaveFocus();
    expect(screen.queryByRole("button", { name: /Retirer Hades/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Hades/ })).toBeNull();
  });

  it("sans mouvement, retire la carte immédiatement et préserve le focus", async () => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const match = vi.spyOn(window, "matchMedia").mockReturnValue({ ...media, matches: true });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(twoGames));
      renderPage();
      const button = await screen.findByRole("button", { name: /Retirer Hollow Knight/ });
      await userEvent.click(button);
      expect(button).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Retirer Hades/ })).toHaveFocus();
    } finally {
      match.mockRestore();
    }
  });

  it("état vide quand aucun favori", async () => {
    renderPage();
    expect(await screen.findByText(/ta file est vide/i)).toBeInTheDocument();
  });
});

it("distingue une session indisponible du mode visiteur puis réessaie sans quitter la file", async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  server.use(http.get("*/v1/me/", () => HttpResponse.error()));
  renderPage();
  const retry = await screen.findByRole("button", { name: "Réessayer" }, { timeout: 4500 });
  expect(screen.getByRole("heading", { name: /vérifier ta session/i })).toBeVisible();
  expect(screen.queryByText("Hollow Knight")).not.toBeInTheDocument();
  expect(screen.queryByText(/ta file est vide/i)).not.toBeInTheDocument();
  server.use(http.get("*/v1/me/", () => HttpResponse.json({ id: 8 })));
  await userEvent.click(retry);
  expect(await screen.findByText(/ta file est vide/i)).toBeVisible();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(seed));
});

it("permet de relire la file du compte sans afficher de faux compteur à zéro", async () => {
  server.use(
    http.get("*/v1/me/", () => HttpResponse.json({ id: 1 })),
    http.get("*/v1/me/favorites/", () => HttpResponse.json({}, { status: 503 })),
  );
  renderPage();
  const retry = await screen.findByRole("button", { name: "Réessayer" });
  expect(screen.getByRole("heading", { name: /charger ta file/i })).toBeVisible();
  expect(screen.queryByText(/0 favori|ta file est vide/i)).not.toBeInTheDocument();
  server.use(http.get("*/v1/me/favorites/", () => HttpResponse.json({ count: 0, results: [] })));
  await userEvent.click(retry);
  expect(await screen.findByText(/ta file est vide/i)).toBeVisible();
});

it("garde les favoris lisibles pendant une panne d’actualisation", async () => {
  const game = { id: 99, type: "game", created_at: seed[0].addedAt, game: seed[0].game };
  server.use(
    http.get("*/v1/me/", () => HttpResponse.json({ id: 1 })),
    http.get("*/v1/me/favorites/", () => HttpResponse.json({ count: 1, results: [game] })),
  );
  const { queryClient } = renderPage();
  const card = await screen.findByRole("link", { name: /Hollow Knight/ });
  server.use(http.get("*/v1/me/favorites/", () => HttpResponse.error()));
  await act(() => queryClient.invalidateQueries({ queryKey: queryKeys.favorites.all() }));
  const retry = await screen.findByRole("button", { name: "Réessayer" });
  expect(card).toBeVisible();
  server.use(http.get("*/v1/me/favorites/", () => HttpResponse.json({ count: 0, results: [] })));
  await userEvent.click(retry);
  expect(await screen.findByText(/ta file est vide/i)).toBeVisible();
});

it("rétablit la carte et signale l’échec du retrait sur le compte", async () => {
  const game = { id: 99, type: "game", created_at: seed[0].addedAt, game: seed[0].game };
  let finish!: () => void;
  const response = new Promise<void>((resolve) => {
    finish = resolve;
  });
  server.use(
    http.get("*/v1/me/", () => HttpResponse.json({ id: 1, username: "testuser" })),
    http.get("*/v1/me/favorites/", () => HttpResponse.json({ count: 1, results: [game] })),
    http.delete("*/v1/me/favorites/99/", async () => {
      await response;
      return HttpResponse.json({}, { status: 503 });
    }),
  );
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: /Retirer Hollow Knight/ }));
  expect(await screen.findByRole("link", { name: "Explorer le catalogue" })).toHaveFocus();
  finish();
  await waitFor(() => expect(notify.error).toHaveBeenCalled());
  expect(await screen.findByRole("button", { name: /Retirer Hollow Knight/ })).toHaveFocus();
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
});
