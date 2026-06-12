import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";
import { tapLight } from "@/lib/haptics";
import { GameCardGrid } from "../GameCardGrid";

type GameDetail = components["schemas"]["GameDetail"];

interface TabGamesProps {
  game: GameDetail;
}

// 24 = 12 lignes × 2 colonnes : couvre la majorité des compilations
// (Halo MCC, Final Fantasy I-VI, …) sans rendre 100+ cards à l'ouverture
// pour les très grosses (Atari 50, etc.). Au-delà : bouton "Voir plus".
const INITIAL_VISIBLE = 24;

/** Onglet "Jeux inclus" — rendu seulement pour les Game de catégorie
 * COLLECTION non vide. Grille 2 colonnes (parité avec le browse). */
export function TabGames({ game }: TabGamesProps) {
  const { width: windowWidth } = useWindowDimensions();
  // GameTabs ajoute déjà `px-4` (= GRID_PADDING) sur son panel parent ; on
  // calcule la largeur de carte en partant de la même formule que le browse.
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;
  // Filtre les jeux sans slug AVANT le comptage (parité SectionGames web) :
  // un GameMini sans slug produirait un lien cassé, et la phrase d'intro doit
  // compter ce qui est réellement rendu.
  const included = (game.included_games ?? []).filter(hasSlug);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  if (included.length === 0) return null;
  const visible = included.slice(0, visibleCount);
  const remaining = included.length - visible.length;
  return (
    <View>
      <Text className="mb-4 text-sm text-text-muted">
        Cette compilation regroupe {included.length} {pluralize(included.length, "jeu", "jeux")}{" "}
        {pluralize(included.length, "accessible")} individuellement.
      </Text>
      <View className="flex-row flex-wrap" style={{ gap: GRID_GAP }}>
        {visible.map((g) => (
          <GameCardGrid
            key={g.id}
            slug={g.slug}
            name={g.name}
            assets={g.assets}
            category={g.category}
            width={cardWidth}
          />
        ))}
      </View>
      {remaining > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Voir ${Math.min(remaining, INITIAL_VISIBLE)} jeux de plus`}
          onPress={() => {
            tapLight();
            setVisibleCount((c) => c + INITIAL_VISIBLE);
          }}
          hitSlop={8}
          className="mt-4 self-center rounded-full border border-bg-divider px-5 py-2 active:opacity-70"
        >
          <Text className="font-medium text-sm text-text">
            Voir {Math.min(remaining, INITIAL_VISIBLE)} de plus
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
