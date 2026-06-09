/**
 * Tests TrendingRow — rend les playlists tendances (cards Let's Play), collapse
 * si moins de MIN_TRENDING (3), ignore les playlists sans 1ʳᵉ vidéo / slug jeu.
 */

import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { TrendingRowContent } from "@/components/home/TrendingRow";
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
    },
  };
}

describe("TrendingRow", () => {
  it("rend une card par playlist tendance quand la donnée est complète", async () => {
    const rows = Array.from({ length: 6 }, (_, i) => fakePlaylistRow(i + 1));
    server.use(http.get("*/v1/playlists/trending/", () => HttpResponse.json(rows)));
    renderRoute([{ path: "/", element: <TrendingRowContent /> }]);

    await waitFor(() => {
      const lpLinks = screen.queryAllByRole("link", { name: /regarder le let's play/i });
      expect(lpLinks).toHaveLength(6);
    });
    // La 1ʳᵉ card route vers la 1ʳᵉ vidéo de la playlist.
    const lpLinks = screen.getAllByRole("link", { name: /regarder le let's play/i });
    expect(lpLinks[0]?.getAttribute("href")).toBe("/playlists/1/videos/yt1");
    expect(screen.getByText(/les plus regardés cette semaine/i)).toBeInTheDocument();
  });

  it("collapse complètement (null) quand moins de 3 playlists", async () => {
    server.use(
      http.get("*/v1/playlists/trending/", () =>
        HttpResponse.json([fakePlaylistRow(1), fakePlaylistRow(2)]),
      ),
    );
    const { container } = renderRoute([{ path: "/", element: <TrendingRowContent /> }]);
    await waitFor(() => {
      expect(container.querySelector("section")).toBeNull();
    });
  });

  it("ignore les playlists sans first_video_youtube_id", async () => {
    const rows = [
      ...Array.from({ length: 3 }, (_, i) => fakePlaylistRow(i + 1)),
      { ...fakePlaylistRow(99), first_video_youtube_id: null },
    ];
    server.use(http.get("*/v1/playlists/trending/", () => HttpResponse.json(rows)));
    renderRoute([{ path: "/", element: <TrendingRowContent /> }]);
    await waitFor(() => {
      const lpLinks = screen.queryAllByRole("link", { name: /regarder le let's play/i });
      expect(lpLinks).toHaveLength(3);
    });
  });
});
