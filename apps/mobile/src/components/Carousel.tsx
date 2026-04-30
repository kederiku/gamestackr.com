import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { FlatList, View } from "react-native";
import { CARD_GAP, CARD_WIDTH } from "@/lib/dimensions";
import { GameCard } from "./GameCard";
import { SkeletonCard } from "./Skeleton";

type Game = components["schemas"]["Game"];

const ITEM_LENGTH = CARD_WIDTH + CARD_GAP;

interface CarouselProps {
  games: Game[];
  isLoading?: boolean;
}

export function Carousel({ games, isLoading = false }: CarouselProps) {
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
    />
  );
}
