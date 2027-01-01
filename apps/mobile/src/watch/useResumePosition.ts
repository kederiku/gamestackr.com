import { resumeStartSeconds } from "@gamestackr/api-client";
import { useCallback } from "react";
import { useWatchedVideos } from "./useWatchedVideos";

export function useResumePosition(playlistId: number | undefined): (youtubeId: string) => number {
  const { completed, progressByYoutubeId } = useWatchedVideos(playlistId);
  return useCallback(
    (id: string) => resumeStartSeconds(progressByYoutubeId.get(id) ?? 0, completed.has(id)),
    [completed, progressByYoutubeId],
  );
}
