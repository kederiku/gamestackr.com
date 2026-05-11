import type { components } from "@gamestackr/api-types";
import { Text, useWindowDimensions, View } from "react-native";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";
import { GameCardGrid } from "../GameCardGrid";

type GameDetail = components["schemas"]["GameDetail"];

interface TabGamesProps {
  game: GameDetail;
}

/** Onglet "Jeux inclus" — rendu seulement pour les Game de catégorie
 * COLLECTION non vide. Grille 2 colonnes (parité avec le browse). */
export function TabGames({ game }: TabGamesProps) {
  const { width: windowWidth } = useWindowDimensions();
  // GameTabs ajoute déjà `px-4` (= GRID_PADDING) sur son panel parent ; on
  // calcule la largeur de carte en partant de la même formule que le browse.
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;
  const included = game.included_games ?? [];
  if (included.length === 0) return null;
  return (
    <View>
      <Text className="mb-4 text-sm text-text-muted">
        Cette compilation regroupe {included.length} jeu{included.length > 1 ? "x" : ""} accessible
        {included.length > 1 ? "s" : ""} individuellement.
      </Text>
      <View className="flex-row flex-wrap" style={{ gap: GRID_GAP }}>
        {included.map((g) => (
          <GameCardGrid
            key={g.id}
            slug={g.slug ?? ""}
            name={g.name}
            assets={g.assets}
            width={cardWidth}
          />
        ))}
      </View>
    </View>
  );
}
