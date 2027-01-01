import { resumeStartSeconds } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useEffect, useRef } from "react";
import { API_URL } from "@/api/client";
import { api } from "@/api/queries";
import { useAutoplayNext } from "@/watch/useAutoplayNext";
import { useContinueWatching } from "@/watch/useContinueWatching";
import { useWatchedVideos } from "@/watch/useWatchedVideos";

type Playlist = components["schemas"]["Playlist"];
type Video = components["schemas"]["Video"];

export function useEpisodePlayback(
  playlist: Playlist | undefined,
  youtubeId: string | undefined,
  onSelect: (video: Video) => void,
) {
  const index = playlist?.videos.findIndex((video) => video.youtube_id === youtubeId) ?? -1;
  const currentVideo = playlist?.videos[index];
  const connected = !!api.useMe().data;
  const { add, updateProgress } = useContinueWatching();
  const { completed, progressByYoutubeId } = useWatchedVideos(playlist?.id);
  const { enabled: autoplayNext, toggle: toggleAutoplay } = useAutoplayNext();

  // VideoEmbed applique le seuil de lecture. Seul le premier envoi de
  // chaque épisode doit créer l'entrée complète de l'historique local.
  const hasTrackedRef = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: réinitialiser uniquement au changement d'épisode.
  useEffect(() => {
    hasTrackedRef.current = false;
  }, [youtubeId]);

  function onProgress(currentSeconds: number) {
    if (!playlist || !currentVideo) return;
    if (hasTrackedRef.current) {
      updateProgress(currentVideo.id, currentVideo.youtube_id, currentSeconds);
      return;
    }
    add({
      videoId: currentVideo.id,
      youtubeId: currentVideo.youtube_id,
      playlistId: playlist.id,
      videoTitle: currentVideo.title,
      videoThumbnail: currentVideo.thumbnail_url ?? "",
      videoDurationSeconds: currentVideo.duration_seconds,
      epNum: index + 1,
      totalEpisodes: playlist.videos.length,
      gameSlug: playlist.game.slug ?? "",
      gameName: playlist.game.name,
      creatorName: playlist.creator.name,
      creatorSlug: playlist.creator.slug ?? "",
      creatorAvatarUrl: playlist.creator.avatar_url ?? null,
      progressSeconds: currentSeconds,
    });
    hasTrackedRef.current = true;
  }

  function onEnded() {
    if (!autoplayNext || !currentVideo) return;
    const next = playlist?.videos[index + 1];
    if (next) onSelect(next);
  }

  return {
    currentVideo,
    videoIndex: index + 1,
    watchedIds: completed,
    progressByYoutubeId,
    autoplayNext,
    toggleAutoplay,
    playerProps: {
      startSeconds: currentVideo
        ? resumeStartSeconds(
            progressByYoutubeId.get(currentVideo.youtube_id) ?? 0,
            completed.has(currentVideo.youtube_id),
          )
        : 0,
      // La persistance anonyme est synchrone. Seul le POST connecté risque
      // d'être interrompu à la fermeture de l'onglet.
      beaconUrl: connected ? `${API_URL}/v1/me/watch-sessions/` : undefined,
      onProgress,
      onEnded,
    },
  };
}
