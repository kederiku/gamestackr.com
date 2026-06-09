/** Tests page /favorites — rendu des favoris (anonyme localStorage), onglets, retrait. */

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
    type: "playlist",
    targetId: 12,
    addedAt: "2026-01-01T00:00:00Z",
    serverId: null,
    game: null,
    playlist: {
      id: 12,
      name: "Run",
      game: {
        id: 9,
        slug: "celeste",
        name: "Celeste",
        assets: [],
        first_release_year: 2018,
        category: "MAIN_GAME",
      },
      first_video_youtube_id: "vid123",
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
  it("affiche les favoris seedés et filtre par onglet", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    renderPage();

    // 2 favoris → 2 boutons « Retirer ».
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /retirer/i })).toHaveLength(2),
    );

    // Onglet « Jeux » → ne garde que le favori jeu (waitFor : l'exit
    // AnimatePresence de la card playlist met un court instant à se retirer).
    fireEvent.click(screen.getByRole("tab", { name: /Jeux/ }));
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /retirer/i })).toHaveLength(1),
    );

    // Onglet « Playlists » → ne garde que le favori playlist.
    fireEvent.click(screen.getByRole("tab", { name: /Playlists/ }));
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /retirer/i })).toHaveLength(1),
    );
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
