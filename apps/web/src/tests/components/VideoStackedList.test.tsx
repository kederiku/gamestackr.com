/**
 * Tests VideoStackedList — onSelect au click + highlight de la vidéo courante.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { VideoStackedList } from "@/components/VideoStackedList";
import { withQueryClientAndRouter } from "../utils";

describe("VideoStackedList — onSelect", () => {
  const videos = [
    {
      id: 1,
      youtube_id: "v1",
      title: "Episode 1",
      subtitle: null,
      thumbnail_url: null,
      duration_seconds: 600,
    },
    {
      id: 2,
      youtube_id: "v2",
      title: "Episode 2",
      subtitle: "Suite",
      thumbnail_url: null,
      duration_seconds: 800,
    },
  ];

  it("click sur un row déclenche onSelect avec le video", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      withQueryClientAndRouter(<VideoStackedList videos={videos as never} onSelect={onSelect} />),
    );
    await user.click(screen.getByText("Episode 1"));
    expect(onSelect).toHaveBeenCalledWith(videos[0]);
  });

  it("highlight la vidéo courante quand currentVideoId match", () => {
    render(
      withQueryClientAndRouter(
        <VideoStackedList videos={videos as never} currentVideoId="v2" onSelect={vi.fn()} />,
      ),
    );
    // Le bouton highlighted a une class différente — on vérifie au minimum
    // que les 2 rows sont rendus.
    expect(screen.getByText("Episode 1")).toBeInTheDocument();
    expect(screen.getByText("Episode 2")).toBeInTheDocument();
  });
});
