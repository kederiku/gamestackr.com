import { renderToString } from "react-dom/server";
/**
 * Test du composant VideoEmbed — vérifie le domaine privacy youtube-nocookie.
 * (Garde contre une régression du fix CNIL vers www.youtube.com.)
 */

import { fireEvent, render, screen } from "@testing-library/react";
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
  expect(screen.getByRole("status")).toHaveTextContent(/lecteur ne répond pas/i);
  const firstFrame = container.querySelector("iframe");
  expect(firstFrame).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Relancer le lecteur" }));
  const retry = screen.getByTitle("Lecteur vidéo YouTube");
  expect(retry).not.toBe(firstFrame);
  expect(retry).toHaveFocus();
  expect(retry).toHaveAttribute("src", firstFrame?.getAttribute("src"));
  expect(screen.getByRole("status", { name: "Chargement du lecteur YouTube" })).toBeVisible();
  fireEvent.load(retry);
  expect(screen.queryByRole("status")).toBeNull();
});

it("réserve la place du lecteur au rendu serveur sans démarrer une iframe d'origine inconnue", () => {
  const html = renderToString(<VideoEmbed youtubeId="first" />);
  expect(html).toContain("aspect-video");
  expect(html).toContain("Chargement du lecteur YouTube");
  expect(html).not.toContain("<iframe");
});

it("identifie l’épisode dans le nom du lecteur et suit le changement de vidéo", () => {
  const { rerender } = render(<VideoEmbed youtubeId="first" videoTitle="Départ" />);
  const frame = screen.getByTitle("Lecteur vidéo YouTube — Départ");
  rerender(<VideoEmbed youtubeId="next" videoTitle="Arrivée" />);
  expect(screen.getByTitle("Lecteur vidéo YouTube — Arrivée")).toBe(frame);
});
