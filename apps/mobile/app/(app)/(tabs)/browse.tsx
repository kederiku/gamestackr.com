import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { SearchX, ServerCrash } from "lucide-react-native";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { Button } from "@/components/Button";
import { BrowseStickyHeader } from "@/components/browse/BrowseStickyHeader";
import { DiscoverRow } from "@/components/browse/DiscoverRow";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { RecentlyViewedRow } from "@/components/browse/RecentlyViewedRow";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { GameCardList } from "@/components/GameCardList";
import { Skeleton } from "@/components/Skeleton";
import { GRID_GAP, GRID_PADDING } from "@/lib/dimensions";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useColors } from "@/lib/useThemeSync";
import { useDisplayPrefsStore } from "@/prefs/store";

export default function BrowseScreen() {
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - GRID_PADDING * 2 - GRID_GAP) / 2;
  const listRef = useRef<FlatList<components["schemas"]["Game"]>>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Mode d'affichage (grille vs liste) — préférence UI persistée (parité
  // web : useDisplayPrefsStore, pas un filtre URL). Selectors ciblés.
  const viewMode = useDisplayPrefsStore((s) => s.browseViewMode);
  const setViewMode = useDisplayPrefsStore((s) => s.setBrowseViewMode);

  // Scroll-to-top à chaque hydration depuis un chip externe (fiche Detail).
  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const filters = useBrowseFilters({ onParamsHydrated: scrollToTop });

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = api.useGamesInfinite(filters.filters);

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

  // Pas de `getItemLayout` : la hauteur d'une card varie (GameCardGrid avec
  // nameLines={2} peut rendre 1 ou 2 lignes selon le titre), donc une hauteur
  // fixe sous-estimait les rows et provoquait des lignes blanches au scroll
  // rapide. On laisse RN mesurer — le coût est négligeable vs le bug visuel.

  const isGrid = viewMode === "grid";

  // Rows découverte (« Vous regardiez » + « Découvrir ») : seulement quand
  // AUCUN filtre n'est actif — sinon elles parasitent les résultats filtrés.
  // Élément JSX (pas une fonction-composant inline) : RN ne remonte pas le
  // header à chaque render de l'écran.
  const listHeader = !filters.hasActiveFilters ? (
    <View style={{ gap: 16 }}>
      <RecentlyViewedRow />
      <DiscoverRow />
    </View>
  ) : null;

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
      <BrowseStickyHeader
        filters={filters}
        countLabel={countLabel}
        onOpenFilters={openFilters}
        games={games}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />
      <FlatList
        ref={listRef}
        // RN ne supporte pas le changement de numColumns à chaud : la key
        // force le remount de la liste quand on toggle grille ↔ liste.
        key={viewMode}
        data={games}
        keyExtractor={(item) => String(item.id)}
        numColumns={isGrid ? 2 : 1}
        renderItem={({ item }) =>
          isGrid ? (
            <GameCardGrid
              slug={requireSlug(item)}
              name={item.name}
              assets={item.assets}
              year={item.first_release_year}
              category={item.category}
              width={cardWidth}
            />
          ) : (
            <View style={{ paddingHorizontal: GRID_PADDING }}>
              <GameCardList game={item} />
            </View>
          )
        }
        // columnWrapperStyle est invalide quand numColumns=1 (mode liste).
        columnWrapperStyle={
          isGrid
            ? {
                gap: GRID_GAP,
                justifyContent: "flex-start",
                paddingHorizontal: GRID_PADDING,
              }
            : undefined
        }
        contentContainerStyle={{
          gap: isGrid ? 16 : 8,
          paddingTop: 16,
          paddingBottom: 32,
          flexGrow: 1,
        }}
        ListHeaderComponent={listHeader}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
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
          ) : isError ? (
            // Erreur réseau / 5xx : sans ce check, `games` serait `[]` et on
            // afficherait à tort « Aucun jeu trouvé » alors que la requête a
            // échoué (parité web).
            <EmptyState
              icon={ServerCrash}
              title="Erreur de chargement"
              description="Impossible de récupérer le catalogue pour l'instant. Vérifie ta connexion et réessaie."
              action={
                <Button label="Réessayer" variant="secondary" onPress={() => void refetch()} />
              }
            />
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
