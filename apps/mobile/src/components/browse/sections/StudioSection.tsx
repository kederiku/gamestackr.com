import type { Company } from "@gamestackr/api-client";
import { Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useCompaniesByIds, useCompaniesSearch } from "@/api/queries";
import { Chip } from "@/components/Chip";
import { useColors } from "@/lib/useThemeSync";
import { FilterSection } from "../FilterSection";

interface StudioSectionProps {
  selectedIds: number[];
  onToggle: (id: number) => void;
}

/** Autocomplete unifiée studio/éditeur (dev + publisher mélangés).
 *  Equivalent du composant web, adapté RN :
 *  - TextInput au lieu de <input>.
 *  - Liste des résultats inline (pas de portal RN).
 *  - Chips actifs au-dessus du champ. */
export function StudioSection({ selectedIds, onToggle }: StudioSectionProps) {
  const [query, setQuery] = useState("");
  const search = useCompaniesSearch(query);
  const selected = useCompaniesByIds(selectedIds.length > 0 ? selectedIds : undefined);
  const colors = useColors();

  const selectedById = useMemo(() => {
    const map = new Map<number, Company>();
    for (const c of selected.data ?? []) map.set(c.id, c);
    return map;
  }, [selected.data]);

  const suggestions = useMemo(() => {
    const all = search.data?.results ?? [];
    return all.filter((c) => !selectedIds.includes(c.id));
  }, [search.data, selectedIds]);

  return (
    <FilterSection
      title="Studio / Éditeur"
      selectedCount={selectedIds.length}
      defaultOpen={selectedIds.length > 0}
    >
      {selectedIds.length > 0 ? (
        <View className="mb-3 flex-row flex-wrap gap-2">
          {selectedIds.map((id) => {
            const company = selectedById.get(id);
            return (
              <Chip
                key={id}
                label={company?.name ?? `#${id}`}
                active
                onPress={() => onToggle(id)}
              />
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
          placeholder="Chercher un studio ou éditeur"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Rechercher un studio ou éditeur"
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

      {query.trim().length >= 2 ? (
        <View className="mt-2">
          {search.isLoading ? (
            <Text className="px-3 py-2 text-text-muted text-xs">Recherche…</Text>
          ) : suggestions.length === 0 ? (
            <Text className="px-3 py-2 text-text-muted text-xs">Aucun résultat</Text>
          ) : (
            <View
              style={{
                maxHeight: 192,
                backgroundColor: `${colors.bgElevated}99`,
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              {suggestions.map((company) => (
                <Pressable
                  key={company.id}
                  onPress={() => {
                    onToggle(company.id);
                    setQuery("");
                  }}
                  style={({ pressed }) => ({
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: pressed ? colors.bgChip : "transparent",
                  })}
                >
                  <Text className="text-sm text-text">{company.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : null}
    </FilterSection>
  );
}
