import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { formatDurationLong, pluralize } from "@gamestackr/utils";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { cn } from "@/lib/cn";
import { useWatchedVideos } from "@/watch/useWatchedVideos";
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

/** Le lien de la fiche et le bouton de dépliage ont chacun leur cible et leur focus. */
export function PlaylistAccordion({ playlist, variant = "creator" }: PlaylistAccordionProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const totalSeconds = playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0);
  const videoCount = playlist.videos.length;
  // Indicateurs « vu » / « en cours » par vidéo. Source automatique : API
  // pour user connecté, localStorage côté visiteur anonyme.
  const { completed: watchedIds, progressByYoutubeId } = useWatchedVideos(playlist.id);
  const watchedCount = playlist.videos.reduce(
    (n, v) => n + (watchedIds.has(v.youtube_id) ? 1 : 0),
    0,
  );

  const handleSelectVideo = (video: Video) => {
    navigate(`/playlists/${playlist.id}/videos/${video.youtube_id}`);
  };

  const isGameVariant = variant === "game";
  const headerTitle = isGameVariant ? playlist.game.name : playlist.creator.name;

  const visual = isGameVariant ? (
    <GameImage
      slug={requireSlug(playlist.game)}
      name={playlist.game.name}
      assets={playlist.game.assets}
      preferredType="LIBRARY"
      fallbackTypes={["ICON", "HERO", "BANNER"]}
      sizes="56px"
      className="w-12 sm:w-14"
    />
  ) : (
    <CreatorAvatar name={playlist.creator.name} avatarUrl={playlist.creator.avatar_url} size={48} />
  );

  const visualLink = isGameVariant
    ? playlist.game.slug
      ? `/games/${playlist.game.slug}`
      : null
    : playlist.creator.slug
      ? `/creators/${playlist.creator.slug}`
      : null;

  // Affiche un suffixe "· X/Y vues" si l'user a déjà vu au moins une vidéo
  // de la playlist (pas de bruit visuel sinon).
  const watchedSuffix = watchedCount > 0 ? ` · ${watchedCount}/${videoCount} vues` : "";
  const metaText = `${videoCount} ${pluralize(videoCount, "vidéo")} · ${formatDurationLong(totalSeconds)}${watchedSuffix}`;

  const panelId = `playlist-accordion-${playlist.id}`;
  return (
    <section
      className={cn(
        "rounded-card border bg-bg-elevated transition-colors",
        open ? "border-accent-ring" : "border-bg-divider hover:bg-bg-card",
      )}
    >
      <div className="relative flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
        {visualLink ? (
          <Link
            to={visualLink}
            aria-label={headerTitle}
            tabIndex={-1}
            className="relative z-10 shrink-0 rounded-lg"
          >
            {visual}
          </Link>
        ) : (
          <div className="shrink-0" aria-hidden="true">
            {visual}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="pr-10 font-semibold text-base">
            {visualLink ? (
              <Link
                to={visualLink}
                className="relative z-10 inline-block max-w-full wrap-anywhere hover:text-accent hover:underline"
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
            aria-controls={panelId}
            aria-label={
              open
                ? `Réduire la playlist ${playlist.name}`
                : `Développer la playlist ${playlist.name} (${videoCount} ${pluralize(videoCount, "vidéo")})`
            }
            className="group/playlist block w-full pr-9 text-left after:absolute after:inset-0 after:rounded-card"
          >
            {playlist.name !== headerTitle && (
              <span className="line-clamp-2 wrap-anywhere text-sm text-text-muted">
                {playlist.name}
              </span>
            )}
            <span className="mt-1 block text-xs text-text-dim tabular-nums sm:text-sm">
              {metaText}
            </span>
            <span
              className={cn(
                "absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-button transition-colors group-focus-visible/playlist:bg-bg-chip group-hover/playlist:bg-bg-chip sm:right-4",
                open ? "text-accent" : "text-text-muted",
              )}
            >
              <ChevronDown
                size={20}
                aria-hidden
                className={cn("motion-safe:transition-transform", open && "rotate-180")}
              />
            </span>
          </button>
        </div>
      </div>
      <div hidden={!open} id={panelId} className="p-2 pt-0 sm:p-3 sm:pt-0">
        {open && (
          <VideoStackedList
            videos={playlist.videos}
            onSelect={handleSelectVideo}
            watchedIds={watchedIds}
            progressByYoutubeId={progressByYoutubeId}
          />
        )}
      </div>
    </section>
  );
}
