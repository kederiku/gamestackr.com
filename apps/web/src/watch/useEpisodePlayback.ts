import {
  type Playlist,
  resumeStartSeconds,
  useEpisodeSession,
  type Video,
} from "@gamestackr/api-client";
import { API_URL } from "@/api/client";
import { api } from "@/api/queries";
import { useAutoplayNext } from "@/watch/useAutoplayNext";
import { useContinueWatching } from "@/watch/useContinueWatching";
import { useWatchedVideos } from "@/watch/useWatchedVideos";

export function useEpisodePlayback(
  playlist: Playlist | undefined,
  youtubeId: string | undefined,
  onSelect: (video: Video) => void,
) {
  const connected = !!api.useMe().data;
  const history = useContinueWatching();
  const { currentVideo, videoIndex, nextVideo, recordProgress } = useEpisodeSession(
    playlist,
    youtubeId,
    history,
  );
  const { completed, progressByYoutubeId } = useWatchedVideos(playlist?.id);
  const { enabled: autoplayNext, toggle: toggleAutoplay } = useAutoplayNext();

  function onEnded() {
    if (autoplayNext && nextVideo) onSelect(nextVideo);
  }

  return {
    currentVideo,
    videoIndex,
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
      // Le deuxième argument de VideoEmbed correspond à la durée.
      onProgress: (seconds: number) => recordProgress(seconds),
      onEnded,
    },
  };
}
