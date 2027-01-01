import { renderToString } from "react-dom/server";
/**
 * Test du composant VideoEmbed — vérifie le domaine privacy youtube-nocookie.
 * (Garde contre une régression du fix CNIL vers www.youtube.com.)
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// La logique stateful du player (chargement script YT, polling) est hors scope :
// on isole le rendu de l'iframe.
vi.mock("@/watch/useYouTubePlayer", () => ({ useYouTubePlayer: vi.fn(() => false) }));

import { VideoEmbed } from "@/components/VideoEmbed";
import { useYouTubePlayer } from "@/watch/useYouTubePlayer";

describe("VideoEmbed", () => {
  it("charge l'iframe via le domaine youtube-nocookie", () => {
    const { container } = render(<VideoEmbed youtubeId="abc123" />);
    const src = container.querySelector("iframe")?.getAttribute("src") ?? "";
    expect(src).toContain("youtube-nocookie.com/embed/abc123");
    expect(src).not.toContain("www.youtube.com/embed");
  });
});

it("annonce l'erreur YouTube à côté du lecteur sans supprimer ses commandes", () => {
  vi.mocked(useYouTubePlayer).mockReturnValueOnce(true);
  const { container } = render(<VideoEmbed youtubeId="first" />);
  expect(screen.getByRole("status")).toHaveTextContent(/lecture indisponible/i);
  expect(container.querySelector("iframe")).toBeVisible();
});

it("réserve la place du lecteur au rendu serveur sans démarrer une iframe d'origine inconnue", () => {
  const html = renderToString(<VideoEmbed youtubeId="first" />);
  expect(html).toContain("aspect-video");
  expect(html).not.toContain("<iframe");
});
