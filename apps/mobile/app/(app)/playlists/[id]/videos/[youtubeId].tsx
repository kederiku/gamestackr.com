import type { components } from "@gamestackr/api-types";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import { ChevronLeft, PackageX } from "lucide-react-native";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePlaylist } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { VideoEmbed } from "@/components/VideoEmbed";
import { VideoStackedList } from "@/components/VideoStackedList";
import { PLAYER_RATIO } from "@/lib/dimensions";
import { formatDurationLong } from "@/lib/duration";
import { useColors } from "@/lib/useThemeSync";

type Video = components["schemas"]["Video"];

const SIDE_PADDING = 16;

export default function VideoPlayerScreen() {
  const { id, youtubeId } = useLocalSearchParams<{ id: string; youtubeId: string }>();
  const router = useRouter();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const playlistId = Number.parseInt(id ?? "", 10) || undefined;
  const { data: playlist, isLoading, isError } = usePlaylist(playlistId);

  // Verrouille l'orientation en landscape pendant que cette page est montée
  useEffect(() => {
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    return () => {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, []);

  const handleSwitch = (video: Video) => {
    router.replace({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: id ?? "", youtubeId: video.youtube_id },
    });
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color={colors.accentTo} />
      </View>
    );
  }

  if (isError || !playlist) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <EmptyState icon={PackageX} title="Playlist introuvable" />
      </View>
    );
  }

  const currentVideo = playlist.videos.find((v) => v.youtube_id === youtubeId);
  if (!currentVideo) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <EmptyState icon={PackageX} title="Vidéo introuvable dans cette playlist" />
      </View>
    );
  }

  // Dimensions du player (en landscape) : limité par la largeur dispo (60% écran)
  // ET par la hauteur écran. On respecte le ratio 16:9.
  const leftWidth = windowWidth * PLAYER_RATIO - SIDE_PADDING * 2;
  const playerWidth = Math.min(leftWidth, (windowHeight - SIDE_PADDING * 2) * (16 / 9));
  const playerHeight = playerWidth * (9 / 16);

  return (
    <View className="flex-1 flex-row bg-bg">
      {/* Bouton retour absolu en haut-gauche */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retour"
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/(app)/(tabs)");
          }
        }}
        style={{ top: insets.top + 16, left: insets.left + 16 }}
        className="absolute z-20 size-10 items-center justify-center rounded-full bg-black/60 active:opacity-70"
      >
        <ChevronLeft size={22} color="white" strokeWidth={2.5} />
      </Pressable>

      {/* Player à gauche, dimensions calculées */}
      <View
        style={{ width: windowWidth * PLAYER_RATIO }}
        className="items-center justify-center bg-black"
      >
        <VideoEmbed youtubeId={currentVideo.youtube_id} width={playerWidth} height={playerHeight} />
      </View>

      {/* Liste à droite (~40%) */}
      <View className="flex-1 border-bg-divider border-l">
        <View className="border-bg-divider border-b px-4 py-3">
          <View className="flex-row items-center gap-2">
            <CreatorAvatar
              name={playlist.creator.name}
              avatarUrl={playlist.creator.avatar_url}
              size={28}
            />
            <Text className="text-text-muted text-xs">{playlist.creator.name}</Text>
          </View>
          <Text className="mt-1 font-bold text-base text-text" numberOfLines={1}>
            {playlist.game.name}
          </Text>
          <Text className="mt-0.5 text-text-dim text-xs">
            {playlist.videos.length} vidéo{playlist.videos.length > 1 ? "s" : ""} ·{" "}
            {formatDurationLong(playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0))}
          </Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: 12 }}>
          <VideoStackedList
            videos={playlist.videos}
            currentVideoId={currentVideo.youtube_id}
            onSelect={handleSwitch}
          />
        </ScrollView>
      </View>
    </View>
  );
}
