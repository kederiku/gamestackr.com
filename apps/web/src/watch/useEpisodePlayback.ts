import {
  type Playlist,
  resumeStartSeconds,
  useEpisodeSession,
  type Video,
} from "@gamestackr/api-client";
import { useRef } from "react";
import { API_URL } from "@/api/client";
import { notify } from "@/lib/toast";
import { useAutoplayNext } from "@/watch/useAutoplayNext";
import { useContinueWatching } from "@/watch/useContinueWatching";
import { useWatchedVideos } from "@/watch/useWatchedVideos";

export function useEpisodePlayback(
  playlist: Playlist | undefined,
  youtubeId: string | undefined,
  onSelect: (video: Video) => void,
) {
  const { source, history } = useContinueWatching();
  const warned = useRef(false);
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
      beaconUrl: source === "account" ? `${API_URL}/v1/me/watch-sessions/` : undefined,
      onProgress: (seconds: number) => {
        // Tant que la source est inconnue, ne pas créer une session locale
        // qui sera ensuite migrée. Un seul avertissement par interruption.
        if (source === "loading") return;
        if (source === "unavailable") {
          if (!warned.current)
            notify.error("Session indisponible. Ta progression n’est pas enregistrée.");
          warned.current = true;
          return;
        }
        warned.current = false;
        recordProgress(seconds);
      },
      onEnded,
    },
  };
}
