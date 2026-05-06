import { View } from "react-native";
import { Chip } from "@/components/Chip";
import { FilterSection } from "../FilterSection";

interface Item {
  id: number;
  name: string;
}

interface ChipMultiSelectSectionProps {
  title: string;
  items: Item[] | undefined;
  selectedIds: number[];
  onToggle: (id: number) => void;
}

/** Section générique multi-select à chips. Mobile : wrap-flex (vs scroll
 *  horizontal de l'ancien GenreFilterChips) — l'utilisateur voit toutes les
 *  options dans la sheet sans avoir à scroller horizontalement. */
export function ChipMultiSelectSection({
  title,
  items,
  selectedIds,
  onToggle,
}: ChipMultiSelectSectionProps) {
  if (!items || items.length === 0) return null;
  return (
    <FilterSection
      title={title}
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => (
          <Chip
            key={item.id}
            label={item.name}
            active={selectedIds.includes(item.id)}
            onPress={() => onToggle(item.id)}
          />
        ))}
      </View>
    </FilterSection>
  );
}
