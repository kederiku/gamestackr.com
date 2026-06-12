/**
 * `useVideoTracking` — instrumentation du player YouTube mobile. C'est le cœur
 * de la parité cross-device : `react-native-youtube-iframe` ne donne PAS la
 * position dans `onChangeState`, donc on lit `ref.getCurrentTime()` (Promise) et
 * on flush la progression (throttlée, partagée avec le web) sur play / pause /
 * fin / passage en arrière-plan / reprise. Ces tests verrouillent ce câblage
 * sans dépendre d'un vrai WebView.
 */

import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";
import { useVideoTracking } from "@/watch/useVideoTracking";

type MockPlayer = {
  getCurrentTime: jest.Mock<Promise<number>, []>;
  getDuration: jest.Mock<Promise<number>, []>;
  seekTo: jest.Mock;
};

function makePlayer(currentTime: number, duration = 600): MockPlayer {
  return {
    getCurrentTime: jest.fn().mockResolvedValue(currentTime),
    getDuration: jest.fn().mockResolvedValue(duration),
    seekTo: jest.fn(),
  };
}

// biome-ignore lint/suspicious/noExplicitAny: ref stubbée (sous-ensemble de YoutubeIframeRef)
const refOf = (player: MockPlayer) => ({ current: player as any });

describe("useVideoTracking", () => {
  it("propage la progression (plancher entier) au passage en lecture", async () => {
    const onProgress = jest.fn();
    const player = makePlayer(30.7);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onProgress }),
    );

    await act(async () => {
      result.current.onChangeState("playing");
    });

    // 30.7 ≥ seuil 15 s et delta ≥ 15 s depuis 0 → flush, en secondes ENTIÈRES
    // (le backend est un PositiveIntegerField), avec l'identité de la vidéo.
    expect(onProgress).toHaveBeenCalledWith(30, "yt");
  });

  it("ne propage rien sous le seuil de tracking (15 s)", async () => {
    const onProgress = jest.fn();
    const player = makePlayer(8);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onProgress }),
    );

    await act(async () => {
      result.current.onChangeState("playing");
    });

    expect(onProgress).not.toHaveBeenCalled();
  });

  it("force un flush à la pause même si le delta est insuffisant", async () => {
    const onProgress = jest.fn();
    const player = makePlayer(30);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onProgress }),
    );

    await act(async () => {
      result.current.onChangeState("playing");
    });
    expect(onProgress).toHaveBeenLastCalledWith(30, "yt");

    // Avance de seulement +4 s (< delta 15 s) puis pause → le flush forcé passe.
    player.getCurrentTime.mockResolvedValue(34);
    await act(async () => {
      result.current.onChangeState("paused");
    });
    expect(onProgress).toHaveBeenLastCalledWith(34, "yt");
  });

  it("appelle onEnded à la fin de la vidéo", async () => {
    const onEnded = jest.fn();
    const player = makePlayer(595);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onEnded }),
    );

    await act(async () => {
      result.current.onChangeState("ended");
    });

    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it("applique la position de reprise (seekTo) au onReady, jamais avant", async () => {
    const player = makePlayer(0);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", startSeconds: 320.9 }),
    );

    // Avant le ready du player WebView, un seekTo serait avalé en silence
    // (ReferenceError dans la page) ET consommé — le hook doit attendre.
    expect(player.seekTo).not.toHaveBeenCalled();

    await act(async () => {
      result.current.onReady();
    });
    // Reprise au timestamp planché (entier).
    expect(player.seekTo).toHaveBeenCalledWith(320, true);
  });

  it("le seek est consommé une seule fois — les mises à jour de startSeconds ne re-seekent pas", async () => {
    const player = makePlayer(0);
    const { result, rerender } = renderHook(
      ({ start }: { start: number }) =>
        useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", startSeconds: start }),
      { initialProps: { start: 120 } },
    );

    await act(async () => {
      result.current.onReady();
    });
    expect(player.seekTo).toHaveBeenCalledWith(120, true);

    // Pendant la lecture, nos propres flushs font évoluer la position de
    // reprise recalculée par la route → le hook ne doit JAMAIS re-seeker
    // (sinon saut de lecture à chaque flush de progression).
    rerender({ start: 135 });
    rerender({ start: 150 });
    expect(player.seekTo).toHaveBeenCalledTimes(1);
  });

  it("ne seek pas quand il n'y a rien à reprendre (startSeconds = 0)", async () => {
    const player = makePlayer(30);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", startSeconds: 0 }),
    );
    await act(async () => {
      result.current.onReady();
    });
    expect(player.seekTo).not.toHaveBeenCalled();
  });

  it("force un flush quand l'app passe en arrière-plan (parité cross-device)", async () => {
    const onProgress = jest.fn();
    const player = makePlayer(42);
    const addSpy = jest.spyOn(AppState, "addEventListener");

    renderHook(() => useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onProgress }));

    // Récupère le listener AppState enregistré par le hook et simule un passage
    // en background (l'utilisateur quitte l'app pendant la lecture).
    const handler = addSpy.mock.calls.at(-1)?.[1] as (state: string) => void;
    await act(async () => {
      handler("background");
    });

    expect(onProgress).toHaveBeenCalledWith(42, "yt");
    addSpy.mockRestore();
  });
});

// ─── Polling via fake timers ──────────────────────────────────────────────────
//
// Le hook installe un `setInterval` (PROGRESS_POLL_MS = 5000 ms) pendant la
// lecture. Ces tests vérifient la boucle de polling — cœur du tracking
// cross-device — avec jest.useFakeTimers + jest.advanceTimersByTimeAsync pour
// gérer le mélange fake-timers / Promises (getCurrentTime async).
//
// Note : jest.advanceTimersByTimeAsync flush à la fois les timers ET la
// microtask queue, ce qui permet d'attendre la résolution de getCurrentTime()
// sans setTimeout explicite.

describe("useVideoTracking — polling (fake timers)", () => {
  // AppState.addEventListener retourne un objet { remove() } côté RN natif,
  // mais le mock Jest du module natif ne garantit pas ce retour. On le spy ici
  // pour que le cleanup useEffect (sub.remove()) ne plante pas.
  let appStateAddSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    appStateAddSpy = jest
      .spyOn(AppState, "addEventListener")
      .mockReturnValue({ remove: jest.fn() } as unknown as ReturnType<
        typeof AppState.addEventListener
      >);
  });

  afterEach(() => {
    appStateAddSpy.mockRestore();
    jest.useRealTimers();
  });

  it("déclenche onProgress à chaque tick PROGRESS_POLL_MS en état 'playing'", async () => {
    const onProgress = jest.fn();
    // Position ≥ 15 s (seuil) ET delta ≥ 15 s par rapport au flush précédent (0).
    const player = makePlayer(30);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onProgress }),
    );

    // Démarre la lecture → startPolling.
    await act(async () => {
      result.current.onChangeState("playing");
    });
    // Le flush immédiat au passage en 'playing' compte déjà.
    const countAfterStart = onProgress.mock.calls.length;

    // Avance d'un tick complet (5000 ms) → un flush supplémentaire.
    // La position du player n'a pas changé : +0 s depuis lastFlushed = 30.
    // shouldFlush(30, 30) → delta = 0 < 15 → PAS de flush (non-force).
    // On ajuste la position pour avoir un delta suffisant.
    player.getCurrentTime.mockResolvedValue(50); // +20 s depuis 30
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5000);
    });

    // Au moins un appel supplémentaire après l'avance du timer.
    expect(onProgress.mock.calls.length).toBeGreaterThan(countAfterStart);
    expect(onProgress).toHaveBeenCalledWith(50, "yt");
  });

  it("stoppe le polling à 'paused' — aucun onProgress après avance des timers", async () => {
    const onProgress = jest.fn();
    const player = makePlayer(30);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onProgress }),
    );

    await act(async () => {
      result.current.onChangeState("playing");
    });
    await act(async () => {
      result.current.onChangeState("paused");
    });

    const countAfterPause = onProgress.mock.calls.length;

    // Avance plusieurs ticks — le polling doit être stoppé, pas de nouveaux appels.
    player.getCurrentTime.mockResolvedValue(50);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(15_000);
    });

    expect(onProgress.mock.calls.length).toBe(countAfterPause);
  });

  it("deux appels 'playing' consécutifs n'empilent PAS deux intervals (un seul flush par tick)", async () => {
    const onProgress = jest.fn();
    const player = makePlayer(30);
    const { result } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onProgress }),
    );

    // Double 'playing' → startPolling est appelé deux fois mais le guard
    // `if (pollRef.current) return;` empêche l'empilement.
    await act(async () => {
      result.current.onChangeState("playing");
      result.current.onChangeState("playing");
    });

    onProgress.mockClear();
    player.getCurrentTime.mockResolvedValue(50); // delta +20 depuis lastFlushed ≈ 30

    // Avance d'un seul tick : si deux intervals étaient actifs, onProgress
    // serait appelé deux fois par tick.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5000);
    });

    // Un seul flush attendu (pas de doublon d'interval).
    expect(onProgress.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it("unmount force un flush final puis arrête le polling", async () => {
    const onProgress = jest.fn();
    const player = makePlayer(30);
    const { result, unmount } = renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", onProgress }),
    );

    await act(async () => {
      result.current.onChangeState("playing");
    });

    onProgress.mockClear();
    // Position avancée pour que le flush forcé au cleanup passe shouldFlush.
    player.getCurrentTime.mockResolvedValue(55); // > 15 s (seuil) + force=true

    await act(async () => {
      unmount();
      // Laisse les microtasks (getCurrentTime Promise) se résoudre.
      await jest.advanceTimersByTimeAsync(0);
    });

    // Flush final au cleanup, attribué à la vidéo qu'on quitte.
    expect(onProgress).toHaveBeenCalledWith(55, "yt");

    // Après unmount + flush, plus aucun nouveau appel même avec avance du timer.
    onProgress.mockClear();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
    });
    expect(onProgress).not.toHaveBeenCalled();
  });

  it("changement de youtubeId remet lastFlushedRef à 0 et force un flush du cleanup", async () => {
    const onProgress = jest.fn();
    const player = makePlayer(30);
    const { result, rerender } = renderHook(
      ({ ytId }: { ytId: string }) =>
        useVideoTracking({ playerRef: refOf(player), youtubeId: ytId, onProgress }),
      { initialProps: { ytId: "yt-1" } },
    );

    await act(async () => {
      result.current.onChangeState("playing");
    });
    onProgress.mockClear();

    // Nouvelle vidéo : le flush du cleanup de yt-1 + reset de lastFlushed.
    player.getCurrentTime.mockResolvedValue(30);
    await act(async () => {
      rerender({ ytId: "yt-2" });
      await jest.advanceTimersByTimeAsync(0);
    });

    // Le flush forcé du cleanup (force=true) doit avoir été émis ET épinglé à
    // l'ANCIENNE vidéo (yt-1) — au moment où getCurrentTime se résout, les refs
    // pointent déjà yt-2 : sans cet épinglage, la position de yt-1 serait
    // attribuée à yt-2 (corruption de l'historique local et serveur).
    expect(onProgress).toHaveBeenCalledWith(30, "yt-1");

    // Après le changement, lastFlushedRef a été mis à jour par le flush du
    // cleanup (→ 30). En avançant le player à 50 s (delta = 20 ≥ 15), le
    // prochain tick du polling doit propager la progression.
    onProgress.mockClear();
    player.getCurrentTime.mockResolvedValue(50); // delta +20 depuis lastFlushed=30
    await act(async () => {
      result.current.onChangeState("playing");
      await jest.advanceTimersByTimeAsync(5000);
    });
    expect(onProgress).toHaveBeenCalledWith(50, "yt-2");
  });
});
