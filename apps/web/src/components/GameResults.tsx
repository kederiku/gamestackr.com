import type { Game } from "@gamestackr/api-client";
import { useMemo } from "react";
import { GameCardList } from "./browse/GameCardList";
import type { BrowseViewMode } from "./browse/ViewModeToggle";
import { GameCardGrid } from "./GameCardGrid";
import { GameGrid } from "./GameGrid";
import { coverIndices } from "./PlaceholderImage";

interface GameResultsProps {
  games: (Game & { slug: string })[];
  viewMode?: BrowseViewMode;
}

/** Les deux présentations gardent le même ordre et les mêmes couvertures. */
export function GameResults({ games, viewMode = "grid" }: GameResultsProps) {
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
}
