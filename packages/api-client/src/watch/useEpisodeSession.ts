import { useEffect, useRef } from "react";
import type { Playlist } from "../types";
import type { ContinueWatchingApi } from "./useContinueWatching";

/** Le lecteur applique le seuil de lecture avant de transmettre une position. */
export function useEpisodeSession(
  playlist: Playlist | undefined,
  youtubeId: string | undefined,
  { add, updateProgress }: Pick<ContinueWatchingApi, "add" | "updateProgress">,
) {
  const index = playlist?.videos.findIndex((video) => video.youtube_id === youtubeId) ?? -1;
  const currentVideo = playlist?.videos[index];
  const nextVideo = currentVideo ? playlist?.videos[index + 1] : undefined;
  const session = useRef({ youtubeId, started: false });
  useEffect(() => {
    session.current = { youtubeId, started: false };
  }, [youtubeId]);

  function recordProgress(progressSeconds: number, sourceId = youtubeId) {
    if (!playlist) return;
    // Sur mobile, la dernière position peut arriver après le changement d'épisode.
    const targetIndex =
      sourceId === youtubeId
        ? index
        : playlist.videos.findIndex((video) => video.youtube_id === sourceId);
    const target = playlist.videos[targetIndex];
    if (!target) return;

    const isCurrent = sourceId === session.current.youtubeId;
    if (isCurrent && session.current.started) {
      updateProgress(target.id, target.youtube_id, progressSeconds);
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
      progressSeconds,
    });
    if (isCurrent) session.current.started = true;
  }

  return { currentVideo, videoIndex: index + 1, nextVideo, recordProgress };
}
