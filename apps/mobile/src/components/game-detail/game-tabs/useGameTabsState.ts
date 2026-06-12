import { useTabs } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useEffect, useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { type SharedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { TIMING_CONFIG } from "./constants";

// "details" (et non "about") : aligné sur l'id de section web (`?tab=details`,
// ancre `#section-details` dans games.$slug.tsx) pour un futur deep-link partagé.
export type GameTabId = "games" | "playlists" | "details" | "versions";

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

  // Mirror du web (games.$slug.tsx filtre les sections playlists/versions
  // vides pour toutes les catégories). Composition dynamique :
  // - COLLECTION non vide → "Jeux inclus" en 1er.
  // - Playlists seulement si le jeu en a (toutes catégories, plus seulement
  //   COLLECTION).
  // - Versions seulement si releases OU age_ratings : la "Classification
  //   détaillée" vit dans TabVersions côté mobile (web : SectionDetails),
  //   on ne la perd pas pour un jeu classifié sans release référencée.
  // - "details" toujours présent → le tuple n'est jamais vide.
  const tabs = useMemo<readonly [GameTabId, ...GameTabId[]]>(() => {
    const hasPlaylists = (game.playlists_count ?? 0) > 0;
    const hasVersionsContent =
      (game.releases?.length ?? 0) > 0 || (game.age_ratings?.length ?? 0) > 0;
    const isCollection = game.category === "COLLECTION" && (game.included_games?.length ?? 0) > 0;
    const result: GameTabId[] = [];
    if (isCollection) result.push("games");
    if (hasPlaylists) result.push("playlists");
    result.push("details");
    if (hasVersionsContent) result.push("versions");
    // Cast sûr : "details" est poussé inconditionnellement, le tableau n'est
    // jamais vide (le tuple non-vide est exigé par useTabs).
    return result as [GameTabId, ...GameTabId[]];
  }, [game.category, game.included_games, game.playlists_count, game.releases, game.age_ratings]);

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
