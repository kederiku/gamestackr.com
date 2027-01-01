import { type Playlist, useEpisodeSession, videoFavoriteEntry } from "@gamestackr/api-client";
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { buildFakeCreator, buildFakeGame } from "../utils";

const first = {
  id: 11,
  youtube_id: "a",
  title: "Épisode 1",
  subtitle: "Intro",
  duration_seconds: 90,
};
const second = { id: 12, youtube_id: "b", title: "Épisode 2", duration_seconds: 120 };
const playlist: Playlist = {
  id: 3,
  name: "Série",
  game: buildFakeGame({ name: "Hades", slug: "hades" }),
  creator: buildFakeCreator({ name: "Alice", slug: "alice" }),
  videos: [first, second],
  videos_count: 2,
  videos_total_seconds: 210,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("useEpisodeSession", () => {
  it("attribue les envois tardifs à A sans ouvrir ni interrompre la session de B", () => {
    const add = vi.fn();
    const updateProgress = vi.fn();
    const { result, rerender } = renderHook(
      (id) => useEpisodeSession(playlist, id, { add, updateProgress }),
      { initialProps: "a" },
    );
    expect(result.current.nextVideo).toBe(second);
    const recordFirst = result.current.recordProgress;
    recordFirst(20);
    rerender("b");
    expect(result.current.currentVideo).toBe(second);
    expect(result.current.videoIndex).toBe(2);
    expect(result.current.nextVideo).toBeUndefined();

    result.current.recordProgress(42, "a");
    result.current.recordProgress(42, "b");
    rerender("b");
    recordFirst(48);
    result.current.recordProgress(60, "b");
    expect(add).toHaveBeenCalledTimes(4);
    expect(add).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        videoId: 11,
        youtubeId: "a",
        epNum: 1,
        progressSeconds: 42,
      }),
    );
    expect(add).toHaveBeenNthCalledWith(3, {
      videoId: 12,
      youtubeId: "b",
      videoTitle: "Épisode 2",
      videoThumbnail: "",
      videoDurationSeconds: 120,
      playlistId: 3,
      epNum: 2,
      totalEpisodes: 2,
      creatorName: "Alice",
      creatorSlug: "alice",
      creatorAvatarUrl: null,
      gameName: "Hades",
      gameSlug: "hades",
      progressSeconds: 42,
    });
    expect(add).toHaveBeenLastCalledWith(
      expect.objectContaining({
        videoId: 11,
        youtubeId: "a",
        epNum: 1,
        progressSeconds: 48,
      }),
    );
    expect(updateProgress.mock.calls).toEqual([[12, "b", 60]]);
  });

  it("ignore une vidéo inconnue sans enchaîner sur la première", () => {
    const history = { add: vi.fn(), updateProgress: vi.fn() };
    const { result } = renderHook(() => useEpisodeSession(playlist, "absent", history));
    expect(result.current.currentVideo).toBeUndefined();
    expect(result.current.nextVideo).toBeUndefined();
    result.current.recordProgress(30);
    expect(history.add).not.toHaveBeenCalled();
    expect(history.updateProgress).not.toHaveBeenCalled();
  });
});

it("prépare le favori de l'épisode avec le titre YouTube ou à défaut le titre court", () => {
  expect(videoFavoriteEntry(playlist, first)).toEqual({
    type: "video",
    targetId: 11,
    addedAt: "",
    serverId: null,
    game: null,
    video: {
      id: 11,
      youtube_id: "a",
      name: "Intro",
      thumbnail_url: "",
      playlist_id: 3,
      game_name: "Hades",
      game_slug: "hades",
    },
  });
  expect(videoFavoriteEntry(playlist, second).video?.name).toBe("Épisode 2");
});
