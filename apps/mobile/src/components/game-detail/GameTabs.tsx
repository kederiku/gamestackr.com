import { useTabs } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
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

// Seuils de déclenchement du swipe : distance OU vitesse — évite les
// déclenchements accidentels sur micro-mouvements.
const SWIPE_DISTANCE_THRESHOLD = 60;
const SWIPE_VELOCITY_THRESHOLD = 400;

// Timing config commune : 200ms, easing "standard" Material (utilisée par
// Apple Music / Spotify / Material Top Tabs). Sans rebond — le rebond
// spring désynchronisait l'underline du texte (qui change instantanément
// au tap) et donnait un effet "à la ramasse".
const TIMING_CONFIG = { duration: 200, easing: Easing.bezier(0.4, 0, 0.2, 1) };

// Géométrie du tablist. Les Pressables sont équidistribués (flex-1) pour
// pouvoir calculer leur position en JS sans dépendre de onLayout
// asynchrone — l'underline est alors strictement aligné quel que soit
// l'ordre de mesure des tabs.
const TABLIST_PADDING_X = 16; // px-4 sur le View tablist
const TAB_GAP = 4; // gap-1 entre les Pressables

interface GameTabsProps {
  /** Game requis pour décider de la visibilité conditionnelle des tabs
   * (ex: ajouter "Jeux inclus" pour une COLLECTION, masquer "Playlists"
   * pour une COLLECTION sans playlist propre). */
  game: components["schemas"]["GameDetail"];
  games: ReactNode;
  playlists: ReactNode;
  about: ReactNode;
  versions: ReactNode;
}

/** Onglets de la fiche détail jeu, pattern Material Top Tabs / Apple Music.
 *
 * Comportement attendu (industrie mobile) :
 * - Tap sur un onglet → le contenu spring-slide horizontalement vers sa
 *   position. L'underline suit en temps réel via interpolation.
 * - Swipe horizontal → les contenus glissent ensemble en suivant le doigt
 *   (preview du panel voisin pendant le drag). L'underline glisse aussi.
 *   Au release : commit au tab voisin si on a dépassé le seuil, sinon
 *   spring-back à la position initiale.
 *
 * Implémentation :
 * - Un container `Animated.View flex-row` de largeur `nTabs × screenWidth`
 *   avec translateX piloté par sharedValue. Chaque panel occupe
 *   exactement screenWidth (overflow hidden sur le parent).
 * - Underline animé via interpolation : on stocke {x, width} de chaque
 *   onglet dans des sharedValue<number[]> (mises à jour par onLayout) et
 *   on calcule lo/hi adjacents à partir de la position fractionnaire
 *   `-translateX / screenWidth`.
 * - Mount strategy : on garde monté tout tab déjà visité (préservation
 *   d'état) ET les voisins immédiats de l'actif (preview swipe ne montre
 *   pas du vide). Les non-voisins jamais visités restent null. */
export function GameTabs({ game, games, playlists, about, versions }: GameTabsProps) {
  const reduceMotion = useReduceMotionEnabled();
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();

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
  const activeIndex = tabs.indexOf(active);

  // === Translation du container des panels ===
  // Le container flex-row a une largeur de `nTabs × screenWidth`. Sa
  // position X dans la fenêtre est `-activeIndex × screenWidth` au repos.
  const translateX = useSharedValue(0);

  useEffect(() => {
    const target = -activeIndex * screenWidth;
    if (reduceMotion) {
      translateX.value = target;
    } else {
      translateX.value = withTiming(target, TIMING_CONFIG);
    }
  }, [activeIndex, screenWidth, reduceMotion, translateX]);

  // === Géométrie de l'underline (calculée en JS, pas de mesure async) ===
  // Tabs équidistribués → la largeur de chaque tab = (screenWidth - padding
  // gauche/droite - somme des gaps) / nTabs. La position X du tab i =
  // padding + i * (tabWidth + gap). Calcul déterministe, exempt du race
  // d'ordre des onLayout.
  const tabWidth = useMemo(
    () => (screenWidth - TABLIST_PADDING_X * 2 - TAB_GAP * (tabs.length - 1)) / tabs.length,
    [screenWidth, tabs.length],
  );

  // === Mount strategy ===
  // visitedTabs : tabs déjà actifs au moins une fois (préserver l'état).
  // mounted = visited ∪ {active-1, active, active+1} pour que le swipe
  // preview ne montre pas un panel vide. Les tabs ni voisins ni visités
  // restent unmounted (queries React Query non lancées au boot).
  const [visitedTabs, setVisitedTabs] = useState<readonly GameTabId[]>(() => [tabs[0]]);

  useEffect(() => {
    setVisitedTabs((prev) => (prev.includes(active) ? prev : [...prev, active]));
  }, [active]);

  const mountedTabs = useMemo(() => {
    const set = new Set<GameTabId>(visitedTabs);
    const prev = activeIndex - 1;
    const next = activeIndex + 1;
    if (prev >= 0) {
      const id = tabs[prev];
      if (id) set.add(id);
    }
    if (next < tabs.length) {
      const id = tabs[next];
      if (id) set.add(id);
    }
    return set;
  }, [visitedTabs, activeIndex, tabs]);

  // === Pan gesture ===
  const commitTab = useCallback(
    (id: GameTabId) => {
      tapLight();
      select(id);
    },
    [select],
  );

  // activeOffsetX([-10, 10]) : la gesture devient active dès 10px
  // horizontaux. Plus bas que 15 pour "voler" le touch aux Pressables
  // enfants (Chips, accordion headers, cards) avant qu'ils ne confirment
  // leur tap — sinon le Pressable RN capte les ~15 premiers pixels et
  // résiste au cancel, ce qui empêchait le swipe sur les zones avec des
  // composants interactifs. failOffsetY([-15, 15]) : tolère plus de
  // jitter vertical avant d'échouer (sinon un doigt qui drift en
  // diagonal légèrement perd le swipe).
  const swipe = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-15, 15])
    .onUpdate((e) => {
      "worklet";
      const base = -activeIndex * screenWidth;
      let next = base + e.translationX;
      const min = -(tabs.length - 1) * screenWidth;
      const max = 0;
      // Résistance aux extrémités : on amortit le drag à 30% au-delà du
      // 1er ou du dernier tab pour signaler la limite sans la bloquer net.
      if (next > max) next = max + (next - max) * 0.3;
      if (next < min) next = min + (next - min) * 0.3;
      translateX.value = next;
    })
    .onEnd((e) => {
      "worklet";
      const tx = e.translationX;
      const vx = e.velocityX;
      let targetIndex = activeIndex;
      if (
        (tx <= -SWIPE_DISTANCE_THRESHOLD || vx <= -SWIPE_VELOCITY_THRESHOLD) &&
        activeIndex < tabs.length - 1
      ) {
        targetIndex = activeIndex + 1;
      } else if (
        (tx >= SWIPE_DISTANCE_THRESHOLD || vx >= SWIPE_VELOCITY_THRESHOLD) &&
        activeIndex > 0
      ) {
        targetIndex = activeIndex - 1;
      }
      const targetX = -targetIndex * screenWidth;
      translateX.value = withTiming(targetX, TIMING_CONFIG);
      if (targetIndex !== activeIndex) {
        const targetId = tabs[targetIndex];
        if (targetId) runOnJS(commitTab)(targetId);
      }
    });

  // === Animated styles ===
  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  // Position fractionnaire entre les onglets (0..nTabs-1). L'underline
  // glisse en continu pendant le swipe puisque tabWidth et tabXAt sont
  // constants pour un screenWidth + tabs.length donnés.
  const indicatorStyle = useAnimatedStyle(() => {
    const fractional = -translateX.value / screenWidth;
    const x = TABLIST_PADDING_X + fractional * (tabWidth + TAB_GAP);
    return {
      transform: [{ translateX: x }],
      width: tabWidth,
    };
  });

  // === Render ===
  const panelByTab: Record<GameTabId, ReactNode> = { games, playlists, about, versions };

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
            className="flex-1 items-center px-3 py-3"
          >
            <Text className={`font-medium text-sm ${isActive(id) ? "text-text" : "text-text-dim"}`}>
              {LABELS[id]}
            </Text>
          </Pressable>
        ))}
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

      {/* Carousel paginé custom. overflow:hidden : seul le panel actif
          est visible, les voisins sont juste hors-cadre prêts à apparaître
          au swipe. alignItems:flex-start : chaque panel garde sa hauteur
          naturelle (sinon flex-row stretch tous les panels à la hauteur
          du plus grand, mais c'est le comportement qu'on veut). */}
      <View style={{ width: screenWidth, overflow: "hidden" }} className="mt-4">
        <GestureDetector gesture={swipe}>
          <Animated.View
            style={[{ flexDirection: "row", alignItems: "flex-start" }, containerStyle]}
          >
            {tabs.map((id) => (
              <View key={id} style={{ width: screenWidth, paddingHorizontal: 16 }}>
                {mountedTabs.has(id) ? panelByTab[id] : null}
              </View>
            ))}
          </Animated.View>
        </GestureDetector>
      </View>
    </View>
  );
}
