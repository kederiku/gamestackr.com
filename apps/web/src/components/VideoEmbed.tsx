import { useId, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { useYouTubePlayer } from "@/watch/useYouTubePlayer";

interface VideoEmbedProps {
  youtubeId: string;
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
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => null,
  );
  if (!origin)
    return (
      <div
        aria-hidden="true"
        className={cn("aspect-video w-full rounded-card bg-black", props.className)}
      />
    );
  return <YouTubeFrame {...props} origin={origin} />;
}

function YouTubeFrame({
  origin,
  youtubeId,
  className,
  ...options
}: VideoEmbedProps & { origin: string }) {
  const iframeId = useId();
  const unavailable = useYouTubePlayer({ iframeId, youtubeId, ...options });
  const src = `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(origin)}`;

  return (
    <>
      <div className={cn("aspect-video w-full overflow-hidden rounded-card bg-black", className)}>
        <iframe
          id={iframeId}
          src={src}
          title="YouTube video player"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="size-full border-0"
        />
      </div>
      {unavailable && (
        <p
          role="status"
          className="mt-3 rounded-button bg-bg-chip px-4 py-3 text-sm text-status-warning"
        >
          Lecture indisponible sur ce site. Tu peux essayer le lien « Sur YouTube » ou choisir une
          autre vidéo.
        </p>
      )}
    </>
  );
}
