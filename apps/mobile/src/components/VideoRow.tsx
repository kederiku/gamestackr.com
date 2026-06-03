import type { components } from "@gamestackr/api-types";
import { formatDuration } from "@gamestackr/utils";
import { Image } from "expo-image";
import { ChevronRight, Play } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { THUMB_HEIGHT, THUMB_WIDTH } from "@/lib/dimensions";
import { RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

type Video = components["schemas"]["Video"];

interface VideoRowProps {
  video: Video;
  highlighted?: boolean;
  onPress?: () => void;
}

export function VideoRow({ video, highlighted = false, onPress }: VideoRowProps) {
  const colors = useColors();
  const thumbUri =
    video.thumbnail_url || `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Lire la vidéo : ${video.title}`}
      accessibilityState={{ selected: highlighted }}
      onPress={onPress}
      className={`flex-row items-center gap-3 px-3 py-2.5 active:opacity-70 ${
        highlighted ? "border-l-2 border-accent-to bg-accent-muted/15" : ""
      }`}
    >
      <Image
        source={thumbUri}
        style={{ width: THUMB_WIDTH, height: THUMB_HEIGHT, borderRadius: RADIUS.button }}
        contentFit="cover"
        transition={150}
        cachePolicy="memory-disk"
      />
      <View className="flex-1">
        <Text className="font-semibold text-sm text-text" numberOfLines={1}>
          {video.title}
        </Text>
        {video.subtitle ? (
          <Text className="mt-0.5 text-text-muted text-xs" numberOfLines={1}>
            {video.subtitle}
          </Text>
        ) : null}
        <Text className="mt-0.5 text-text-dim text-xs">
          {formatDuration(video.duration_seconds)}
        </Text>
      </View>
      {highlighted ? (
        <Play size={16} color={colors.accentTo} fill={colors.accentTo} strokeWidth={0} />
      ) : (
        <ChevronRight size={16} color={colors.textMuted} strokeWidth={2} />
      )}
    </Pressable>
  );
}
