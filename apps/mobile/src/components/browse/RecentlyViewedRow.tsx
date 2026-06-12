import { Clock } from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { GameCard } from "@/components/GameCard";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import { useColors } from "@/lib/useThemeSync";

/** Largeur des posters de la row (carousel horizontal compact). */
const CARD_WIDTH = 110;

/**
 * Row « Vous regardiez » en tête du Browse — historique AsyncStorage.
 * Miroir mobile de `apps/web/src/components/browse/RecentlyViewedRow.tsx`.
 *
 * WHY : reprise rapide après une session précédente. Affichée uniquement si
 *   l'utilisateur a un historique ET aucun filtre actif (gating fait par le
 *   caller — browse.tsx). Pas d'appel API : les jeux viennent du snapshot
 *   AsyncStorage (cf. `useRecentlyViewed`, max 10 entrées, TTL 7 jours).
 * STRUCTURE : header eyebrow « Vous regardiez » + carousel horizontal de
 *   GameCard (le web utilise une grille ; sur téléphone le carousel évite de
 *   repousser le catalogue sous la fold).
 * EDGE : retourne null tant que l'historique n'est pas hydraté (AsyncStorage
 *   async) ou s'il est vide — aucun layout shift pour les nouveaux venus.
 */
export function RecentlyViewedRow() {
  const colors = useColors();
  const { items, hydrated } = useRecentlyViewed();

  if (!hydrated || items.length === 0) return null;

  return (
    <View accessibilityLabel="Jeux récemment consultés" className="mb-1">
      <View className="mb-3 flex-row items-center gap-2 px-4">
        <Clock size={14} color={colors.textDim} strokeWidth={2} />
        <Text className="font-medium text-text-dim text-xs uppercase tracking-wider">
          Vous regardiez
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
      >
        {items.map((game) => (
          <GameCard
            key={game.slug}
            slug={game.slug}
            name={game.name}
            assets={game.assets}
            width={CARD_WIDTH}
          />
        ))}
      </ScrollView>
    </View>
  );
}
