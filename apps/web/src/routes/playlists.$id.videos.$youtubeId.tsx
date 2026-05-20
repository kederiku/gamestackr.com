import type { components } from "@gamestackr/api-types";
import { ChevronLeft, PackageX } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { usePlaylist } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StructuredData } from "@/components/StructuredData";
import { VideoEmbed } from "@/components/VideoEmbed";
import { VideoStackedList } from "@/components/VideoStackedList";
import { formatDurationLong } from "@/lib/duration";
import { buildVideoObjectSchema } from "@/lib/schemas";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

type Video = components["schemas"]["Video"];

/**
 * Page lecteur vidéo — embed YouTube + playlist sidebar.
 *
 * WHY : expérience "binge" — lecture séquentielle d'une playlist avec
 *   header créateur/jeu et liste cliquable des autres vidéos. URL deep-
 *   linkable (`/playlists/:id/videos/:youtubeId`). Switch de vidéo utilise
 *   `navigate(..., { replace: true })` — pas de pollution de l'historique.
 * STRUCTURE :
 *   - StructuredData : VideoObject JSON-LD (rich snippet vidéo)
 *   - Bouton retour
 *   - Layout 2 cols : VideoEmbed (70%) + VideoStackedList sidebar (30%)
 *   - Header sidebar : avatar créateur + jeu + total vidéos/durée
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

  return (
    <div className="mx-auto max-w-7xl p-4">
      <StructuredData data={buildVideoObjectSchema(currentVideo, playlist, canonicalUrl)} />
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 flex items-center gap-1 text-sm text-text-muted transition-colors hover:text-text"
      >
        <ChevronLeft size={16} strokeWidth={2} />
        Retour
      </button>

      <div className="flex flex-col gap-4 lg:flex-row">
        {/* Player gauche / haut */}
        <div className="lg:w-[70%]">
          <VideoEmbed youtubeId={currentVideo.youtube_id} />
          <div className="mt-4">
            <h1 className="font-bold text-2xl text-text">{currentVideo.title}</h1>
            {currentVideo.subtitle ? (
              <p className="mt-1 text-text-muted">{currentVideo.subtitle}</p>
            ) : null}
          </div>
        </div>

        {/* Liste droite / dessous */}
        <aside className="lg:max-h-[calc(100vh-7rem)] lg:w-[30%] lg:overflow-y-auto">
          <header className="mb-3 flex items-center gap-3 rounded-xl bg-bg-elevated px-4 py-3">
            <CreatorAvatar
              name={playlist.creator.name}
              avatarUrl={playlist.creator.avatar_url}
              size={32}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-text-muted text-xs">{playlist.creator.name}</p>
              <h2 className="truncate font-bold text-text">{playlist.game.name}</h2>
              <p className="mt-0.5 text-text-dim text-xs">
                {playlist.videos.length} vidéo{playlist.videos.length > 1 ? "s" : ""} ·{" "}
                {formatDurationLong(
                  playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0),
                )}
              </p>
            </div>
          </header>
          <VideoStackedList
            videos={playlist.videos}
            currentVideoId={currentVideo.youtube_id}
            onSelect={handleSwitch}
          />
        </aside>
      </div>
    </div>
  );
}
