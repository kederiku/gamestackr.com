import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { type LayoutChangeEvent, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { tapLight } from "@/lib/haptics";
import {
  PRELOAD_REMAINING_TABS_MS,
  SWIPE_DISTANCE_THRESHOLD,
  SWIPE_VELOCITY_THRESHOLD,
  TIMING_CONFIG,
} from "./constants";
import type { GameTabId, GameTabsState } from "./useGameTabsState";

interface GameTabsPanelsProps {
  state: GameTabsState;
  games: ReactNode;
  playlists: ReactNode;
  details: ReactNode;
  versions: ReactNode;
}

/** Panels swipables. Contient le pan gesture, la stratégie de mount progressif,
 *  et la mesure des hauteurs.
 *
 *  Pattern Material Top Tabs / Apple Music :
 *  - Tap → glissement horizontal vers la cible (timing 200ms, easing Material).
 *  - Swipe → les contenus glissent en suivant le doigt ; au release : commit si
 *    seuil dépassé, sinon spring-back.
 *  - Hauteur du container = hauteur du panel actif (mesurée via onLayout). Snap
 *    au switch (pas de morphing) — évite le clipping Reanimated v4 + Fabric.
 *  - Mount strategy 2 phases : actif + voisins au boot, tous après 300ms. */
export function GameTabsPanels({
  state,
  games,
  playlists,
  details,
  versions,
}: GameTabsPanelsProps) {
  const { width: screenWidth } = useWindowDimensions();
  const { tabs, active, activeIndex, select, translateX } = state;

  // === Hauteurs des panels (mesurées via onLayout) ===
  // En React state pour que la hauteur du container soit en STYLE STATIQUE
  // (Yoga peut layout correctement les enfants suivants). `useSharedValue +
  // height animée` causait du clipping (Reanimated v4 + Fabric).
  const [tabHeights, setTabHeights] = useState<number[]>([]);

  const handlePanelLayout = useCallback((index: number, e: LayoutChangeEvent) => {
    const { height } = e.nativeEvent.layout;
    setTabHeights((prev) => {
      const arr = [...prev];
      while (arr.length <= index) arr.push(0);
      // Hausses ET baisses acceptées : un PlaylistAccordion qui se referme
      // réduit légitimement la hauteur du panel, on doit suivre.
      if (arr[index] === height) return prev;
      arr[index] = height;
      return arr;
    });
  }, []);

  // === Mount strategy ===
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

  // activeOffsetX([-10, 10]) : active dès 10px horizontaux pour "voler" le
  // touch aux Pressables enfants avant qu'ils confirment leur tap.
  // failOffsetY([-15, 15]) : tolère le jitter vertical avant d'échouer.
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

  // Le container slide horizontalement via translateX. Hauteur en style
  // statique = hauteur du panel actif (snap au switch).
  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const containerHeight = useMemo(() => {
    const activeHeight = tabHeights[activeIndex];
    if (!activeHeight) return undefined;
    return activeHeight;
  }, [tabHeights, activeIndex]);

  const panelByTab: Record<GameTabId, ReactNode> = { games, playlists, details, versions };

  // overflow:hidden : seul le panel actif est visible, les voisins hors-cadre.
  return (
    <View style={{ width: screenWidth, overflow: "hidden" }} className="mt-4">
      <GestureDetector gesture={swipe}>
        <Animated.View
          style={[
            { flexDirection: "row", alignItems: "flex-start", height: containerHeight },
            containerStyle,
          ]}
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
  );
}
