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
  /** Ordre de référence avant tri ou filtrage local des illustrations. */
  coverSource?: readonly Game[];
}

/** Les deux présentations gardent le même ordre et les mêmes couvertures. */
export const GameResults = memo(function GameResults({
  games,
  coverSource,
  viewMode = "grid",
}: GameResultsProps) {
  const covers = useMemo(() => {
    if (!coverSource) return coverIndices(games);
    const indices = coverIndices(coverSource);
    const byId = new Map(coverSource.map((game, i) => [game.id, indices[i]]));
    return games.map((game) => byId.get(game.id));
  }, [games, coverSource]);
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
export function GameResultsSkeleton({
  viewMode = "grid",
  count,
  label = "Chargement des jeux",
}: Pick<GameResultsProps, "viewMode"> & { count?: number; label?: string }) {
  const limit = viewMode === "list" ? 4 : 12;
  const slots = Array.from({ length: Math.min(count ?? limit, limit) }, (_, i) => i);
  return (
    <div role="status" aria-label={label} aria-busy="true">
      {viewMode === "list" ? (
        <div className="space-y-2">
          {slots.map((id) => (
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
          {slots.map((i) => (
            <SkeletonCard key={i} />
          ))}
        </GameGrid>
      )}
    </div>
  );
}
