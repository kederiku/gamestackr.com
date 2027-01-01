import type { components } from "@gamestackr/api-types";
import { useEffect, useRef } from "react";
import type { YoutubeIframeRef } from "react-native-youtube-iframe";
import { useDisplayPrefsStore } from "@/prefs/store";
import { useContinueWatching } from "./useContinueWatching";
import { useResumePosition } from "./useResumePosition";
import { useVideoTracking } from "./useVideoTracking";

type Playlist = components["schemas"]["Playlist"];
type Video = components["schemas"]["Video"];

export function useEpisodePlayback(
  playlist: Playlist | undefined,
  playlistId: number | undefined,
  youtubeId: string,
  onSelect: (video: Video) => void,
) {
  const index = playlist?.videos.findIndex((video) => video.youtube_id === youtubeId) ?? -1;
  const currentVideo = playlist?.videos[index];
  const playerRef = useRef<YoutubeIframeRef | null>(null);
  const { startSeconds, watchedIds, progressByYoutubeId } = useResumePosition(
    playlistId,
    youtubeId,
  );
  const { add, updateProgress } = useContinueWatching();
  const autoplayNext = useDisplayPrefsStore((s) => s.autoplayNext);
  const setAutoplayNext = useDisplayPrefsStore((s) => s.setAutoplayNext);

  // La première position reçue après le seuil de lecture ouvre la session.
  const hasTrackedRef = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: réinitialiser uniquement au changement d'épisode.
  useEffect(() => {
    hasTrackedRef.current = false;
  }, [youtubeId]);

  function onProgress(currentSeconds: number, videoId: string) {
    if (!playlist) return;
    // Le dernier envoi de l'épisode quitté peut aboutir après le changement.
    // Son identifiant détermine à la fois la cible et le numéro d'épisode.
    const isCurrent = videoId === youtubeId;
    const targetIndex = isCurrent
      ? index
      : playlist.videos.findIndex((v) => v.youtube_id === videoId);
    const target = playlist.videos[targetIndex];
    if (!target) return;
    if (isCurrent && hasTrackedRef.current) {
      updateProgress(target.id, target.youtube_id, currentSeconds);
      return;
    }
    add({
      videoId: target.id,
      youtubeId: target.youtube_id,
      playlistId: playlist.id,
      videoTitle: target.title,
      videoThumbnail: target.thumbnail_url ?? "",
      videoDurationSeconds: target.duration_seconds,
      epNum: targetIndex + 1,
      totalEpisodes: playlist.videos.length,
      gameSlug: playlist.game.slug ?? "",
      gameName: playlist.game.name,
      creatorName: playlist.creator.name,
      creatorSlug: playlist.creator.slug ?? "",
      creatorAvatarUrl: playlist.creator.avatar_url ?? null,
      progressSeconds: currentSeconds,
    });
    // Le flag « session ouverte » n'appartient qu'à la vidéo courante — un
    // flush tardif de l'épisode précédent ne doit pas le consommer.
    if (isCurrent) hasTrackedRef.current = true;
  }

  function onEnded() {
    if (!autoplayNext || !currentVideo) return;
    const next = playlist?.videos[index + 1];
    if (next) onSelect(next);
  }

  const { onChangeState, onReady } = useVideoTracking({
    playerRef,
    youtubeId,
    startSeconds: currentVideo ? startSeconds : 0,
    onProgress,
    onEnded,
  });

  return {
    currentVideo,
    videoIndex: index + 1,
    watchedIds,
    progressByYoutubeId,
    autoplayNext,
    toggleAutoplay: () => setAutoplayNext(!autoplayNext),
    playerProps: { playerRef, onChangeState, onReady },
  };
}
