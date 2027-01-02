/**
 * Tests route VideoPlayer — loading, isError, vidéo inconnue, rendu nominal,
 * switch de vidéo (navigate replace), beacon connecté/anon, et handleProgress
 * (add initial puis updateProgress) via un VideoEmbed mocké.
 *
 * Inclut également les tests du `meta` export (fonction pure SSR) :
 * title/ogType/JSON-LD VideoObject avec playlist mock, et fallback "Vidéo introuvable".
 */

import { queryKeys } from "@gamestackr/api-client";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import VideoPlayerRoute, {
  meta as videoPlayerMeta,
} from "@/routes/playlists.$id.videos.$youtubeId";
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
    videoTitle,
    onProgress,
    beaconUrl,
    startSeconds,
    onEnded,
  }: {
    videoTitle?: string;
    onProgress?: (seconds: number, duration: number) => void;
    beaconUrl?: string;
    startSeconds?: number;
    onEnded?: () => void;
  }) => (
    <div
      data-testid="video-embed"
      title={videoTitle}
      data-beacon={beaconUrl ?? ""}
      data-start={startSeconds ?? 0}
    >
      <button type="button" onClick={() => onProgress?.(20, 600)}>
        trigger-progress
      </button>
      <button type="button" onClick={() => onProgress?.(42, 600)}>
        advance-progress
      </button>
      <button type="button" onClick={() => onEnded?.()}>
        trigger-ended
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
  beforeEach(() => {
    const emptyPage = { count: 0, next: null, previous: null, results: [] };
    server.use(
      http.get("*/v1/me/watch-sessions/continue/", () => HttpResponse.json([])),
      http.get("*/v1/me/watch-sessions/", () => HttpResponse.json(emptyPage)),
      http.get("*/v1/me/favorites/", () => HttpResponse.json(emptyPage)),
    );
  });

  it("utilise la même navigation pour les commandes précédent et suivant, sans dépasser la file", async () => {
    mockPlaylist();
    renderAt("vid-one");
    const navigation = within(await screen.findByRole("navigation", { name: "Lecture" }));
    expect(navigation.getByRole("link", { name: "Retour à la fiche" })).toHaveAttribute(
      "href",
      "/games/hades",
    );
    expect(navigation.getByRole("button", { name: "Épisode précédent" })).toBeDisabled();
    fireEvent.click(navigation.getByRole("button", { name: "Épisode suivant" }));
    expect(navigateSpy).toHaveBeenCalledWith("/playlists/1/videos/vid-two", { replace: true });
  });

  it("permet de revenir à l’épisode précédent depuis le dernier", async () => {
    mockPlaylist();
    renderAt("vid-two");
    expect(await screen.findByRole("button", { name: "Épisode suivant" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Épisode précédent" }));
    expect(navigateSpy).toHaveBeenCalledWith("/playlists/1/videos/vid-one", { replace: true });
  });

  it("annonce le chargement du lecteur", () => {
    server.use(
      http.get("*/v1/playlists/:id/", async () => {
        await new Promise((r) => setTimeout(r, 100));
        return HttpResponse.json(PLAYLIST);
      }),
    );
    renderAt("abc123");
    expect(screen.getByRole("status", { name: "Chargement du lecteur" })).toBeVisible();
  });

  it("relance la playlist après une erreur API et reste sur le bon épisode", async () => {
    mockPlaylist();
    server.use(
      http.get("*/v1/playlists/:id/", () => HttpResponse.json({}, { status: 500 }), { once: true }),
    );
    renderAt("vid-two");
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("heading", { name: "Épisode 2" })).toBeVisible();
  });

  it("ne démonte pas le lecteur si la mise à jour des épisodes échoue", async () => {
    mockPlaylist();
    const { queryClient } = renderAt("vid-one");
    const player = await screen.findByTestId("video-embed");
    server.use(http.get("*/v1/playlists/:id/", () => HttpResponse.error()));
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.playlists.detail(1) });
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(/actualiser/i);
    expect(screen.getByTestId("video-embed")).toBe(player);
  });

  it("404 de la playlist → retour au catalogue", async () => {
    server.use(http.get("*/v1/playlists/:id/", () => HttpResponse.json({}, { status: 404 })));
    renderAt("vid-one");
    await waitFor(() => expect(screen.getByText(/playlist introuvable/i)).toBeInTheDocument());
    expect(screen.getByRole("link")).toHaveAttribute("href", "/browse");
  });

  it("playlist trouvée mais youtubeId inconnu → 'Vidéo introuvable'", async () => {
    mockPlaylist();
    renderAt("wrong-id");
    await waitFor(() => expect(screen.getByText(/vidéo introuvable/i)).toBeInTheDocument());
    expect(screen.getByRole("link")).toHaveAttribute("href", "/games/hades");
  });

  it("indique qu’une playlist ne contient encore aucune vidéo", async () => {
    server.use(
      http.get("*/v1/playlists/:id/", () => HttpResponse.json({ ...PLAYLIST, videos: [] })),
    );
    renderAt("vid-one");
    expect(await screen.findByRole("heading", { name: /aucune vidéo/i })).toBeVisible();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/games/hades");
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

  it("rend le bouton 'Signaler un problème' dans la rangée d'actions (visible sans scroll)", async () => {
    mockPlaylist();
    renderAt("vid-one");
    await screen.findByRole("heading", { name: "Épisode 1" });
    expect(screen.getByRole("button", { name: /signaler un problème/i })).toBeInTheDocument();
  });

  it("permet de sauter le lecteur vers l’épisode courant et de changer de vidéo au clavier", async () => {
    mockPlaylist();
    const user = userEvent.setup();
    const { router } = renderAt("vid-one");
    const player = await screen.findByTestId("video-embed");
    expect(player).toHaveAttribute("title", "Épisode 1");
    const skip = screen.getByRole("link", { name: "Aller aux épisodes" });
    const current = screen.getByRole("link", { current: "page" });
    expect(skip).toHaveAttribute("href", `#${current.id}`);
    const next = screen.getByRole("link", { name: "Épisode 2" });
    next.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "Épisode 2" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/playlists/1/videos/vid-two");
    expect(router.state.historyAction).toBe("REPLACE");
  });

  it("conserve le nom de la lecture auto et annonce son état après activation au clavier", async () => {
    mockPlaylist();
    const user = userEvent.setup();
    renderAt("vid-one");
    const toggle = await screen.findByRole("button", { name: "Lecture auto", pressed: true });
    toggle.focus();
    await user.keyboard(" ");
    expect(screen.getByRole("button", { name: "Lecture auto", pressed: false })).toHaveFocus();
    expect(toggle).toHaveAccessibleDescription(/épisode suivant/i);
  });

  it("beacon activé pour un user connecté (défaut MSW)", async () => {
    mockPlaylist();
    renderAt("vid-one");
    const embed = await screen.findByTestId("video-embed");
    await waitFor(() =>
      expect(embed.getAttribute("data-beacon")).toContain("/v1/me/watch-sessions/"),
    );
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
    const embed = screen.getByTestId("video-embed");
    expect(embed).toHaveAttribute("data-start", "0");
    fireEvent.click(trigger);
    await waitFor(() => {
      const raw = localStorage.getItem("gamestackr.continue-watching");
      if (raw === null) throw new Error("clé continue-watching absente");
      const entries = JSON.parse(raw) as Array<{
        youtubeId: string;
        playlistId: number;
        progressSeconds: number;
      }>;
      expect(entries).toHaveLength(1);
      expect(entries[0]?.youtubeId).toBe("vid-one");
      expect(entries[0]?.playlistId).toBe(1);
      expect(entries[0]?.progressSeconds).toBe(20);
    });
    // 2e click : updateProgress → met à jour l'entrée existante sans doublon.
    fireEvent.click(screen.getByRole("button", { name: "advance-progress" }));
    await waitFor(() => {
      const raw = localStorage.getItem("gamestackr.continue-watching");
      if (raw === null) throw new Error("clé continue-watching absente");
      const entries = JSON.parse(raw) as Array<{ youtubeId: string; progressSeconds: number }>;
      // Toujours 1 seule entrée (pas de doublon) avec la progression à jour.
      expect(entries).toHaveLength(1);
      expect(entries[0]?.youtubeId).toBe("vid-one");
      expect(entries[0]?.progressSeconds).toBe(42);
    });
    // La position locale se propage sans remonter le lecteur en cours.
    expect(screen.getByTestId("video-embed")).toBe(embed);
    expect(embed).toHaveAttribute("data-start", "42");
    expect(screen.getByRole("heading", { name: "Épisode 1" })).toBeInTheDocument();
  });

  it("fin de vidéo → auto-advance vers l'épisode suivant (lecture auto activée par défaut)", async () => {
    mockPlaylist();
    localStorage.removeItem("gs:autoplay-next"); // défaut = activé
    navigateSpy.mockClear();
    renderAt("vid-one");
    const ended = await screen.findByRole("button", { name: "trigger-ended" });
    fireEvent.click(ended);
    expect(navigateSpy).toHaveBeenCalledWith("/playlists/1/videos/vid-two", { replace: true });
  });

  it("fin du dernier épisode → pas d'auto-advance", async () => {
    mockPlaylist();
    localStorage.removeItem("gs:autoplay-next");
    navigateSpy.mockClear();
    renderAt("vid-two"); // dernier épisode de la playlist
    const ended = await screen.findByRole("button", { name: "trigger-ended" });
    fireEvent.click(ended);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it("lecture auto désactivée via le toggle → pas d'auto-advance", async () => {
    mockPlaylist();
    localStorage.removeItem("gs:autoplay-next");
    navigateSpy.mockClear();
    renderAt("vid-one");
    // Désactive la lecture auto (toggle persistant).
    fireEvent.click(await screen.findByRole("button", { name: /lecture auto/i }));
    fireEvent.click(screen.getByRole("button", { name: "trigger-ended" }));
    expect(navigateSpy).not.toHaveBeenCalled();
    localStorage.removeItem("gs:autoplay-next"); // cleanup (le toggle a écrit "0")
  });

  it("rouvrir une vidéo TERMINÉE repart de 0 (sinon reprise ~fin → auto-advance immédiat)", async () => {
    mockPlaylist();
    // vid-one est marquée terminée (progress ~fin) côté watch-history.
    server.use(
      http.get("*/v1/me/watch-sessions/", ({ request }) => {
        if (new URL(request.url).searchParams.get("playlist")) {
          return HttpResponse.json({
            count: 1,
            next: null,
            previous: null,
            results: [{ youtube_id: "vid-one", completed: true, progress_seconds: 580 }],
          });
        }
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );
    renderAt("vid-one");
    const embed = await screen.findByTestId("video-embed");
    // Attendre la réponse distante pour distinguer la reprise du zéro initial.
    await screen.findByRole("link", { name: "Vu : Épisode 1" });
    // startSeconds forcé à 0 pour une vidéo terminée (re-visionnage), pas 580.
    await waitFor(() => expect(embed.getAttribute("data-start")).toBe("0"));
  });
});

// ---------------------------------------------------------------------------
// meta export — fonction pure SSR (pas de rendu, pas de réseau)
// ---------------------------------------------------------------------------

describe("VideoPlayerRoute — meta export (SSR, fonction pure)", () => {
  it("avec playlist + vidéo correspondante → titre « titre vidéo — nom du jeu »", () => {
    const descriptors = videoPlayerMeta({
      data: { playlist: PLAYLIST, dehydratedState: undefined },
      params: { id: "1", youtubeId: "vid-one" },
    } as never);

    const titleDescriptor = descriptors.find((d) => "title" in d) as { title?: string } | undefined;
    expect(titleDescriptor?.title).toBe("Épisode 1 — Hades — Gamestackr");
  });

  it("avec playlist + vidéo correspondante → ogType video.other", () => {
    const descriptors = videoPlayerMeta({
      data: { playlist: PLAYLIST, dehydratedState: undefined },
      params: { id: "1", youtubeId: "vid-one" },
    } as never);

    const ogType = descriptors.find((d) => (d as { property?: string }).property === "og:type") as
      | { content?: string }
      | undefined;
    expect(ogType?.content).toBe("video.other");
  });

  it("avec playlist + vidéo correspondante → JSON-LD VideoObject présent", () => {
    const descriptors = videoPlayerMeta({
      data: { playlist: PLAYLIST, dehydratedState: undefined },
      params: { id: "1", youtubeId: "vid-one" },
    } as never);

    const ldJson = descriptors
      .filter((d) => "script:ld+json" in d)
      .map((d) => (d as Record<string, unknown>)["script:ld+json"] as Record<string, unknown>);

    const videoObject = ldJson.find((ld) => ld["@type"] === "VideoObject");
    expect(videoObject).toBeDefined();
    expect(videoObject?.name).toBe("Épisode 1");
    expect(videoObject?.embedUrl).toContain("vid-one");
  });

  it("avec playlist + vidéo correspondante → JSON-LD BreadcrumbList Accueil>Jeu>Créateur>Épisode", () => {
    const descriptors = videoPlayerMeta({
      data: { playlist: PLAYLIST, dehydratedState: undefined },
      params: { id: "1", youtubeId: "vid-one" },
    } as never);

    const ldJson = descriptors
      .filter((d) => "script:ld+json" in d)
      .map((d) => (d as Record<string, unknown>)["script:ld+json"] as Record<string, unknown>);

    const breadcrumb = ldJson.find((ld) => ld["@type"] === "BreadcrumbList");
    expect(breadcrumb).toBeDefined();
    const items = breadcrumb?.itemListElement as Array<{ name: string; item: string }>;
    expect(items.map((i) => i.name)).toEqual(["Accueil", "Hades", "Sq", "Épisode 1"]);
    // Le dernier maillon pointe vers l'URL canonique de la vidéo.
    expect(items[3]?.item).toContain("/playlists/1/videos/vid-one");
    expect(items[1]?.item).toContain("/games/hades");
  });

  it("sans playlist (data null) → fallback 'Vidéo introuvable — Gamestackr'", () => {
    const descriptors = videoPlayerMeta({
      data: { playlist: null, dehydratedState: undefined },
      params: { id: "1", youtubeId: "vid-one" },
    } as never);

    const titleDescriptor = descriptors.find((d) => "title" in d) as { title?: string } | undefined;
    expect(titleDescriptor?.title).toBe("Vidéo introuvable — Gamestackr");
  });

  it("youtubeId absent de la playlist → fallback 'Vidéo introuvable — Gamestackr'", () => {
    const descriptors = videoPlayerMeta({
      data: { playlist: PLAYLIST, dehydratedState: undefined },
      params: { id: "1", youtubeId: "does-not-exist" },
    } as never);

    const titleDescriptor = descriptors.find((d) => "title" in d) as { title?: string } | undefined;
    expect(titleDescriptor?.title).toBe("Vidéo introuvable — Gamestackr");
  });

  it("vidéo avec thumbnail_url → ogImage = thumbnail (pas l'image de marque)", () => {
    const playlistWithThumb = {
      ...PLAYLIST,
      videos: [
        {
          ...PLAYLIST.videos[0],
          thumbnail_url: "https://img.youtube.com/vi/vid-one/maxresdefault.jpg",
        },
        PLAYLIST.videos[1],
      ],
    };
    const descriptors = videoPlayerMeta({
      data: { playlist: playlistWithThumb, dehydratedState: undefined },
      params: { id: "1", youtubeId: "vid-one" },
    } as never);

    const ogImage = descriptors.find((d) => (d as { property?: string }).property === "og:image") as
      | { content?: string }
      | undefined;
    expect(ogImage?.content).toBe("https://img.youtube.com/vi/vid-one/maxresdefault.jpg");
  });
});
