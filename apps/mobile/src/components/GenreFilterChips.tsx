import type { components } from "@gamestackr/api-types";
import { ScrollView, View } from "react-native";
import { Chip } from "./Chip";

type Genre = components["schemas"]["Genre"];

interface GenreFilterChipsProps {
  genres: Genre[];
  selectedIds: number[];
  onToggle: (id: number) => void;
}

export function GenreFilterChips({ genres, selectedIds, onToggle }: GenreFilterChipsProps) {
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
            active={selectedIds.includes(genre.id)}
            onPress={() => onToggle(genre.id)}
          />
        </View>
      ))}
    </ScrollView>
  );
}
