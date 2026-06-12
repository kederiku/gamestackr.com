import { useRouter } from "expo-router";
import { Compass } from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { Chip } from "@/components/Chip";
import { useColors } from "@/lib/useThemeSync";

/** Liens vers les 6 index taxonomies existants (routes Expo Router). */
const DISCOVER_LINKS = [
  { label: "Genres", path: "/genres" },
  { label: "Plateformes", path: "/platforms" },
  { label: "Studios", path: "/studios" },
  { label: "Franchises", path: "/franchises" },
  { label: "Tags", path: "/tags" },
  { label: "Classifications", path: "/age-ratings" },
] as const;

/**
 * Section « Découvrir » du Browse — chips horizontaux vers les index
 * taxonomies (Genres, Plateformes, Studios, Franchises, Tags,
 * Classifications).
 *
 * WHY : équivalent mobile du Footer web (TAXONOMY_INDEX_LINKS) — sans elle,
 *   le seul chemin vers ces écrans d'index est un deep link. Affichée en tête
 *   du Browse quand aucun filtre n'est actif (gating fait par le caller).
 * DEPS : `Chip` (haptics inclus), `useRouter` push vers les routes d'index.
 */
export function DiscoverRow() {
  const router = useRouter();
  const colors = useColors();

  return (
    <View accessibilityLabel="Découvrir les index du catalogue" className="mb-1">
      <View className="mb-3 flex-row items-center gap-2 px-4">
        <Compass size={14} color={colors.textDim} strokeWidth={2} />
        <Text className="font-medium text-text-dim text-xs uppercase tracking-wider">
          Découvrir
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        {DISCOVER_LINKS.map((link) => (
          <Chip key={link.path} label={link.label} onPress={() => router.push(link.path)} />
        ))}
      </ScrollView>
    </View>
  );
}
