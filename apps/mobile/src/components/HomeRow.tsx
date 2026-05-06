import { memo } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useGamesByTagInfinite, useRecentGamesInfinite } from "@/api/queries";
import type { HomeRow as HomeRowType } from "@/home/store";
import { Carousel } from "./Carousel";

interface HomeRowProps {
  row: HomeRowType;
}

function HomeRowComponent({ row }: HomeRowProps) {
  if (row.kind === "recent") return <RecentRow />;
  return <TagRow id={row.id} title={row.title} />;
}

const RECENT_CAP = 50;

function RecentRow() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useRecentGamesInfinite();
  const allGames = data?.pages.flatMap((p) => p.results) ?? [];
  const games = allGames.slice(0, RECENT_CAP);
  const capReached = allGames.length >= RECENT_CAP;
  // Une fois le cap atteint, on coupe la pagination pour activer le seamless loop.
  const effectiveHasNextPage = !capReached && hasNextPage;

  return (
    <Animated.View entering={FadeIn.duration(300)} className="mb-7">
      <View className="mb-3 flex-row items-baseline justify-between px-4">
        <Text className="font-bold text-lg text-text">Récemment ajoutés</Text>
        <Text className="font-medium text-text-dim text-xs">{games.length}</Text>
      </View>
      <Carousel
        games={games}
        isLoading={isLoading}
        onLoadMore={capReached ? undefined : fetchNextPage}
        hasNextPage={effectiveHasNextPage}
        isFetchingNextPage={isFetchingNextPage}
      />
    </Animated.View>
  );
}

function TagRow({ id, title }: { id: number; title: string }) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useGamesByTagInfinite(id);
  const games = data?.pages.flatMap((p) => p.results) ?? [];

  if (!isLoading && games.length === 0) return null;

  return (
    <Animated.View entering={FadeIn.duration(300)} className="mb-7">
      <View className="mb-3 flex-row items-baseline justify-between px-4">
        <Text className="font-bold text-lg text-text">{title}</Text>
        <Text className="font-medium text-text-dim text-xs">{games.length || ""}</Text>
      </View>
      <Carousel
        games={games}
        isLoading={isLoading}
        onLoadMore={fetchNextPage}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
      />
    </Animated.View>
  );
}

export const HomeRow = memo(HomeRowComponent);
