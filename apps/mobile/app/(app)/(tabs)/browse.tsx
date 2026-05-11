import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { SearchX } from "lucide-react-native";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useGamesInfinite } from "@/api/queries";
import { Button } from "@/components/Button";
import { BrowseStickyHeader } from "@/components/browse/BrowseStickyHeader";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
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

  // Compteur préformaté pour le sticky header. Hoist hors du JSX du
  // ListHeaderComponent pour éviter de recalculer à chaque render de la
  // FlatList.
  const countLabel = `${games.length} jeu${games.length > 1 ? "x" : ""}${hasNextPage ? "+" : ""}`;

  // ListHeaderComponent avec stickyHeaderIndices={[0]} : RN colle le
  // header au top du viewport au scroll. Suppression du titre "Explorer"
  // (le tab bar du bas affiche déjà "Explorer", redondant).
  const ListHeader = useCallback(
    () => (
      <BrowseStickyHeader
        filters={filters}
        countLabel={countLabel}
        onOpenFilters={() => setSheetOpen(true)}
      />
    ),
    [filters, countLabel],
  );

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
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
        ListHeaderComponent={ListHeader}
        stickyHeaderIndices={[0]}
        columnWrapperStyle={{
          gap: GRID_GAP,
          justifyContent: "flex-start",
          paddingHorizontal: GRID_PADDING,
        }}
        contentContainerStyle={{
          gap: 16,
          paddingBottom: 32,
          flexGrow: 1,
        }}
        onEndReached={() => hasNextPage && !isFetchingNextPage && fetchNextPage()}
        onEndReachedThreshold={0.5}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        // PAS de `removeClippedSubviews` ni `windowSize` agressif : combiné
        // avec `stickyHeaderIndices={[0]}`, ces optims cassent le hit-testing
        // des Pressable du sticky header après un scroll (le natif détache
        // les vues "clippées" et oublie de réattacher correctement les
        // listeners — bug RN documenté). Symptôme : on tap sur "Filtres" ou
        // sur le menu de tri après avoir scrollé → rien ne se passe.
        // À ~175 jeux le gain mémoire est marginal — on garde la liste
        // virtualisée via `initialNumToRender` / `maxToRenderPerBatch` qui
        // ne touchent pas au hit-testing.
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
    <View className="flex-row flex-wrap gap-3 px-4">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={{ width: cardWidth }}>
          <Skeleton className="aspect-[2/3] rounded-lg" />
          <Skeleton style={{ marginTop: 8, height: 14, borderRadius: 4 }} />
        </View>
      ))}
    </View>
  );
}
