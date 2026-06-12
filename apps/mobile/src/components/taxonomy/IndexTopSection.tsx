import { pluralize } from "@gamestackr/utils";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { TaxonomyIndexItem } from "@/components/taxonomy/useTaxonomyIndexFilter";
import { tapLight } from "@/lib/haptics";

interface IndexTopSectionProps<T extends TaxonomyIndexItem> {
  /** Eyebrow de la section ("Top studios", "Top franchises"). */
  title: string;
  /** Top items (déjà triés par games_count par useTaxonomyIndexFilter). */
  items: ReadonlyArray<T & { slug: string }>;
  onPressItem: (item: T & { slug: string }) => void;
}

/**
 * Section « Top » des index riches (studios / franchises) — mirror pragmatique
 * de l'IndexTopPanel web : rangée horizontale de cards « nom + N jeux »,
 * affichée par le parent seulement hors recherche et au-dessus du seuil
 * showTopSection (mêmes règles que le web).
 */
export function IndexTopSection<T extends TaxonomyIndexItem>({
  title,
  items,
  onPressItem,
}: IndexTopSectionProps<T>) {
  if (items.length === 0) return null;

  return (
    <View className="mb-4">
      <View className="mb-2 px-4">
        <Text className="font-semibold text-accent-to text-xs uppercase tracking-wider">
          {title}
        </Text>
        <Text className="mt-0.5 text-text-dim text-xs">Top {items.length} par jeux référencés</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
      >
        {items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`Ouvrir ${item.name}`}
            onPress={() => {
              tapLight();
              onPressItem(item);
            }}
            className="w-36 rounded-xl bg-bg-elevated/60 p-3 active:bg-bg-elevated"
          >
            <Text numberOfLines={2} className="font-semibold text-sm text-text">
              {item.name}
            </Text>
            {typeof item.games_count === "number" && item.games_count > 0 ? (
              <Text className="mt-1 text-text-dim text-xs">
                {item.games_count} {pluralize(item.games_count, "jeu", "jeux")}
              </Text>
            ) : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
