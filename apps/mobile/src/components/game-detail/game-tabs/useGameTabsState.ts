import { useTabs } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useEffect, useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { type SharedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { TIMING_CONFIG } from "./constants";

export type GameTabId = "games" | "playlists" | "about" | "versions";

type GameDetail = components["schemas"]["GameDetail"];

export interface GameTabsState {
  tabs: readonly [GameTabId, ...GameTabId[]];
  active: GameTabId;
  activeIndex: number;
  select: (id: GameTabId) => void;
  isActive: (id: GameTabId) => boolean;
  /** SharedValue de la position horizontale du container des panels, utilisée
   *  par le tablist pour positionner l'underline en continu pendant le swipe. */
  translateX: SharedValue<number>;
}

/** Hook partagé entre `<GameTablist>` et `<GameTabsPanels>`. Hoisté à ce
 *  niveau pour permettre `ScrollView.stickyHeaderIndices` côté consommateur
 *  (tablist sticky natif) : le tablist doit être enfant direct de la
 *  ScrollView, ce qui impose de le séparer des panels. Toute la logique
 *  tabs/translateX vit ici. */
export function useGameTabsState(game: GameDetail): GameTabsState {
  const reduceMotion = useReduceMotionEnabled();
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

  // Translation horizontale du container des panels. Pilotée par : (a) tap sur
  // un tab → useEffect ci-dessous, (b) pan gesture → onUpdate dans Panels.
  const translateX = useSharedValue(0);

  useEffect(() => {
    const target = -activeIndex * screenWidth;
    if (reduceMotion) {
      translateX.value = target;
    } else {
      translateX.value = withTiming(target, TIMING_CONFIG);
    }
  }, [activeIndex, screenWidth, reduceMotion, translateX]);

  return { tabs, active, activeIndex, select, isActive, translateX };
}
