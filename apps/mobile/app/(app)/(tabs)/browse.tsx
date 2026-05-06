import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ArrowDownAZ, Clock, SearchX, X } from "lucide-react-native";
import { useCallback, useMemo, useRef } from "react";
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
import { useFranchises, useGamesInfinite, useGenres, useTags } from "@/api/queries";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { GenreFilterChips } from "@/components/GenreFilterChips";
import { SearchBar } from "@/components/SearchBar";
import { Skeleton } from "@/components/Skeleton";
import { TagFilterChips } from "@/components/TagFilterChips";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";
import { useColors } from "@/lib/useThemeSync";

export default function BrowseScreen() {
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;
  const listRef = useRef<FlatList<components["schemas"]["Game"]>>(null);

  // Scroll-to-top à chaque hydration depuis un chip externe (fiche Detail).
  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const {
    search,
    setSearch,
    genreIds,
    toggleGenre,
    franchiseId,
    setFranchiseId,
    tagIds,
    toggleTag,
    ordering,
    toggleOrdering,
    clearAllFilters,
    filters,
    hasActiveFilters,
  } = useBrowseFilters({ onParamsHydrated: scrollToTop });

  const { data: genres } = useGenres();
  const { data: franchises } = useFranchises();
  const { data: tags } = useTags();

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, refetch, isRefetching } =
    useGamesInfinite(filters);

  const games = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);

  const franchiseName = useMemo(
    () => franchises?.find((f) => f.id === franchiseId)?.name,
    [franchises, franchiseId],
  );

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      <View className="px-4 pt-2 pb-3">
        <Text className="mb-3 font-bold text-2xl text-text">Explorer</Text>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Rechercher un jeu" />
        <View className="mt-3 flex-row items-center justify-between">
          <Text className="text-sm text-text-muted">
            {games.length} jeu{games.length > 1 ? "x" : ""}
            {hasNextPage ? "+" : ""}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Trier par ${ordering === "-created_at" ? "alphabétique" : "récents"}`}
            onPress={toggleOrdering}
            className="flex-row items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 active:opacity-70"
          >
            {ordering === "-created_at" ? (
              <Clock size={14} color={colors.text} strokeWidth={2} />
            ) : (
              <ArrowDownAZ size={14} color={colors.text} strokeWidth={2} />
            )}
            <Text className="font-medium text-sm text-text">
              {ordering === "-created_at" ? "Récents" : "A → Z"}
            </Text>
          </Pressable>
        </View>
        <View className="mt-3 flex-row flex-wrap items-center gap-2">
          {franchiseId !== undefined ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Retirer le filtre franchise ${franchiseName ?? franchiseId}`}
              onPress={() => setFranchiseId(undefined)}
              className="flex-row items-center gap-2 rounded-full bg-accent-muted/30 px-3 py-1.5 active:opacity-70"
            >
              <Text className="font-semibold text-accent text-xs uppercase tracking-wider">
                Franchise
              </Text>
              <Text className="font-medium text-sm text-text">{franchiseName ?? franchiseId}</Text>
              <X size={14} color={colors.text} strokeWidth={2.5} />
            </Pressable>
          ) : null}
          {hasActiveFilters ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Effacer tous les filtres"
              onPress={clearAllFilters}
              className="px-1 py-1.5 active:opacity-60"
            >
              <Text className="font-medium text-sm text-text-muted underline">
                Effacer tous les filtres
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {genres && genres.length > 0 ? (
        <View className="mb-2">
          <GenreFilterChips genres={genres} selectedIds={genreIds} onToggle={toggleGenre} />
        </View>
      ) : null}
      {tags && tags.length > 0 ? (
        <View className="mb-2">
          <TagFilterChips tags={tags} selectedIds={tagIds} onToggle={toggleTag} />
        </View>
      ) : null}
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
        // Perf : sans ces flags, RN render tous les items au mount et la
        // grille se dégrade au-delà de 30 jeux (catalogue complet > 100).
        // initialNumToRender=8 ≈ 1 viewport iPhone (4 rows × 2 cols).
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
                hasActiveFilters
                  ? "Essayez avec d'autres mots-clés ou retirez des filtres."
                  : "Le catalogue est vide pour l'instant."
              }
              action={
                hasActiveFilters ? (
                  <Button
                    label="Effacer les filtres"
                    variant="secondary"
                    onPress={clearAllFilters}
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
