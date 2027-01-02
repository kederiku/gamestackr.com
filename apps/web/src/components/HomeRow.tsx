import type { InfiniteFilters } from "@gamestackr/api-client";
import { type HomeRow as HomeRowType, MIN_GAMES_PER_ROW } from "@gamestackr/utils";
import { memo } from "react";
import { api } from "@/api/queries";
import { LazyHomeRow } from "@/components/home/LazyHomeRow";
import { Carousel } from "./Carousel";
import { CreatorRow } from "./home/CreatorRow";
import { RowHeading } from "./home/RowHeading";

interface HomeRowProps {
  row: HomeRowType;
  /** Monte la première rangée immédiatement et indique la sélection éditoriale. */
  featured?: boolean;
}

export const HomeRow = memo(function HomeRow({ row, featured = false }: HomeRowProps) {
  if (row.kind === "creator") {
    return (
      <CreatorRow
        slug={row.slug}
        title={row.title}
        avatarUrl={row.avatarUrl}
        playlistsCount={row.playlistsCount}
      />
    );
  }
  if (row.kind === "tag") {
    return (
      <FilteredRow
        filters={{ ordering: "-created_at", tags: [row.id] }}
        title={row.title}
        to={`/tags/${row.slug}`}
        featured={featured}
      />
    );
  }
  if (row.kind === "genre") {
    return (
      <FilteredRow
        filters={{ ordering: "-created_at", genres: [row.id] }}
        title={row.title}
        to={`/genres/${row.slug}`}
        featured={featured}
      />
    );
  }
  return (
    <FilteredRow
      filters={{ ordering: "-created_at", franchise: row.id }}
      title={row.title}
      to={`/franchises/${row.slug}`}
      featured={featured}
    />
  );
});

interface FilteredRowProps {
  filters: InfiniteFilters;
  title: string;
  /** URL hub canonique (ex: `/genres/rpg`, `/franchises/the-witcher`). Rend
   *  le titre cliquable pour permettre à l'utilisateur d'explorer tous les
   *  jeux du tag/genre/franchise au-delà du carousel. */
  to: string;
  featured?: boolean;
}

/** Wrapper "lazy mount" : la row réserve sa place dans le scroll AVANT
 *  d'être montée (placeholder min-h), puis dès qu'elle entre dans le
 *  viewport on déclenche le fetch. Si le fetch revient avec 0 jeux, on
 *  collapse complètement (return null) — sans ça, on laisserait des
 *  bandes vides de 280px sur la home pour chaque tag/genre/franchise
 *  sans contenu seedé. */
function FilteredRow(props: FilteredRowProps) {
  return (
    <LazyHomeRow eager={props.featured}>
      <FilteredRowContent {...props} />
    </LazyHomeRow>
  );
}

function FilteredRowContent({ filters, title, to, featured }: FilteredRowProps) {
  const { games, isLoading, onLoadMore, hasNextPage, isFetchingNextPage } =
    api.useHomeRowQuery(filters);

  // Row trop maigre (< 10 jeux ET pas d'autre page → on a vu le total) →
  // on collapse entièrement au lieu de garder un trou de 280px. Si
  // `hasNextPage` est true, on a au moins page_size (20) jeux dispo,
  // donc on garde la row même si `games.length` n'a pas encore atteint
  // le seuil. Pendant `isLoading` on garde le placeholder (anti-flash).
  if (!isLoading && games.length < MIN_GAMES_PER_ROW && !hasNextPage) return null;

  return (
    <section className="mb-9">
      <RowHeading title={title} to={to} featured={featured} />
      <Carousel
        label={title}
        games={games}
        isLoading={isLoading}
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        loop
      />
    </section>
  );
}
