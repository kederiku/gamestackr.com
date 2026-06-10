import { getGreeting } from "@gamestackr/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { HomeContinueRow } from "@/components/HomeContinueRow";
import { HomeRow } from "@/components/HomeRow";
import { Skeleton } from "@/components/Skeleton";
import { useHomeStore } from "@/home/store";
import { useColors } from "@/lib/useThemeSync";

export default function HomeScreen() {
  const { data: user } = api.useMe();
  const { data: tags } = api.useTags();
  const rowOrder = useHomeStore((s) => s.rowOrder);
  const visibleCount = useHomeStore((s) => s.visibleCount);
  const generate = useHomeStore((s) => s.generate);
  const loadMore = useHomeStore((s) => s.loadMore);
  const colors = useColors();
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Persist middleware hydrate de manière asynchrone : on attend la rehydratation
  // avant d'auto-générer pour ne pas écraser un ordre persisté.
  // Re-check hasHydrated() à l'intérieur du useEffect : si l'hydratation se
  // termine entre le render initial et le firing du useEffect, le callback
  // onFinishHydration ne firerait jamais → skeleton infini.
  const [hydrated, setHydrated] = useState(() => useHomeStore.persist.hasHydrated());
  useEffect(() => {
    if (useHomeStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    const unsub = useHomeStore.persist.onFinishHydration(() => setHydrated(true));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (hydrated && !rowOrder && tags) {
      // generate([]) produit quand même la row "Récents" — évite le skeleton infini
      // quand la table Tag est vide.
      generate(tags.map((t) => ({ id: t.id, name: t.name })));
    }
  }, [hydrated, rowOrder, tags, generate]);

  const visibleRows = rowOrder?.slice(0, visibleCount) ?? [];

  const onRefresh = async () => {
    setIsRefreshing(true);
    // On NE re-shuffle PAS l'ordre des rows : l'utilisateur tire pour
    // rafraîchir les données, pas pour réorganiser sa home. Un futur bouton
    // "Réorganiser" appellera reset() + generate() explicitement.
    // invalidateQueries retourne une promise qui resolve quand les queries
    // actives matchant la clé ont refetch. Sans ça, RefreshControl recevait
    // refreshing=false dès le tap, et l'utilisateur n'avait aucun feedback
    // que le rechargement était en cours.
    try {
      await queryClient.invalidateQueries({ queryKey: ["games", "infinite"] });
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      <FlatList
        data={visibleRows}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) => <HomeRow row={item} />}
        ListHeaderComponent={
          <>
            <HomeHeader username={user?.username} />
            {/* « Continuer à regarder » : remote-only, rendu null si vide
                (anonyme ou rien en cours) → ne pousse pas « À découvrir ». */}
            <HomeContinueRow />
            <Text className="mb-4 px-4 font-bold text-3xl text-text">À découvrir</Text>
          </>
        }
        onEndReached={() => loadMore()}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={rowOrder === null ? <HomeSkeleton /> : null}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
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
