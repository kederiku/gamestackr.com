import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { formatDurationLong, pluralize } from "@gamestackr/utils";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { cn } from "@/lib/cn";
import { useWatchedVideos } from "@/watch/useWatchedVideos";
import { CreatorAvatar } from "./CreatorAvatar";
import { DisclosureButton, DisclosurePanel, useDisclosure } from "./Disclosure";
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
  const { completed: watchedIds, progressByYoutubeId } = useWatchedVideos(
    videoCount > 0 ? playlist.id : undefined,
  );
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

  const videoLabel = `${videoCount} ${pluralize(videoCount, "vidéo")}`;
  const metaText = [
    videoLabel,
    totalSeconds > 0 && formatDurationLong(totalSeconds),
    watchedCount > 0 && `${watchedCount}/${videoCount} ${pluralize(watchedCount, "vue")}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const details = (
    <>
      {playlist.name !== headerTitle && (
        <span className="line-clamp-2 wrap-anywhere text-sm text-text-muted">{playlist.name}</span>
      )}
      <span className="mt-1 block text-xs text-text-dim tabular-nums sm:text-sm">
        {videoCount > 0 ? metaText : "Aucune vidéo pour le moment"}
      </span>
    </>
  );

  const disclosure = useDisclosure(`playlist-accordion-${playlist.id}`, open, () =>
    setOpen((v) => !v),
  );
  return (
    <section
      className={cn(
        "rounded-card border bg-bg-elevated transition-colors",
        "border-bg-divider",
        videoCount > 0 && (open ? "border-accent-ring" : "hover:bg-bg-card"),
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
          <h3 className={cn("wrap-anywhere font-semibold text-base", videoCount > 0 && "pr-10")}>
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
          {videoCount > 0 ? (
            <DisclosureButton
              {...disclosure}
              aria-label={
                open
                  ? `Réduire la playlist ${playlist.name}`
                  : `Développer la playlist ${playlist.name} (${videoLabel})`
              }
              className="block rounded-button pr-9 after:absolute after:inset-0 after:rounded-card"
              iconClassName="absolute top-1/2 right-2 size-11 -translate-y-1/2 rounded-button group-focus-visible/disclosure:bg-bg-chip group-hover/disclosure:bg-bg-chip group-active/disclosure:bg-bg-chip-active sm:right-4"
            >
              {details}
            </DisclosureButton>
          ) : (
            details
          )}
        </div>
      </div>
      {videoCount > 0 && (
        <DisclosurePanel {...disclosure} className="p-2 pt-0 sm:p-3 sm:pt-0">
          <VideoStackedList
            videos={playlist.videos}
            onSelect={handleSelectVideo}
            watchedIds={watchedIds}
            progressByYoutubeId={progressByYoutubeId}
          />
        </DisclosurePanel>
      )}
    </section>
  );
}
