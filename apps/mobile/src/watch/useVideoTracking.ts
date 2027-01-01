import { PROGRESS_POLL_MS, shouldFlush } from "@gamestackr/api-client";
import { type RefObject, useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import type { YoutubeIframeRef } from "react-native-youtube-iframe";

interface UseVideoTrackingOptions {
  /** Ref attachée au `<YoutubeIframe>` — donne `getCurrentTime`/`getDuration`
   *  (Promises) + `seekTo` (sync). */
  playerRef: RefObject<YoutubeIframeRef | null>;
  /** youtube id courant — son changement reset les flags internes (seek/flush). */
  youtubeId: string;
  /** Position de reprise (s). 0/undefined → pas de reprise. */
  startSeconds?: number;
  /** Callback de progression FILTRÉ (seuil 15 s + delta ≥ 15 s), en secondes
   *  ENTIÈRES (`Math.floor`). `videoId` = vidéo à laquelle la position
   *  appartient : le flush du cleanup au switch d'épisode arrive APRÈS que les
   *  closures pointent le nouvel épisode — sans cette identité, la position de
   *  l'ancienne vidéo serait attribuée à la nouvelle. Si absent, aucun polling
   *  n'est installé. */
  onProgress?: (currentSeconds: number, videoId: string) => void;
  /** Appelé à la fin de la vidéo (auto-advance — optionnel, V1.1). */
  onEnded?: () => void;
}

/**
 * Instrumentation du player YouTube mobile (`react-native-youtube-iframe`).
 *
 * WHY : `onChangeState` ne fournit PAS la position de lecture (events = strings
 *   sans timestamp). On lit donc `ref.getCurrentTime()` (une Promise) en polling
 *   pendant la lecture, on throttle la propagation (`shouldFlush` partagé avec le
 *   web), et on force un flush au pause / fin / passage en arrière-plan / unmount
 *   pour capturer la position exacte du moment. Le hook est agnostique de la
 *   destination : le caller (route lecteur) branche `onProgress` sur
 *   `useContinueWatching` qui écrit en AsyncStorage (anonyme) ou en API
 *   (connecté — parité cross-device avec l'historique web).
 * SEUILS : centralisés dans `@gamestackr/api-client` (watch/watchTracking) —
 *   identiques au web (`PROGRESS_POLL_MS`, seuil 15 s, delta 15 s).
 * RETOUR : `{ onChangeState, onReady }` à brancher sur `<YoutubeIframe>`.
 */
export function useVideoTracking({
  playerRef,
  youtubeId,
  startSeconds,
  onProgress,
  onEnded,
}: UseVideoTrackingOptions) {
  // Refs sur les callbacks/props variables : on ne reconstruit pas le player.
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const startSecondsRef = useRef(startSeconds);
  startSecondsRef.current = startSeconds;
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;
  const youtubeIdRef = useRef(youtubeId);
  youtubeIdRef.current = youtubeId;

  const lastFlushedRef = useRef(0);
  const hasSeekedRef = useRef(false);
  // `seekTo` de react-native-youtube-iframe est dispo dès le mount mais le
  // script injecté échoue silencieusement tant que le player WebView n'est pas
  // prêt (ReferenceError avalé dans la page). Avant `onReady`, un seek serait
  // perdu ET consommé — on le diffère donc au `applySeek` du onReady.
  const isPlayerReadyRef = useRef(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Vidéo terminée : le flush « ended » a déjà capturé la position finale.
  // Neutralise le flush forcé du cleanup (unmount / switch d'épisode) qui,
  // déclenché par l'auto-advance, attribuerait sinon la position de l'ANCIENNE
  // vidéo à la nouvelle (onProgressRef pointe déjà la closure du nouvel
  // épisode au moment où la Promise getCurrentTime se résout).
  const hasEndedRef = useRef(false);

  /** Lit la position courante (async) et propage si `shouldFlush`. Best-effort
   *  (try/catch) : la WebView peut être en cours de destroy. `videoId` permet
   *  au flush du cleanup d'épingler l'épisode auquel appartient la position
   *  (par défaut : la vidéo courante). */
  const flush = useCallback(
    async (options: { force?: boolean; videoId?: string } = {}) => {
      const player = playerRef.current;
      const videoId = options.videoId ?? youtubeIdRef.current;
      if (!player || !onProgressRef.current) return;
      try {
        const current = await player.getCurrentTime();
        const duration = await player.getDuration();
        if (!Number.isFinite(current) || !Number.isFinite(duration) || duration <= 0) return;
        if (!shouldFlush(current, lastFlushedRef.current, options)) return;
        // Un envoi final de l'épisode quitté peut aboutir après le changement.
        // Sa position ne doit pas relever le seuil du nouvel épisode.
        if (videoId === youtubeIdRef.current) lastFlushedRef.current = current;
        // Backend = PositiveIntegerField → refuse les floats (`getCurrentTime`
        // retourne un float, ex. 6.939).
        onProgressRef.current(Math.floor(current), videoId);
      } catch {
        // Player en état intermédiaire — on ignore.
      }
    },
    [playerRef],
  );

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const startPolling = useCallback(() => {
    if (pollRef.current) return; // jamais 2 intervals empilés
    pollRef.current = setInterval(() => {
      void flush();
    }, PROGRESS_POLL_MS);
  }, [flush]);

  /** Applique la position de reprise une seule fois (filet anti-race autoplay :
   *  rappelé à `PLAYING`). Pré-charge `lastFlushedRef` pour que le throttle parte
   *  de la position de reprise (sinon le 1er flush re-propage `startSeconds`). */
  const applySeek = useCallback(() => {
    const seekTarget = startSecondsRef.current;
    if (!seekTarget || seekTarget <= 0) {
      hasSeekedRef.current = true; // rien à reprendre → consommé
      return;
    }
    if (hasSeekedRef.current) return;
    try {
      playerRef.current?.seekTo(Math.floor(seekTarget), true);
      hasSeekedRef.current = true;
      lastFlushedRef.current = Math.floor(seekTarget);
    } catch {
      // Réessayé via le rappel à PLAYING.
    }
  }, [playerRef]);

  // Reset au changement de vidéo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `youtubeId` est le trigger volontaire.
  useEffect(() => {
    hasSeekedRef.current = false;
    lastFlushedRef.current = 0;
    hasEndedRef.current = false;
  }, [youtubeId]);

  // AppState : équivalent mobile de `visibilitychange`/`pagehide`. App en
  // arrière-plan / appel entrant / switch d'app → on capture la position.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        stopPolling();
        void flush({ force: true });
      }
    });
    return () => sub.remove();
  }, [flush, stopPolling]);

  // Flush final au unmount / changement de `youtubeId` (capture la dernière
  // position avant de quitter / switcher). La closure épingle l'ANCIEN
  // `youtubeId` : au moment où la Promise `getCurrentTime` se résout, les refs
  // pointent déjà le nouvel épisode — sans cet épinglage, la position de
  // l'ancienne vidéo serait attribuée à la nouvelle (corruption locale + API).
  useEffect(() => {
    return () => {
      // Pas de re-flush après « ended » : la position finale est déjà écrite.
      if (!hasEndedRef.current) void flush({ force: true, videoId: youtubeId });
      stopPolling();
    };
  }, [youtubeId, flush, stopPolling]);

  // Seek si `startSeconds` arrive APRÈS le ready (fetch async de la reprise).
  // Avant le ready du player, on NE consomme PAS le seek (le script injecté
  // échouerait en silence) : `applySeek` au onReady prendra le relais.
  useEffect(() => {
    if (!isPlayerReadyRef.current) return;
    if (!startSeconds || startSeconds <= 0 || hasSeekedRef.current) return;
    try {
      playerRef.current?.seekTo(Math.floor(startSeconds), true);
      hasSeekedRef.current = true;
      lastFlushedRef.current = Math.floor(startSeconds);
    } catch {
      // Réessayé via le rappel à PLAYING.
    }
  }, [startSeconds, playerRef]);

  const onChangeState = useCallback(
    (state: string) => {
      if (state === "playing") {
        applySeek(); // filet anti-race autoplay
        // Replay après l'écran de fin YouTube : la session redevient active,
        // le flush du cleanup doit reprendre son rôle.
        hasEndedRef.current = false;
        void flush();
        startPolling();
      } else if (state === "paused") {
        stopPolling();
        void flush({ force: true });
      } else if (state === "ended") {
        stopPolling();
        hasEndedRef.current = true;
        // Flush AVANT onEnded : l'auto-advance (router.replace) ne part
        // qu'une fois la position finale capturée et attribuée à la bonne
        // vidéo — sinon getCurrentTime se résout après le switch d'épisode.
        void flush({ force: true }).finally(() => {
          onEndedRef.current?.();
        });
      }
    },
    [applySeek, flush, startPolling, stopPolling],
  );

  // `onReady` ne re-fire pas au switch d'épisode (même WebView, loadVideoById) :
  // la readiness reste acquise pour toute la vie du player.
  const onReady = useCallback(() => {
    isPlayerReadyRef.current = true;
    applySeek();
  }, [applySeek]);

  return { onChangeState, onReady };
}
