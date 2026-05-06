import { requireSlug } from "@gamestackr/api-client";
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

interface CarouselProps {
  games: Game[];
  isLoading?: boolean;
  /** Appelée quand l'utilisateur approche du bord droit (~80%) ET qu'il y a une page suivante. */
  onLoadMore?: () => void;
  /** True tant qu'il y a une page suivante. False = active le seamless loop (triple-buffer). */
  hasNextPage?: boolean;
  /** Bloque le déclenchement multiple de onLoadMore en parallèle. */
  isFetchingNextPage?: boolean;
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
 *    (triple-buffer). FlatList démarre au début du 2e bloc. À la **fin du
 *    momentum** (`onMomentumScrollEnd`), si on a dépassé le 2e bloc, on snap
 *    silencieusement (`scrollToOffset` sans animation) à la même position
 *    visuelle dans le bloc précédent → loop infini sans saut. On évite le snap
 *    mid-scroll qui interrompait le momentum natif et faisait blanc à l'écran.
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
}: CarouselProps) {
  const listRef = useRef<FlatList<Game>>(null);
  const gamesRef = useRef(games);
  const prefetched = useRef<Set<string>>(new Set());
  const loadMoreRef = useRef(onLoadMore);
  const hasNextPageRef = useRef(hasNextPage);
  const isFetchingNextPageRef = useRef(isFetchingNextPage);
  const isLoopingRef = useRef(false);

  const isLooping = !hasNextPage && games.length > 0;
  const renderedData = isLooping ? [...games, ...games, ...games] : games;
  const blockSize = games.length;

  useEffect(() => {
    gamesRef.current = games;
  }, [games]);

  useEffect(() => {
    loadMoreRef.current = onLoadMore;
    hasNextPageRef.current = hasNextPage;
    isFetchingNextPageRef.current = isFetchingNextPage;
    isLoopingRef.current = isLooping;
  }, [onLoadMore, hasNextPage, isFetchingNextPage, isLooping]);

  // Prefetch d'images : refs stables (changer onViewableItemsChanged à chaud
  // throw un warning RN). Inchangé du comportement existant.
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const last = viewableItems[viewableItems.length - 1];
    if (!last) return;
    const lastVisible = last.index ?? 0;
    const upcoming = gamesRef.current.slice(lastVisible + 1, lastVisible + 1 + PREFETCH_AHEAD);
    const urls: string[] = [];
    for (const game of upcoming) {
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

  // Snap au début du 2e bloc à l'activation du loop. setTimeout 0 pour
  // attendre que FlatList ait calculé son contentSize.
  useEffect(() => {
    if (!isLooping || blockSize === 0) return;
    const offset = blockSize * ITEM_LENGTH;
    const t = setTimeout(() => {
      listRef.current?.scrollToOffset({ offset, animated: false });
    }, 0);
    return () => clearTimeout(t);
  }, [isLooping, blockSize]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    // Pré-fetch (mode pagination uniquement). Le snap silent du seamless loop
    // est déplacé vers onMomentumScrollEnd : faire scrollToOffset mid-momentum
    // interrompt le geste natif et provoque un blanc le temps que FlatList
    // recompute sa render window.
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

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!isLoopingRef.current || blockSize === 0) return;
    const offsetX = e.nativeEvent.contentOffset.x;
    const blockWidth = blockSize * ITEM_LENGTH;
    if (offsetX >= 2 * blockWidth) {
      listRef.current?.scrollToOffset({ offset: offsetX - blockWidth, animated: false });
    } else if (offsetX <= 0) {
      listRef.current?.scrollToOffset({ offset: blockWidth, animated: false });
    }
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
      data={renderedData}
      // Key composite : en mode loop on rend 3× le même array, donc l'id seul
      // n'est pas unique. On préfixe avec l'index global.
      keyExtractor={(item, index) => `${index}-${item.id}`}
      renderItem={({ item }) => (
        <GameCard
          slug={requireSlug(item)}
          name={item.name}
          assets={item.assets}
          width={CARD_WIDTH}
        />
      )}
      ItemSeparatorComponent={() => <View style={{ width: CARD_GAP }} />}
      contentContainerStyle={{ paddingHorizontal: 16 }}
      showsHorizontalScrollIndicator={false}
      // Volontairement PAS de removeClippedSubviews : avec le triple-buffer du
      // seamless loop, un flick rapide unmount des items qu'on snap-télétransporte
      // dans la frame suivante, ce qui produit un blanc visible. Le coût mémoire
      // de garder ~30 items montés est négligeable.
      windowSize={11}
      initialNumToRender={6}
      maxToRenderPerBatch={8}
      onScroll={handleScroll}
      scrollEventThrottle={32}
      onMomentumScrollEnd={handleMomentumEnd}
      getItemLayout={(_, index) => ({
        length: ITEM_LENGTH,
        offset: ITEM_LENGTH * index,
        index,
      })}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={VIEWABILITY_CONFIG}
    />
  );
}
