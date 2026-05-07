import { ChevronDown, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useColors } from "@/lib/useThemeSync";
import { CheckboxRow } from "../CheckboxRow";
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
      <View className="relative mb-3">
        <Search
          size={16}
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
            paddingLeft: 38,
            paddingRight: 38,
            paddingVertical: 10,
            fontSize: 14,
          }}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery("")}
            hitSlop={8}
            style={{ position: "absolute", right: 10, top: 10, padding: 4 }}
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
        // Aligné à droite avec une marge top généreuse pour respirer après
        // la liste de checkboxes. Pattern children-as-function + View
        // interne pour garantir le row layout sur Android (cf. fix
        // FilterSection / CheckboxRow).
        <View style={{ marginTop: 16, alignItems: "flex-end" }}>
          <Pressable
            onPress={() => setShowCount((c) => c + pageSize)}
            accessibilityRole="button"
            accessibilityLabel={`Afficher plus, ${remaining} restants`}
            android_ripple={{ color: colors.bgChipActive }}
          >
            {({ pressed }) => (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingVertical: 8,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  backgroundColor: pressed ? colors.bgChipActive : colors.bgChip,
                }}
              >
                <Text style={{ color: colors.accentTo, fontSize: 13, fontWeight: "500" }}>
                  Afficher plus ({remaining})
                </Text>
                <ChevronDown size={14} color={colors.accentTo} strokeWidth={2.5} />
              </View>
            )}
          </Pressable>
        </View>
      ) : null}
    </FilterSection>
  );
}
