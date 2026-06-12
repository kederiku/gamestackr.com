import type { components } from "@gamestackr/api-types";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { RefreshControl, Text, View } from "react-native";
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { Button } from "@/components/Button";
import { Carousel } from "@/components/Carousel";
import { GameHero } from "@/components/game-detail/GameHero";
import { GameTablist, GameTabsPanels, useGameTabsState } from "@/components/game-detail/GameTabs";
import { TabAbout } from "@/components/game-detail/TabAbout";
import { TabGames } from "@/components/game-detail/TabGames";
import { TabPlaylists } from "@/components/game-detail/TabPlaylists";
import { TabVersions } from "@/components/game-detail/TabVersions";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Skeleton } from "@/components/Skeleton";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import { useColors, useEffectiveColorScheme } from "@/lib/useThemeSync";

type GameDetail = components["schemas"]["GameDetail"];
type GameLite = components["schemas"]["Game"];

export default function GameDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { data: game, isLoading, isError, error, refetch, isRefetching } = api.useGame(slug);

  const primaryFranchise = game?.franchises?.[0];
  const { data: franchiseGames } = api.useGamesByFranchise(primaryFranchise?.id);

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
    <GameDetailContent
      game={game}
      otherFranchiseGames={otherFranchiseGames}
      primaryFranchiseName={primaryFranchise?.name ?? null}
      refetch={refetch}
      isRefetching={isRefetching}
    />
  );
}

interface GameDetailContentProps {
  game: GameDetail;
  otherFranchiseGames: GameLite[];
  primaryFranchiseName: string | null;
  refetch: () => void;
  isRefetching: boolean;
}

/** Sous-composant rendu uniquement quand `game` est chargé. Sépare la logique
 *  d'hydratation/erreur du parent et permet d'appeler `useGameTabsState(game)`
 *  sans violer les Rules of Hooks. */
function GameDetailContent({
  game,
  otherFranchiseGames,
  primaryFranchiseName,
  refetch,
  isRefetching,
}: GameDetailContentProps) {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const scheme = useEffectiveColorScheme();

  // Tracking « Vous regardiez » : snapshot léger (id/name/slug/assets) ajouté
  // en tête de l'historique local au mount de la fiche — équivalent mobile du
  // useEffect web (games.$slug.tsx). Le hook gère dédup par slug + cap à 10.
  const { add: addRecentlyViewed } = useRecentlyViewed();
  useEffect(() => {
    addRecentlyViewed(game);
  }, [game, addRecentlyViewed]);

  // Scroll Y partagé entre ScreenHeader (parallax bg + title fade) et l'overlay
  // sticky du tablist (toggle visibility au passage du seuil).
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  // Hauteur du ScreenHeader. Initial = estimation (insets.top + paddingTop 12
  // + back button 44 + paddingBottom 12 = insets.top + 68) → l'overlay sticky
  // tablist se positionne déjà correctement au 1ᵉʳ render. Raffiné ensuite via
  // onLayout du ScreenHeader.
  const [stickyHeaderHeight, setStickyHeaderHeight] = useState(insets.top + 68);

  // Position Y du tablist in-flow dans le scroll content. Mesurée par onLayout
  // sur son wrapper → définit le seuil à partir duquel l'overlay sticky devient
  // visible (= quand le tablist in-flow passe sous le ScreenHeader).
  const [tablistInflowY, setTablistInflowY] = useState(0);

  // Toggle JS state pour la visibilité de l'overlay sticky. Pas une animation
  // per-frame mais un on/off binaire → 0 vibration, 0 frame lag. Pivoté par
  // useAnimatedReaction qui détecte le passage du seuil sur l'UI thread.
  const [stickyActive, setStickyActive] = useState(false);

  const tabsState = useGameTabsState(game);

  const revealAt = useMemo(
    () => Math.max(0, tablistInflowY - stickyHeaderHeight),
    [tablistInflowY, stickyHeaderHeight],
  );

  // useAnimatedReaction tourne sur l'UI thread, détecte la traversée du seuil
  // et envoie un seul setState JS quand l'état change. Pas d'appel JS par
  // frame de scroll.
  useAnimatedReaction(
    () => tablistInflowY > 0 && scrollY.value >= revealAt,
    (current, previous) => {
      if (current !== previous) {
        runOnJS(setStickyActive)(current);
      }
    },
    [tablistInflowY, revealAt],
  );

  return (
    <View className="flex-1 bg-bg">
      {/* StatusBar : "light" en dark mode (icônes blanches lisibles sur fond
          sombre — du hero au top, ou du header opaque une fois scrollé). */}
      <StatusBar style={scheme === "dark" ? "light" : "dark"} translucent />

      {/* ScreenHeader sticky toujours visible. Au top : transparent (image du
          hero visible derrière), titre invisible. En scrollant : fond et titre
          fade in selon scrollY (parallax interne au composant). */}
      <ScreenHeader
        transparent
        showBack
        backVariant="overlay"
        title={game.name}
        scrollY={scrollY}
        onHeightChange={setStickyHeaderHeight}
      />

      {/* Overlay sticky du tablist. Posé juste sous le ScreenHeader (top =
          hauteur mesurée du header). Position FIXE, jamais animée → pas de
          vibration. Toggle opacity + pointerEvents en JS state, pivoté par
          useAnimatedReaction quand le tablist in-flow va passer sous le
          header. Au moment du switch, l'in-flow est exactement à la même
          position que l'overlay → handoff invisible. */}
      <View
        pointerEvents={stickyActive ? "auto" : "none"}
        style={{
          position: "absolute",
          top: stickyHeaderHeight,
          left: 0,
          right: 0,
          zIndex: 9,
          opacity: stickyActive ? 1 : 0,
        }}
      >
        <GameTablist state={tabsState} />
      </View>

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

        {/* Tablist in-flow à sa position naturelle. onLayout capture sa Y
            dans le scroll content → seuil de bascule vers l'overlay sticky. */}
        <View onLayout={(e) => setTablistInflowY(e.nativeEvent.layout.y)}>
          <GameTablist state={tabsState} />
        </View>

        <GameTabsPanels
          state={tabsState}
          games={<TabGames game={game} />}
          playlists={<TabPlaylists gameId={game.id} />}
          details={<TabAbout game={game} />}
          versions={<TabVersions game={game} />}
        />

        {otherFranchiseGames.length > 0 && primaryFranchiseName ? (
          <View className="mt-8">
            <Text className="mb-3 px-4 font-bold text-lg text-text">
              Plus de {primaryFranchiseName}
            </Text>
            <Carousel games={otherFranchiseGames} />
          </View>
        ) : null}
      </Animated.ScrollView>
    </View>
  );
}
