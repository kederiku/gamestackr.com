import { SlidersHorizontal } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { SearchBar } from "@/components/SearchBar";
import { RADIUS } from "@/lib/theme";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useColors } from "@/lib/useThemeSync";
import { ActiveFiltersBar } from "./ActiveFiltersBar";
import { SortMenu } from "./SortMenu";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface BrowseStickyHeaderProps {
  filters: FiltersHook;
  /** Texte préformaté du compteur (ex: "40 jeux+"). Calculé par browse.tsx
   *  en croisant `games.length` + `hasNextPage`. */
  countLabel: string;
  onOpenFilters: () => void;
}

/** Header sticky du browse mobile : SearchBar + boutons (Filtres + Tri) sur
 *  une row, puis count + filtres actifs sur une seconde row.
 *
 *  Background opaque `colors.bg` indispensable : la `FlatList` rend le
 *  header collé via `stickyHeaderIndices={[0]}`, mais sans bg explicite le
 *  contenu de la grille reste visible derrière au scroll. */
export function BrowseStickyHeader({
  filters,
  countLabel,
  onOpenFilters,
}: BrowseStickyHeaderProps) {
  const colors = useColors();

  return (
    <View
      style={{
        backgroundColor: colors.bg,
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: `${colors.bgDivider}99`,
      }}
    >
      {/* Row 1 : SearchBar (flex-1) + Filtres + Tri */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <SearchBar
            value={filters.search}
            onChangeText={filters.setSearch}
            placeholder="Rechercher un jeu"
          />
        </View>
        <Pressable
          onPress={onOpenFilters}
          accessibilityRole="button"
          accessibilityLabel="Ouvrir les filtres"
          hitSlop={8}
          android_ripple={{ color: colors.bgChipActive }}
          style={{
            backgroundColor: colors.bgChip,
            borderRadius: RADIUS.pill,
            height: 48,
            paddingHorizontal: 12,
            justifyContent: "center",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <SlidersHorizontal size={16} color={colors.text} strokeWidth={2} />
          </View>
        </Pressable>
        <SortMenu ordering={filters.applied.ordering} onChange={filters.setOrdering} />
      </View>

      {/* Row 2 : count + pills inline. Count toujours rendu, pills si actifs. */}
      <View
        style={{
          marginTop: 8,
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          rowGap: 8,
          columnGap: 12,
        }}
      >
        <Text style={{ fontSize: 13, color: colors.textMuted, flexShrink: 0 }} numberOfLines={1}>
          {countLabel}
        </Text>
        {filters.hasActiveFilters ? <ActiveFiltersBar filters={filters} /> : null}
      </View>
    </View>
  );
}
