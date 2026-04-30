import { Search, X } from "lucide-react-native";
import { Pressable, TextInput, View } from "react-native";

interface SearchBarProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
}

export function SearchBar({ value, onChangeText, placeholder = "Rechercher" }: SearchBarProps) {
  return (
    <View className="flex-row items-center rounded-xl bg-bg-elevated px-3">
      <Search size={18} color="#a3a3a3" strokeWidth={2} />
      <TextInput
        testID="search-input"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#525252"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        className="ml-2 h-11 flex-1 text-base text-text"
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText("")} className="ml-2 p-1 active:opacity-60">
          <X size={16} color="#a3a3a3" strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );
}
