import type { Game } from "@gamestackr/api-client";
import { memo, useMemo } from "react";
import { GameCardList } from "./browse/GameCardList";
import type { BrowseViewMode } from "./browse/ViewModeToggle";
import { GameCardGrid } from "./GameCardGrid";
import { GameGrid } from "./GameGrid";
import { coverIndices } from "./PlaceholderImage";
import { Skeleton, SkeletonCard } from "./Skeleton";

interface GameResultsProps {
  games: (Game & { slug: string })[];
  viewMode?: BrowseViewMode;
}

/** Les deux présentations gardent le même ordre et les mêmes couvertures. */
export const GameResults = memo(function GameResults({
  games,
  viewMode = "grid",
}: GameResultsProps) {
  const covers = useMemo(() => coverIndices(games), [games]);
  if (viewMode === "list") {
    return (
      <div className="flex flex-col gap-2">
        {games.map((game, i) => (
          <GameCardList key={game.id} game={game} illustrationIndex={covers[i]} />
        ))}
      </div>
    );
  }
  return (
    <GameGrid>
      {games.map((game, i) => (
        <GameCardGrid
          key={game.id}
          slug={game.slug}
          name={game.name}
          assets={game.assets}
          year={game.first_release_year}
          category={game.category}
          illustrationIndex={covers[i]}
        />
      ))}
    </GameGrid>
  );
});

/** Même emplacement de couverture et même vue que les jeux demandés. */
export function GameResultsSkeleton({ viewMode = "grid" }: Pick<GameResultsProps, "viewMode">) {
  return (
    <div role="status" aria-label="Chargement des jeux" aria-busy="true">
      {viewMode === "list" ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((id) => (
            <div
              key={id}
              className="flex items-center gap-3 rounded-card border border-bg-divider bg-bg-card p-3 sm:gap-5"
            >
              <Skeleton className="h-[108px] w-[72px] shrink-0 rounded-md" />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-5 w-3/4 max-w-xs" />
                <Skeleton className="h-3 w-1/2 max-w-48" />
                <Skeleton className="h-4 w-1/3 max-w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <GameGrid>
          {Array.from({ length: 12 }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: emplacements fixes
            <SkeletonCard key={i} />
          ))}
        </GameGrid>
      )}
    </div>
  );
}
