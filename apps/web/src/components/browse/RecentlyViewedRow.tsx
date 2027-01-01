import { GameCardGrid } from "@/components/GameCardGrid";
import { GameGrid } from "@/components/GameGrid";
import type { RecentlyViewedGame } from "@/lib/useRecentlyViewed";

interface RecentlyViewedRowProps {
  items: readonly RecentlyViewedGame[];
}

export function RecentlyViewedRow({ items }: RecentlyViewedRowProps) {
  if (items.length === 0) return null;
  return (
    <section className="mb-6" aria-label="Jeux récemment consultés">
      <h2 className="h-display-lg mb-4">Jeux consultés récemment</h2>
      <GameGrid>
        {items.slice(0, 6).map((game) => (
          <GameCardGrid key={game.slug} slug={game.slug} name={game.name} assets={game.assets} />
        ))}
      </GameGrid>
    </section>
  );
}
