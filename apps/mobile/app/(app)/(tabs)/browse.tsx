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

// Hauteur approximative d'une card (image portrait 2/3 + marge + 2 lignes texte).
// Légère imprécision OK : permet à RN de skipper la mesure et accélère le
// scroll sur catalogues à plusieurs centaines de jeux. cardWidth dépend du
// windowWidth — la callback recalcule pour chaque dimension de l'écran.
const TEXT_BLOCK_HEIGHT = 48; // mt-2 (8px) + 2 lignes text-sm (~40px)
const ROW_VERTICAL_GAP = 16; // contentContainerStyle.gap
const LIST_PADDING_TOP = 16;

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

  // Compteur préformaté pour le header. Évite de recalculer à chaque render.
  const countLabel = `${games.length} jeu${games.length > 1 ? "x" : ""}${hasNextPage ? "+" : ""}`;

  const openFilters = useCallback(() => setSheetOpen(true), []);

  // Lock synchrone contre les double-fires de onEndReached. RQ's
  // isFetchingNextPage ne passe à true qu'au prochain commit React — entre
  // le tap et ce commit, RN peut firer le callback 2-3 fois sur scroll
  // rapide, déclenchant autant de pages parallèles.
  const fetchingRef = useRef(false);
  const handleEndReached = useCallback(() => {
    if (fetchingRef.current || !hasNextPage || isFetchingNextPage) return;
    fetchingRef.current = true;
    void fetchNextPage().finally(() => {
      fetchingRef.current = false;
    });
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Card height = image portrait (aspect 2/3 → cardWidth × 1.5) + bloc texte.
  // Recalculé à chaque changement de cardWidth (rotation, foldable).
  const itemHeight = useMemo(() => cardWidth * 1.5 + TEXT_BLOCK_HEIGHT, [cardWidth]);
  const getItemLayout = useCallback(
    (_: ArrayLike<unknown> | null | undefined, index: number) => {
      // numColumns=2 : 2 items partagent la même row. Items à l'index 2N et
      // 2N+1 ont le même offset Y (= top de la row).
      const row = Math.floor(index / 2);
      return {
        length: itemHeight,
        offset: LIST_PADDING_TOP + row * (itemHeight + ROW_VERTICAL_GAP),
        index,
      };
    },
    [itemHeight],
  );

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      {/* Header fixe en sibling de la FlatList — PAS via ListHeaderComponent
          + stickyHeaderIndices. Avant : useBrowseFilters retourne un nouvel
          objet à chaque render, donc useCallback([filters,...]) recréait la
          fonction ListHeader à chaque keystroke, RN unmount/remount le
          header sticky, la TextInput de SearchBar perd son focus → clavier
          fermé à chaque lettre. Le sibling fixe est visuellement
          équivalent (le sticky était de toute façon constamment visible)
          et élimine au passage le bug RN sticky + removeClippedSubviews. */}
      <BrowseStickyHeader filters={filters} countLabel={countLabel} onOpenFilters={openFilters} />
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
        columnWrapperStyle={{
          gap: GRID_GAP,
          justifyContent: "flex-start",
          paddingHorizontal: GRID_PADDING,
        }}
        contentContainerStyle={{
          gap: 16,
          paddingTop: 16,
          paddingBottom: 32,
          flexGrow: 1,
        }}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        getItemLayout={getItemLayout}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        // Clavier : quand l'utilisateur a tapé dans SearchBar, le default
        // RN ("never") mange le 1er tap sur les boutons Filtres/Tri pour
        // dismiss le clavier. "handled" permet aux Pressable d'intercepter
        // directement. "on-drag" dismiss le clavier au scroll (pattern iOS
        // Photos / Twitter / Spotify search).
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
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
