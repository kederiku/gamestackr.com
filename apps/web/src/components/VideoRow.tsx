import type { components } from "@gamestackr/api-types";
import { ChevronRight, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/duration";

type Video = components["schemas"]["Video"];

interface VideoRowProps {
  video: Video;
  highlighted?: boolean;
  onClick?: () => void;
}

export function VideoRow({ video, highlighted = false, onClick }: VideoRowProps) {
  const thumbUrl =
    video.thumbnail_url || `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-bg-chip/50",
        highlighted && "border-accent-to border-l-2 bg-accent-muted/15",
      )}
    >
      <img
        src={thumbUrl}
        alt=""
        loading="lazy"
        className="aspect-video shrink-0 rounded-md object-cover"
        style={{ width: 120 }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-sm text-text">{video.title}</p>
        {video.subtitle ? (
          <p className="mt-0.5 truncate text-text-muted text-xs">{video.subtitle}</p>
        ) : null}
        <p className="mt-0.5 text-text-dim text-xs">{formatDuration(video.duration_seconds)}</p>
      </div>
      {highlighted ? (
        <Play size={16} className="shrink-0 text-accent-to" fill="currentColor" strokeWidth={0} />
      ) : (
        <ChevronRight size={16} className="shrink-0 text-text-muted" strokeWidth={2} />
      )}
    </button>
  );
}
