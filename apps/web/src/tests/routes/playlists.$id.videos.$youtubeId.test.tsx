/**
 * Tests route VideoPlayer — loading state + youtubeId inconnu (Vidéo introuvable).
 */

import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import VideoPlayerRoute from "@/routes/playlists.$id.videos.$youtubeId";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

describe("VideoPlayerRoute — branches", () => {
  it("affiche LoadingSpinner pendant le load", () => {
    server.use(
      http.get("*/v1/playlists/:id/", async () => {
        await new Promise((r) => setTimeout(r, 100));
        return HttpResponse.json({ count: 0 });
      }),
    );
    renderRoute(
      [
        {
          path: "/playlists/:id/videos/:youtubeId",
          Component: VideoPlayerRoute,
        },
      ],
      { initialEntries: ["/playlists/1/videos/abc123"] },
    );
    expect(document.querySelector('[role="status"]')).toBeTruthy();
  });

  it("playlist trouvée mais youtubeId inconnu → 'Vidéo introuvable'", async () => {
    server.use(
      http.get("*/v1/playlists/:id/", () =>
        HttpResponse.json({
          id: 1,
          creator: { id: 1, name: "Sq", slug: "sq", avatar_url: null },
          game: { id: 1, name: "G", slug: "g", assets: [] },
          videos: [
            {
              id: 1,
              youtube_id: "real",
              title: "T",
              subtitle: null,
              thumbnail_url: null,
              duration_seconds: 60,
            },
          ],
        }),
      ),
    );
    renderRoute(
      [
        {
          path: "/playlists/:id/videos/:youtubeId",
          Component: VideoPlayerRoute,
        },
      ],
      { initialEntries: ["/playlists/1/videos/wrong-id"] },
    );
    await waitFor(() =>
      expect(screen.getByText(/vidéo introuvable/i)).toBeInTheDocument(),
    );
  });
});
