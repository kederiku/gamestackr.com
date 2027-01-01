/**
 * Tests CreatorRow — collapse si moins de 10 playlists, link card creator
 * vers /creators/:slug, cards let's play pointent vers /playlists/:id/videos/:youtubeId.
 */

import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { CreatorRowContent } from "@/components/home/CreatorRow";
import { server } from "../../msw/server";
import { renderRoute } from "../../utils";

function fakePlaylistRow(id: number) {
  return {
    id,
    name: `Playlist ${id}`,
    first_video_youtube_id: `yt${id}`,
    game: {
      id,
      name: `Game ${id}`,
      slug: `game-${id}`,
      assets: [],
      first_release_year: 2020,
      category: "MAIN_GAME",
      genres: [],
      franchises: [],
      tags: [],
      platforms: [],
      companies: [],
      releases: [],
      age_ratings: [],
      external_links: [],
      children: [],
      included_games: [],
      part_of_collections: [],
      playlists_count: 1,
      total_playlists_duration_seconds: 0,
      parent_game: null,
      created_at: "2026-01-01T00:00:00Z",
    },
  };
}

describe("CreatorRow", () => {
  it("affiche la card creator + 15 cards de let's play quand la donnée est complète", async () => {
    const rows = Array.from({ length: 15 }, (_, i) => fakePlaylistRow(i + 1));
    server.use(http.get("*/v1/creators/alice/row-playlists/", () => HttpResponse.json(rows)));
    renderRoute([{ path: "/", element: <CreatorRowContent slug="alice" title="Alice" /> }]);
    // Attend la résolution du fetch avant de compter les cards (pendant le
    // loading, data=undefined → 0 cards rendues même si le header l'est).
    await waitFor(() => {
      const lpLinks = screen.queryAllByRole("link", { name: /regarder le let's play/i });
      expect(lpLinks).toHaveLength(15);
    });
    // Card creator → lien vers la fiche
    expect(
      screen.getByRole("link", { name: /voir la fiche du créateur alice/i }),
    ).toBeInTheDocument();
    // 1ère card pointe vers le bon let's play
    const lpLinks = screen.getAllByRole("link", { name: /regarder le let's play/i });
    expect(lpLinks[0]?.getAttribute("href")).toBe("/playlists/1/videos/yt1");
  });

  it("collapse complètement (null) quand moins de 10 playlists", async () => {
    server.use(
      http.get("*/v1/creators/bob/row-playlists/", () =>
        HttpResponse.json([fakePlaylistRow(1), fakePlaylistRow(2)]),
      ),
    );
    const { container } = renderRoute([
      { path: "/", element: <CreatorRowContent slug="bob" title="Bob" /> },
    ]);
    // Pendant le loading le composant rend la section header — on attend
    // la fin du fetch pour que `data.length < MIN_PLAYLISTS` fasse return null.
    await waitFor(() => {
      expect(container.querySelector("section")).toBeNull();
    });
  });

  it("ignore les playlists sans first_video_youtube_id", async () => {
    const rows = [
      ...Array.from({ length: 10 }, (_, i) => fakePlaylistRow(i + 1)),
      { ...fakePlaylistRow(99), first_video_youtube_id: null },
    ];
    server.use(http.get("*/v1/creators/carol/row-playlists/", () => HttpResponse.json(rows)));
    renderRoute([{ path: "/", element: <CreatorRowContent slug="carol" title="Carol" /> }]);
    // waitFor sur le nombre exact de cards — le rendu inclut une phase de
    // loading (data=undefined → 0 links) avant que la donnée arrive.
    await waitFor(() => {
      const lpLinks = screen.queryAllByRole("link", { name: /regarder le let's play/i });
      expect(lpLinks).toHaveLength(10);
    });
  });

  it("affiche le playlistsCount réel (pas la taille du sample)", async () => {
    // L'API renvoie 15 playlists (sample cappé) mais le creator en a 42 au
    // total — c'est 42 qui doit s'afficher dans le header et la card.
    const rows = Array.from({ length: 15 }, (_, i) => fakePlaylistRow(i + 1));
    server.use(http.get("*/v1/creators/dan/row-playlists/", () => HttpResponse.json(rows)));
    renderRoute([
      {
        path: "/",
        element: <CreatorRowContent slug="dan" title="Dan" playlistsCount={42} />,
      },
    ]);
    await waitFor(() => {
      const lpLinks = screen.queryAllByRole("link", { name: /regarder le let's play/i });
      expect(lpLinks).toHaveLength(15);
    });
    // Le compteur "42 let's plays" apparaît dans la card creator
    expect(screen.getByText(/42 let's plays/i)).toBeInTheDocument();
    // Le badge compact dans le header affiche aussi 42 (pas 15)
    expect(screen.queryByText(/^15$/)).toBeNull();
    expect(screen.getByText(/^42$/)).toBeInTheDocument();
  });

  it("a une flèche 'Suivant' navigable au clavier", async () => {
    const rows = Array.from({ length: 15 }, (_, i) => fakePlaylistRow(i + 1));
    server.use(http.get("*/v1/creators/eve/row-playlists/", () => HttpResponse.json(rows)));
    renderRoute([{ path: "/", element: <CreatorRowContent slug="eve" title="Eve" /> }]);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /suivant/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /précédent/i })).toBeInTheDocument();
  });
});
