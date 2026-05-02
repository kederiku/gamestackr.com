import { useEffect, useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMe, useTags } from "@/api/queries";
import { HomeRow } from "@/components/HomeRow";
import { Skeleton } from "@/components/Skeleton";
import { useHomeStore } from "@/home/store";
import { getGreeting } from "@/lib/greeting";
import { useColors } from "@/lib/useThemeSync";

export default function HomeScreen() {
  const { data: user } = useMe();
  const { data: tags } = useTags();
  const rowOrder = useHomeStore((s) => s.rowOrder);
  const visibleCount = useHomeStore((s) => s.visibleCount);
  const generate = useHomeStore((s) => s.generate);
  const loadMore = useHomeStore((s) => s.loadMore);
  const reset = useHomeStore((s) => s.reset);
  const colors = useColors();

  // Persist middleware hydrate de manière asynchrone : on attend la rehydratation
  // avant d'auto-générer pour ne pas écraser un ordre persisté.
  const [hydrated, setHydrated] = useState(() => useHomeStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useHomeStore.persist.onFinishHydration(() => setHydrated(true));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (hydrated && !rowOrder && tags) {
      const valid = tags
        .filter((t): t is typeof t & { slug: string } => Boolean(t.slug))
        .map((t) => ({ slug: t.slug, name: t.name }));
      // generate([]) produit quand même la row "Récents" — évite le skeleton infini
      // quand la table Tag est vide.
      generate(valid);
    }
  }, [hydrated, rowOrder, tags, generate]);

  const visibleRows = rowOrder?.slice(0, visibleCount) ?? [];

  const onRefresh = () => {
    reset();
    if (tags) {
      const valid = tags
        .filter((t): t is typeof t & { slug: string } => Boolean(t.slug))
        .map((t) => ({ slug: t.slug, name: t.name }));
      generate(valid);
    }
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      <FlatList
        data={visibleRows}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) => <HomeRow row={item} />}
        ListHeaderComponent={<HomeHeader username={user?.username} />}
        onEndReached={() => loadMore()}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={rowOrder === null ? <HomeSkeleton /> : null}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={onRefresh}
            tintColor={colors.accentTo}
            colors={[colors.accentTo]}
          />
        }
        showsVerticalScrollIndicator={false}
        windowSize={3}
        initialNumToRender={4}
        maxToRenderPerBatch={2}
        removeClippedSubviews
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </SafeAreaView>
  );
}

function HomeHeader({ username }: { username?: string }) {
  return (
    <Animated.View entering={FadeIn.duration(400)} className="px-4 pt-2 pb-6">
      <Text className="font-medium text-text-muted text-sm">{getGreeting()},</Text>
      <Text className="font-bold text-2xl text-text">{username ?? "Anonyme"}</Text>
      <Text className="mt-3 font-bold text-3xl text-text">À découvrir</Text>
    </Animated.View>
  );
}

function HomeSkeleton() {
  return (
    <View className="px-4">
      {[0, 1, 2].map((i) => (
        <View key={i} className="mb-6">
          <Skeleton style={{ height: 20, width: 180, borderRadius: 4, marginBottom: 12 }} />
          <View className="flex-row gap-3">
            {[0, 1, 2].map((j) => (
              <Skeleton key={j} className="aspect-[2/3] rounded-lg" style={{ width: 140 }} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}
