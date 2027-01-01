import type { FavoriteEntry } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl, LEGAL_PATHS } from "@gamestackr/constants";
import { formatDuration, formatDurationLong } from "@gamestackr/utils";
import { ChevronLeft, ListVideo, PackageX, Youtube } from "lucide-react";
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
  onSelect: (video: components["schemas"]["Video"]) => void;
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

  // Snapshot favori (bouton « Ajouter à ma file ») — sauve LA VIDÉO COURANTE
  // (l'épisode regardé), pas la playlist. Forme FavoriteVideo pour rendre la
  // card de la page favoris sans re-fetch (path local anonyme).
  const videoFavorite: FavoriteEntry = {
    type: "video",
    targetId: currentVideo.id,
    addedAt: "",
    serverId: null,
    game: null,
    video: {
      id: currentVideo.id,
      youtube_id: currentVideo.youtube_id,
      // Nom de la vidéo = titre YouTube (subtitle) ; fallback title « Épisode N ».
      name: currentVideo.subtitle || currentVideo.title,
      thumbnail_url: currentVideo.thumbnail_url ?? "",
      playlist_id: playlist.id,
      game_name: playlist.game.name,
      game_slug: playlist.game.slug ?? "",
    },
  };

  // URL YouTube de la vidéo — ouverture externe via le bouton "Voir sur
  // YouTube" pour les users qui préfèrent l'app YT native (mobile / app TV).
  const youtubeUrl = `https://www.youtube.com/watch?v=${currentVideo.youtube_id}`;

  return (
    <div className="mx-auto max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Bouton "Retour à la fiche" — cible la fiche jeu de la playlist
       *  (vs `navigate(-1)` qui dépend de l'historique navigateur, peu
       *  fiable au refresh / deep-link). Pattern cohérent avec le design. */}
      <Link
        to={`/games/${playlist.game.slug ?? ""}`}
        className="mb-5 inline-flex h-9 items-center gap-1 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
      >
        <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
        <span>Retour à la fiche</span>
      </Link>

      {/* Layout 2 cols desktop : main 1fr + sidebar 360px. Sur mobile,
       *  player en premier puis sidebar en dessous. */}
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
        <div className="min-w-0 flex-1">
          <VideoEmbed
            youtubeId={currentVideo.youtube_id}
            beaconVideoId={currentVideo.id}
            {...playerProps}
          />

          {/* Transparence RGPD : la lecture charge du contenu hébergé par
           *  YouTube (Google). Mode nocookie côté embed (cf. VideoEmbed). */}
          <p className="mt-2 text-[11px] text-text-faint">
            La vidéo est hébergée par YouTube (Google) et chargée à la lecture.{" "}
            <Link
              to={`${LEGAL_PATHS.privacy}#youtube`}
              className="underline-offset-2 transition-colors hover:text-text-dim hover:underline"
            >
              En savoir plus
            </Link>
            .
          </p>

          {/* Info bloc sous le player — refonte design : eyebrow épisode/
           *  durée/jeu en ligne, titre display, description, actions row. */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium font-mono text-[11px] uppercase tracking-[0.12em]">
              <span className="text-accent-to">
                Épisode {videoIndex} sur {playlist.videos.length}
              </span>
              <span aria-hidden="true" className="text-text-faint">
                ·
              </span>
              <span className="text-text-dim tabular-nums normal-case tracking-[0.04em]">
                {formatDuration(currentVideo.duration_seconds)}
              </span>
              <span aria-hidden="true" className="text-text-faint">
                ·
              </span>
              <Link
                to={`/games/${playlist.game.slug ?? ""}`}
                className="text-accent-to normal-case tracking-[0.04em] underline-offset-4 transition-opacity hover:opacity-80 hover:underline"
              >
                {playlist.game.name}
              </Link>
            </div>

            <h1 className="mt-3 font-display font-semibold text-[clamp(1.5rem,2.5vw,2rem)] text-text leading-[1.15] -tracking-[0.025em]">
              {currentVideo.title}
            </h1>

            {currentVideo.subtitle ? (
              <p className="mt-3 max-w-prose text-[15px] text-text-muted leading-relaxed">
                {currentVideo.subtitle}
              </p>
            ) : null}

            {/* Actions row : Lecture auto / Sauvegarder / Partager / YouTube /
             *  Signalement. Signalement intégré à la rangée d'actions pour
             *  visibilité immédiate sans scroll (objectif produit). Style
             *  discret conservé (action secondaire) mais positionnement
             *  proéminent. Id NUMÉRIQUE de la Video en base (pas youtube_id). */}
            <div className="mt-5 flex flex-wrap gap-2">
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
                  "inline-flex h-9 items-center gap-1.5 rounded-pill border px-3.5 font-medium text-[13px] transition-[border-color,background-color,color]",
                  autoplayNext
                    ? "border-accent-to/40 bg-accent-to/10 text-text hover:border-accent-to/60"
                    : "border-white/[0.06] bg-white/[0.03] text-text-muted hover:border-white/10 hover:bg-white/[0.06] hover:text-text",
                )}
              >
                <ListVideo size={14} strokeWidth={2} aria-hidden="true" />
                <span>Lecture auto{autoplayNext ? " : activée" : " : désactivée"}</span>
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
                className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3.5 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
              >
                <Youtube size={15} strokeWidth={2} aria-hidden="true" />
                <span>Sur YouTube</span>
              </a>
              <ReportTrigger
                target={{ kind: "video", id: currentVideo.id, label: currentVideo.title }}
              />
            </div>
          </div>
        </div>

        {/* Sidebar : header card creator+jeu + VideoStackedList scrollable.
         *  `lg:max-h-[calc(100vh-7rem)]` cape la hauteur sur desktop pour
         *  que la liste de vidéos scroll dans la sidebar plutôt que dans
         *  la page entière (UX YouTube/Netflix). */}
        <aside className="flex shrink-0 flex-col gap-3 lg:max-h-[calc(100vh-7rem)] lg:w-[360px]">
          <Link
            to={`/creators/${playlist.creator.slug ?? ""}`}
            className="group/header flex items-center gap-3 rounded-card border border-white/[0.05] bg-bg-card/70 px-4 py-3.5 transition-[border-color,background-color] hover:border-white/10 hover:bg-bg-card"
          >
            <CreatorAvatar
              name={playlist.creator.name}
              avatarUrl={playlist.creator.avatar_url}
              size={40}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display font-semibold text-[14px] text-text -tracking-[0.01em]">
                {playlist.game.name}
              </p>
              <p className="truncate font-mono text-[11.5px] text-text-dim tracking-[0.02em]">
                par{" "}
                <span className="text-text-muted transition-colors group-hover/header:text-text">
                  {playlist.creator.name}
                </span>{" "}
                · {playlist.videos.length} ép.{" "}
                <span aria-hidden="true" className="text-text-faint">
                  ·
                </span>{" "}
                {formatDurationLong(totalDurationSeconds)}
              </p>
            </div>
            <Youtube
              size={18}
              strokeWidth={2}
              aria-hidden="true"
              className="shrink-0 text-text-dim transition-colors group-hover/header:text-text-muted"
            />
          </Link>

          <div className="min-h-0 flex-1 overflow-y-auto">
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
