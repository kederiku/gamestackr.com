import { useId } from "react";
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

/**
 * Player YouTube embed — iframe 16:9 purement présentationnel.
 *
 * WHY : la logique stateful (loading script, polling currentTime, seekTo,
 *   visibility-change, sendBeacon) vit dans le hook custom [useYouTubePlayer]
 *   pour être testable indépendamment. Ce composant n'est plus qu'un wrapper
 *   iframe avec un `id` stable (pour le binding YT.Player) + l'appel du hook.
 * STRUCTURE :
 *   - Wrapper `aspect-video` (ratio 16:9)
 *   - iframe avec `enablejsapi=1&origin=...` + `id`
 *   - PAS de `start=` dans l'URL (sinon reload au changement async de
 *     `startSeconds` → boucle de lecture observée en prod). Le hook seek
 *     via l'API JS après ready.
 * USAGE : `<VideoEmbed youtubeId="..." onProgress={...} startSeconds={42} />`.
 * DEPS : `cn`, `useYouTubePlayer`.
 */
export function VideoEmbed({
  youtubeId,
  className,
  onProgress,
  startSeconds,
  beaconUrl,
  beaconVideoId,
  onEnded,
}: VideoEmbedProps) {
  const iframeId = useId();

  useYouTubePlayer({
    iframeId,
    youtubeId,
    onProgress,
    startSeconds,
    beaconUrl,
    beaconVideoId,
    onEnded,
  });

  // `enablejsapi=1` est indispensable pour que YT.Player puisse parler à
  // l'iframe via postMessage. `origin` doit matcher pour passer la sandbox.
  // Domaine `youtube-nocookie.com` (mode confidentialité renforcée RGPD) : pas
  // de cookie déposé tant que la vidéo n'est pas lue. Le script `iframe_api`
  // (cf. useYouTubePlayer) reste sur www.youtube.com — pas de variante nocookie,
  // et ce n'est pas une surface de tracking (juste le loader JS du Player API).
  const origin = typeof window !== "undefined" ? encodeURIComponent(window.location.origin) : "";
  const src = `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&enablejsapi=1&origin=${origin}`;

  return (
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
  );
}
