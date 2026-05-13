import { useTabs } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type LayoutChangeEvent, Pressable, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { tapLight } from "@/lib/haptics";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { useColors } from "@/lib/useThemeSync";

export type GameTabId = "games" | "playlists" | "about" | "versions";

const LABELS: Record<GameTabId, string> = {
  games: "Jeux inclus",
  playlists: "Playlists",
  about: "À propos",
  versions: "Versions",
};

// Seuils de déclenchement du swipe : soit 60px de drag, soit une vitesse
// significative — évite les déclenchements accidentels sur micro-mouvements.
const SWIPE_DISTANCE_THRESHOLD = 60;
const SWIPE_VELOCITY_THRESHOLD = 400;

interface GameTabsProps {
  /** Game requis pour décider de la visibilité conditionnelle des tabs
   * (ex: ajouter "Jeux inclus" pour une COLLECTION, masquer "Playlists"
   * pour une COLLECTION sans playlist propre). */
  game: components["schemas"]["GameDetail"];
  /** Composant à rendre quand l'onglet `games` est actif (uniquement
   * affiché pour les COLLECTION non vides). */
  games: React.ReactNode;
  playlists: React.ReactNode;
  about: React.ReactNode;
  versions: React.ReactNode;
}

/** Onglets de la fiche détail jeu (mirror du composant web). On garde tous
 * les sous-arbres montés (display vs unmount) pour préserver l'état des
 * sections au switch.
 *
 * Mobile-only : swipe horizontal sur la zone du panel pour passer à l'onglet
 * suivant/précédent. La gesture utilise activeOffsetX pour ne s'activer que
 * sur un mouvement initial horizontal (le scroll vertical reste prioritaire). */
export function GameTabs({ game, games, playlists, about, versions }: GameTabsProps) {
  const reduceMotion = useReduceMotionEnabled();
  const colors = useColors();
  // Mirror du web. Composition dynamique :
  // - COLLECTION non vide → "Jeux inclus" en 1er (focus produit), puis
  //   Playlists si la collection a des playlists propres.
  // - Autres catégories → tabs classiques.
  const tabs = useMemo<readonly [GameTabId, ...GameTabId[]]>(() => {
    if (game.category === "COLLECTION" && (game.included_games?.length ?? 0) > 0) {
      const hasPlaylists = (game.playlists_count ?? 0) > 0;
      return hasPlaylists
        ? ["games", "playlists", "about", "versions"]
        : ["games", "about", "versions"];
    }
    return ["playlists", "about", "versions"];
  }, [game.category, game.included_games, game.playlists_count]);

  const { active, select, isActive } = useTabs<GameTabId>(tabs, tabs[0]);
  const activeRef = useRef(active);

  // Lazy-mount : un panel est monté la 1ʳᵉ fois qu'il devient actif puis
  // gardé monté (display swap) pour préserver son état au switch. Évite que
  // les 4 panels lancent leurs queries React Query au boot de l'écran.
  const [mountedTabs, setMountedTabs] = useState<readonly GameTabId[]>(() => [tabs[0]]);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    setMountedTabs((prev) => (prev.includes(active) ? prev : [...prev, active]));
  }, [active]);

  // Underline animé : on mesure chaque tab via onLayout (x relatif au tablist
  // parent + width), puis on spring un Animated.View unique vers la position
  // du tab actif. Pattern Spotify / Apple Music / Instagram / X.
  const [tabLayouts, setTabLayouts] = useState<
    Partial<Record<GameTabId, { x: number; width: number }>>
  >({});
  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);

  const handleTabLayout = useCallback(
    (id: GameTabId, e: LayoutChangeEvent) => {
      const { x, width } = e.nativeEvent.layout;
      setTabLayouts((prev) => {
        const existing = prev[id];
        if (existing && existing.x === x && existing.width === width) return prev;
        return { ...prev, [id]: { x, width } };
      });
    },
    [],
  );

  useEffect(() => {
    const target = tabLayouts[active];
    if (!target) return;
    if (reduceMotion || indicatorWidth.value === 0) {
      // Première mesure ou reduce motion : pas d'animation, set direct.
      indicatorX.value = target.x;
      indicatorWidth.value = target.width;
    } else {
      indicatorX.value = withSpring(target.x, { damping: 18, stiffness: 200 });
      indicatorWidth.value = withSpring(target.width, { damping: 18, stiffness: 200 });
    }
  }, [active, tabLayouts, reduceMotion, indicatorX, indicatorWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
    width: indicatorWidth.value,
  }));

  const handleSwipeEnd = useCallback(
    (translationX: number, velocityX: number) => {
      const i = tabs.indexOf(activeRef.current);
      const goNext =
        translationX <= -SWIPE_DISTANCE_THRESHOLD || velocityX <= -SWIPE_VELOCITY_THRESHOLD;
      const goPrev =
        translationX >= SWIPE_DISTANCE_THRESHOLD || velocityX >= SWIPE_VELOCITY_THRESHOLD;
      if (goNext && i < tabs.length - 1) {
        const next = tabs[i + 1];
        if (next) {
          tapLight();
          select(next);
        }
      } else if (goPrev && i > 0) {
        const prev = tabs[i - 1];
        if (prev) {
          tapLight();
          select(prev);
        }
      }
    },
    [select, tabs],
  );

  // activeOffsetX([-15, 15]) : la gesture n'est reconnue que si le doigt bouge
  // horizontalement de 15px. failOffsetY([-10, 10]) : si le mouvement est
  // d'abord vertical (>10px), on échoue → le scroll de la page parent prend
  // le relais sans conflit.
  const swipe = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .failOffsetY([-10, 10])
    .onEnd((e) => {
      "worklet";
      runOnJS(handleSwipeEnd)(e.translationX, e.velocityX);
    });

  // Render d'un panel : monté seulement si déjà actif au moins une fois.
  // FadeIn 120ms appliqué à la 1ʳᵉ révélation (puis no-op au prochain switch
  // car le panel reste monté, display swap). Skip animation si reduceMotion.
  const renderPanel = (id: GameTabId, content: ReactNode) => {
    const visible = active === id;
    const hasBeenActive = mountedTabs.includes(id);
    if (!visible && !hasBeenActive) return null;
    const inner = reduceMotion ? (
      content
    ) : (
      <Animated.View entering={FadeIn.duration(120)}>{content}</Animated.View>
    );
    return (
      <View key={id} style={{ display: visible ? "flex" : "none" }}>
        {inner}
      </View>
    );
  };

  return (
    <View className="mt-7">
      <View
        accessibilityRole="tablist"
        className="flex-row gap-1 border-bg-divider/50 border-b px-4"
      >
        {tabs.map((id) => (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive(id) }}
            onPress={() => {
              tapLight();
              select(id);
            }}
            onLayout={(e) => handleTabLayout(id, e)}
            className="px-3 py-3"
          >
            <Text className={`font-medium text-sm ${isActive(id) ? "text-text" : "text-text-dim"}`}>
              {LABELS[id]}
            </Text>
          </Pressable>
        ))}
        {/* Underline unique animé : translateX + width spring vers la
            position du tab actif. Position absolue par rapport au tablist
            View (un seul élément monté, pas un par tab). */}
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              bottom: 0,
              left: 0,
              height: 2,
              borderRadius: 1,
              backgroundColor: colors.accentFrom,
            },
            indicatorStyle,
          ]}
        />
      </View>

      <GestureDetector gesture={swipe}>
        <View className="mt-4 px-4">
          {tabs.includes("games") ? renderPanel("games", games) : null}
          {tabs.includes("playlists") ? renderPanel("playlists", playlists) : null}
          {renderPanel("about", about)}
          {renderPanel("versions", versions)}
        </View>
      </GestureDetector>
    </View>
  );
}
