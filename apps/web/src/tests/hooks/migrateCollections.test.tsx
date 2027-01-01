import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMigrateLocalFavoritesOnLogin } from "@/favorites/useMigrateLocalFavoritesOnLogin";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useMigrateLocalWatchOnLogin } from "@/watch/useMigrateLocalWatchOnLogin";

const { favorites, watch } = vi.hoisted(() => ({ favorites: vi.fn(), watch: vi.fn() }));

vi.mock("@/api/queries", () => ({
  api: {
    useMe: () => ({ data: { id: 1 } }),
    useBulkUpsertFavorites: () => ({ mutate: favorites }),
    useBulkUpsertWatchSessions: () => ({ mutate: watch }),
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  localStorage.clear();
});

function useMigrations() {
  useMigrateLocalFavoritesOnLogin();
  useMigrateLocalWatchOnLogin();
}

describe("Migration des collections à la connexion", () => {
  it("ignore les entrées corrompues et purge seulement la collection synchronisée", () => {
    localStorage.setItem(
      STORAGE_KEYS.favorites,
      JSON.stringify([
        null,
        { type: "game", targetId: 7 },
        { type: "game", targetId: -1 },
        { type: "video", targetId: 1.5 },
      ]),
    );
    localStorage.setItem(
      STORAGE_KEYS.continueWatching,
      JSON.stringify([
        { videoId: 5, progressSeconds: 0 },
        null,
        { videoId: 4 },
        { videoId: 6, progressSeconds: -1 },
        { videoId: 7, progressSeconds: 86401 },
        { videoId: 8, progressSeconds: 86400 },
      ]),
    );
    const { rerender } = renderHook(useMigrations);
    rerender();
    expect(favorites).toHaveBeenCalledTimes(1);
    expect(watch).toHaveBeenCalledTimes(1);
    expect(favorites.mock.calls[0]?.[0]).toEqual([{ type: "game", id: 7 }]);
    expect(watch.mock.calls[0]?.[0]).toEqual([
      { video_id: 5, progress_seconds: 0 },
      { video_id: 8, progress_seconds: 86400 },
    ]);
    favorites.mock.calls[0]?.[1].onSuccess();
    expect(localStorage.getItem(STORAGE_KEYS.favorites)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.continueWatching)).not.toBeNull();
  });

  it("tolère un stockage refusé par le navigateur", () => {
    vi.spyOn(localStorage, "getItem").mockImplementation(() => {
      throw new DOMException("Accès refusé", "SecurityError");
    });
    renderHook(useMigrations);
    expect(favorites).not.toHaveBeenCalled();
    expect(watch).not.toHaveBeenCalled();
  });
});
