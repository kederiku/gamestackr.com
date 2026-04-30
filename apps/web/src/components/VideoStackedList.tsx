import type { components } from "@gamestackr/api-types";
import { VideoRow } from "./VideoRow";

type Video = components["schemas"]["Video"];

interface VideoStackedListProps {
  videos: Video[];
  currentVideoId?: string;
  onSelect: (video: Video) => void;
}

export function VideoStackedList({ videos, currentVideoId, onSelect }: VideoStackedListProps) {
  return (
    <ul className="divide-y divide-bg-divider overflow-hidden rounded-2xl bg-bg-elevated">
      {videos.map((video) => (
        <li key={video.id}>
          <VideoRow
            video={video}
            highlighted={video.youtube_id === currentVideoId}
            onClick={() => onSelect(video)}
          />
        </li>
      ))}
    </ul>
  );
}
