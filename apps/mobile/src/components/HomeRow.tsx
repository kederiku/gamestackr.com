import { MAX_PER_ROW } from "@gamestackr/constants";
import { memo } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useGamesByGenre, useRecentGames } from "@/api/queries";
import type { HomeRow as HomeRowType } from "@/home/store";
import { Carousel } from "./Carousel";

interface HomeRowProps {
  row: HomeRowType;
}

function HomeRowComponent({ row }: HomeRowProps) {
  if (row.kind === "recent") return <RecentRow />;
  return <GenreRow slug={row.slug} title={row.title} />;
}

function RecentRow() {
  const { data, isLoading } = useRecentGames();
  const games = data?.results.slice(0, MAX_PER_ROW) ?? [];

  return (
    <Animated.View entering={FadeIn.duration(300)} className="mb-7">
      <View className="mb-3 flex-row items-baseline justify-between px-4">
        <Text className="font-bold text-lg text-text">Récemment ajoutés</Text>
        <Text className="font-medium text-text-dim text-xs">{games.length}</Text>
      </View>
      <Carousel games={games} isLoading={isLoading} />
    </Animated.View>
  );
}

function GenreRow({ slug, title }: { slug: string; title: string }) {
  const { data, isLoading } = useGamesByGenre(slug);
  const games = data?.results.slice(0, MAX_PER_ROW) ?? [];

  if (!isLoading && games.length === 0) return null;

  return (
    <Animated.View entering={FadeIn.duration(300)} className="mb-7">
      <View className="mb-3 flex-row items-baseline justify-between px-4">
        <Text className="font-bold text-lg text-text">{title}</Text>
        <Text className="font-medium text-text-dim text-xs">
          {data?.count ? `${data.count}` : ""}
        </Text>
      </View>
      <Carousel games={games} isLoading={isLoading} />
    </Animated.View>
  );
}

export const HomeRow = memo(HomeRowComponent);
