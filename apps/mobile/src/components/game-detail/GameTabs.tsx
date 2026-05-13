import { useTabs } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { type LayoutChangeEvent, Pressable, Text, useWindowDimensions, View } from "react-native";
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

// Délai avant de monter proactivement les tabs non encore visités. Laisse
// le contenu initial se rendre (1ʳᵉ paint + queries du tab actif) puis
// monte les autres en arrière-plan pour éliminer la pop au tap sur un
// tab non-adjacent. Mesuré : 300ms = au-delà du 1ʳᵉ paint sur device
// récent, en-deçà d'une 1ʳᵉ interaction utilisateur typique.
const PRELOAD_REMAINING_TABS_MS = 300;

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
 * - Tap → le contenu glisse horizontalement vers sa position (timing
 *   200ms, easing Material). L'underline et la hauteur du container
 *   suivent en temps réel par interpolation.
 * - Swipe → les contenus glissent ensemble en suivant le doigt (preview
 *   du panel voisin). Au release : commit si seuil dépassé, sinon
 *   spring-back.
 * - La hauteur du container s'adapte au panel visible (mesurée par
 *   onLayout + interpolée pendant la transition) → pas de vide en bas
 *   quand le panel actif est plus court que ses voisins.
 * - Mount strategy en deux phases : au boot, on monte l'actif + voisins
 *   (queries critiques en parallèle, lazy pour le reste). Après 300ms,
 *   on monte aussi les non-voisins en arrière-plan → un tap distant
 *   plus tard glisse vers un panel déjà rempli. */
export function GameTabs({ game, games, playlists, about, versions }: GameTabsProps) {
  const reduceMotion = useReduceMotionEnabled();
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();

  // Mirror du web. Composition dynamique :
  // - COLLECTION non vide → "Jeux inclus" en 1er, puis Playlists si la
  //   collection a des playlists propres.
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

  // === Translation horizontale du container des panels ===
  const translateX = useSharedValue(0);

  useEffect(() => {
    const target = -activeIndex * screenWidth;
    if (reduceMotion) {
      translateX.value = target;
    } else {
      translateX.value = withTiming(target, TIMING_CONFIG);
    }
  }, [activeIndex, screenWidth, reduceMotion, translateX]);

  // === Géométrie de l'underline (calculée en JS) ===
  const tabWidth = useMemo(
    () => (screenWidth - TABLIST_PADDING_X * 2 - TAB_GAP * (tabs.length - 1)) / tabs.length,
    [screenWidth, tabs.length],
  );

  // === Hauteurs des panels (mesurées via onLayout, interpolées) ===
  // Stockées dans un sharedValue<number[]> pour pouvoir interpoler la
  // hauteur du container en continu pendant le swipe (transition fluide
  // entre des panels de hauteurs très différentes — ex: TabAbout court
  // vs TabGames avec 24 cards).
  const tabHeights = useSharedValue<number[]>([]);

  const handlePanelLayout = useCallback(
    (index: number, e: LayoutChangeEvent) => {
      const { height } = e.nativeEvent.layout;
      const arr = [...tabHeights.value];
      while (arr.length <= index) arr.push(0);
      if (arr[index] === height) return;
      arr[index] = height;
      tabHeights.value = arr;
    },
    [tabHeights],
  );

  // === Mount strategy ===
  // Phase 1 (immédiate) : actif + voisins immédiats montés (queries
  // critiques en parallèle au boot).
  // Phase 2 (préchargement après 300ms) : on étend visitedTabs à tous
  // les tabs. Aucune pop sur tap distant ultérieur, queries en
  // arrière-plan pendant que l'utilisateur regarde le contenu initial.
  const [visitedTabs, setVisitedTabs] = useState<readonly GameTabId[]>(() => [tabs[0]]);

  useEffect(() => {
    setVisitedTabs((prev) => (prev.includes(active) ? prev : [...prev, active]));
  }, [active]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisitedTabs((prev) => {
        if (prev.length >= tabs.length) return prev;
        const set = new Set(prev);
        for (const id of tabs) set.add(id);
        return Array.from(set);
      });
    }, PRELOAD_REMAINING_TABS_MS);
    return () => clearTimeout(timer);
  }, [tabs]);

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
  // leur tap. failOffsetY([-15, 15]) : tolère le jitter vertical avant
  // d'échouer (sinon un doigt qui drift en diagonale perd le swipe).
  const swipe = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-15, 15])
    .onUpdate((e) => {
      "worklet";
      const base = -activeIndex * screenWidth;
      let next = base + e.translationX;
      const min = -(tabs.length - 1) * screenWidth;
      const max = 0;
      // Résistance 30% aux extrémités (overscroll feeling iOS).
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
  // Le container interpole simultanément translateX (position) et
  // height (hauteur du panel visible). Pendant un swipe entre 2 panels
  // de tailles très différentes, le container morph de h(lo) vers h(hi)
  // en continu — pas de saut, pas de vide en bas.
  const containerStyle = useAnimatedStyle(() => {
    const fractional = -translateX.value / screenWidth;
    const lo = Math.max(0, Math.floor(fractional));
    const hi = Math.min(tabs.length - 1, Math.ceil(fractional));
    const t = fractional - lo;
    const hLo = tabHeights.value[lo] ?? 0;
    const hHi = tabHeights.value[hi] ?? 0;
    const interpolated = hLo + (hHi - hLo) * t;
    return {
      transform: [{ translateX: translateX.value }],
      // Si la hauteur n'est pas encore mesurée (0), on laisse le natural
      // flex height. Sinon on force la hauteur interpolée.
      height: interpolated > 0 ? interpolated : undefined,
    };
  });

  // Position fractionnaire entre les onglets (0..nTabs-1). L'underline
  // glisse en continu pendant le swipe puisque tabWidth est constant
  // pour un screenWidth + tabs.length donnés.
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

      {/* overflow:hidden : seul le panel actif est visible, les voisins
          sont juste hors-cadre. */}
      <View style={{ width: screenWidth, overflow: "hidden" }} className="mt-4">
        <GestureDetector gesture={swipe}>
          <Animated.View
            style={[{ flexDirection: "row", alignItems: "flex-start" }, containerStyle]}
          >
            {tabs.map((id, idx) => (
              <View
                key={id}
                style={{ width: screenWidth, paddingHorizontal: 16 }}
                onLayout={(e) => handlePanelLayout(idx, e)}
              >
                {mountedTabs.has(id) ? panelByTab[id] : null}
              </View>
            ))}
          </Animated.View>
        </GestureDetector>
      </View>
    </View>
  );
}
