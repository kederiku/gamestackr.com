import { type ContinueWatchingEntry, formatEpisodeLabel } from "@gamestackr/api-client";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import { useColors } from "@/lib/useThemeSync";
import { useContinueWatching } from "@/watch/useContinueWatching";

/**
 * Row « Continuer à regarder » — REMOTE-only (user connecté). Carrousel
 * horizontal des reprises de lecture (dédoublonnées par playlist). Rendu null si
 * vide (anonyme ou rien en cours) → n'occupe pas d'espace sur la home.
 */
export function HomeContinueRow() {
  const router = useRouter();
  const { items } = useContinueWatching();
  if (items.length === 0) return null;

  return (
    <View className="mb-6">
      <Text className="mb-3 px-4 font-bold text-text text-xl">Continuer à regarder</Text>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(it) => `${it.playlistId}-${it.youtubeId}`}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        renderItem={({ item }) => (
          <ContinueCard
            entry={item}
            onPress={() =>
              router.push({
                pathname: "/playlists/[id]/videos/[youtubeId]",
                params: { id: String(item.playlistId), youtubeId: item.youtubeId },
              })
            }
          />
        )}
      />
    </View>
  );
}

function ContinueCard({ entry, onPress }: { entry: ContinueWatchingEntry; onPress: () => void }) {
  const colors = useColors();
  const pct =
    entry.videoDurationSeconds > 0
      ? Math.min(100, (entry.progressSeconds / entry.videoDurationSeconds) * 100)
      : 0;

  return (
    <Pressable onPress={onPress} className="w-64 active:opacity-80">
      <View className="aspect-video overflow-hidden rounded-xl bg-bg-elevated">
        <Image
          source={{ uri: entry.videoThumbnail }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
        />
        <View className="absolute right-0 bottom-0 left-0 h-1 bg-black/40">
          <View style={{ width: `${pct}%`, backgroundColor: colors.accentTo }} className="h-1" />
        </View>
      </View>
      <Text className="mt-2 font-semibold text-sm text-text" numberOfLines={1}>
        {entry.gameName}
      </Text>
      {/* Label « EP 04 » zéro-paddé — unifié avec le web via `formatEpisodeLabel`. */}
      <Text className="text-text-muted text-xs" numberOfLines={1}>
        {formatEpisodeLabel(entry.epNum)} · {entry.creatorName}
      </Text>
    </Pressable>
  );
}
