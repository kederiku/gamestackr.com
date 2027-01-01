/**
 * Test du composant VideoEmbed — vérifie le domaine privacy youtube-nocookie.
 * (Garde contre une régression du fix CNIL vers www.youtube.com.)
 */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// La logique stateful du player (chargement script YT, polling) est hors scope :
// on isole le rendu de l'iframe.
vi.mock("@/watch/useYouTubePlayer", () => ({ useYouTubePlayer: () => undefined }));

import { VideoEmbed } from "@/components/VideoEmbed";

describe("VideoEmbed", () => {
  it("charge l'iframe via le domaine youtube-nocookie", () => {
    const { container } = render(<VideoEmbed youtubeId="abc123" />);
    const src = container.querySelector("iframe")?.getAttribute("src") ?? "";
    expect(src).toContain("youtube-nocookie.com/embed/abc123");
    expect(src).not.toContain("www.youtube.com/embed");
  });
});
