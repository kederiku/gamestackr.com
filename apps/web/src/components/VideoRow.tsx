import type { components } from "@gamestackr/api-types";
import { formatDuration } from "@gamestackr/utils";
import { CheckCircle2, ChevronRight, Play } from "lucide-react";
import { memo } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { VideoThumbnail } from "./VideoThumbnail";

type Video = components["schemas"]["Video"];

interface VideoRowProps {
  video: Video;
  episodeNumber?: number;
  highlighted?: boolean;
  playlistId: number;
  replace?: boolean;
  /** Vidéo entièrement vue (`progress_seconds >= duration * 0.95`). Affiche
   *  un check vert + opacity réduite sur toute la ligne (pattern YouTube
   *  /Netflix). Source automatique via `useWatchedVideos(playlistId)`. */
  isWatched?: boolean;
  /** Ratio de progression (0..1) — affiche une barre proportionnelle sur
   *  la thumbnail (style YouTube). 0 = pas démarré (pas de barre), 1 = vu
   *  intégralement (combiné avec `isWatched`). */
  progressRatio?: number;
}

/** Épisode sélectionnable dans la file du lecteur et les playlists des deux fiches. */
function VideoRowImpl({
  video,
  episodeNumber,
  highlighted = false,
  playlistId,
  replace,
  isWatched = false,
  progressRatio = 0,
}: VideoRowProps) {
  const clampedRatio = Math.min(Math.max(progressRatio, 0), 1);
  const showProgressBar = clampedRatio > 0 && !isWatched;
  const progress = Math.round(clampedRatio * 100);
  const duration = formatDuration(video.duration_seconds);
  const description = [
    episodeNumber !== undefined && `Épisode ${episodeNumber}`,
    video.subtitle,
    video.duration_seconds > 0 && duration,
    showProgressBar && `${progress} % visionnés`,
  ]
    .filter(Boolean)
    .join(" · ");
  const thumbUrl =
    video.thumbnail_url || `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

  return (
    <Link
      id={highlighted ? "episode-en-cours" : undefined}
      to={`/playlists/${playlistId}/videos/${video.youtube_id}`}
      replace={replace}
      aria-label={
        isWatched
          ? `Vu : ${video.title}`
          : highlighted
            ? `Lecture en cours : ${video.title}`
            : video.title
      }
      aria-description={description || undefined}
      aria-current={highlighted ? "page" : undefined}
      className={cn(
        "group/video flex w-full items-center gap-2 p-2 text-left transition-colors focus-visible:-outline-offset-4 sm:gap-3 sm:p-3",
        highlighted ? "bg-accent-muted" : "hover:bg-bg-chip",
      )}
    >
      <span
        className={cn(
          "relative aspect-video w-[34%] max-w-32 shrink-0 overflow-hidden rounded-md bg-bg",
          highlighted && "ring-2 ring-accent",
        )}
      >
        <VideoThumbnail src={thumbUrl} episodeNumber={episodeNumber} />
        <span className="absolute right-1 bottom-1 rounded bg-overlay-strong px-1 py-px font-medium text-text text-xs tabular-nums">
          {duration}
        </span>
        {showProgressBar && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-bg-chip"
          >
            <span className="block h-full bg-accent" style={{ width: `${progress}%` }} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "line-clamp-3 wrap-anywhere font-semibold text-sm",
            highlighted ? "text-accent" : isWatched ? "text-text-muted" : "text-text",
          )}
        >
          {video.title}
        </span>
        {video.subtitle && (
          <span className="mt-1 block truncate text-text-dim text-xs">{video.subtitle}</span>
        )}
      </span>
      {/* Icône statut côté droit, ordre de priorité :
       *  1. highlighted (vidéo courante) → Play filled accent
       *  2. isWatched (vue) → CheckCircle vert
       *  3. fallback → chevron neutre */}
      {highlighted ? (
        <Play
          aria-hidden
          size={16}
          className="shrink-0 text-accent"
          fill="currentColor"
          strokeWidth={0}
        />
      ) : isWatched ? (
        <CheckCircle2
          size={16}
          aria-hidden="true"
          className="shrink-0 text-success"
          strokeWidth={2}
        />
      ) : (
        <ChevronRight
          size={14}
          aria-hidden="true"
          className="shrink-0 text-text-dim transition-colors group-hover/video:text-text-muted"
          strokeWidth={2}
        />
      )}
    </Link>
  );
}

export const VideoRow = memo(VideoRowImpl);
