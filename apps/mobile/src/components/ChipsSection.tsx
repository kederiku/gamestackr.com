import { Text, View } from "react-native";
import { Chip } from "./Chip";

/** Forme minimale attendue. Le générique `T` permet aux callers de passer
 *  des items enrichis (ex: avec un `slug`) que `onSelect` consomme directement,
 *  sans relâcher le typage côté call site. Aligné avec ChipsSection web. */
interface ChipItem {
  id: number | string;
  label: string;
}

interface ChipsSectionProps<T extends ChipItem = ChipItem> {
  title: string;
  items: T[];
  onSelect?: (item: T) => void;
}

/** Section "label + ligne de chips" pour la fiche détail d'un jeu (Genres /
 * Franchises / Tags / Studios / Publishers). Mirror du composant web pour
 * éviter de dupliquer header + flex-wrap + map(Chip) cinq fois. */
export function ChipsSection<T extends ChipItem = ChipItem>({
  title,
  items,
  onSelect,
}: ChipsSectionProps<T>) {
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
