/**
 * Tests VideoStackedList — navigation vers les épisodes et indication de la vidéo courante.
 */

import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { VideoStackedList } from "@/components/VideoStackedList";
import { renderRoute, withQueryClientAndRouter } from "../utils";

describe("VideoStackedList", () => {
  const videos = [
    {
      id: 1,
      youtube_id: "v1",
      title: "Episode 1",
      duration_seconds: 600,
    },
    {
      id: 2,
      youtube_id: "v2",
      title: "Episode 2",
      subtitle: "Suite",
      duration_seconds: 800,
    },
  ];

  it("numérote les épisodes dans l’ordre de lecture si YouTube renvoie sa vignette grise ou une erreur", () => {
    render(
      withQueryClientAndRouter(<VideoStackedList videos={videos.toReversed()} playlistId={42} />),
    );
    const first = screen.getByRole("link", { name: "Episode 2" });
    const second = screen.getByRole("link", { name: "Episode 1" });
    const placeholder = within(first).getByAltText("");
    Object.defineProperties(placeholder, {
      naturalWidth: { value: 120 },
      naturalHeight: { value: 90 },
    });
    fireEvent.load(placeholder);
    fireEvent.error(within(second).getByAltText(""));

    expect(first).toHaveTextContent("EP 01");
    expect(second).toHaveTextContent("EP 02");
    expect(screen.queryByAltText("")).not.toBeInTheDocument();
  });

  it("distingue deux titres identiques par leur position dans la liste pour le lecteur d'écran", () => {
    const episodes = videos.map((video) => ({ ...video, title: "Suite" }));
    render(withQueryClientAndRouter(<VideoStackedList videos={episodes} playlistId={42} />));
    const rows = screen.getAllByRole("link", { name: "Suite" });
    expect(rows[0]).toHaveAccessibleDescription(/^Épisode 1 · 10m/);
    expect(rows[1]).toHaveAccessibleDescription(/^Épisode 2 · Suite · 13m 20s/);
  });

  it.each([
    undefined,
    "v2",
  ])("respecte l’historique à l’ouverture au clavier depuis %s", async (currentVideoId) => {
    const user = userEvent.setup();
    const { router } = renderRoute([
      {
        path: "/",
        element: (
          <VideoStackedList videos={videos} currentVideoId={currentVideoId} playlistId={42} />
        ),
      },
      { path: "/playlists/:id/videos/:youtubeId", element: <h1>Lecteur</h1> },
    ]);
    await user.tab();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Lecteur" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/playlists/42/videos/v1");
    expect(router.state.historyAction).toBe(currentVideoId ? "REPLACE" : "PUSH");
  });

  it("highlight la vidéo courante quand currentVideoId match", () => {
    render(
      withQueryClientAndRouter(
        <VideoStackedList videos={videos} currentVideoId="v2" playlistId={42} />,
      ),
    );
    expect(screen.getByRole("link", { name: "Episode 1" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Lecture en cours : Episode 2" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
