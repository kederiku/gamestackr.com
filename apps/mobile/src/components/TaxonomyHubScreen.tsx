import { type Game, requireSlug } from "@gamestackr/api-client";
import { TAXONOMY_KIND_LABELS, type TaxonomyKind } from "@gamestackr/constants";
import { PackageX, ServerCrash } from "lucide-react-native";
import { type ReactNode, useCallback } from "react";
import { ActivityIndicator, Text, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { ScreenHeader } from "@/components/ScreenHeader";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";

// Type + labels singuliers mutualisés avec le web (lib/taxonomyHub.ts) dans
// `@gamestackr/constants`. Ré-exporté ici pour les routes mobile qui importent
// le type depuis cet écran.
export type { TaxonomyKind };

interface TaxonomyHubScreenProps {
  taxonomyKind: TaxonomyKind;
  /** Le nom à afficher en H1 / titre. */
  name: string | undefined;
  /** Description optionnelle (du modèle ou copy custom). */
  description?: string | null;
  /** Compteur affiché sous le titre. */
  gamesCount?: number;
  /** Subtitle alternatif (override le compteur — ex: "Sony · 2020 · 152 jeux"). */
  subtitle?: string;
  games: Game[];
  isLoading: boolean;
  isError: boolean;
  /** Erreur du fetch secondaire (jeux de la taxonomy) — affiche un état
   *  d'erreur + Réessayer dans la section jeux au lieu d'un "aucun jeu"
   *  trompeur. L'erreur de la taxonomy elle-même reste portée par isError. */
  gamesError?: boolean;
  /** Relance le fetch des jeux (bouton Réessayer de l'état gamesError). */
  onRetryGames?: () => void;
  /** Slot pour un bloc custom (ex: avatar, logo). */
  headerExtra?: ReactNode;
  /** Slot rendu en bas du hero, après la description (ex: bouton de
   *  signalement sur les fiches studio). */
  heroFooter?: ReactNode;
}

/** Offset (px) auquel le sticky header révèle le nom de la taxonomy. Calé
 *  pour matcher la fin de la zone hero (kind label + H1 + subtitle). Sans
 *  description, le H1 disparait ~120px ; avec description, il sort plus tard
 *  mais le reveal anticipé reste cohérent visuellement. */
const HERO_REVEAL_AT = 120;

/**
 * Mirror RN du composant web `<TaxonomyHubPage>`. Hero scrollable avec le H1
 * + description + compteur, suivi d'une grille 2 colonnes des jeux. Header
 * parallax : transparent au-dessus du hero, révèle le nom de la taxonomy
 * quand l'utilisateur scrolle au-delà (pattern game detail).
 */
export function TaxonomyHubScreen({
  taxonomyKind,
  name,
  description,
  gamesCount,
  subtitle,
  games,
  isLoading,
  isError,
  gamesError = false,
  onRetryGames,
  headerExtra,
  heroFooter,
}: TaxonomyHubScreenProps) {
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;
  const kindLabel = TAXONOMY_KIND_LABELS[taxonomyKind];

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  // Mémoïsés : une fonction inline serait recréée à chaque render et casserait
  // l'optimisation de la FlatList. renderItem dépend de cardWidth (recalculé sur
  // changement de largeur d'écran).
  const keyExtractor = useCallback((item: Game) => String(item.id), []);
  const renderItem = useCallback(
    ({ item }: { item: Game }) => (
      <GameCardGrid
        slug={requireSlug(item)}
        name={item.name}
        assets={item.assets}
        year={item.first_release_year}
        category={item.category}
        width={cardWidth}
      />
    ),
    [cardWidth],
  );

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  if (isError || !name) {
    return (
      <View className="flex-1 bg-bg">
        <ScreenHeader showBack />
        <View className="flex-1 items-center justify-center px-6">
          <EmptyState
            icon={PackageX}
            title="Page introuvable"
            description="Cette page n'existe pas ou a été retirée."
          />
        </View>
      </View>
    );
  }

  // Description SEO-equivalent côté UX : fallback générique si la description
  // métier est vide. Identique au web pour cohérence.
  const headerSubtitle =
    subtitle ??
    (gamesCount !== undefined ? `${gamesCount} jeu${gamesCount > 1 ? "x" : ""}` : undefined);

  // Hero rendu en ListHeaderComponent : scroll avec la grille, sort de l'écran
  // pendant que le sticky header reveal en haut. paddingTop calé pour passer
  // sous le sticky header absolute (safe area + back button).
  const Hero = (
    <View className="px-4 pt-20 pb-5">
      {headerExtra ? <View className="mb-3">{headerExtra}</View> : null}
      <Text className="font-semibold text-accent-to text-xs uppercase tracking-wider">
        {kindLabel}
      </Text>
      <Text className="mt-1 font-bold text-3xl text-text">{name}</Text>
      {headerSubtitle ? (
        <Text className="mt-1.5 text-sm text-text-muted">{headerSubtitle}</Text>
      ) : null}
      {description && description.trim().length > 0 ? (
        <Text className="mt-3 text-sm text-text-muted leading-5">{description}</Text>
      ) : null}
      {heroFooter ? <View className="mt-4">{heroFooter}</View> : null}
    </View>
  );

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader
        transparent
        showBack
        backVariant="overlay"
        title={name}
        scrollY={scrollY}
        revealAt={HERO_REVEAL_AT}
      />
      {gamesError ? (
        // Le fetch des jeux a échoué (réseau / 5xx) — distinct du "aucun jeu
        // rattaché" qui serait trompeur quand la requête a planté (parité web).
        <Animated.ScrollView onScroll={scrollHandler} scrollEventThrottle={16}>
          {Hero}
          <View className="items-center px-6 pt-10">
            <EmptyState
              icon={ServerCrash}
              title="Erreur de chargement"
              description="Impossible de récupérer les jeux pour l'instant."
              action={
                onRetryGames ? (
                  <View className="w-40">
                    <Button label="Réessayer" variant="secondary" onPress={onRetryGames} />
                  </View>
                ) : undefined
              }
            />
          </View>
        </Animated.ScrollView>
      ) : games.length === 0 ? (
        <Animated.ScrollView onScroll={scrollHandler} scrollEventThrottle={16}>
          {Hero}
          <View className="items-center px-6 pt-10">
            <EmptyState
              icon={PackageX}
              title="Aucun jeu pour le moment"
              description={`Pas encore de jeu rattaché à ce ${kindLabel.toLowerCase()}.`}
            />
          </View>
        </Animated.ScrollView>
      ) : (
        <Animated.FlatList
          data={games}
          keyExtractor={keyExtractor}
          numColumns={2}
          renderItem={renderItem}
          ListHeaderComponent={Hero}
          columnWrapperStyle={{
            gap: GRID_GAP,
            justifyContent: "flex-start",
            paddingHorizontal: GRID_PADDING,
          }}
          contentContainerStyle={{ gap: 16, paddingBottom: 32 }}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          windowSize={5}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          removeClippedSubviews
        />
      )}
    </View>
  );
}
