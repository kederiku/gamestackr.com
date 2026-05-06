import { Text, View } from "react-native";
import { Chip } from "./Chip";

interface ChipItem {
  id: number | string;
  label: string;
}

interface ChipsSectionProps {
  title: string;
  items: ChipItem[];
  onSelect?: (item: ChipItem) => void;
}

/** Section "label + ligne de chips" pour la fiche détail d'un jeu (Genres /
 * Franchises / Tags / Studios / Publishers). Mirror du composant web pour
 * éviter de dupliquer header + flex-wrap + map(Chip) cinq fois. */
export function ChipsSection({ title, items, onSelect }: ChipsSectionProps) {
  if (items.length === 0) return null;
  return (
    <View className="mt-5">
      <Text className="mb-2 text-sm text-text-muted">{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => (
          <Chip
            key={item.id}
            label={item.label}
            onPress={onSelect ? () => onSelect(item) : undefined}
          />
        ))}
      </View>
    </View>
  );
}
