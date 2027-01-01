import { useLocalSearchParams, useRouter } from "expo-router";
import { VideoPlayerScreen } from "@/watch/VideoPlayerScreen";

export default function VideoPlayerRoute() {
  const { id, youtubeId } = useLocalSearchParams<{ id: string; youtubeId: string }>();
  const router = useRouter();

  return (
    <VideoPlayerScreen
      playlistId={Number.parseInt(id ?? "", 10) || undefined}
      youtubeId={youtubeId ?? ""}
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/(app)/(tabs)");
      }}
      onSelect={(video) =>
        router.replace({
          pathname: "/playlists/[id]/videos/[youtubeId]",
          params: { id: id ?? "", youtubeId: video.youtube_id },
        })
      }
      onOpenGame={(slug) => router.push(`/games/${slug}`)}
      onOpenCreator={(slug) => router.push(`/creators/${slug}`)}
    />
  );
}
