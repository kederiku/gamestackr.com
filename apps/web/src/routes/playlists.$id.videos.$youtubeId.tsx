import type { components } from "@gamestackr/api-types";
import { Bookmark, ChevronLeft, PackageX, Share2, Youtube } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { usePlaylist } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { VideoEmbed } from "@/components/VideoEmbed";
import { VideoStackedList } from "@/components/VideoStackedList";
import { formatDuration, formatDurationLong } from "@/lib/duration";
import { buildVideoObjectSchema } from "@/lib/schemas";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

type Video = components["schemas"]["Video"];

/**
 * Page lecteur vidéo — embed YouTube + playlist sidebar (refonte design).
 *
 * WHY : expérience "binge" — lecture séquentielle d'une playlist avec
 *   header créateur/jeu et liste cliquable des autres vidéos. URL deep-
 *   linkable (`/playlists/:id/videos/:youtubeId`). Switch de vidéo utilise
 *   `navigate(..., { replace: true })` — pas de pollution de l'historique.
 * STRUCTURE :
 *   - StructuredData : VideoObject JSON-LD (rich snippet vidéo)
 *   - Bouton retour "Retour à la fiche" (cible la fiche jeu de la playlist)
 *   - Layout 2 cols desktop : main (player + info bloc) + aside sidebar
 *     - Main : VideoEmbed + eyebrow méta + h1 titre + description + actions
 *     - Aside : header card creator/jeu + VideoStackedList (queue)
 *   - Container wide 1680px aligné avec le reste du site
 * DEPS : `usePlaylist(id)` (TanStack Query) + `useNavigate`.
 */
export default function VideoPlayerRoute() {
  const { id, youtubeId } = useParams<{ id: string; youtubeId: string }>();
  const navigate = useNavigate();
  const playlistId = Number.parseInt(id ?? "", 10) || undefined;
  const { data: playlist, isLoading, isError } = usePlaylist(playlistId);

  const currentVideoMeta = playlist?.videos.find((v) => v.youtube_id === youtubeId);
  useDocumentMeta({
    title: currentVideoMeta?.title ?? playlist?.game.name,
    description: playlist ? `${playlist.creator.name} · ${playlist.game.name}` : undefined,
    ogImage: currentVideoMeta?.thumbnail_url,
    ogType: "video.other",
  });

  const handleSwitch = (video: Video) => {
    navigate(`/playlists/${id}/videos/${video.youtube_id}`, { replace: true });
  };

  if (isLoading) {
    return <LoadingSpinner size="lg" fullHeight />;
  }

  if (isError || !playlist) {
    return <EmptyState icon={PackageX} title="Playlist introuvable" fullHeight />;
  }

  const currentVideo = playlist.videos.find((v) => v.youtube_id === youtubeId);
  if (!currentVideo) {
    return <EmptyState icon={PackageX} title="Vidéo introuvable dans cette playlist" fullHeight />;
  }

  const canonicalUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/playlists/${playlist.id}/videos/${currentVideo.youtube_id}`
      : `/playlists/${playlist.id}/videos/${currentVideo.youtube_id}`;

  // Index 1-based de la vidéo courante dans la playlist — utilisé dans
  // l'eyebrow "Épisode X sur N". Plus parlant que le titre brut (qui peut
  // déjà contenir "EP 04 : ...") et donne l'info de progression dans la série.
  const videoIndex =
    playlist.videos.findIndex((v) => v.youtube_id === youtubeId) + 1;
  const totalDurationSeconds = playlist.videos.reduce(
    (sum, v) => sum + v.duration_seconds,
    0,
  );

  // URL YouTube de la vidéo — ouverture externe via le bouton "Voir sur
  // YouTube" pour les users qui préfèrent l'app YT native (mobile / app TV).
  const youtubeUrl = `https://www.youtube.com/watch?v=${currentVideo.youtube_id}`;

  return (
    <div className="mx-auto max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8">
      <StructuredData data={buildVideoObjectSchema(currentVideo, playlist, canonicalUrl)} />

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
          <VideoEmbed youtubeId={currentVideo.youtube_id} />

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

            {/* Actions row : Sauvegarder / Partager / Voir sur YouTube.
             *  Bookmark + Share : placeholders pour V2 (pas de store wishlist
             *  / pas d'API share). YouTube : vrai lien externe vers la vidéo. */}
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                aria-label="Ajouter à ma file (bientôt disponible)"
                title="Bientôt disponible"
                className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3.5 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
              >
                <Bookmark size={14} strokeWidth={2} aria-hidden="true" />
                <span>Ajouter à ma file</span>
              </button>
              <button
                type="button"
                aria-label="Partager (bientôt disponible)"
                title="Bientôt disponible"
                className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3.5 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
              >
                <Share2 size={14} strokeWidth={2} aria-hidden="true" />
                <span>Partager</span>
              </button>
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/[0.06] bg-white/[0.03] px-3.5 font-medium text-[13px] text-text-muted transition-[border-color,background-color,color] hover:border-white/10 hover:bg-white/[0.06] hover:text-text"
              >
                <Youtube size={15} strokeWidth={2} aria-hidden="true" />
                <span>Sur YouTube</span>
              </a>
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
              onSelect={handleSwitch}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
