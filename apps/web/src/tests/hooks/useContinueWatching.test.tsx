/**
 * Tests useLocalContinueWatching — add/dedup/cap/remove/updateProgress/TTL/cross-tab.
 *
 * Note : on teste l'implémentation localStorage en isolation. Le hook unifié
 * `useContinueWatching` choisit local vs remote via `useMe()` ; les tests
 * d'intégration sur ce wrapper se feraient via MSW + QueryClientProvider.
 */

import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type ContinueWatchingEntry, useLocalContinueWatching } from "@/watch/useContinueWatching";

const STORAGE_KEY = "gamestackr.continue-watching";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

type AddInput = Omit<ContinueWatchingEntry, "watchedAt" | "completed">;

function buildEntry(overrides: Partial<AddInput> = {}): AddInput {
  return {
    videoId: 1,
    youtubeId: "abc123",
    playlistId: 1,
    videoTitle: "Episode 1",
    videoThumbnail: "https://i.ytimg.com/vi/abc123/hqdefault.jpg",
    videoDurationSeconds: 600,
    epNum: 1,
    totalEpisodes: 12,
    gameSlug: "hollow-knight",
    gameName: "Hollow Knight",
    creatorName: "Vykker",
    creatorSlug: "vykker",
    creatorAvatarUrl: null,
    progressSeconds: 0,
    ...overrides,
  };
}

describe("useLocalContinueWatching", () => {
  it("add insère un snapshot et écrit en localStorage", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => result.current.add(buildEntry()));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.youtubeId).toBe("abc123");
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();
  });

  it("dedup par youtubeId : re-add remet en tête sans dupliquer", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => {
      result.current.add(buildEntry({ youtubeId: "a" }));
      result.current.add(buildEntry({ youtubeId: "b" }));
      result.current.add(buildEntry({ youtubeId: "a" }));
    });
    expect(result.current.items).toHaveLength(2);
    expect(result.current.items[0]?.youtubeId).toBe("a");
  });

  it("preserve progressSeconds existant quand re-add avec 0", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => {
      result.current.add(buildEntry({ youtubeId: "a" }));
      result.current.updateProgress(1, "a", 120);
    });
    expect(result.current.items[0]?.progressSeconds).toBe(120);
    act(() => result.current.add(buildEntry({ youtubeId: "a", progressSeconds: 0 })));
    // Le snapshot est rafraîchi (watchedAt) mais le progress survit — sinon
    // on perdrait la position à chaque ré-ouverture du lecteur.
    expect(result.current.items[0]?.progressSeconds).toBe(120);
  });

  it("cap à 10 entries (MAX_ENTRIES)", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => {
      for (let i = 0; i < 15; i++) {
        result.current.add(buildEntry({ youtubeId: `id-${i}` }));
      }
    });
    expect(result.current.items).toHaveLength(10);
    // Les 10 dernières insertions sont conservées (la plus récente en tête).
    expect(result.current.items[0]?.youtubeId).toBe("id-14");
  });

  it("ignore les adds sans youtubeId ou playlistId", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => result.current.add(buildEntry({ youtubeId: "" })));
    act(() => result.current.add(buildEntry({ playlistId: 0 })));
    expect(result.current.items).toHaveLength(0);
  });

  it("remove(youtubeId) retire l'entrée ciblée", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => {
      result.current.add(buildEntry({ youtubeId: "a" }));
      result.current.add(buildEntry({ youtubeId: "b" }));
    });
    act(() => result.current.remove("a"));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.youtubeId).toBe("b");
  });

  it("updateProgress met à jour sans toucher au watchedAt", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => result.current.add(buildEntry({ youtubeId: "a" })));
    const initialWatchedAt = result.current.items[0]?.watchedAt;
    act(() => result.current.updateProgress(1, "a", 42));
    expect(result.current.items[0]?.progressSeconds).toBe(42);
    expect(result.current.items[0]?.watchedAt).toBe(initialWatchedAt);
  });

  it("updateProgress sur un id absent est no-op", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => result.current.add(buildEntry({ youtubeId: "a" })));
    act(() => result.current.updateProgress(99, "ghost", 99));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.progressSeconds).toBe(0);
  });

  it("updateProgress rejette les valeurs invalides (négatif, NaN)", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => result.current.add(buildEntry({ youtubeId: "a" })));
    act(() => result.current.updateProgress(1, "a", -10));
    act(() => result.current.updateProgress(1, "a", Number.NaN));
    expect(result.current.items[0]?.progressSeconds).toBe(0);
  });

  it("clear vide tout", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => {
      result.current.add(buildEntry({ youtubeId: "a" }));
      result.current.add(buildEntry({ youtubeId: "b" }));
      result.current.clear();
    });
    expect(result.current.items).toHaveLength(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBe("[]");
  });

  it("filtre les entries > TTL (14 jours)", () => {
    const oldDate = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
    const entry: ContinueWatchingEntry = {
      ...buildEntry({ youtubeId: "old" }),
      watchedAt: oldDate,
      completed: false,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    const { result } = renderHook(() => useLocalContinueWatching());
    expect(result.current.items).toEqual([]);
  });

  it("storage event externe sync les items", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    expect(result.current.items).toHaveLength(0);
    act(() => {
      const entry: ContinueWatchingEntry = {
        ...buildEntry({ youtubeId: "from-other-tab" }),
        watchedAt: new Date().toISOString(),
        completed: false,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.youtubeId).toBe("from-other-tab");
  });

  it("filtre les entrées complétées de la liste visible", () => {
    const { result } = renderHook(() => useLocalContinueWatching());
    act(() => result.current.add(buildEntry({ youtubeId: "a", videoDurationSeconds: 600 })));
    // 95% de 600 = 570 → completed = true, donc l'item ne devrait plus apparaître
    // dans `items` (logique « reprendre », pas historique).
    act(() => result.current.updateProgress(1, "a", 570));
    expect(result.current.items).toHaveLength(0);
  });

  it("ignore les payloads localStorage corrompus", () => {
    localStorage.setItem(STORAGE_KEY, "not-json");
    const { result } = renderHook(() => useLocalContinueWatching());
    expect(result.current.items).toEqual([]);
  });
});
