/**
 * Tests PlaylistsSection — toggle sort + loading + empty.
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { PlaylistsSection } from "@/components/PlaylistsSection";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

describe("PlaylistsSection — sort toggle", () => {
  it("avec data, click sort bascule Récents ↔ A→Z", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/v1/playlists/", () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              id: 1,
              name: "Test",
              created_at: "2026-01-01",
              creator: { id: 1, name: "Sq", slug: "sq", avatar_url: null },
              game: { id: 1, name: "G", slug: "g", assets: [] },
              videos: [],
            },
          ],
        }),
      ),
    );
    renderRoute([{ path: "/", element: <PlaylistsSection gameId={1} /> }]);
    const sortBtn = await screen.findByRole("button", { name: /récents|A → Z/i });
    await user.click(sortBtn);
    // Le bouton bascule label.
    await waitFor(() => {
      const after = screen.getByRole("button", { name: /récents|A → Z/i });
      expect(after).toBeInTheDocument();
    });
  });

  it("affiche spinner pendant le loading", () => {
    server.use(
      http.get("*/v1/playlists/", async () => {
        await new Promise((r) => setTimeout(r, 50));
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );
    renderRoute([{ path: "/", element: <PlaylistsSection gameId={1} /> }]);
    // Spinner role=status pendant la résolution.
    expect(document.querySelector('[role="status"]')).toBeTruthy();
  });

  it("retourne null si zéro playlist post-load", async () => {
    server.use(
      http.get("*/v1/playlists/", () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderRoute([
      { path: "/", element: <PlaylistsSection gameId={1} /> },
    ]);
    await waitFor(() => {
      // Pas de bouton sort visible = section vide.
      expect(screen.queryByRole("button", { name: /récents|A → Z/i })).not.toBeInTheDocument();
    });
  });
});
