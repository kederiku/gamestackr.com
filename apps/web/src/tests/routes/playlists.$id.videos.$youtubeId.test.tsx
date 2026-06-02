/**
 * Tests route VideoPlayer — loading, isError, vidéo inconnue, rendu nominal,
 * switch de vidéo (navigate replace), beacon connecté/anon, et handleProgress
 * (add initial puis updateProgress) via un VideoEmbed mocké.
 */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import VideoPlayerRoute from "@/routes/playlists.$id.videos.$youtubeId";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

// Spy sur useNavigate pour vérifier handleSwitch sans dépendre du re-render
// du RouterProvider (peu fiable en jsdom avec replace).
const { navigateSpy } = vi.hoisted(() => ({ navigateSpy: vi.fn() }));
vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return { ...actual, useNavigate: () => navigateSpy };
});

// VideoEmbed mocké : expose `beaconUrl`/`startSeconds` en data-attrs et un
// bouton qui déclenche `onProgress` — permet de couvrir handleProgress sans
// l'iframe YouTube réelle.
vi.mock("@/components/VideoEmbed", () => ({
  VideoEmbed: ({
    onProgress,
    beaconUrl,
    startSeconds,
  }: {
    onProgress?: (s: number) => void;
    beaconUrl?: string;
    startSeconds?: number;
  }) => (
    <div data-testid="video-embed" data-beacon={beaconUrl ?? ""} data-start={startSeconds ?? 0}>
      <button type="button" onClick={() => onProgress?.(20)}>
        trigger-progress
      </button>
    </div>
  ),
}));

const PLAYLIST = {
  id: 1,
  name: "PL",
  creator: { id: 1, name: "Sq", slug: "sq", avatar_url: null },
  game: { id: 1, name: "Hades", slug: "hades", assets: [] },
  videos: [
    {
      id: 1,
      youtube_id: "vid-one",
      title: "Épisode 1",
      subtitle: "intro",
      thumbnail_url: null,
      duration_seconds: 600,
    },
    {
      id: 2,
      youtube_id: "vid-two",
      title: "Épisode 2",
      subtitle: null,
      thumbnail_url: null,
      duration_seconds: 900,
    },
  ],
};

function mockPlaylist() {
  server.use(http.get("*/v1/playlists/:id/", () => HttpResponse.json(PLAYLIST)));
}

function renderAt(youtubeId: string) {
  return renderRoute([{ path: "/playlists/:id/videos/:youtubeId", Component: VideoPlayerRoute }], {
    initialEntries: [`/playlists/1/videos/${youtubeId}`],
  });
}

describe("VideoPlayerRoute — branches", () => {
  it("affiche LoadingSpinner pendant le load", () => {
    server.use(
      http.get("*/v1/playlists/:id/", async () => {
        await new Promise((r) => setTimeout(r, 100));
        return HttpResponse.json({ count: 0 });
      }),
    );
    renderAt("abc123");
    expect(document.querySelector('[role="status"]')).toBeTruthy();
  });

  it("erreur API → 'Playlist introuvable'", async () => {
    server.use(http.get("*/v1/playlists/:id/", () => HttpResponse.json({}, { status: 500 })));
    renderAt("vid-one");
    await waitFor(() => expect(screen.getByText(/playlist introuvable/i)).toBeInTheDocument());
  });

  it("playlist trouvée mais youtubeId inconnu → 'Vidéo introuvable'", async () => {
    mockPlaylist();
    renderAt("wrong-id");
    await waitFor(() => expect(screen.getByText(/vidéo introuvable/i)).toBeInTheDocument());
  });

  it("rendu nominal : titre, eyebrow épisode, lien YouTube et retour fiche", async () => {
    mockPlaylist();
    renderAt("vid-one");
    expect(await screen.findByRole("heading", { name: "Épisode 1" })).toBeInTheDocument();
    expect(screen.getByText(/Épisode 1 sur 2/)).toBeInTheDocument();
    const ytLink = screen.getByRole("link", { name: /Sur YouTube/ });
    expect(ytLink).toHaveAttribute("href", "https://www.youtube.com/watch?v=vid-one");
    expect(screen.getByRole("link", { name: /Retour à la fiche/ })).toHaveAttribute(
      "href",
      "/games/hades",
    );
  });

  it("switch de vidéo via la sidebar → navigate(replace) vers l'autre vidéo", async () => {
    mockPlaylist();
    navigateSpy.mockClear();
    renderAt("vid-one");
    await screen.findByRole("heading", { name: "Épisode 1" });
    // VideoRow est un <button aria-label={title}> ; le clic déclenche handleSwitch.
    fireEvent.click(screen.getByRole("button", { name: "Épisode 2" }));
    expect(navigateSpy).toHaveBeenCalledWith("/playlists/1/videos/vid-two", { replace: true });
  });

  it("beacon activé pour un user connecté (défaut MSW)", async () => {
    mockPlaylist();
    renderAt("vid-one");
    const embed = await screen.findByTestId("video-embed");
    expect(embed.getAttribute("data-beacon")).toContain("/v1/me/watch-sessions/");
  });

  it("pas de beacon pour un visiteur anonyme (401)", async () => {
    mockPlaylist();
    server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
    renderAt("vid-one");
    const embed = await screen.findByTestId("video-embed");
    await waitFor(() => expect(embed.getAttribute("data-beacon")).toBe(""));
  });

  it("handleProgress : 1er passage crée la session puis met à jour la progression", async () => {
    mockPlaylist();
    // Anonyme → useContinueWatching écrit en localStorage (pas de réseau).
    server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
    renderAt("vid-one");
    const trigger = await screen.findByRole("button", { name: "trigger-progress" });
    // 2 passages : add initial (hasTrackedRef false) puis updateProgress.
    fireEvent.click(trigger);
    fireEvent.click(trigger);
    // La vidéo reste rendue (aucune exception dans le callback).
    expect(screen.getByRole("heading", { name: "Épisode 1" })).toBeInTheDocument();
  });
});
