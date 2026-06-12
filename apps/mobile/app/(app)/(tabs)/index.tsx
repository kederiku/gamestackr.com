import { getGreeting } from "@gamestackr/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { PackageOpen, Search, ServerCrash } from "lucide-react-native";
import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { HomeContinueRow } from "@/components/HomeContinueRow";
import { HomeRow } from "@/components/HomeRow";
import { HomeHero } from "@/components/home/HomeHero";
import { TrendingRow } from "@/components/home/TrendingRow";
import { Skeleton } from "@/components/Skeleton";
import { useHomeStore } from "@/home/store";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

export default function HomeScreen() {
  const router = useRouter();
  const { data: user } = api.useMe();
  // 4 sources pour diversifier les rows — parité web (apps/web/src/routes/
  // home.tsx) : tags + genres + franchises + creators éligibles (≥ 15
  // playlists visibles). Endpoints indépendants, cachés longtemps.
  const { data: tags, isError: isTagsError, refetch: refetchTags } = api.useTags();
  const { data: genres, isError: isGenresError, refetch: refetchGenres } = api.useGenres();
  const {
    data: franchises,
    isError: isFranchisesError,
    refetch: refetchFranchises,
  } = api.useFranchises();
  const {
    data: creators,
    isError: isCreatorsError,
    refetch: refetchCreators,
  } = api.useEligibleCreators(15);
  const hasSourceError = isTagsError || isGenresError || isFranchisesError || isCreatorsError;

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

  // Génère la queue dès que les 4 sources sont chargées (on tolère certaines
  // vides : un fresh seed peut ne pas avoir de franchises ni de creators
  // éligibles) — parité web.
  useEffect(() => {
    if (hydrated && !rowOrder && tags && genres && franchises && creators) {
      generate({ tags, genres, franchises, creators });
    }
  }, [hydrated, rowOrder, tags, genres, franchises, creators, generate]);

  // Erreur d'une des sources SANS queue utilisable → sans ce garde-fou la
  // home resterait bloquée sur le skeleton à vie (generate ne fire jamais).
  // Divergence mobile assumée : un rowOrder persisté reste affiché même si
  // un refetch de source échoue (le web n'a pas de persistance).
  const showSourceError = hasSourceError && rowOrder === null;
  const visibleRows = showSourceError ? [] : (rowOrder?.slice(0, visibleCount) ?? []);

  const retrySources = () => {
    void refetchTags();
    void refetchGenres();
    void refetchFranchises();
    void refetchCreators();
  };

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
            {/* Hero (carousel jeux récents) puis « Continue à regarder » et
                « Tendances » — même ordre de page que le web (hero → continue
                → trending → rows éditoriales). */}
            <HomeHero />
            <HomeContinueRow />
            <TrendingRow />
            {visibleRows.length > 0 ? (
              <Text className="mb-4 px-4 font-bold text-3xl text-text">À découvrir</Text>
            ) : null}
          </>
        }
        onEndReached={() => loadMore()}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          showSourceError ? (
            <EmptyState
              icon={ServerCrash}
              title="Erreur de chargement"
              description="Impossible de charger la page d'accueil pour l'instant. Vérifie ta connexion et réessaie."
              action={<Button label="Réessayer" onPress={retrySources} />}
            />
          ) : rowOrder === null ? (
            <HomeSkeleton />
          ) : (
            <EmptyState
              icon={PackageOpen}
              title="Catalogue en cours de chargement"
              description="Aucune catégorie à afficher pour l'instant. Reviens dans un instant ou explore le catalogue complet."
              action={
                <Button
                  label="Explorer le catalogue"
                  onPress={() => router.push("/(app)/(tabs)/browse")}
                />
              }
            />
          )
        }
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
  const router = useRouter();
  const colors = useColors();
  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      className="flex-row items-center justify-between px-4 pt-2 pb-6"
    >
      <View className="min-w-0 flex-1 pr-3">
        <Text className="font-medium text-text-muted text-sm">{getGreeting()},</Text>
        <Text numberOfLines={1} className="font-bold text-2xl text-text">
          {username ?? "Anonyme"}
        </Text>
      </View>
      {/* Point d'entrée de la recherche globale — équivalent du trigger ⌘K
          du header web. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Rechercher"
        accessibilityHint="Ouvre la recherche globale"
        hitSlop={8}
        onPress={() => {
          tapLight();
          router.push("/(app)/search");
        }}
        className="h-11 w-11 items-center justify-center rounded-full bg-bg-chip active:opacity-70"
      >
        <Search size={20} color={colors.textMuted} strokeWidth={2} />
      </Pressable>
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
