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
        preferredType="ICON"
        placeholderVariant="initial"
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
          >
            {visual}
          </Link>
        ) : (
          visual
        )}
        <div className="min-w-0 flex-1">
          {/* Le titre (nom du jeu ou du créateur) est cliquable et mène à
           *  l'entité — ne plus capturer ce clic dans le toggle accordion.
           *  Le toggle accordion se déclenche sur la ligne meta + chevron. */}
          <h3 className="truncate font-bold text-base text-text">
            {visualLink ? (
              <Link
                to={visualLink}
                className="underline decoration-text-dim/0 underline-offset-4 transition-colors hover:decoration-text-dim/60"
              >
                {headerTitle}
              </Link>
            ) : (
              headerTitle
            )}
          </h3>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={
              open
                ? `Réduire la playlist ${playlist.name}`
                : `Développer la playlist ${playlist.name} (${videoCount} vidéo${videoCount > 1 ? "s" : ""})`
            }
            className="-mx-1 mt-0.5 flex w-[calc(100%+0.5rem)] cursor-pointer items-center gap-2 rounded px-1 text-left text-text-dim text-xs transition-opacity hover:opacity-90"
          >
            <span className="flex-1">
              {videoCount} vidéo{videoCount > 1 ? "s" : ""} · {formatDurationLong(totalSeconds)}
            </span>
            {open ? (
              <ChevronDown
                size={18}
                className="shrink-0 text-text-muted"
                strokeWidth={2}
                aria-hidden="true"
              />
            ) : (
              <ChevronRight
                size={18}
                className="shrink-0 text-text-muted"
                strokeWidth={2}
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>
      {open ? (
        <div className="border-bg-divider border-t bg-bg p-3">
          <VideoStackedList videos={playlist.videos} onSelect={handleSelectVideo} />
        </div>
      ) : null}
    </section>
  );
}
