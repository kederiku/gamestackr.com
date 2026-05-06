import type { Tag } from "@gamestackr/api-client";
import { Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useTags } from "@/api/queries";
import { Chip } from "@/components/Chip";
import { useColors } from "@/lib/useThemeSync";
import { FilterSection } from "../FilterSection";

interface TagAutocompleteSectionProps {
  selectedIds: number[];
  onToggle: (id: number) => void;
}

/** Autocomplete tag — pattern visuel identique à StudioSection mais filtrage
 *  LOCAL : `useTags()` charge déjà l'intégralité de la taxonomie, pas besoin
 *  d'endpoint serveur ni de debounce. */
export function TagAutocompleteSection({ selectedIds, onToggle }: TagAutocompleteSectionProps) {
  const [query, setQuery] = useState("");
  const { data: tags } = useTags();
  const colors = useColors();

  const tagsById = useMemo(() => {
    const map = new Map<number, Tag>();
    for (const t of tags ?? []) map.set(t.id, t);
    return map;
  }, [tags]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length === 0) return [];
    return (tags ?? [])
      .filter((t) => !selectedIds.includes(t.id) && t.name.toLowerCase().includes(q))
      .slice(0, 50);
  }, [tags, query, selectedIds]);

  return (
    <FilterSection
      title="Tag"
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      {selectedIds.length > 0 ? (
        <View className="mb-3 flex-row flex-wrap gap-2">
          {selectedIds.map((id) => {
            const tag = tagsById.get(id);
            return (
              <Chip key={id} label={tag?.name ?? `#${id}`} active onPress={() => onToggle(id)} />
            );
          })}
        </View>
      ) : null}

      <View className="relative">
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

      {query.trim().length > 0 ? (
        <View className="mt-2">
          {suggestions.length === 0 ? (
            <Text className="px-3 py-2 text-text-muted text-xs">Aucun tag</Text>
          ) : (
            <View
              style={{
                maxHeight: 192,
                backgroundColor: `${colors.bgElevated}99`,
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              {suggestions.map((tag) => (
                <Pressable
                  key={tag.id}
                  onPress={() => {
                    onToggle(tag.id);
                    setQuery("");
                  }}
                  style={({ pressed }) => ({
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: pressed ? colors.bgChip : "transparent",
                  })}
                >
                  <Text className="text-sm text-text">{tag.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : null}
    </FilterSection>
  );
}
