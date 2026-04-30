import type { components } from "@gamestackr/api-types";
import { Fragment } from "react";
import { View } from "react-native";
import { VideoRow } from "./VideoRow";

type Video = components["schemas"]["Video"];

interface VideoStackedListProps {
  videos: Video[];
  currentVideoId?: string;
  onSelect: (video: Video) => void;
}

export function VideoStackedList({ videos, currentVideoId, onSelect }: VideoStackedListProps) {
  return (
    <View className="overflow-hidden rounded-2xl bg-bg-elevated">
      {videos.map((video, index) => (
        <Fragment key={video.id}>
          {index > 0 ? <View className="ml-3 h-px bg-bg-divider" /> : null}
          <VideoRow
            video={video}
            highlighted={video.youtube_id === currentVideoId}
            onPress={() => onSelect(video)}
          />
        </Fragment>
      ))}
    </View>
  );
}
