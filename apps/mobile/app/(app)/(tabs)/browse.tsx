import { requireSlug, useDebounced } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useLocalSearchParams } from "expo-router";
import { ArrowDownAZ, Clock, SearchX, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { useToast } from "@/components/Toast";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";
import { useColors } from "@/lib/useThemeSync";

type Ordering = "name" | "-created_at";

function parseIdParam(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
}

export default function BrowseScreen() {
  const params = useLocalSearchParams<{ genre?: string; franchise?: string; tag?: string }>();
  const toast = useToast();
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 500);
  const [genreIds, setGenreIds] = useState<number[]>([]);
  const [franchiseId, setFranchiseId] = useState<number | undefined>(undefined);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [ordering, setOrdering] = useState<Ordering>("-created_at");
  const listRef = useRef<FlatList<components["schemas"]["Game"]>>(null);

  // Hydrate les filtres depuis les params URL au mount, ou quand on revient
  // sur Browse via un chip Detail (router.push avec nouveaux params).
  // Scroll-to-top à chaque changement de params pour ne pas rester au milieu
  // d'une grille déjà scrollée.
  useEffect(() => {
    const id = parseIdParam(params.genre);
    if (id !== undefined) {
      setGenreIds([id]);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [params.genre]);

  useEffect(() => {
    const id = parseIdParam(params.franchise);
    if (id !== undefined) {
      setFranchiseId(id);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [params.franchise]);

  useEffect(() => {
    const id = parseIdParam(params.tag);
    if (id !== undefined) {
      setTagIds([id]);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [params.tag]);

  const { data: genres } = useGenres();
  const { data: franchises } = useFranchises();
  const { data: tags } = useTags();

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      genres: genreIds.length > 0 ? genreIds : undefined,
      franchise: franchiseId,
      tags: tagIds.length > 0 ? tagIds : undefined,
      ordering,
    }),
    [debouncedSearch, genreIds, franchiseId, tagIds, ordering],
  );

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, refetch, isRefetching } =
    useGamesInfinite(filters);

  const games = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);

  const toggleGenre = (id: number) =>
    setGenreIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const toggleTag = (id: number) =>
    setTagIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const toggleOrdering = () => setOrdering((o) => (o === "-created_at" ? "name" : "-created_at"));

  const franchiseName = useMemo(
    () => franchises?.find((f) => f.id === franchiseId)?.name,
    [franchises, franchiseId],
  );

  const hasActiveFilters =
    search.length > 0 || genreIds.length > 0 || franchiseId !== undefined || tagIds.length > 0;

  const clearAllFilters = () => {
    setSearch("");
    setGenreIds([]);
    setFranchiseId(undefined);
    setTagIds([]);
    toast.show("Filtres effacés", "success");
  };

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
            <Pressable onPress={clearAllFilters} className="px-1 py-1.5 active:opacity-60">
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
