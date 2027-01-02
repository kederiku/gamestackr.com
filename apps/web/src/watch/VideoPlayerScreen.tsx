import { ApiError, type Video, videoFavoriteEntry } from "@gamestackr/api-client";
import { canonicalUrl, LEGAL_PATHS } from "@gamestackr/constants";
import { formatDuration, formatDurationLong } from "@gamestackr/utils";
import {
  ChevronLeft,
  PackageX,
  SkipBack,
  SkipForward,
  ToggleLeft,
  ToggleRight,
  Youtube,
} from "lucide-react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { FavoriteButton } from "@/components/FavoriteButton";
import { RetryNotice } from "@/components/LoadMore";
import { QueryError } from "@/components/QueryError";
import { ShareButton } from "@/components/ShareButton";
import { Skeleton } from "@/components/Skeleton";
import { VideoEmbed } from "@/components/VideoEmbed";
import { VideoStackedList } from "@/components/VideoStackedList";
import { ReportTrigger } from "@/feedback/ReportTrigger";
import { cn } from "@/lib/cn";
import { ICON_SIZE } from "@/lib/icons";
import { useEpisodePlayback } from "./useEpisodePlayback";

interface VideoPlayerScreenProps {
  playlistId: number | undefined;
  youtubeId: string | undefined;
  onSelect: (video: Video) => void;
}

const actionSpacing = "px-3 max-sm:grow max-sm:shrink max-sm:gap-1 max-sm:px-1.5";

export function VideoPlayerScreen({ playlistId, youtubeId, onSelect }: VideoPlayerScreenProps) {
  const {
    data: playlist,
    isLoading,
    error,
    refetch,
    isRefetchError,
    isFetching,
  } = api.usePlaylist(playlistId);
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
    return (
      <div role="status" aria-label="Chargement du lecteur" className="page-shell pb-10">
        <Skeleton className="my-2 h-11 w-40 rounded-button" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(21rem,30%)]">
          <div className="space-y-4">
            <Skeleton className="aspect-video w-full rounded-card" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-10 w-1/2" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-24 w-full rounded-card" />
            <Skeleton className="h-24 w-full rounded-card" />
          </div>
        </div>
      </div>
    );
  }

  if (!playlist) {
    if (playlistId && !(error instanceof ApiError && error.status === 404)) {
      return <QueryError title="Impossible de charger la playlist" onRetry={refetch} fullHeight />;
    }
    return (
      <EmptyState
        icon={PackageX}
        title="Playlist introuvable"
        description="Cette playlist n’existe pas ou a été retirée."
        action={
          <Link to="/browse" className="action-secondary">
            Explorer le catalogue
          </Link>
        }
        fullHeight
      />
    );
  }

  const gameUrl = playlist.game.slug ? `/games/${playlist.game.slug}` : "/browse";
  if (!currentVideo) {
    return (
      <EmptyState
        icon={PackageX}
        title={
          playlist.videos.length
            ? "Vidéo introuvable dans cette playlist"
            : "Aucune vidéo dans cette playlist"
        }
        description={playlist.name}
        action={
          <Link to={gameUrl} className="action-secondary">
            {playlist.game.slug ? "Retour à la fiche" : "Explorer le catalogue"}
          </Link>
        }
        fullHeight
      />
    );
  }

  const totalDurationSeconds = playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0);

  const videoFavorite = videoFavoriteEntry(playlist, currentVideo);
  // videoIndex est le numéro d'épisode affiché (commence à 1).
  const previous = playlist.videos[videoIndex - 2];
  const next = playlist.videos[videoIndex];
  const AutoplayIcon = autoplayNext ? ToggleRight : ToggleLeft;

  // URL YouTube de la vidéo — ouverture externe via le bouton "Voir sur
  // YouTube" pour les users qui préfèrent l'app YT native (mobile / app TV).
  const youtubeUrl = `https://www.youtube.com/watch?v=${currentVideo.youtube_id}`;

  return (
    <div className="page-shell wrap-anywhere pb-10">
      <nav aria-label="Lecture" className="my-2 flex items-center gap-2">
        <Link
          to={gameUrl}
          className="mr-auto inline-flex min-h-11 items-center gap-1 font-medium text-sm text-text-muted hover:text-accent"
        >
          <ChevronLeft size={ICON_SIZE.lg} aria-hidden />
          <span>{playlist.game.slug ? "Retour à la fiche" : "Explorer le catalogue"}</span>
        </Link>
        <button
          type="button"
          className="action-icon"
          disabled={!previous}
          onClick={() => previous && onSelect(previous)}
          aria-label="Épisode précédent"
          aria-description={previous?.title}
        >
          <SkipBack size={ICON_SIZE.lg} aria-hidden />
        </button>
        <button
          type="button"
          className="action-icon"
          disabled={!next}
          onClick={() => next && onSelect(next)}
          aria-label="Épisode suivant"
          aria-description={next?.title}
        >
          <SkipForward size={ICON_SIZE.lg} aria-hidden />
        </button>
      </nav>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(21rem,30%)]">
        <div className="relative min-w-0">
          <a
            href="#episode-en-cours"
            className="action-primary pointer-events-none absolute top-2 left-4 z-10 opacity-0 focus:pointer-events-auto focus:opacity-100"
          >
            Aller aux épisodes
          </a>
          <VideoEmbed
            youtubeId={currentVideo.youtube_id}
            videoTitle={currentVideo.title}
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
              <Link to={gameUrl} className="font-medium text-accent hover:underline">
                {playlist.game.name}
              </Link>
              <span>
                Épisode {videoIndex} sur {playlist.videos.length}
              </span>
              {currentVideo.duration_seconds > 0 && (
                <span>{formatDuration(currentVideo.duration_seconds)}</span>
              )}
            </div>

            {currentVideo.subtitle ? (
              <p className="mt-3 max-w-prose text-[15px] text-text-muted leading-relaxed">
                {currentVideo.subtitle}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              <div className="flex w-full gap-2 sm:w-auto">
                <button
                  type="button"
                  onClick={toggleAutoplay}
                  aria-pressed={autoplayNext}
                  aria-description="Lire automatiquement l’épisode suivant à la fin de la vidéo."
                  className={cn(
                    "action-secondary border",
                    actionSpacing,
                    autoplayNext
                      ? "border-accent-ring bg-accent-muted text-accent"
                      : "border-bg-divider",
                  )}
                >
                  <AutoplayIcon size={ICON_SIZE["2xl"]} aria-hidden />
                  <span>
                    Lecture auto
                    <span aria-hidden className="hidden sm:inline">
                      {autoplayNext ? " activée" : " désactivée"}
                    </span>
                  </span>
                </button>
                <FavoriteButton entry={videoFavorite} variant="pill" className={actionSpacing} />
              </div>
              <div className="flex w-full gap-2 sm:w-auto">
                <ShareButton
                  className={actionSpacing}
                  url={canonicalUrl(`/playlists/${playlist.id}/videos/${currentVideo.youtube_id}`)}
                  title={`${currentVideo.title} — ${playlist.game.name}`}
                  text={`${playlist.creator.name} · ${playlist.game.name}`}
                />
                <a
                  href={youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Sur YouTube — ${currentVideo.title} (nouvel onglet)`}
                  className={cn("action-secondary", actionSpacing)}
                >
                  <Youtube size={ICON_SIZE.md} aria-hidden />
                  <span>Sur YouTube</span>
                </a>
                <ReportTrigger
                  className="justify-center rounded-button px-2 max-sm:size-11 max-sm:shrink-0 max-sm:bg-bg-chip max-sm:[&>span]:sr-only max-sm:[&>svg]:size-4"
                  target={{ kind: "video", id: currentVideo.id, label: currentVideo.title }}
                />
              </div>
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
            <span aria-hidden>
              <CreatorAvatar
                name={playlist.creator.name}
                avatarUrl={playlist.creator.avatar_url}
                size={48}
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-semibold">{playlist.game.name}</p>
              <p className="truncate text-sm text-text-muted group-hover:text-accent">
                par {playlist.creator.name}
              </p>
            </div>
          </Link>
          <div className="flex items-center justify-between gap-2 border-t border-bg-divider pt-3">
            <h2 className="font-semibold">Épisodes</h2>
            <p className="text-sm text-text-dim tabular-nums">
              {playlist.videos.length} ép.
              {totalDurationSeconds > 0 && ` · ${formatDurationLong(totalDurationSeconds)}`}
            </p>
          </div>
          {isRefetchError && !isFetching && (
            <RetryNotice message="Impossible d’actualiser la playlist." onRetry={refetch} />
          )}
          <div className="min-h-0 overflow-y-auto">
            <VideoStackedList
              videos={playlist.videos}
              currentVideoId={currentVideo.youtube_id}
              playlistId={playlist.id}
              watchedIds={watchedIds}
              progressByYoutubeId={progressByYoutubeId}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
