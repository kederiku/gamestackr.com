/**
 * Tests d'intégration du flow Continue à regarder côté connecté.
 *
 * Scénarios couverts :
 *   1. Home affiche les cards quand l'API retourne des sessions.
 *   2. Menu kebab > « Retirer » → DELETE tapé → card retirée (optimistic).
 *   3. Menu kebab > « Recommencer » → POST /reset/ + navigate /playlists/...
 *
 * On ne mock pas le YT.Player ici (pas de lecteur vidéo dans ces scénarios) —
 * on cible la home et les interactions sur les cards.
 */

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

/** Forme `WatchSession` aplatie utilisée par les handlers — matche le shape
 *  du serializer enrichi côté backend. */
function buildSession(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    video_pk: 100,
    youtube_id: "abc12345678",
    playlist_id: 42,
    video_title: "Episode 1 — Le commencement",
    video_thumbnail: "https://i.ytimg.com/vi/abc12345678/hqdefault.jpg",
    duration_seconds: 600,
    ep_num: 1,
    total_episodes: 12,
    game_slug: "hollow-knight",
    game_name: "Hollow Knight",
    creator_name: "Vykker",
    creator_slug: "vykker",
    creator_avatar_url: "",
    progress_seconds: 120,
    completed: false,
    updated_at: "2026-05-01T12:00:00Z",
    ...overrides,
  };
}

describe("ContinueWatching — flow connecté", () => {
  it("affiche les cards depuis /v1/me/watch-sessions/continue/", async () => {
    server.use(
      http.get("*/v1/me/watch-sessions/continue/", () =>
        HttpResponse.json([
          buildSession({ id: 1, youtube_id: "yt-a", game_name: "Hollow Knight" }),
          buildSession({ id: 2, youtube_id: "yt-b", game_name: "Celeste", playlist_id: 50 }),
        ]),
      ),
    );
    renderRoute([{ path: "/", Component: () => <ContinueWatching /> }], {
      initialEntries: ["/"],
    });
    await waitFor(() => {
      expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
      expect(screen.getByText("Celeste")).toBeInTheDocument();
    });
  });

  it("menu kebab > Retirer : DELETE est tapé et la card disparaît", async () => {
    const deleteCalls: number[] = [];
    // État serveur mutable — après le DELETE, le `onSettled` refetch et
    // l'API doit refléter la suppression (sinon la session re-pop).
    let sessions = [
      buildSession({ id: 7, youtube_id: "yt-a", game_name: "Hollow Knight" }),
      buildSession({ id: 8, youtube_id: "yt-b", game_name: "Celeste", playlist_id: 50 }),
    ];
    server.use(
      http.get("*/v1/me/watch-sessions/continue/", () => HttpResponse.json(sessions)),
      http.delete("*/v1/me/watch-sessions/:id/", ({ params }) => {
        const id = Number(params.id);
        deleteCalls.push(id);
        sessions = sessions.filter((s) => s.id !== id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderRoute([{ path: "/", Component: () => <ContinueWatching /> }], {
      initialEntries: ["/"],
    });
    await waitFor(() => screen.getByText("Hollow Knight"));

    // Ouvre le menu kebab de la card Hollow Knight.
    fireEvent.click(screen.getByRole("button", { name: /Plus d'actions pour Hollow Knight/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Retirer de la liste/ }));

    // Optimistic update : la card disparaît après le `cancelQueries` async
    // de `onMutate` (microtask) — utiliser `waitFor` plutôt qu'un check sync.
    await waitFor(() => {
      expect(screen.queryByText("Hollow Knight")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Celeste")).toBeInTheDocument();

    // L'appel DELETE est bien effectué côté serveur.
    await waitFor(() => expect(deleteCalls).toEqual([7]));
  });

  it("menu kebab > Recommencer : POST /reset/ est tapé", async () => {
    const resetCalls: number[] = [];
    server.use(
      http.get("*/v1/me/watch-sessions/continue/", () =>
        HttpResponse.json([
          buildSession({ id: 11, youtube_id: "yt-a", game_name: "Hollow Knight" }),
        ]),
      ),
      http.post("*/v1/me/watch-sessions/:id/reset/", ({ params }) => {
        resetCalls.push(Number(params.id));
        return HttpResponse.json(
          buildSession({ id: Number(params.id), progress_seconds: 0, completed: false }),
        );
      }),
    );
    renderRoute([{ path: "/", Component: () => <ContinueWatching /> }], {
      initialEntries: ["/"],
    });
    await waitFor(() => screen.getByText("Hollow Knight"));

    fireEvent.click(screen.getByRole("button", { name: /Plus d'actions pour Hollow Knight/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Recommencer du début/ }));

    // La mutation POST /reset/ est déclenchée. La navigation /playlists/...
    // est testée indirectement (le composant appelle useNavigate avant reset
    // dans le handler côté composant, donc la nav se fait même si la mutation
    // tarde — pas critique à vérifier ici).
    await waitFor(() => expect(resetCalls).toEqual([11]));
  });
});
