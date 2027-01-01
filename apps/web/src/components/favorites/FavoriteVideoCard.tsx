import { Play } from "lucide-react";
import { Link } from "react-router";
import { VideoThumbnail } from "@/components/VideoThumbnail";
import type { FavoriteVideo } from "@/favorites/useFavorites";

export function FavoriteVideoCard({ video }: { video: FavoriteVideo }) {
  const thumbnail =
    video.thumbnail_url || `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

  return (
    <Link
      to={`/playlists/${video.playlist_id}/videos/${video.youtube_id}`}
      aria-label={`Regarder ${video.name}`}
      className="group/vid block rounded-card"
    >
      <div className="relative aspect-video overflow-hidden rounded-card bg-bg-card">
        <VideoThumbnail src={thumbnail} />
        <span
          aria-hidden="true"
          className="absolute bottom-3 left-3 grid size-11 place-items-center rounded-full bg-overlay-strong text-text transition-colors group-hover/vid:bg-accent group-hover/vid:text-on-accent group-focus-visible/vid:bg-accent group-focus-visible/vid:text-on-accent"
        >
          <Play size={18} fill="currentColor" />
        </span>
      </div>
      <p className="mt-3 line-clamp-2 font-semibold text-base leading-snug [overflow-wrap:anywhere] group-hover/vid:text-accent">
        {video.name}
      </p>
      {video.game_name ? (
        <p className="mt-1 truncate text-sm text-text-muted">{video.game_name}</p>
      ) : null}
    </Link>
  );
}
