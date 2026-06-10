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
    // (le backend est un PositiveIntegerField).
    expect(onProgress).toHaveBeenCalledWith(30);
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
    expect(onProgress).toHaveBeenLastCalledWith(30);

    // Avance de seulement +4 s (< delta 15 s) puis pause → le flush forcé passe.
    player.getCurrentTime.mockResolvedValue(34);
    await act(async () => {
      result.current.onChangeState("paused");
    });
    expect(onProgress).toHaveBeenLastCalledWith(34);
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

  it("applique la position de reprise (seekTo) quand startSeconds > 0", () => {
    const player = makePlayer(0);
    renderHook(() =>
      useVideoTracking({ playerRef: refOf(player), youtubeId: "yt", startSeconds: 320.9 }),
    );

    // Reprise au timestamp planché (entier).
    expect(player.seekTo).toHaveBeenCalledWith(320, true);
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

    expect(onProgress).toHaveBeenCalledWith(42);
    addSpy.mockRestore();
  });
});
