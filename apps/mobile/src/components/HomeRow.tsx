import type { InfiniteFilters } from "@gamestackr/api-client";
import { type HomeRow as HomeRowType, MIN_GAMES_PER_ROW } from "@gamestackr/utils";
import type { Href } from "expo-router";
import { memo } from "react";
import Animated, { FadeIn } from "react-native-reanimated";
import { api } from "@/api/queries";
import { ANIMATION_DURATIONS } from "@/lib/theme";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { Carousel } from "./Carousel";
import { CreatorRow } from "./home/CreatorRow";
import { RowHeader } from "./home/RowHeader";

interface HomeRowProps {
  row: HomeRowType;
}

/**
 * Row éditoriale de la home — dispatch tag / genre / franchise / creator,
 * parité avec `apps/web/src/components/HomeRow.tsx`. Les rangs jeux passent
 * par `FilteredRow` (carousel filtré + titre cliquable vers le hub), les
 * rangs creator par `CreatorRow` (playlists du creator).
 */
function HomeRowComponent({ row }: HomeRowProps) {
  if (row.kind === "creator") {
    return <CreatorRow slug={row.slug} title={row.title} playlistsCount={row.playlistsCount} />;
  }
  if (row.kind === "tag") {
    return (
      <FilteredRow
        filters={{ ordering: "-created_at", tags: [row.id] }}
        title={row.title}
        to={`/tags/${row.slug}`}
      />
    );
  }
  if (row.kind === "genre") {
    return (
      <FilteredRow
        filters={{ ordering: "-created_at", genres: [row.id] }}
        title={row.title}
        to={`/genres/${row.slug}`}
      />
    );
  }
  return (
    <FilteredRow
      filters={{ ordering: "-created_at", franchise: row.id }}
      title={row.title}
      to={`/franchises/${row.slug}`}
    />
  );
}

interface FilteredRowProps {
  filters: InfiniteFilters;
  title: string;
  /** Chemin du hub canonique (ex: `/genres/rpg`) — rend le titre cliquable. */
  to: Href;
}

function FilteredRow({ filters, title, to }: FilteredRowProps) {
  const { games, isLoading, onLoadMore, hasNextPage, isFetchingNextPage } =
    api.useHomeRowQuery(filters);
  const reduceMotion = useReduceMotionEnabled();

  // Row trop maigre (< 10 jeux ET pas d'autre page → on a vu le total) →
  // collapse complet plutôt qu'un carousel squelettique. Pendant le loading
  // on garde la row rendue (anti-flash). Parité web (FilteredRowContent).
  if (!isLoading && games.length < MIN_GAMES_PER_ROW && !hasNextPage) return null;

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(ANIMATION_DURATIONS.normal)}
      className="mb-7"
    >
      <RowHeader title={title} count={games.length} to={to} />
      <Carousel
        games={games}
        isLoading={isLoading}
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        loop
      />
    </Animated.View>
  );
}

export const HomeRow = memo(HomeRowComponent);
