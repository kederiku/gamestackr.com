import type { components } from "@gamestackr/api-types";
import { ScrollView, View } from "react-native";
import { Chip } from "./Chip";

type Genre = components["schemas"]["Genre"];

interface GenreFilterChipsProps {
  genres: Genre[];
  selectedSlugs: string[];
  onToggle: (slug: string) => void;
}

export function GenreFilterChips({ genres, selectedSlugs, onToggle }: GenreFilterChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
    >
      {genres.map((genre) => (
        <View key={genre.id}>
          <Chip
            label={genre.name}
            active={selectedSlugs.includes(genre.slug ?? "")}
            onPress={() => genre.slug && onToggle(genre.slug)}
          />
        </View>
      ))}
    </ScrollView>
  );
}
