/**
 * Tests useYouTubePlayer — onProgress throttle, seuil 15 s, seekTo, beacon.
 *
 * Mock `window.YT.Player` : on simule un player synchrone qui expose
 * `getCurrentTime` / `getDuration` / `seekTo` / `destroy`. Le tick d'event
 * `onReady` + `onStateChange` est piloté manuellement par chaque test via
 * la ref `lastPlayerInstance` (pour pouvoir simuler PLAYING, PAUSED, etc.).
 */

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useYouTubePlayer } from "@/lib/useYouTubePlayer";

interface MockYTPlayer {
  destroy: ReturnType<typeof vi.fn>;
  getCurrentTime: ReturnType<typeof vi.fn>;
  getDuration: ReturnType<typeof vi.fn>;
  seekTo: ReturnType<typeof vi.fn>;
  /** Forcé par le test pour piloter onReady / state changes. */
  fireOnReady: () => void;
  firePlaying: () => void;
  firePaused: () => void;
  fireEnded: () => void;
}

let lastPlayerInstance: MockYTPlayer | null = null;
let lastIframeTarget: HTMLElement | string | null = null;

function setupYouTubeMock() {
  // `currentTime` mutable depuis l'extérieur — chaque test set la valeur
  // avant de déclencher un tick / un state-change.
  let currentTime = 0;
  let duration = 600;

  type PlayerConfig = {
    events?: {
      onReady?: (event: { target: MockYTPlayer }) => void;
      onStateChange?: (event: { data: number; target: MockYTPlayer }) => void;
    };
  };

  const factory = function MockYTPlayerCtor(
    this: void,
    target: HTMLElement | string,
    config: PlayerConfig,
  ) {
    lastIframeTarget = target;
    const player: MockYTPlayer = {
      destroy: vi.fn(),
      getCurrentTime: vi.fn(() => currentTime),
      getDuration: vi.fn(() => duration),
      seekTo: vi.fn((s: number) => {
        currentTime = s;
      }),
      fireOnReady: () => config.events?.onReady?.({ target: player }),
      firePlaying: () => config.events?.onStateChange?.({ data: 1, target: player }),
      firePaused: () => config.events?.onStateChange?.({ data: 2, target: player }),
      fireEnded: () => config.events?.onStateChange?.({ data: 0, target: player }),
    };
    lastPlayerInstance = player;
    return player;
  } as unknown as Window["YT"] extends infer T
    ? T extends { Player: infer P }
      ? P
      : never
    : never;

  // biome-ignore lint/suspicious/noExplicitAny: test seam — `YT.Player` est typé via interface au runtime
  (window as any).YT = { Player: factory };

  return {
    setCurrentTime: (v: number) => {
      currentTime = v;
    },
    setDuration: (v: number) => {
      duration = v;
    },
  };
}

function mountIframe(id: string) {
  const node = document.createElement("iframe");
  node.id = id;
  document.body.appendChild(node);
  return node;
}

beforeEach(() => {
  lastPlayerInstance = null;
  lastIframeTarget = null;
  document.body.innerHTML = "";
  // biome-ignore lint/suspicious/noExplicitAny: nettoyage entre tests
  (window as any).YT = undefined;
});

afterEach(() => {
  document.body.innerHTML = "";
  // biome-ignore lint/suspicious/noExplicitAny: nettoyage
  (window as any).YT = undefined;
});

describe("useYouTubePlayer", () => {
  it("n'instancie pas de player si onProgress et startSeconds sont absents", async () => {
    setupYouTubeMock();
    mountIframe("iframe-test");
    renderHook(() => useYouTubePlayer({ iframeId: "iframe-test", youtubeId: "abc" }));
    // Promise du load script — laisse passer 1 microtask.
    await act(async () => {
      await Promise.resolve();
    });
    expect(lastPlayerInstance).toBeNull();
  });

  it("instancie un player et applique le seek à onReady si startSeconds > 0", async () => {
    setupYouTubeMock();
    mountIframe("iframe-test");
    renderHook(() =>
      useYouTubePlayer({
        iframeId: "iframe-test",
        youtubeId: "abc",
        startSeconds: 42,
        onProgress: vi.fn(),
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(lastPlayerInstance).not.toBeNull();
    act(() => {
      lastPlayerInstance?.fireOnReady();
    });
    expect(lastPlayerInstance?.seekTo).toHaveBeenCalledWith(42, true);
  });

  it("retente le seek au premier PLAYING (filet anti-race autoplay)", async () => {
    setupYouTubeMock();
    mountIframe("iframe-test");
    renderHook(() =>
      useYouTubePlayer({
        iframeId: "iframe-test",
        youtubeId: "abc",
        startSeconds: 30,
        onProgress: vi.fn(),
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      lastPlayerInstance?.fireOnReady();
      lastPlayerInstance?.firePlaying();
    });
    // `hasSeekedRef` empêche les 2 seekTo de la même valeur — mais on en a 1.
    expect(lastPlayerInstance?.seekTo).toHaveBeenCalledTimes(1);
  });

  it("ne propage PAS onProgress tant que currentTime < 15 s", async () => {
    const mock = setupYouTubeMock();
    mountIframe("iframe-test");
    const onProgress = vi.fn();
    mock.setCurrentTime(10);
    renderHook(() => useYouTubePlayer({ iframeId: "iframe-test", youtubeId: "abc", onProgress }));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      lastPlayerInstance?.firePlaying();
    });
    expect(onProgress).not.toHaveBeenCalled();
  });

  it("propage onProgress quand currentTime franchit 15 s", async () => {
    const mock = setupYouTubeMock();
    mountIframe("iframe-test");
    const onProgress = vi.fn();
    mock.setCurrentTime(20);
    renderHook(() => useYouTubePlayer({ iframeId: "iframe-test", youtubeId: "abc", onProgress }));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      lastPlayerInstance?.firePlaying();
    });
    expect(onProgress).toHaveBeenCalledWith(20, 600);
  });

  it("force-flush au PAUSED même si le delta minimum n'est pas atteint", async () => {
    const mock = setupYouTubeMock();
    mountIframe("iframe-test");
    const onProgress = vi.fn();
    mock.setCurrentTime(20);
    renderHook(() => useYouTubePlayer({ iframeId: "iframe-test", youtubeId: "abc", onProgress }));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      lastPlayerInstance?.firePlaying();
    });
    onProgress.mockClear();
    // Avance de 3 s seulement — delta < 15 s, donc un flush normal serait
    // silencieux. PAUSED force le flush.
    mock.setCurrentTime(23);
    act(() => {
      lastPlayerInstance?.firePaused();
    });
    expect(onProgress).toHaveBeenCalledWith(23, 600);
  });

  it("force-flush au ENDED", async () => {
    const mock = setupYouTubeMock();
    mountIframe("iframe-test");
    const onProgress = vi.fn();
    mock.setCurrentTime(600);
    renderHook(() => useYouTubePlayer({ iframeId: "iframe-test", youtubeId: "abc", onProgress }));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      lastPlayerInstance?.firePlaying();
    });
    onProgress.mockClear();
    act(() => {
      lastPlayerInstance?.fireEnded();
    });
    expect(onProgress).toHaveBeenCalledWith(600, 600);
  });

  it("appelle player.destroy() au unmount", async () => {
    setupYouTubeMock();
    mountIframe("iframe-test");
    const { unmount } = renderHook(() =>
      useYouTubePlayer({
        iframeId: "iframe-test",
        youtubeId: "abc",
        onProgress: vi.fn(),
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(lastPlayerInstance).not.toBeNull();
    const playerDestroy = lastPlayerInstance?.destroy;
    unmount();
    expect(playerDestroy).toHaveBeenCalled();
  });

  it("envoie un sendBeacon au pagehide si beaconUrl + beaconVideoId présents", async () => {
    const mock = setupYouTubeMock();
    mountIframe("iframe-test");
    const sendBeacon = vi.fn().mockReturnValue(true);
    // biome-ignore lint/suspicious/noExplicitAny: jsdom n'expose pas sendBeacon
    (navigator as any).sendBeacon = sendBeacon;
    mock.setCurrentTime(123);
    renderHook(() =>
      useYouTubePlayer({
        iframeId: "iframe-test",
        youtubeId: "abc",
        onProgress: vi.fn(),
        beaconUrl: "/v1/me/watch-sessions/",
        beaconVideoId: 7,
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    const call = sendBeacon.mock.calls[0];
    if (!call) throw new Error("sendBeacon call missing");
    const [url, payload] = call;
    expect(url).toBe("/v1/me/watch-sessions/");
    expect(payload).toBeInstanceOf(Blob);
    // jsdom n'expose pas `Blob.text()` — on lit via `FileReader`.
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(payload as Blob);
    });
    expect(JSON.parse(text)).toEqual({ video_id: 7, progress_seconds: 123 });
  });

  it("ne beacon PAS si current < 15 s (vidéo juste survolée)", async () => {
    const mock = setupYouTubeMock();
    mountIframe("iframe-test");
    const sendBeacon = vi.fn().mockReturnValue(true);
    // biome-ignore lint/suspicious/noExplicitAny: jsdom n'expose pas sendBeacon
    (navigator as any).sendBeacon = sendBeacon;
    mock.setCurrentTime(8);
    renderHook(() =>
      useYouTubePlayer({
        iframeId: "iframe-test",
        youtubeId: "abc",
        onProgress: vi.fn(),
        beaconUrl: "/v1/me/watch-sessions/",
        beaconVideoId: 7,
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("utilise l'iframe identifiée par iframeId comme target du player", async () => {
    setupYouTubeMock();
    const iframe = mountIframe("specific-id");
    renderHook(() =>
      useYouTubePlayer({
        iframeId: "specific-id",
        youtubeId: "abc",
        startSeconds: 10,
        onProgress: vi.fn(),
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(lastIframeTarget).toBe(iframe);
  });
});
