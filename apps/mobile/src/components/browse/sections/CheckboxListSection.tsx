import { LinearGradient } from "expo-linear-gradient";
import { Check, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";
import { FilterSection } from "../FilterSection";

interface Item {
  id: number;
  name: string;
}

interface CheckboxListSectionProps {
  title: string;
  items: Item[] | undefined;
  selectedIds: number[];
  onToggle: (id: number) => void;
  searchPlaceholder?: string;
  pageSize?: number;
}

const DEFAULT_PAGE_SIZE = 10;

/** Section générique mobile : recherche + checkbox-list paginée. Parité avec
 *  la version web. Powers Genre / Tag / Studio dans le FilterSheet. */
export function CheckboxListSection({
  title,
  items,
  selectedIds,
  onToggle,
  searchPlaceholder = "Chercher",
  pageSize = DEFAULT_PAGE_SIZE,
}: CheckboxListSectionProps) {
  const [query, setQuery] = useState("");
  const [showCount, setShowCount] = useState(pageSize);
  const colors = useColors();

  const filtered = useMemo(() => {
    const all = (items ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
    const q = query.trim().toLowerCase();
    if (q.length === 0) return all;
    return all.filter((it) => it.name.toLowerCase().includes(q));
  }, [items, query]);

  const isSearching = query.trim().length > 0;
  const visibleItems = isSearching ? filtered : filtered.slice(0, showCount);
  const remaining = isSearching ? 0 : Math.max(0, filtered.length - visibleItems.length);

  if (!items || items.length === 0) return null;

  return (
    <FilterSection
      title={title}
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      <View className="relative mb-2">
        <Search
          size={14}
          color={colors.textMuted}
          style={{ position: "absolute", left: 12, top: 12 }}
        />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={searchPlaceholder}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={searchPlaceholder}
          style={{
            backgroundColor: colors.bgChip,
            color: colors.text,
            borderRadius: 999,
            paddingLeft: 36,
            paddingRight: 36,
            paddingVertical: 8,
            fontSize: 14,
          }}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery("")}
            style={{ position: "absolute", right: 12, top: 8, padding: 4 }}
            accessibilityLabel="Effacer la recherche"
          >
            <X size={14} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {visibleItems.length === 0 ? (
        <Text className="px-3 py-2 text-text-muted text-xs">Aucun résultat</Text>
      ) : (
        <View>
          {visibleItems.map((item) => (
            <CheckboxRow
              key={item.id}
              name={item.name}
              checked={selectedIds.includes(item.id)}
              onToggle={() => onToggle(item.id)}
            />
          ))}
        </View>
      )}

      {remaining > 0 ? (
        <Pressable
          onPress={() => setShowCount((c) => c + pageSize)}
          accessibilityRole="button"
          accessibilityLabel={`Afficher plus, ${remaining} restants`}
          style={({ pressed }) => ({
            marginTop: 8,
            paddingVertical: 8,
            borderRadius: 6,
            backgroundColor: pressed ? `${colors.bgChip}99` : "transparent",
            alignItems: "center",
          })}
        >
          <Text className="font-medium text-accent-to text-sm">Afficher plus ({remaining})</Text>
        </Pressable>
      ) : null}
    </FilterSection>
  );
}

interface CheckboxRowProps {
  name: string;
  checked: boolean;
  onToggle: () => void;
}

function CheckboxRow({ name, checked, onToggle }: CheckboxRowProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={name}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 8,
        paddingHorizontal: 6,
        borderRadius: 6,
        backgroundColor: pressed ? `${colors.bgChip}99` : "transparent",
      })}
    >
      {checked ? (
        <LinearGradient
          colors={[...GRADIENT_COLORS]}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={{
            width: 16,
            height: 16,
            borderRadius: 4,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={11} color="#ffffff" strokeWidth={3} />
        </LinearGradient>
      ) : (
        <View
          style={{
            width: 16,
            height: 16,
            borderRadius: 4,
            borderWidth: 2,
            borderColor: `${colors.textMuted}66`,
            backgroundColor: "transparent",
          }}
        />
      )}
      <Text className="flex-1 text-sm text-text" numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}
