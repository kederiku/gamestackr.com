import { resumeStartSeconds } from "@gamestackr/api-client";
import { useWatchedVideos } from "./useWatchedVideos";

/** Le lecteur et les indicateurs de la liste partagent le même abonnement. */
export function useResumePosition(playlistId: number | undefined, youtubeId: string) {
  const { completed, progressByYoutubeId } = useWatchedVideos(playlistId);
  return {
    watchedIds: completed,
    progressByYoutubeId,
    startSeconds: resumeStartSeconds(
      progressByYoutubeId.get(youtubeId) ?? 0,
      completed.has(youtubeId),
    ),
  };
}
