import { HOME_RECENT_CAP } from "@gamestackr/constants";
import { useHomeRowQuery } from "@/api/queries";
import type { HomeRow as HomeRowType } from "@/home/store";
import { Carousel } from "./Carousel";

interface HomeRowProps {
  row: HomeRowType;
}

export function HomeRow({ row }: HomeRowProps) {
  if (row.kind === "recent") return <RecentRow />;
  return <TagRow id={row.id} title={row.title} />;
}

function RecentRow() {
  const { games, isLoading, onLoadMore, hasNextPage, isFetchingNextPage } = useHomeRowQuery(
    { ordering: "-created_at" },
    { cap: HOME_RECENT_CAP },
  );

  return (
    <section className="mb-7">
      <header className="mb-3 flex items-baseline justify-between px-4 sm:px-6 lg:px-8">
        <h2 className="font-bold text-lg text-text sm:text-xl">Récemment ajoutés</h2>
        <span className="font-medium text-text-dim text-xs">{games.length}</span>
      </header>
      <Carousel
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

function TagRow({ id, title }: { id: number; title: string }) {
  const { games, isLoading, onLoadMore, hasNextPage, isFetchingNextPage } = useHomeRowQuery({
    ordering: "-created_at",
    tags: [id],
  });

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
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        loop
      />
    </section>
  );
}
