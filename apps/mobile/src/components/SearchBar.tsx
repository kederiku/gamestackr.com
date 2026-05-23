import { Search, X } from "lucide-react-native";
import { Pressable, TextInput, View } from "react-native";
import { useColors } from "@/lib/useThemeSync";

interface SearchBarProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
}

export function SearchBar({ value, onChangeText, placeholder = "Rechercher" }: SearchBarProps) {
  const colors = useColors();
  return (
    <View className="flex-row items-center rounded-xl bg-bg-elevated px-4">
      <Search size={18} color={colors.textMuted} strokeWidth={2} />
      <TextInput
        testID="search-input"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textDim}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        // fontSize 16 explicite : sous 16px iOS Safari zoom le viewport au
        // focus sur un TextInput, comportement universel à éviter.
        style={{ fontSize: 16 }}
        className="ml-2 h-12 flex-1 text-text"
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Effacer la recherche"
          hitSlop={8}
          onPress={() => onChangeText("")}
          className="ml-2 p-1 active:opacity-60"
        >
          <X size={16} color={colors.textMuted} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );
}
