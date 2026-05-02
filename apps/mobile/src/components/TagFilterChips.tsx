import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ScrollView, View } from "react-native";
import { Chip } from "./Chip";

type Tag = components["schemas"]["Tag"];

interface TagFilterChipsProps {
  tags: Tag[];
  selectedSlugs: string[];
  onToggle: (slug: string) => void;
}

export function TagFilterChips({ tags, selectedSlugs, onToggle }: TagFilterChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
    >
      {tags.filter(hasSlug).map((tag) => (
        <View key={tag.id}>
          <Chip
            label={tag.name}
            active={selectedSlugs.includes(tag.slug)}
            onPress={() => onToggle(tag.slug)}
          />
        </View>
      ))}
    </ScrollView>
  );
}
