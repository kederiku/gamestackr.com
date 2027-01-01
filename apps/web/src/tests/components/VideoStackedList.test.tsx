/**
 * Tests VideoStackedList — onSelect au click + highlight de la vidéo courante.
 */

import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { VideoStackedList } from "@/components/VideoStackedList";
import { withQueryClientAndRouter } from "../utils";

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
    render(<VideoStackedList videos={videos.toReversed()} onSelect={vi.fn()} />);
    const first = screen.getByRole("button", { name: "Episode 2" });
    const second = screen.getByRole("button", { name: "Episode 1" });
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
    render(<VideoStackedList videos={episodes} onSelect={vi.fn()} />);
    const rows = screen.getAllByRole("button", { name: "Suite" });
    expect(rows[0]).toHaveAccessibleDescription("Épisode 1");
    expect(rows[1]).toHaveAccessibleDescription("Épisode 2");
  });

  it("click sur un row déclenche onSelect avec le video", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(withQueryClientAndRouter(<VideoStackedList videos={videos} onSelect={onSelect} />));
    await user.click(screen.getByText("Episode 1"));
    expect(onSelect).toHaveBeenCalledWith(videos[0]);
  });

  it("highlight la vidéo courante quand currentVideoId match", () => {
    render(
      withQueryClientAndRouter(
        <VideoStackedList videos={videos} currentVideoId="v2" onSelect={vi.fn()} />,
      ),
    );
    expect(screen.getByRole("button", { name: "Episode 1" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: "Lecture en cours : Episode 2" })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });
});
