/**
 * Tests HistoryRow — card extraite de /profile/history : rendu (EP, titre,
 * pourcentage, lien lecteur) + menu kebab branché sur les mutations
 * reset / delete (vérifiées via MSW).
 */

import type { components } from "@gamestackr/api-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { HistoryRow } from "@/components/profile/HistoryRow";
import { notify } from "@/lib/toast";
import { server } from "../../msw/server";
import { withQueryClientAndRouter } from "../../utils";

type WatchSession = components["schemas"]["WatchSession"];

vi.mock("@/lib/toast", () => ({ notify: { error: vi.fn(), success: vi.fn() } }));

function buildSession(overrides: Partial<WatchSession> = {}): WatchSession {
  return {
    id: 7,
    video_pk: 1,
    youtube_id: "abc123",
    playlist_id: 42,
    video_title: "Episode 1 — La descente",
    video_thumbnail: "https://i.ytimg.com/vi/abc123/hqdefault.jpg",
    duration_seconds: 600,
    ep_num: 3,
    total_episodes: 12,
    game_slug: "hollow-knight",
    game_name: "Hollow Knight",
    creator_name: "Vykker",
    creator_slug: "vykker",
    creator_avatar_url: "",
    progress_seconds: 150,
    completed: false,
    updated_at: new Date().toISOString(),
    ...overrides,
  } as WatchSession;
}

function renderRow(session: WatchSession) {
  return render(
    withQueryClientAndRouter(
      <ul>
        <HistoryRow session={session} />
      </ul>,
    ),
  );
}

describe("HistoryRow", () => {
  it("rend EP / jeu / titre / pourcentage et le lien vers le lecteur", () => {
    renderRow(buildSession());
    expect(screen.getByText("EP 03")).toBeInTheDocument();
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
    expect(screen.getByText("Episode 1 — La descente")).toBeInTheDocument();
    // 150 / 600 = 25%
    expect(screen.getByText("25%")).toBeInTheDocument();
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/playlists/42/videos/abc123");
  });

  it("session terminée : badge « Vue » au lieu du pourcentage", () => {
    renderRow(buildSession({ completed: true, progress_seconds: 600 }));
    expect(screen.getByText("Vue")).toBeInTheDocument();
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument();
  });

  it("conserve le lien et les actions quand la miniature est indisponible", () => {
    const { container } = renderRow(buildSession());
    fireEvent.error(screen.getByAltText(""));
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("link", { name: /La descente/ })).toHaveAttribute(
      "href",
      "/playlists/42/videos/abc123",
    );
    expect(screen.getByRole("button", { name: /actions pour/i })).toBeVisible();
  });

  it("kebab > « Recommencer du début » POST sur /reset/", async () => {
    const user = userEvent.setup();
    let resetCalled = false;
    server.use(
      http.post("*/v1/me/watch-sessions/7/reset/", () => {
        resetCalled = true;
        return HttpResponse.json(buildSession({ progress_seconds: 0 }));
      }),
    );
    renderRow(buildSession());
    await user.click(screen.getByRole("button", { name: "Actions pour Episode 1 — La descente" }));
    await user.click(screen.getByRole("menuitem", { name: /recommencer du début/i }));
    await waitFor(() => expect(resetCalled).toBe(true));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith("Progression remise à zéro."));
  });

  it("kebab > « Retirer de l'historique » DELETE la session", async () => {
    const user = userEvent.setup();
    let deleteCalled = false;
    server.use(
      http.delete("*/v1/me/watch-sessions/7/", () => {
        deleteCalled = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderRow(buildSession());
    await user.click(screen.getByRole("button", { name: "Actions pour Episode 1 — La descente" }));
    await user.click(screen.getByRole("menuitem", { name: /retirer de l'historique/i }));
    await waitFor(() => expect(deleteCalled).toBe(true));
    await waitFor(() =>
      expect(notify.success).toHaveBeenCalledWith("Vidéo retirée de ton historique."),
    );
  });

  it("annonce les erreurs de chaque action et rend la main sans perdre le focus", async () => {
    const user = userEvent.setup();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.delete("*/v1/me/watch-sessions/7/", async () => {
        await pending;
        return HttpResponse.error();
      }),
      http.post("*/v1/me/watch-sessions/7/reset/", () => HttpResponse.error()),
    );
    renderRow(buildSession());
    const trigger = screen.getByRole("button", { name: /actions pour/i });
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: /retirer/i }));
    expect(trigger).toHaveAttribute("aria-busy", "true");
    expect(trigger).toHaveFocus();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(screen.queryByRole("menu")).toBeNull();
    finish();
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith(expect.stringMatching(/retirer/i)),
    );
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: /recommencer/i }));
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith(expect.stringMatching(/progression/i)),
    );
    expect(trigger).toHaveFocus();
    expect(trigger).not.toHaveAttribute("aria-disabled", "true");
  });
});
