import { useGamesByTagInfinite, useRecentGamesInfinite } from "@/api/queries";
import type { HomeRow as HomeRowType } from "@/home/store";
import { Carousel } from "./Carousel";

interface HomeRowProps {
  row: HomeRowType;
}

export function HomeRow({ row }: HomeRowProps) {
  if (row.kind === "recent") return <RecentRow />;
  return <TagRow id={row.id} title={row.title} />;
}

const RECENT_CAP = 50;

function RecentRow() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useRecentGamesInfinite();
  const allGames = data?.pages.flatMap((p) => p.results) ?? [];
  const games = allGames.slice(0, RECENT_CAP);
  const capReached = allGames.length >= RECENT_CAP;
  // Une fois le cap atteint, on coupe la pagination pour activer le seamless loop.
  const effectiveHasNextPage = !capReached && hasNextPage;

  return (
    <section className="mb-7">
      <header className="mb-3 flex items-baseline justify-between px-4 sm:px-6 lg:px-8">
        <h2 className="font-bold text-lg text-text sm:text-xl">Récemment ajoutés</h2>
        <span className="font-medium text-text-dim text-xs">{games.length}</span>
      </header>
      <Carousel
        games={games}
        isLoading={isLoading}
        onLoadMore={capReached ? undefined : fetchNextPage}
        hasNextPage={effectiveHasNextPage}
        isFetchingNextPage={isFetchingNextPage}
      />
    </section>
  );
}

function TagRow({ id, title }: { id: number; title: string }) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useGamesByTagInfinite(id);
  const games = data?.pages.flatMap((p) => p.results) ?? [];

  if (!isLoading && games.length === 0) return null;

  return (
    <section className="mb-7">
      <header className="mb-3 flex items-baseline justify-between px-4 sm:px-6 lg:px-8">
        <h2 className="font-bold text-lg text-text sm:text-xl">{title}</h2>
        <span className="font-medium text-text-dim text-xs">{games.length || ""}</span>
      </header>
      <Carousel
        games={games}
        isLoading={isLoading}
        onLoadMore={fetchNextPage}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
      />
    </section>
  );
}
