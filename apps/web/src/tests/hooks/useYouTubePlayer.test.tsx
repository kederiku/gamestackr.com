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
import { useYouTubePlayer } from "@/watch/useYouTubePlayer";

interface MockYTPlayer {
  destroy: ReturnType<typeof vi.fn>;
  getCurrentTime: ReturnType<typeof vi.fn>;
  getDuration: ReturnType<typeof vi.fn>;
  seekTo: ReturnType<typeof vi.fn>;
  /** Forcé par le test pour piloter onReady / state changes. */
  fireOnReady: () => void;
  fireError: () => void;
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
      onError?: () => void;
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
      fireError: () => config.events?.onError?.(),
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

  it("instancie le player et beacon même sans onProgress ni startSeconds (beaconUrl seul)", async () => {
    // Régression L3 : un caller qui ne fournit QUE beaconUrl + beaconVideoId
    // (player passif, beacon final uniquement) doit quand même instancier le
    // player et brancher le pagehide — sinon le beacon n'a aucun player à lire.
    const mock = setupYouTubeMock();
    mountIframe("iframe-test");
    const sendBeacon = vi.fn().mockReturnValue(true);
    // biome-ignore lint/suspicious/noExplicitAny: jsdom n'expose pas sendBeacon
    (navigator as any).sendBeacon = sendBeacon;
    mock.setCurrentTime(200);
    renderHook(() =>
      useYouTubePlayer({
        iframeId: "iframe-test",
        youtubeId: "abc",
        beaconUrl: "/v1/me/watch-sessions/",
        beaconVideoId: 9,
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(lastPlayerInstance).not.toBeNull();
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it("ne re-seek PAS quand startSeconds passe de 0 à N après un upsert (vidéo jamais vue)", async () => {
    // BUG-M10 : vidéo neuve (startSeconds=0). Le 1er upsert réussit ~15 s plus
    // tard, le refetch renvoie progress=15 et startSeconds passe 0 → 15.
    // L'effet [startSeconds] ne doit PAS seekTo(15) (sinon retour arrière
    // visible alors que l'utilisateur regarde déjà).
    setupYouTubeMock();
    mountIframe("iframe-test");
    const onProgress = vi.fn();
    const { rerender } = renderHook(
      ({ startSeconds }: { startSeconds: number }) =>
        useYouTubePlayer({ iframeId: "iframe-test", youtubeId: "abc", onProgress, startSeconds }),
      { initialProps: { startSeconds: 0 } },
    );
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      // onReady sur une vidéo neuve : applySeek consomme le seek initial sans
      // seekTo (rien à reprendre) et arme hasSeekedRef.
      lastPlayerInstance?.fireOnReady();
    });
    expect(lastPlayerInstance?.seekTo).not.toHaveBeenCalled();

    // L'upsert a renvoyé progress=15 → startSeconds 0 → 15.
    act(() => {
      rerender({ startSeconds: 15 });
    });
    expect(lastPlayerInstance?.seekTo).not.toHaveBeenCalled();
  });

  it("seek de reprise légitime : vidéo rouverte avec startSeconds>0 au montage", async () => {
    // Garde-fou non-régression : le fix M10 ne doit pas casser la reprise.
    setupYouTubeMock();
    mountIframe("iframe-test");
    renderHook(() =>
      useYouTubePlayer({
        iframeId: "iframe-test",
        youtubeId: "abc",
        startSeconds: 120,
        onProgress: vi.fn(),
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      lastPlayerInstance?.fireOnReady();
    });
    expect(lastPlayerInstance?.seekTo).toHaveBeenCalledWith(120, true);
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

it("efface une erreur vidéo dès la reprise ou au changement d'épisode", async () => {
  setupYouTubeMock();
  mountIframe("test-player");
  const onEnded = vi.fn();
  const { result, rerender } = renderHook(
    (youtubeId: string) => useYouTubePlayer({ iframeId: "test-player", youtubeId, onEnded }),
    { initialProps: "first" },
  );
  await act(async () => {
    await Promise.resolve();
  });
  act(() => lastPlayerInstance?.fireError());
  expect(result.current).toBe(true);
  expect(onEnded).not.toHaveBeenCalled();
  act(() => lastPlayerInstance?.firePlaying());
  expect(result.current).toBe(false);
  act(() => lastPlayerInstance?.fireError());
  expect(result.current).toBe(true);
  rerender("next");
  expect(result.current).toBe(false);
});

it("permet de recharger un script bloqué pendant le montage du lecteur", async () => {
  mountIframe("test-api");
  const usePlayer = () =>
    useYouTubePlayer({ iframeId: "test-api", youtubeId: "abc", onEnded: vi.fn() });
  const { result, unmount } = renderHook(usePlayer);
  const selector = 'script[src="https://www.youtube.com/iframe_api"]';
  const script = document.querySelector(selector);
  expect(script).not.toBeNull();
  await act(async () => {
    script?.dispatchEvent(new Event("error"));
  });
  expect(result.current).toBe(true);
  unmount();
  const again = renderHook(usePlayer);
  expect(document.querySelector(selector)).not.toBe(script);
  setupYouTubeMock();
  await act(async () => {
    window.onYouTubeIframeAPIReady?.();
  });
  expect(lastPlayerInstance).toBeTruthy();
  expect(again.result.current).toBe(false);
  document.querySelector(selector)?.remove();
});

it("propose une relance après un démarrage sans réponse puis reconnaît une réponse tardive", async () => {
  vi.useFakeTimers();
  try {
    setupYouTubeMock();
    mountIframe("test-slow");
    const { result } = renderHook(() =>
      useYouTubePlayer({ iframeId: "test-slow", youtubeId: "abc", onEnded: vi.fn() }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16000);
    });
    expect(result.current).toBe(true);
    act(() => lastPlayerInstance?.fireOnReady());
    expect(result.current).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});
