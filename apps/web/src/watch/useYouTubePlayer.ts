import { PROGRESS_POLL_MS, shouldFlush, TRACKING_THRESHOLD_SECONDS } from "@gamestackr/api-client";
import { useEffect, useRef, useState } from "react";

/** États du `YT.Player` exposés par l'API IFrame (sous-ensemble utilisé). */
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_ENDED = 0;

// Seuils de tracking (PROGRESS_POLL_MS / TRACKING_THRESHOLD_SECONDS /
// MIN_FLUSH_DELTA_SECONDS) + logique de throttle `shouldFlush` : centralisés
// dans `@gamestackr/api-client` (watch/watchTracking) et partagés avec le mobile.

const YT_API_SRC = "https://www.youtube.com/iframe_api";

interface YTPlayer {
  destroy(): void;
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
}

interface YTPlayerEvent {
  data: number;
  target: YTPlayer;
}

interface YTPlayerConstructor {
  new (
    element: HTMLElement | string,
    config: {
      events?: {
        onError?: () => void;
        onReady?: (event: { target: YTPlayer }) => void;
        onStateChange?: (event: YTPlayerEvent) => void;
      };
    },
  ): YTPlayer;
}

declare global {
  interface Window {
    YT?: { Player: YTPlayerConstructor };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const START_TIMEOUT_MS = 15_000;
let pendingApi: Promise<void> | undefined;

/** Partager un chargement en cours, puis libérer le script en échec pour la relance. */
export function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject();
  if (window.YT?.Player) return Promise.resolve();
  if (pendingApi) return pendingApi;

  pendingApi = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${YT_API_SRC}"]`);
    const tag = existing ?? document.createElement("script");
    const previous = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(fail, START_TIMEOUT_MS);

    function cleanup() {
      window.clearTimeout(timeout);
      tag.removeEventListener("error", fail);
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
      pendingApi = undefined;
    }
    function fail() {
      cleanup();
      tag.remove();
      reject(new Error("Le lecteur YouTube ne répond pas."));
    }
    function ready() {
      cleanup();
      resolve();
      previous?.();
    }

    window.onYouTubeIframeAPIReady = ready;
    tag.addEventListener("error", fail);
    if (!existing) {
      tag.src = YT_API_SRC;
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return pendingApi;
}

export interface UseYouTubePlayerOptions {
  /** ID DOM de l'`<iframe>` cible. Doit matcher l'attribut `id` du jsx. */
  iframeId: string;
  /** Changement de cette valeur reset les flags internes (`hasSeeked`,
   *  `lastFlushed`) — appelé au switch de vidéo. */
  youtubeId: string;
  /** Callback de progression filtré (seuil 15 s + delta ≥ 15 s). Si non
   *  fourni, aucun polling n'est mis en place (player passif). */
  onProgress?: (currentSeconds: number, durationSeconds: number) => void;
  /** Position de départ (secondes). Appliquée via `player.seekTo()` au
   *  `onReady` + au 1er `PLAYING` (filet anti-race autoplay) + via un effet
   *  séparé si la valeur arrive APRES le ready. */
  startSeconds?: number;
  /** URL absolue de l'endpoint de tracking — utilisée par le `sendBeacon` au
   *  `pagehide` (le caller ne peut pas le faire à temps car le composant est
   *  démonté). Si non fourni, pas de beacon. */
  beaconUrl?: string;
  /** ID Django de la `Video` — payload du beacon final. */
  beaconVideoId?: number;
  /** Appelé quand la vidéo se termine (`YT_ENDED`). Utilisé pour l'auto-advance
   *  vers l'épisode suivant. Lu via ref → pas de reconstruction du player. */
  onEnded?: () => void;
}

/**
 * Hook custom — gère le cycle de vie du `YT.Player` lié à une iframe YouTube.
 *
 * WHY : extrait toute la logique stateful de `VideoEmbed` (loading script
 *   API, instanciation player, polling currentTime, seekTo, visibility-change,
 *   sendBeacon au unload) pour rendre `VideoEmbed` purement présentationnel
 *   et le hook testable indépendamment (mock `window.YT.Player`).
 * THROTTLE / FILTRAGE :
 *   - `TRACKING_THRESHOLD_SECONDS` (15 s) : pas de propagation tant que
 *     `currentTime < 15 s` → évite la pollution de l'historique.
 *   - `MIN_FLUSH_DELTA_SECONDS` (15 s) : delta minimum entre 2 flushes.
 *   - `visibilitychange` : suspend le poll si l'onglet est caché + flush
 *     forcé au moment du switch.
 *   - `pagehide` + `sendBeacon` : flush final garanti au unload.
 * STRUCTURE :
 *   - Effet [iframeId] : init player, listeners, cleanup
 *   - Effet [youtubeId] : reset flags au switch
 *   - Effet [startSeconds] : seek si la valeur arrive après le ready
 * USAGE : `useYouTubePlayer({ iframeId, youtubeId, onProgress, startSeconds });`.
 */
export function useYouTubePlayer({
  iframeId,
  youtubeId,
  onProgress,
  startSeconds,
  beaconUrl,
  beaconVideoId,
  onEnded,
}: UseYouTubePlayerOptions): boolean {
  const [unavailable, setUnavailable] = useState(false);
  // Refs sur les callbacks / props variables : évite de devoir reconstruire
  // le player à chaque changement (les closures de l'init sont longues à
  // vivre et lisent toujours la dernière valeur via `.current`).
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const startSecondsRef = useRef(startSeconds);
  startSecondsRef.current = startSeconds;
  const beaconUrlRef = useRef(beaconUrl);
  beaconUrlRef.current = beaconUrl;
  const beaconVideoIdRef = useRef(beaconVideoId);
  beaconVideoIdRef.current = beaconVideoId;
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  const playerRef = useRef<YTPlayer | null>(null);
  const hasSeekedRef = useRef(false);
  const lastFlushedRef = useRef(0);

  // Reset au changement de vidéo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `youtubeId` est le trigger volontaire — body ne lit que des refs.
  useEffect(() => {
    setUnavailable(false);
    hasSeekedRef.current = false;
    lastFlushedRef.current = 0;
  }, [youtubeId]);

  // Init player + polling. Tourne tant que le composant est monté avec le
  // même `iframeId` — le src iframe peut changer (switch de vidéo) sans
  // déstruire le player (YT s'adapte via postMessage).
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Le player est utile dès qu'on a au moins un consommateur : tracking de
    // progression, position de reprise, OU beacon de fin (qui lit
    // `getCurrentTime()` au pagehide, donc nécessite aussi le player).
    const needsPlayer =
      Boolean(onProgressRef.current) ||
      (typeof startSecondsRef.current === "number" && startSecondsRef.current > 0) ||
      Boolean(beaconUrlRef.current) ||
      Boolean(onEndedRef.current);
    if (!needsPlayer) return;

    let pollHandle: number | null = null;
    let destroyed = false;

    const flush = (options: { force?: boolean } = {}) => {
      const player = playerRef.current;
      if (!player) return;
      try {
        const current = player.getCurrentTime();
        const duration = player.getDuration();
        if (!Number.isFinite(current) || !Number.isFinite(duration) || duration <= 0) return;
        if (!shouldFlush(current, lastFlushedRef.current, options)) return;
        lastFlushedRef.current = current;
        onProgressRef.current?.(current, duration);
      } catch {
        // Player en état intermédiaire (destroy en cours) — on ignore.
      }
    };

    const startPolling = () => {
      if (pollHandle !== null) return;
      pollHandle = window.setInterval(flush, PROGRESS_POLL_MS);
    };

    const stopPolling = () => {
      if (pollHandle === null) return;
      window.clearInterval(pollHandle);
      pollHandle = null;
    };

    const applySeek = (player: YTPlayer) => {
      const seekTarget = startSecondsRef.current;
      if (!seekTarget || seekTarget <= 0) {
        // Vidéo jamais vue (startSeconds 0/absent) : aucune reprise à faire.
        // On considère le seek initial comme consommé pour qu'un upsert
        // ultérieur (startSeconds 0 → N via le refetch) ne déclenche pas un
        // seekTo(N) en arrière alors que l'utilisateur regarde déjà.
        hasSeekedRef.current = true;
        return;
      }
      if (hasSeekedRef.current) return;
      try {
        player.seekTo(Math.floor(seekTarget), true);
        hasSeekedRef.current = true;
        // Pre-charge `lastFlushedRef` à la position de reprise : le throttle
        // delta doit s'appliquer à partir d'ici (sinon le 1er flush
        // propagerait une valeur identique à `startSeconds`).
        lastFlushedRef.current = Math.floor(seekTarget);
      } catch {
        // Réessayé via les autres points d'appel.
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopPolling();
        flush({ force: true });
      } else if (playerRef.current) {
        startPolling();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const handlePageHide = () => {
      const player = playerRef.current;
      const url = beaconUrlRef.current;
      const videoId = beaconVideoIdRef.current;
      if (!player || !url || !videoId) return;
      try {
        const current = player.getCurrentTime();
        if (!Number.isFinite(current) || current < TRACKING_THRESHOLD_SECONDS) return;
        const payload = JSON.stringify({
          video_id: videoId,
          progress_seconds: Math.floor(current),
        });
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon(url, blob);
      } catch {
        // Beacon best-effort.
      }
    };
    window.addEventListener("pagehide", handlePageHide);

    // Le navigateur peut déclencher « load » même pour une iframe bloquée.
    // Seule une réponse du lecteur confirme que ses commandes sont prêtes.
    const unavailablePlayer = () => {
      if (destroyed) return;
      window.clearTimeout(readyTimeout);
      stopPolling();
      setUnavailable(true);
    };
    const readyTimeout = window.setTimeout(unavailablePlayer, START_TIMEOUT_MS);
    loadYouTubeIframeApi()
      .then(() => {
        if (destroyed || !window.YT?.Player) return;
        const target = document.getElementById(iframeId);
        if (!target) return;
        playerRef.current = new window.YT.Player(target, {
          events: {
            onError: unavailablePlayer,
            onReady: (event) => {
              if (destroyed) return;
              window.clearTimeout(readyTimeout);
              setUnavailable(false);
              applySeek(event.target);
            },
            onStateChange: (event) => {
              if (destroyed) return;
              if (event.data === YT_PLAYING) {
                window.clearTimeout(readyTimeout);
                setUnavailable(false);
                // Filet anti-race autoplay : YT lance parfois `PLAYING` à la
                // position 0 même après un `seekTo(onReady)`. On retente.
                applySeek(event.target);
                flush();
                startPolling();
              } else if (event.data === YT_PAUSED || event.data === YT_ENDED) {
                stopPolling();
                flush({ force: true });
                // Auto-advance : à la fin de la vidéo uniquement (pas au pause).
                if (event.data === YT_ENDED) {
                  onEndedRef.current?.();
                }
              }
            },
          },
        });
      })
      .catch(unavailablePlayer);

    return () => {
      window.clearTimeout(readyTimeout);
      destroyed = true;
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      try {
        playerRef.current?.destroy();
      } catch {
        // destroy peut throw si pas encore prêt — l'iframe sera retirée par
        // React de toute façon.
      }
      playerRef.current = null;
    };
  }, [iframeId]);

  // Effet séparé : si `startSeconds` devient > 0 APRES le ready.
  useEffect(() => {
    if (!startSeconds || startSeconds <= 0) return;
    if (hasSeekedRef.current) return;
    const player = playerRef.current;
    if (!player) return;
    try {
      player.seekTo(Math.floor(startSeconds), true);
      hasSeekedRef.current = true;
      lastFlushedRef.current = Math.floor(startSeconds);
    } catch {
      // Player pas (encore) prêt — onReady prendra le relais.
    }
  }, [startSeconds]);

  return unavailable;
}
