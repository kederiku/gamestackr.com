import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { SearchX, SlidersHorizontal } from "lucide-react-native";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useGamesInfinite } from "@/api/queries";
import { Button } from "@/components/Button";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { SortMenu } from "@/components/browse/SortMenu";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { SearchBar } from "@/components/SearchBar";
import { Skeleton } from "@/components/Skeleton";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useColors } from "@/lib/useThemeSync";

export default function BrowseScreen() {
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;
  const listRef = useRef<FlatList<components["schemas"]["Game"]>>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Scroll-to-top à chaque hydration depuis un chip externe (fiche Detail).
  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const filters = useBrowseFilters({ onParamsHydrated: scrollToTop });

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, refetch, isRefetching } =
    useGamesInfinite(filters.filters);

  const games = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      <View className="px-4 pt-2 pb-3">
        <Text className="mb-3 font-bold text-2xl text-text">Explorer</Text>
        <SearchBar
          value={filters.search}
          onChangeText={filters.setSearch}
          placeholder="Rechercher un jeu"
        />
        <View className="mt-3 flex-row items-center justify-between gap-2">
          <Text className="text-sm text-text-muted">
            {games.length} jeu{games.length > 1 ? "x" : ""}
            {hasNextPage ? "+" : ""}
          </Text>
          <View className="flex-row items-center gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ouvrir les filtres"
              onPress={() => setSheetOpen(true)}
              className="flex-row items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 active:opacity-70"
            >
              <SlidersHorizontal size={14} color={colors.text} strokeWidth={2} />
              <Text className="font-medium text-sm text-text">Filtres</Text>
            </Pressable>
            <SortMenu ordering={filters.applied.ordering} onChange={filters.setOrdering} />
          </View>
        </View>
        {filters.hasActiveFilters ? (
          <View className="mt-3">
            <ActiveFiltersBar filters={filters} />
          </View>
        ) : null}
      </View>
      <FlatList
        ref={listRef}
        data={games}
        keyExtractor={(item) => String(item.id)}
        numColumns={2}
        renderItem={({ item }) => (
          <GameCardGrid
            slug={requireSlug(item)}
            name={item.name}
            assets={item.assets}
            width={cardWidth}
          />
        )}
        columnWrapperStyle={{ gap: GRID_GAP, justifyContent: "flex-start" }}
        contentContainerStyle={{
          padding: GRID_PADDING,
          gap: 16,
          paddingBottom: 32,
          flexGrow: 1,
        }}
        onEndReached={() => hasNextPage && !isFetchingNextPage && fetchNextPage()}
        onEndReachedThreshold={0.5}
        windowSize={5}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        removeClippedSubviews
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.accentTo}
            colors={[colors.accentTo]}
          />
        }
        ListEmptyComponent={
          isLoading ? (
            <BrowseSkeleton cardWidth={cardWidth} />
          ) : (
            <EmptyState
              icon={SearchX}
              title="Aucun jeu trouvé"
              description={
                filters.hasActiveFilters
                  ? "Essayez avec d'autres mots-clés ou retirez des filtres."
                  : "Le catalogue est vide pour l'instant."
              }
              action={
                filters.hasActiveFilters ? (
                  <Button
                    label="Effacer les filtres"
                    variant="secondary"
                    onPress={filters.clearAll}
                  />
                ) : undefined
              }
            />
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View className="py-4">
              <ActivityIndicator color={colors.accentTo} />
            </View>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
      <FilterSheet filters={filters} open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </SafeAreaView>
  );
}

function BrowseSkeleton({ cardWidth }: { cardWidth: number }) {
  return (
    <View className="flex-row flex-wrap gap-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={{ width: cardWidth }}>
          <Skeleton className="aspect-[2/3] rounded-lg" />
          <Skeleton style={{ marginTop: 8, height: 14, borderRadius: 4 }} />
        </View>
      ))}
    </View>
  );
}
