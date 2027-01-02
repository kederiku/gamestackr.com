import { RefreshCw } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { cn } from "@/lib/cn";
import { useYouTubePlayer } from "@/watch/useYouTubePlayer";

interface VideoEmbedProps {
  youtubeId: string;
  videoTitle?: string;
  className?: string;
  /** Callback de progression filtré (seuil 15 s + delta ≥ 15 s). Si non
   *  fourni, aucun polling — l'iframe reste en mode embed passif. */
  onProgress?: (currentSeconds: number, durationSeconds: number) => void;
  /** Position de départ (secondes). Appliquée via `player.seekTo()` au
   *  `onReady` ou dès qu'elle est connue — JAMAIS via l'URL iframe pour
   *  éviter un reload de l'embed quand la valeur arrive de façon async
   *  (refetch des watch-sessions). Si 0/non fourni : lecture depuis le début. */
  startSeconds?: number;
  /** URL absolue de l'endpoint de tracking — utilisée par le `sendBeacon`
   *  au `pagehide`. Si non fourni, pas de beacon (compat back). */
  beaconUrl?: string;
  /** ID Django de la `Video` — payload du beacon final. */
  beaconVideoId?: number;
  /** Appelé quand la vidéo se termine — auto-advance vers l'épisode suivant. */
  onEnded?: () => void;
}

const subscribe = () => () => {};

/** Le HTML partagé du serveur ne connaît pas l'origine du navigateur.
 * Réserver le format 16:9 et ne démarrer le lecteur qu'une fois, après hydratation. */
export function VideoEmbed(props: VideoEmbedProps) {
  const [attempt, setAttempt] = useState(0);
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => null,
  );
  if (!origin)
    return (
      <div
        className={cn(
          "grid aspect-video w-full place-items-center rounded-card bg-black",
          props.className,
        )}
      >
        <LoadingSpinner label="Chargement du lecteur YouTube" />
      </div>
    );
  // Seule une relance explicite recrée le lecteur. La progression et les commandes
  // appartiennent à l’écran, qui reste monté pendant la tentative.
  return (
    <YouTubeFrame
      key={attempt}
      {...props}
      origin={origin}
      retrying={attempt > 0}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}

function YouTubeFrame({
  origin,
  youtubeId,
  videoTitle,
  className,
  retrying,
  onRetry,
  ...options
}: VideoEmbedProps & { origin: string; retrying: boolean; onRetry: () => void }) {
  const iframeId = useId();
  const frame = useRef<HTMLIFrameElement>(null);
  const [loadedId, setLoadedId] = useState<string>();
  const unavailable = useYouTubePlayer({ iframeId, youtubeId, ...options });
  const src = `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(origin)}`;
  useEffect(() => {
    if (retrying) frame.current?.focus();
  }, [retrying]);

  return (
    <>
      <div
        className={cn(
          "relative aspect-video w-full overflow-hidden rounded-card bg-black focus-within:outline-2 focus-within:outline-accent focus-within:outline-offset-4",
          className,
        )}
      >
        {!unavailable && loadedId !== youtubeId && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <LoadingSpinner label="Chargement du lecteur YouTube" />
          </div>
        )}
        <iframe
          id={iframeId}
          ref={frame}
          src={src}
          onLoad={() => setLoadedId(youtubeId)}
          title={videoTitle ? `Lecteur vidéo YouTube — ${videoTitle}` : "Lecteur vidéo YouTube"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="size-full border-0"
        />
      </div>
      {unavailable && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-card border border-warning/30 bg-bg-elevated p-3 sm:p-4">
          <p role="status" className="min-w-0 flex-[1_1_16rem] text-sm text-status-warning">
            Le lecteur ne répond pas. Si la vidéo ne démarre pas, ouvre-la sur YouTube.
          </p>
          <button type="button" className="action-secondary" onClick={onRetry}>
            <RefreshCw size={16} aria-hidden /> Relancer le lecteur
          </button>
        </div>
      )}
    </>
  );
}
