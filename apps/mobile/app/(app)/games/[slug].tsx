import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { RefreshControl, Text, View } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError } from "@/api/client";
import { useGame, useGamesByFranchise } from "@/api/queries";
import { Button } from "@/components/Button";
import { Carousel } from "@/components/Carousel";
import { GameHero } from "@/components/game-detail/GameHero";
import { GameTabs } from "@/components/game-detail/GameTabs";
import { TabAbout } from "@/components/game-detail/TabAbout";
import { TabGames } from "@/components/game-detail/TabGames";
import { TabPlaylists } from "@/components/game-detail/TabPlaylists";
import { TabVersions } from "@/components/game-detail/TabVersions";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Skeleton } from "@/components/Skeleton";
import { useColors, useEffectiveColorScheme } from "@/lib/useThemeSync";

export default function GameDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const colors = useColors();
  const scheme = useEffectiveColorScheme();
  const { data: game, isLoading, isError, error, refetch, isRefetching } = useGame(slug);

  // SharedValue conduit par le scroll handler (worklet UI thread). Utilisé par
  // ScreenHeader pour interpoler l'opacité du fond + apparition du titre une
  // fois que l'utilisateur a scrollé sous le hero.
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const primaryFranchise = game?.franchises?.[0];
  const { data: franchiseGames } = useGamesByFranchise(primaryFranchise?.id);

  if (isLoading) {
    return (
      <View className="flex-1 bg-bg">
        <Skeleton className="aspect-video rounded-none" />
        <View className="px-4 pt-5">
          <Skeleton style={{ height: 28, width: "70%", borderRadius: 6 }} />
          <Skeleton style={{ marginTop: 16, height: 14, borderRadius: 4 }} />
          <Skeleton style={{ marginTop: 8, height: 14, borderRadius: 4 }} />
          <Skeleton style={{ marginTop: 8, height: 14, width: "85%", borderRadius: 4 }} />
        </View>
      </View>
    );
  }

  if (isError || !game) {
    // 404 = jeu inexistant (slug invalide, supprimé) → pas de retry, retour
    // direct. Erreur réseau / 5xx → retry pertinent.
    const isNotFound = error instanceof ApiError && error.status === 404;
    const title = isNotFound ? "Jeu introuvable" : "Impossible de charger le jeu";
    const description = isNotFound
      ? "Ce jeu n'existe pas ou a été supprimé."
      : "Vérifiez votre connexion et réessayez.";
    const goBack = () => {
      if (router.canGoBack()) router.back();
      else router.replace("/(app)/(tabs)");
    };
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-bg px-8">
        <Text className="text-center font-semibold text-lg text-text">{title}</Text>
        <Text className="mt-2 text-center text-sm text-text-muted">{description}</Text>
        <View className="mt-6 w-full max-w-xs gap-3">
          {!isNotFound ? <Button label="Réessayer" onPress={() => refetch()} /> : null}
          <Button
            label="Retour à l'accueil"
            variant={isNotFound ? "primary" : "secondary"}
            onPress={goBack}
          />
        </View>
      </SafeAreaView>
    );
  }

  const otherFranchiseGames = (franchiseGames?.results ?? []).filter((g) => g.id !== game.id);

  return (
    <View className="flex-1 bg-bg">
      {/* StatusBar adaptée au theme : "light" en dark mode (icônes blanches
          sur fond sombre), "dark" en light mode (icônes noires lisibles
          quand on a scrollé sous le hero, sur le bg blanc). Pour le top
          du hero en light mode, on accepte la subtle illisibilité — le
          gradient applique du dégradé sombre côté bas, pas haut. */}
      <StatusBar style={scheme === "dark" ? "light" : "dark"} translucent />
      <ScreenHeader transparent showBack title={game.name} scrollY={scrollY} />
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.accentTo}
            colors={[colors.accentTo]}
          />
        }
      >
        <GameHero game={game} />
        <GameTabs
          game={game}
          games={<TabGames game={game} />}
          playlists={<TabPlaylists gameId={game.id} />}
          about={<TabAbout game={game} />}
          versions={<TabVersions game={game} />}
        />

        {otherFranchiseGames.length > 0 && primaryFranchise ? (
          <View className="mt-8">
            <Text className="mb-3 px-4 font-bold text-lg text-text">
              Plus de {primaryFranchise.name}
            </Text>
            <Carousel games={otherFranchiseGames} />
          </View>
        ) : null}
      </Animated.ScrollView>
    </View>
  );
}
