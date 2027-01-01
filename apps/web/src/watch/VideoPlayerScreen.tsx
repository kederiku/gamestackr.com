import { type Video, videoFavoriteEntry } from "@gamestackr/api-client";
import { canonicalUrl, LEGAL_PATHS } from "@gamestackr/constants";
import { formatDuration, formatDurationLong } from "@gamestackr/utils";
import { ChevronLeft, ListVideo, PackageX, SkipBack, SkipForward, Youtube } from "lucide-react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { FavoriteButton } from "@/components/FavoriteButton";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ShareButton } from "@/components/ShareButton";
import { VideoEmbed } from "@/components/VideoEmbed";
import { VideoStackedList } from "@/components/VideoStackedList";
import { ReportTrigger } from "@/feedback/ReportTrigger";
import { cn } from "@/lib/cn";
import { useEpisodePlayback } from "./useEpisodePlayback";

interface VideoPlayerScreenProps {
  playlistId: number | undefined;
  youtubeId: string | undefined;
  onSelect: (video: Video) => void;
}

export function VideoPlayerScreen({ playlistId, youtubeId, onSelect }: VideoPlayerScreenProps) {
  const { data: playlist, isLoading, isError } = api.usePlaylist(playlistId);
  const {
    currentVideo,
    videoIndex,
    watchedIds,
    progressByYoutubeId,
    autoplayNext,
    toggleAutoplay,
    playerProps,
  } = useEpisodePlayback(playlist, youtubeId, onSelect);

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError || !playlist) {
    return <EmptyState icon={PackageX} title="Playlist introuvable" fullHeight />;
  }

  if (!currentVideo) {
    return <EmptyState icon={PackageX} title="Vidéo introuvable dans cette playlist" fullHeight />;
  }

  const totalDurationSeconds = playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0);

  const videoFavorite = videoFavoriteEntry(playlist, currentVideo);
  // videoIndex est le numéro d'épisode affiché (commence à 1).
  const previous = playlist.videos[videoIndex - 2];
  const next = playlist.videos[videoIndex];

  // URL YouTube de la vidéo — ouverture externe via le bouton "Voir sur
  // YouTube" pour les users qui préfèrent l'app YT native (mobile / app TV).
  const youtubeUrl = `https://www.youtube.com/watch?v=${currentVideo.youtube_id}`;

  return (
    <div className="page-shell wrap-anywhere pb-10">
      <Link
        to={`/games/${playlist.game.slug ?? ""}`}
        className="my-1 inline-flex min-h-11 items-center gap-1 font-medium text-sm text-text-muted hover:text-accent"
      >
        <ChevronLeft size={17} aria-hidden />
        <span>Retour à la fiche</span>
      </Link>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(21rem,30%)]">
        <div className="min-w-0">
          <VideoEmbed
            youtubeId={currentVideo.youtube_id}
            beaconVideoId={currentVideo.id}
            {...playerProps}
          />

          {/* Transparence RGPD : la lecture charge du contenu hébergé par
           *  YouTube (Google). Mode nocookie côté embed (cf. VideoEmbed). */}
          <p className="mt-2 text-xs text-text-dim leading-relaxed">
            La vidéo est hébergée par YouTube (Google) et chargée à la lecture.{" "}
            <Link to={`${LEGAL_PATHS.privacy}#youtube`} className="underline hover:text-accent">
              En savoir plus
            </Link>
            .
          </p>

          <div className="mt-5">
            <h1 className="h-display-lg">{currentVideo.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta">
              <Link
                to={`/games/${playlist.game.slug ?? ""}`}
                className="font-medium text-accent hover:underline"
              >
                {playlist.game.name}
              </Link>
              <span>
                Épisode {videoIndex} sur {playlist.videos.length}
              </span>
              <span>{formatDuration(currentVideo.duration_seconds)}</span>
            </div>

            {currentVideo.subtitle ? (
              <p className="mt-3 max-w-prose text-[15px] text-text-muted leading-relaxed">
                {currentVideo.subtitle}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleAutoplay}
                aria-pressed={autoplayNext}
                aria-label={
                  autoplayNext
                    ? "Lecture auto activée — désactiver l'enchaînement des épisodes"
                    : "Lecture auto désactivée — activer l'enchaînement des épisodes"
                }
                className={cn(
                  "action-secondary border px-4",
                  autoplayNext
                    ? "border-accent-ring bg-accent-muted text-accent"
                    : "border-bg-divider",
                )}
              >
                <ListVideo size={18} aria-hidden />
                <span>Lecture auto {autoplayNext ? "activée" : "désactivée"}</span>
              </button>
              <FavoriteButton entry={videoFavorite} variant="pill" />
              <ShareButton
                url={canonicalUrl(`/playlists/${playlist.id}/videos/${currentVideo.youtube_id}`)}
                title={`${currentVideo.title} — ${playlist.game.name}`}
                text={`${playlist.creator.name} · ${playlist.game.name}`}
              />
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="action-secondary px-4"
              >
                <Youtube size={15} strokeWidth={2} aria-hidden="true" />
                <span>Sur YouTube</span>
              </a>
              <ReportTrigger
                className="min-h-11 px-2"
                target={{ kind: "video", id: currentVideo.id, label: currentVideo.title }}
              />
            </div>
          </div>
        </div>

        <aside
          aria-label="Épisodes de la playlist"
          className="flex min-w-0 flex-col gap-3 lg:max-h-[calc(100dvh-9rem)]"
        >
          <Link
            to={`/creators/${playlist.creator.slug ?? ""}`}
            className="group flex items-center gap-3 rounded-button"
          >
            <CreatorAvatar
              name={playlist.creator.name}
              avatarUrl={playlist.creator.avatar_url}
              size={48}
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-semibold">{playlist.game.name}</p>
              <p className="truncate text-sm text-text-muted group-hover:text-accent">
                par {playlist.creator.name}
              </p>
            </div>
          </Link>
          <div className="flex items-center justify-between gap-2 border-t border-bg-divider pt-3">
            <div>
              <h2 className="font-semibold">Épisodes</h2>
              <p className="text-sm text-text-dim tabular-nums">
                {playlist.videos.length} ép. · {formatDurationLong(totalDurationSeconds)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="action-icon"
                disabled={!previous}
                onClick={() => previous && onSelect(previous)}
                aria-label="Épisode précédent"
              >
                <SkipBack size={18} aria-hidden />
              </button>
              <button
                type="button"
                className="action-icon"
                disabled={!next}
                onClick={() => next && onSelect(next)}
                aria-label="Épisode suivant"
              >
                <SkipForward size={18} aria-hidden />
              </button>
            </div>
          </div>
          <div className="min-h-0 overflow-y-auto">
            <VideoStackedList
              videos={playlist.videos}
              currentVideoId={currentVideo.youtube_id}
              onSelect={onSelect}
              watchedIds={watchedIds}
              progressByYoutubeId={progressByYoutubeId}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
