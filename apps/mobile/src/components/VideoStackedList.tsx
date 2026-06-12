import type { components } from "@gamestackr/api-types";
import { Fragment } from "react";
import { View } from "react-native";
import { VideoRow } from "./VideoRow";

type Video = components["schemas"]["Video"];

interface VideoStackedListProps {
  videos: Video[];
  currentVideoId?: string;
  onSelect: (video: Video) => void;
  /** Sets de `youtube_id` à marquer comme vus — fourni par le caller via
   *  `useWatchedVideos(playlistId).completed`. Undefined = pas d'indicateurs
   *  (même contrat que le web). */
  watchedIds?: Set<string>;
  /** Position de lecture (s) par `youtube_id` — barre de progression sur les
   *  vidéos en cours. Fourni par `useWatchedVideos(playlistId).progressByYoutubeId`. */
  progressByYoutubeId?: Map<string, number>;
}

export function VideoStackedList({
  videos,
  currentVideoId,
  onSelect,
  watchedIds,
  progressByYoutubeId,
}: VideoStackedListProps) {
  return (
    <View className="overflow-hidden rounded-2xl bg-bg-elevated">
      {videos.map((video, index) => {
        const progressSeconds = progressByYoutubeId?.get(video.youtube_id) ?? 0;
        const progressRatio =
          video.duration_seconds > 0 ? progressSeconds / video.duration_seconds : 0;
        return (
          <Fragment key={video.id}>
            {index > 0 ? <View className="ml-3 h-px bg-bg-divider" /> : null}
            <VideoRow
              video={video}
              highlighted={video.youtube_id === currentVideoId}
              onPress={() => onSelect(video)}
              isWatched={watchedIds?.has(video.youtube_id) ?? false}
              progressRatio={progressRatio}
            />
          </Fragment>
        );
      })}
    </View>
  );
}
