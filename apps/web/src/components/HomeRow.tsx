import { MAX_PER_ROW } from "@gamestackr/constants";
import { useGamesByGenre, useRecentGames } from "@/api/queries";
import type { HomeRow as HomeRowType } from "@/home/store";
import { Carousel } from "./Carousel";

interface HomeRowProps {
  row: HomeRowType;
}

export function HomeRow({ row }: HomeRowProps) {
  if (row.kind === "recent") return <RecentRow />;
  return <GenreRow slug={row.slug} title={row.title} />;
}

function RecentRow() {
  const { data, isLoading } = useRecentGames();
  const games = data?.results.slice(0, MAX_PER_ROW) ?? [];

  return (
    <section className="mb-7">
      <header className="mb-3 flex items-baseline justify-between px-4 sm:px-6 lg:px-8">
        <h2 className="font-bold text-lg text-text sm:text-xl">Récemment ajoutés</h2>
        <span className="font-medium text-text-dim text-xs">{games.length}</span>
      </header>
      <Carousel games={games} isLoading={isLoading} />
    </section>
  );
}

function GenreRow({ slug, title }: { slug: string; title: string }) {
  const { data, isLoading } = useGamesByGenre(slug);
  const games = data?.results.slice(0, MAX_PER_ROW) ?? [];

  if (!isLoading && games.length === 0) return null;

  return (
    <section className="mb-7">
      <header className="mb-3 flex items-baseline justify-between px-4 sm:px-6 lg:px-8">
        <h2 className="font-bold text-lg text-text sm:text-xl">{title}</h2>
        <span className="font-medium text-text-dim text-xs">{data?.count ? data.count : ""}</span>
      </header>
      <Carousel games={games} isLoading={isLoading} />
    </section>
  );
}
