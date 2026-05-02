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

export default function BrowseScreen() {
  const params = useLocalSearchParams<{ genre?: string; franchise?: string; tag?: string }>();
  const toast = useToast();
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 500);
  const [genreSlugs, setGenreSlugs] = useState<string[]>([]);
  const [franchiseSlug, setFranchiseSlug] = useState<string | undefined>(undefined);
  const [tagSlugs, setTagSlugs] = useState<string[]>([]);
  const [ordering, setOrdering] = useState<Ordering>("-created_at");
  const listRef = useRef<FlatList<components["schemas"]["Game"]>>(null);

  // Hydrate les filtres depuis les params URL au mount, ou quand on revient
  // sur Browse via un chip Detail (router.push avec nouveaux params).
  // Scroll-to-top à chaque changement de params pour ne pas rester au milieu
  // d'une grille déjà scrollée.
  useEffect(() => {
    if (params.genre) {
      setGenreSlugs([params.genre]);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [params.genre]);

  useEffect(() => {
    if (params.franchise) {
      setFranchiseSlug(params.franchise);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [params.franchise]);

  useEffect(() => {
    if (params.tag) {
      setTagSlugs([params.tag]);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [params.tag]);

  const { data: genres } = useGenres();
  const { data: franchises } = useFranchises();
  const { data: tags } = useTags();

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      genres: genreSlugs.length > 0 ? genreSlugs : undefined,
      franchise: franchiseSlug,
      tags: tagSlugs.length > 0 ? tagSlugs : undefined,
      ordering,
    }),
    [debouncedSearch, genreSlugs, franchiseSlug, tagSlugs, ordering],
  );

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, refetch, isRefetching } =
    useGamesInfinite(filters);

  const games = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);

  const toggleGenre = (slug: string) =>
    setGenreSlugs((current) =>
      current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug],
    );

  const toggleTag = (slug: string) =>
    setTagSlugs((current) =>
      current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug],
    );

  const toggleOrdering = () => setOrdering((o) => (o === "-created_at" ? "name" : "-created_at"));

  const totalCount = data?.pages[0]?.count ?? 0;

  const franchiseName = useMemo(
    () => franchises?.find((f) => f.slug === franchiseSlug)?.name ?? franchiseSlug,
    [franchises, franchiseSlug],
  );

  const hasActiveFilters =
    search.length > 0 || genreSlugs.length > 0 || Boolean(franchiseSlug) || tagSlugs.length > 0;

  const clearAllFilters = () => {
    setSearch("");
    setGenreSlugs([]);
    setFranchiseSlug(undefined);
    setTagSlugs([]);
    toast.show("Filtres effacés", "success");
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      <View className="px-4 pt-2 pb-3">
        <Text className="mb-3 font-bold text-2xl text-text">Explorer</Text>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Rechercher un jeu" />
        <View className="mt-3 flex-row items-center justify-between">
          <Text className="text-sm text-text-muted">
            {totalCount} jeu{totalCount > 1 ? "x" : ""}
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
          {franchiseSlug ? (
            <Pressable
              onPress={() => setFranchiseSlug(undefined)}
              className="flex-row items-center gap-2 rounded-full bg-accent-muted/30 px-3 py-1.5 active:opacity-70"
            >
              <Text className="font-semibold text-accent text-xs uppercase tracking-wider">
                Franchise
              </Text>
              <Text className="font-medium text-sm text-text">{franchiseName}</Text>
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
          <GenreFilterChips genres={genres} selectedSlugs={genreSlugs} onToggle={toggleGenre} />
        </View>
      ) : null}
      {tags && tags.length > 0 ? (
        <View className="mb-2">
          <TagFilterChips tags={tags} selectedSlugs={tagSlugs} onToggle={toggleTag} />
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
