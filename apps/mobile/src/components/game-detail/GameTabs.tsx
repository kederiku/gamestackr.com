import { useTabs } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";
import { tapLight } from "@/lib/haptics";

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

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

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
            className="relative px-3 py-3"
          >
            <Text className={`font-medium text-sm ${isActive(id) ? "text-text" : "text-text-dim"}`}>
              {LABELS[id]}
            </Text>
            {isActive(id) ? (
              <View className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-accent-from" />
            ) : null}
          </Pressable>
        ))}
      </View>

      <GestureDetector gesture={swipe}>
        <View className="mt-4 px-4">
          {tabs.includes("games") ? (
            <View style={{ display: active === "games" ? "flex" : "none" }}>{games}</View>
          ) : null}
          {tabs.includes("playlists") ? (
            <View style={{ display: active === "playlists" ? "flex" : "none" }}>{playlists}</View>
          ) : null}
          <View style={{ display: active === "about" ? "flex" : "none" }}>{about}</View>
          <View style={{ display: active === "versions" ? "flex" : "none" }}>{versions}</View>
        </View>
      </GestureDetector>
    </View>
  );
}
