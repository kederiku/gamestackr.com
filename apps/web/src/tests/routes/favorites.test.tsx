/** Tests page /favorites — deux sections séparées (Jeux / Let's Play), card
 * vidéo montrant le NOM DE LA VIDÉO (pas le nom de la playlist), retrait animé. */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import FavoritesRoute from "@/routes/favorites";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

const STORAGE_KEY = "gamestackr.favorites";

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
    expect(screen.queryByText(/ta file est vide/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/ta file est vide/i)).toBeInTheDocument();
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

  it("état vide quand aucun favori", async () => {
    renderPage();
    expect(await screen.findByText(/ta file est vide/i)).toBeInTheDocument();
  });
});
