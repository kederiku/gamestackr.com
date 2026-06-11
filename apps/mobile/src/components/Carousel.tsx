import { getLoopSnapOffset, requireSlug, useTripleBuffer } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { Image } from "expo-image";
import { useEffect, useRef } from "react";
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  View,
  type ViewToken,
} from "react-native";
import { CARD_GAP, CARD_WIDTH } from "@/lib/dimensions";
import { pickAssetSource } from "@/lib/imageVariants";
import { GameCard } from "./GameCard";
import { SkeletonCard } from "./Skeleton";

type Game = components["schemas"]["Game"];
type Asset = components["schemas"]["Asset"];

const ITEM_LENGTH = CARD_WIDTH + CARD_GAP;
const PREFETCH_AHEAD = 4;

// Stables hors composant : pas de capture du render parent → pas de
// recréation par render du Carousel (utilisé 7-8× sur Home).
const carouselKeyExtractor = (item: Game, index: number) => `${index}-${item.id}`;
const carouselGetItemLayout = (_: ArrayLike<Game> | null | undefined, index: number) => ({
  length: ITEM_LENGTH,
  offset: ITEM_LENGTH * index,
  index,
});
const CarouselItemSeparator = () => <View style={{ width: CARD_GAP }} />;
const carouselRenderItem = ({ item }: { item: Game }) => (
  <GameCard
    slug={requireSlug(item)}
    name={item.name}
    assets={item.assets}
    year={item.first_release_year}
    category={item.category}
    width={CARD_WIDTH}
  />
);

interface CarouselProps {
  games: Game[];
  isLoading?: boolean;
  /** Appelée quand l'utilisateur approche du bord droit (~80%) ET qu'il y a une page suivante. */
  onLoadMore?: () => void;
  /** True tant qu'il y a une page suivante. */
  hasNextPage?: boolean;
  /** Bloque le déclenchement multiple de onLoadMore en parallèle. */
  isFetchingNextPage?: boolean;
  /** Active le seamless loop (triple-buffer) quand la pagination est épuisée
   *  ou absente. Default false : les listes statiques (ex: jeux d'une franchise
   *  sur la fiche détail) ne doivent pas boucler. */
  loop?: boolean;
}

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 50 };

function pickLibraryAsset(assets: Asset[] | undefined): Asset | undefined {
  return assets?.find((a) => a.type === "LIBRARY");
}

/** Carrousel horizontal avec deux modes (mirror du composant web) :
 *
 * 1. **Pagination** (`hasNextPage === true`) : FlatList standard. À 80%
 *    scrollé, déclenche `onLoadMore` pour pré-fetch silencieux.
 * 2. **Seamless loop** (`!hasNextPage`) : data est `[...games, ...games, ...games]`
 *    (triple-buffer partagé via `useTripleBuffer`). FlatList démarre au début
 *    du 2e bloc dès que le contentSize est connu (`onContentSizeChange`). À la
 *    fin du momentum (ou du drag pour les flicks lents), si on a dépassé le 2e
 *    bloc, on snap silencieusement (`scrollToOffset` sans animation) à la même
 *    position visuelle dans le bloc précédent → loop infini sans saut visible.
 *    On évite le snap mid-scroll qui interrompait le momentum natif et faisait
 *    blanc à l'écran.
 *
 * On n'utilise volontairement pas `react-native-reanimated-carousel` : cette
 * lib est conçue pour des carrousels page-par-page (1 item dominant à la fois),
 * pas pour du free-scroll horizontal multi-items comme ici.
 */
export function Carousel({
  games,
  isLoading = false,
  onLoadMore,
  hasNextPage = false,
  isFetchingNextPage = false,
  loop = false,
}: CarouselProps) {
  const listRef = useRef<FlatList<Game>>(null);
  const gamesRef = useRef(games);
  const prefetched = useRef<Set<string>>(new Set());
  const loadMoreRef = useRef(onLoadMore);
  const hasNextPageRef = useRef(hasNextPage);
  const isFetchingNextPageRef = useRef(isFetchingNextPage);
  const isLoopingRef = useRef(false);
  // Snap initial : on attend que le contentSize soit connu (onContentSizeChange).
  // Plus robuste qu'un setTimeout 0, qui pouvait fire avant que FlatList ait
  // mesuré ses items et placer le scroll à 0 au lieu du début du 2e bloc.
  const initialSnapDone = useRef(false);

  const { renderedItems, blockSize, isLooping } = useTripleBuffer(games, loop && !hasNextPage);

  useEffect(() => {
    gamesRef.current = games;
  }, [games]);

  useEffect(() => {
    loadMoreRef.current = onLoadMore;
    hasNextPageRef.current = hasNextPage;
    isFetchingNextPageRef.current = isFetchingNextPage;
    isLoopingRef.current = isLooping;
  }, [onLoadMore, hasNextPage, isFetchingNextPage, isLooping]);

  // Reset le flag de snap initial quand on change de set ou qu'on sort du loop.
  // biome-ignore lint/correctness/useExhaustiveDependencies: deps non lues dans le body — on s'en sert juste comme triggers de re-run
  useEffect(() => {
    initialSnapDone.current = false;
  }, [isLooping, blockSize]);

  // Prefetch d'images : refs stables (changer onViewableItemsChanged à chaud
  // throw un warning RN). Inchangé du comportement existant.
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const last = viewableItems[viewableItems.length - 1];
    if (!last) return;
    const games = gamesRef.current;
    const realLen = games.length;
    if (realLen === 0) return;
    const looping = isLoopingRef.current;
    // `last.index` indexe renderedItems (3× games en mode loop). On le ramène à
    // l'index réel via modulo.
    const lastVisible = looping ? (last.index ?? 0) % realLen : (last.index ?? 0);
    const urls: string[] = [];
    for (let i = 1; i <= PREFETCH_AHEAD; i++) {
      const next = lastVisible + i;
      // En loop on wrappe (frontière du bloc) ; en pagination on s'arrête au bord.
      if (!looping && next >= realLen) break;
      const game = games[next % realLen];
      if (!game) continue;
      const asset = pickLibraryAsset(game.assets);
      if (!asset) continue;
      const url = pickAssetSource(asset, CARD_WIDTH);
      if (!prefetched.current.has(url)) {
        prefetched.current.add(url);
        urls.push(url);
      }
    }
    if (urls.length > 0) Image.prefetch(urls);
  }).current;

  const handleContentSizeChange = (width: number) => {
    if (!isLoopingRef.current || initialSnapDone.current) return;
    const blockWidth = blockSize * ITEM_LENGTH;
    if (width <= 0 || blockWidth <= 0) return;
    listRef.current?.scrollToOffset({ offset: blockWidth, animated: false });
    initialSnapDone.current = true;
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    // Pré-fetch (mode pagination uniquement). Le snap silent du seamless loop
    // est déplacé vers onMomentumScrollEnd / onScrollEndDrag : faire scrollToOffset
    // mid-momentum interrompt le geste natif et provoque un blanc le temps que
    // FlatList recompute sa render window.
    if (isLoopingRef.current) return;
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const totalWidth = contentSize.width;
    if (
      loadMoreRef.current &&
      hasNextPageRef.current &&
      !isFetchingNextPageRef.current &&
      totalWidth > 0
    ) {
      const ratio = (contentOffset.x + layoutMeasurement.width) / totalWidth;
      if (ratio >= 0.8) loadMoreRef.current();
    }
  };

  // Snap silent du seamless loop. Branché à la fois sur onMomentumScrollEnd
  // (cas standard : flick avec inertie) et onScrollEndDrag (cas où l'utilisateur
  // lâche sans imprimer de momentum, où onMomentumScrollEnd ne fire pas).
  const handleScrollSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!isLoopingRef.current || blockSize === 0) return;
    const blockWidth = blockSize * ITEM_LENGTH;
    const target = getLoopSnapOffset(e.nativeEvent.contentOffset.x, blockWidth);
    if (target !== null) listRef.current?.scrollToOffset({ offset: target, animated: false });
  };

  if (isLoading && games.length === 0) {
    return (
      <View className="flex-row gap-3 px-4">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonCard key={i} width={CARD_WIDTH} />
        ))}
      </View>
    );
  }

  return (
    <FlatList
      ref={listRef}
      horizontal
      data={renderedItems}
      // Key composite : en mode loop on rend 3× le même array, donc l'id seul
      // n'est pas unique. On préfixe avec l'index global.
      keyExtractor={carouselKeyExtractor}
      renderItem={carouselRenderItem}
      ItemSeparatorComponent={CarouselItemSeparator}
      contentContainerStyle={{ paddingHorizontal: 20 }}
      showsHorizontalScrollIndicator={false}
      // Snap-to-item (pattern iOS Photos / App Store / Spotify) : le scroll
      // s'arrête en alignement de card au lieu de drift mid-item. Compatible
      // avec le triple-buffer : le natif snap au plus proche, puis le
      // handleScrollSettled téléporte silencieusement dans le bloc central
      // si on a dépassé.
      snapToInterval={ITEM_LENGTH}
      snapToAlignment="start"
      decelerationRate="fast"
      // Volontairement PAS de removeClippedSubviews : avec le triple-buffer du
      // seamless loop, un flick rapide unmount des items qu'on snap-télétransporte
      // dans la frame suivante, ce qui produit un blanc visible. Le coût mémoire
      // de garder ~30 items montés est négligeable.
      windowSize={11}
      initialNumToRender={6}
      maxToRenderPerBatch={8}
      onScroll={handleScroll}
      scrollEventThrottle={32}
      onMomentumScrollEnd={handleScrollSettled}
      onScrollEndDrag={handleScrollSettled}
      onContentSizeChange={handleContentSizeChange}
      getItemLayout={carouselGetItemLayout}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={VIEWABILITY_CONFIG}
    />
  );
}
