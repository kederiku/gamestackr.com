import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { formatDurationLong } from "@/lib/duration";
import { CreatorAvatar } from "./CreatorAvatar";
import { GameImage } from "./GameImage";
import { VideoStackedList } from "./VideoStackedList";

type Playlist = components["schemas"]["Playlist"];
type Video = components["schemas"]["Video"];

interface PlaylistAccordionProps {
  playlist: Playlist;
  /** "creator" : avatar+nom du créateur (page Detail jeu).
   *  "game" : image library + nom du jeu (page Creator). */
  variant?: "creator" | "game";
}

export function PlaylistAccordion({ playlist, variant = "creator" }: PlaylistAccordionProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const totalSeconds = playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0);
  const videoCount = playlist.videos.length;

  const handleSelectVideo = (video: Video) => {
    navigate(`/playlists/${playlist.id}/videos/${video.youtube_id}`);
  };

  const isGameVariant = variant === "game";
  const headerTitle = isGameVariant ? playlist.game.name : playlist.creator.name;

  const visual = isGameVariant ? (
    <div style={{ width: 40, height: 40 }} className="shrink-0">
      <GameImage
        slug={requireSlug(playlist.game)}
        name={playlist.game.name}
        assets={playlist.game.assets}
        aspectRatio="square"
      />
    </div>
  ) : (
    <CreatorAvatar name={playlist.creator.name} avatarUrl={playlist.creator.avatar_url} size={40} />
  );

  const visualLink = isGameVariant
    ? playlist.game.slug
      ? `/games/${playlist.game.slug}`
      : null
    : playlist.creator.slug
      ? `/creators/${playlist.creator.slug}`
      : null;

  return (
    <section className="overflow-hidden rounded-2xl bg-bg-elevated">
      <div className="flex items-center gap-3 px-4 py-3">
        {visualLink ? (
          <Link
            to={visualLink}
            className="shrink-0 transition-opacity hover:opacity-80"
            onClick={(e) => e.stopPropagation()}
          >
            {visual}
          </Link>
        ) : (
          visual
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex flex-1 cursor-pointer items-center gap-3 text-left transition-opacity hover:opacity-90"
        >
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-bold text-base text-text">{headerTitle}</h3>
            <p className="mt-0.5 text-text-dim text-xs">
              {videoCount} vidéo{videoCount > 1 ? "s" : ""} · {formatDurationLong(totalSeconds)}
            </p>
          </div>
          {open ? (
            <ChevronDown size={20} className="shrink-0 text-text-muted" strokeWidth={2} />
          ) : (
            <ChevronRight size={20} className="shrink-0 text-text-muted" strokeWidth={2} />
          )}
        </button>
      </div>
      {open ? (
        <div className="border-bg-divider border-t bg-bg p-3">
          <VideoStackedList videos={playlist.videos} onSelect={handleSelectVideo} />
        </div>
      ) : null}
    </section>
  );
}
