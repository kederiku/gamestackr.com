import { GameCardGrid } from "@/components/GameCardGrid";
import { GameGrid } from "@/components/GameGrid";
import { coverIndices } from "@/components/PlaceholderImage";
import type { RecentlyViewedGame } from "@/lib/useRecentlyViewed";

interface RecentlyViewedRowProps {
  items: readonly RecentlyViewedGame[];
}

export function RecentlyViewedRow({ items }: RecentlyViewedRowProps) {
  if (items.length === 0) return null;
  const covers = coverIndices(items);
  return (
    <section className="mb-6" aria-label="Jeux récemment consultés">
      <h2 className="h-display-lg mb-4">Jeux consultés récemment</h2>
      <GameGrid>
        {items.slice(0, 6).map((game, index) => (
          <GameCardGrid
            illustrationIndex={covers[index]}
            key={game.slug}
            slug={game.slug}
            name={game.name}
            assets={game.assets}
          />
        ))}
      </GameGrid>
    </section>
  );
}
