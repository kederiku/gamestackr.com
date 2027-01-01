import { type Playlist, useEpisodeSession, type Video } from "@gamestackr/api-client";
import { useRef } from "react";
import type { YoutubeIframeRef } from "react-native-youtube-iframe";
import { useDisplayPrefsStore } from "@/prefs/store";
import { useContinueWatching } from "./useContinueWatching";
import { useResumePosition } from "./useResumePosition";
import { useVideoTracking } from "./useVideoTracking";

export function useEpisodePlayback(
  playlist: Playlist | undefined,
  playlistId: number | undefined,
  youtubeId: string,
  onSelect: (video: Video) => void,
) {
  const playerRef = useRef<YoutubeIframeRef | null>(null);
  const { startSeconds, watchedIds, progressByYoutubeId } = useResumePosition(
    playlistId,
    youtubeId,
  );
  const history = useContinueWatching();
  const { currentVideo, videoIndex, nextVideo, recordProgress } = useEpisodeSession(
    playlist,
    youtubeId,
    history,
  );
  const autoplayNext = useDisplayPrefsStore((s) => s.autoplayNext);
  const setAutoplayNext = useDisplayPrefsStore((s) => s.setAutoplayNext);

  function onEnded() {
    if (autoplayNext && nextVideo) onSelect(nextVideo);
  }

  const { onChangeState, onReady } = useVideoTracking({
    playerRef,
    youtubeId,
    startSeconds: currentVideo ? startSeconds : 0,
    onProgress: recordProgress,
    onEnded,
  });

  return {
    currentVideo,
    videoIndex,
    watchedIds,
    progressByYoutubeId,
    autoplayNext,
    toggleAutoplay: () => setAutoplayNext(!autoplayNext),
    playerProps: { playerRef, onChangeState, onReady },
  };
}
