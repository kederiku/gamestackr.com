import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { Image } from "expo-image";
import { useEffect, useRef } from "react";
import { FlatList, type ViewToken, View } from "react-native";
import { CARD_GAP, CARD_WIDTH } from "@/lib/dimensions";
import { pickAssetSource } from "@/lib/imageVariants";
import { GameCard } from "./GameCard";
import { SkeletonCard } from "./Skeleton";

type Game = components["schemas"]["Game"];
type Asset = components["schemas"]["Asset"];

const ITEM_LENGTH = CARD_WIDTH + CARD_GAP;
const PREFETCH_AHEAD = 4;

interface CarouselProps {
  games: Game[];
  isLoading?: boolean;
}

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 50 };

function pickLibraryAsset(assets: Asset[] | undefined): Asset | undefined {
  return assets?.find((a) => a.type === "LIBRARY");
}

export function Carousel({ games, isLoading = false }: CarouselProps) {
  // refs : stabilité requise par FlatList (changer onViewableItemsChanged
  // à chaud throw un warning et la lib le ré-attache mal).
  const gamesRef = useRef(games);
  const prefetched = useRef<Set<string>>(new Set());

  useEffect(() => {
    gamesRef.current = games;
  }, [games]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const last = viewableItems[viewableItems.length - 1];
      if (!last) return;
      const lastVisible = last.index ?? 0;
      const upcoming = gamesRef.current.slice(
        lastVisible + 1,
        lastVisible + 1 + PREFETCH_AHEAD,
      );
      const urls: string[] = [];
      for (const game of upcoming) {
        const asset = pickLibraryAsset(game.assets);
        if (!asset) continue;
        const url = pickAssetSource(asset, CARD_WIDTH);
        if (!prefetched.current.has(url)) {
          prefetched.current.add(url);
          urls.push(url);
        }
      }
      if (urls.length > 0) Image.prefetch(urls);
    },
  ).current;

  if (isLoading && games.length === 0) {
    return (
      <View className="flex-row gap-3 px-4">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonCard key={i} width={CARD_WIDTH} />
        ))}
      </View>
    );
  }

  return (
    <FlatList
      horizontal
      data={games}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <GameCard
          slug={requireSlug(item)}
          name={item.name}
          assets={item.assets}
          width={CARD_WIDTH}
        />
      )}
      ItemSeparatorComponent={() => <View style={{ width: CARD_GAP }} />}
      contentContainerStyle={{ paddingHorizontal: 16 }}
      showsHorizontalScrollIndicator={false}
      removeClippedSubviews
      windowSize={5}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      getItemLayout={(_, index) => ({
        length: ITEM_LENGTH,
        offset: ITEM_LENGTH * index,
        index,
      })}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={VIEWABILITY_CONFIG}
    />
  );
}
