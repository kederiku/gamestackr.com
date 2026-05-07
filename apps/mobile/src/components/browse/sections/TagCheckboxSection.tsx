import { LinearGradient } from "expo-linear-gradient";
import { Check, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useTags } from "@/api/queries";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";
import { FilterSection } from "../FilterSection";

interface TagCheckboxSectionProps {
  selectedIds: number[];
  onToggle: (id: number) => void;
}

const PAGE_SIZE = 10;

/** Filtre Tag combinant champ de recherche + checkbox-list paginée. Parité
 *  avec la version web : search bypasse la pagination, "Afficher plus"
 *  incrémente par PAGE_SIZE. */
export function TagCheckboxSection({ selectedIds, onToggle }: TagCheckboxSectionProps) {
  const [query, setQuery] = useState("");
  const [showCount, setShowCount] = useState(PAGE_SIZE);
  const { data: tags } = useTags();
  const colors = useColors();

  const filtered = useMemo(() => {
    const all = (tags ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
    const q = query.trim().toLowerCase();
    if (q.length === 0) return all;
    return all.filter((t) => t.name.toLowerCase().includes(q));
  }, [tags, query]);

  const isSearching = query.trim().length > 0;
  const visibleTags = isSearching ? filtered : filtered.slice(0, showCount);
  const remaining = isSearching ? 0 : Math.max(0, filtered.length - visibleTags.length);

  if (!tags || tags.length === 0) return null;

  return (
    <FilterSection
      title="Tag"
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
          placeholder="Chercher un tag"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Rechercher un tag"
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

      {visibleTags.length === 0 ? (
        <Text className="px-3 py-2 text-text-muted text-xs">Aucun tag</Text>
      ) : (
        <View>
          {visibleTags.map((tag) => (
            <TagCheckbox
              key={tag.id}
              name={tag.name}
              checked={selectedIds.includes(tag.id)}
              onToggle={() => onToggle(tag.id)}
            />
          ))}
        </View>
      )}

      {remaining > 0 ? (
        <Pressable
          onPress={() => setShowCount((c) => c + PAGE_SIZE)}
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

interface TagCheckboxProps {
  name: string;
  checked: boolean;
  onToggle: () => void;
}

function TagCheckbox({ name, checked, onToggle }: TagCheckboxProps) {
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
