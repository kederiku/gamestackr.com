import { HOME_RECENT_CAP } from "@gamestackr/constants";
import { memo } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useHomeRowQuery } from "@/api/queries";
import type { HomeRow as HomeRowType } from "@/home/store";
import { ANIMATION_DURATIONS } from "@/lib/theme";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { Carousel } from "./Carousel";

interface HomeRowProps {
  row: HomeRowType;
}

function HomeRowComponent({ row }: HomeRowProps) {
  if (row.kind === "recent") return <RecentRow />;
  return <TagRow id={row.id} title={row.title} />;
}

function RecentRow() {
  const { games, isLoading, onLoadMore, hasNextPage, isFetchingNextPage } = useHomeRowQuery(
    { ordering: "-created_at" },
    { cap: HOME_RECENT_CAP },
  );
  const reduceMotion = useReduceMotionEnabled();

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(ANIMATION_DURATIONS.normal)}
      className="mb-7"
    >
      <View className="mb-3 flex-row items-baseline justify-between px-4">
        <Text className="font-bold text-lg text-text">Récemment ajoutés</Text>
        <Text className="font-medium text-text-dim text-xs">{games.length}</Text>
      </View>
      <Carousel
        games={games}
        isLoading={isLoading}
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        loop
      />
    </Animated.View>
  );
}

function TagRow({ id, title }: { id: number; title: string }) {
  const { games, isLoading, onLoadMore, hasNextPage, isFetchingNextPage } = useHomeRowQuery({
    ordering: "-created_at",
    tags: [id],
  });
  const reduceMotion = useReduceMotionEnabled();

  if (!isLoading && games.length === 0) return null;

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(ANIMATION_DURATIONS.normal)}
      className="mb-7"
    >
      <View className="mb-3 flex-row items-baseline justify-between px-4">
        <Text className="font-bold text-lg text-text">{title}</Text>
        <Text className="font-medium text-text-dim text-xs">{games.length || ""}</Text>
      </View>
      <Carousel
        games={games}
        isLoading={isLoading}
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        loop
      />
    </Animated.View>
  );
}

export const HomeRow = memo(HomeRowComponent);
