import { type ContinueWatchingEntry, formatEpisodeLabel } from "@gamestackr/api-client";
import { computeWatchProgress, formatDurationLong } from "@gamestackr/utils";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { MoreVertical } from "lucide-react-native";
import { Alert, FlatList, Pressable, Text, View } from "react-native";
import { tapLight, tapMedium } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { useContinueWatching } from "@/watch/useContinueWatching";
import { CreatorAvatar } from "./CreatorAvatar";
import { RowHeader } from "./home/RowHeader";
import { Skeleton } from "./Skeleton";

/** Largeur d'une card « Continue à regarder » (thumb 16:9). */
const CARD_W = 256;

/**
 * Row « Continue à regarder » — miroir de
 * `apps/web/src/components/home/ContinueWatching.tsx`, branchée sur le hook
 * unifié `useContinueWatching` (AsyncStorage anonyme ↔ API connecté).
 *
 * Skeleton pendant le 1ᵉʳ fetch (cache vide) pour éviter le saut visuel
 * « section absente → section pleine » ; rendu null si vide (rien en cours).
 * Le menu ⋮ (Alert natif, même pattern que l'écran /history) expose
 * « Recommencer du début » (reset + navigation lecteur) et « Retirer de la
 * liste ».
 */
export function HomeContinueRow() {
  const router = useRouter();
  const { items, isLoading, remove, reset } = useContinueWatching();

  if (isLoading && items.length === 0) return <ContinueSkeleton />;
  if (items.length === 0) return null;

  const openPlayer = (entry: ContinueWatchingEntry) =>
    router.push({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: String(entry.playlistId), youtubeId: entry.youtubeId },
    });

  return (
    <View className="mb-6">
      <RowHeader
        eyebrow="Reprends là où tu t'étais arrêté"
        title="Continue à regarder"
        count={items.length}
      />
      <FlatList
        horizontal
        data={items}
        keyExtractor={(it) => `${it.playlistId}-${it.youtubeId}`}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        renderItem={({ item }) => (
          <ContinueCard
            entry={item}
            onPress={() => {
              tapLight();
              openPlayer(item);
            }}
            onRemove={() => remove(item.youtubeId)}
            onResetAndPlay={() => {
              // « Recommencer du début » : reset la session PUIS ouvre le
              // lecteur — même enchaînement que le web (ContinueWatching).
              reset(item.youtubeId);
              openPlayer(item);
            }}
          />
        )}
      />
    </View>
  );
}

interface ContinueCardProps {
  entry: ContinueWatchingEntry;
  onPress: () => void;
  onRemove: () => void;
  onResetAndPlay: () => void;
}

/** Card « Continue à regarder » — thumb 16:9 + EP badge + temps restant +
 *  barre de progression + avatar creator + « NN% · Reprendre ». */
function ContinueCard({ entry, onPress, onRemove, onResetAndPlay }: ContinueCardProps) {
  const colors = useColors();
  // Clamp + restant + % — même calcul que le web et l'écran /history.
  const { remainingSeconds, percent } = computeWatchProgress(
    entry.progressSeconds,
    entry.videoDurationSeconds,
  );

  const openMenu = () => {
    tapMedium();
    // Alert natif plutôt qu'un dropdown custom — même pattern que /history.
    Alert.alert(entry.videoTitle, undefined, [
      { text: "Recommencer du début", onPress: onResetAndPlay },
      { text: "Retirer de la liste", style: "destructive", onPress: onRemove },
      { text: "Annuler", style: "cancel" },
    ]);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Reprendre ${entry.videoTitle}`}
      onPress={onPress}
      style={{ width: CARD_W }}
      className="active:opacity-80"
    >
      <View className="aspect-video overflow-hidden rounded-xl bg-bg-elevated">
        <Image
          source={{ uri: entry.videoThumbnail }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
        />
        {/* EP badge top-left — « EP 04 » zéro-paddé, unifié via formatEpisodeLabel. */}
        <View className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5">
          <Text className="font-mono font-semibold text-[10px] text-white tracking-wide">
            {formatEpisodeLabel(entry.epNum)}
          </Text>
        </View>
        {/* Temps restant bottom-right (au-dessus de la barre de progression). */}
        <View className="absolute right-1.5 bottom-2.5 rounded bg-black/70 px-1.5 py-0.5">
          <Text className="font-medium text-[10px] text-white">
            {formatDurationLong(remainingSeconds)} restantes
          </Text>
        </View>
        <View className="absolute right-0 bottom-0 left-0 h-1 bg-white/20">
          <View
            style={{ width: `${percent}%`, backgroundColor: colors.accentTo }}
            className="h-1"
          />
        </View>
      </View>

      {/* Menu ⋮ — toujours visible en touch (pas de hover mobile). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Actions pour ${entry.videoTitle}`}
        onPress={openMenu}
        hitSlop={8}
        className="absolute top-1.5 right-1.5 size-7 items-center justify-center rounded-full bg-black/70 active:opacity-60"
      >
        <MoreVertical size={14} color="white" strokeWidth={2.5} />
      </Pressable>

      <View className="mt-2">
        <View className="flex-row items-center gap-1.5">
          <CreatorAvatar name={entry.creatorName} avatarUrl={entry.creatorAvatarUrl} size={16} />
          <Text className="flex-1 text-text-dim text-xs" numberOfLines={1}>
            {entry.creatorName}
          </Text>
        </View>
        <Text className="mt-1 font-semibold text-sm text-text" numberOfLines={1}>
          {entry.gameName}
        </Text>
        <Text className="mt-0.5 font-mono text-xs" style={{ color: colors.accentTo }}>
          {percent}% · Reprendre
        </Text>
      </View>
    </Pressable>
  );
}

/** Placeholder pendant le 1ᵉʳ fetch de `/v1/me/watch-sessions/continue/`
 *  (connecté, cache vide) ou l'hydratation AsyncStorage (anonyme). Reproduit
 *  la silhouette de 2 cards pour éviter le saut visuel à la résolution. */
function ContinueSkeleton() {
  return (
    <View testID="continue-skeleton" className="mb-6">
      <View className="mb-3 px-4">
        <Skeleton style={{ height: 10, width: 176, borderRadius: 4, marginBottom: 6 }} />
        <Skeleton style={{ height: 20, width: 200, borderRadius: 4 }} />
      </View>
      <View className="flex-row gap-3 px-4">
        {[0, 1].map((i) => (
          <View key={i} style={{ width: CARD_W }}>
            <Skeleton className="aspect-video rounded-xl" />
            <Skeleton style={{ marginTop: 8, height: 12, width: 96, borderRadius: 4 }} />
            <Skeleton style={{ marginTop: 6, height: 14, width: 160, borderRadius: 4 }} />
          </View>
        ))}
      </View>
    </View>
  );
}
