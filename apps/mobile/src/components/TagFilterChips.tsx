import type { components } from "@gamestackr/api-types";
import { ScrollView, View } from "react-native";
import { Chip } from "./Chip";

type Tag = components["schemas"]["Tag"];

interface TagFilterChipsProps {
  tags: Tag[];
  selectedIds: number[];
  onToggle: (id: number) => void;
}

export function TagFilterChips({ tags, selectedIds, onToggle }: TagFilterChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
    >
      {tags.map((tag) => (
        <View key={tag.id}>
          <Chip
            label={tag.name}
            active={selectedIds.includes(tag.id)}
            onPress={() => onToggle(tag.id)}
          />
        </View>
      ))}
    </ScrollView>
  );
}
