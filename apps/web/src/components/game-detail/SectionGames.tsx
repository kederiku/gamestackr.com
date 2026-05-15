import type { components } from "@gamestackr/api-types";
import { GameCardGrid } from "../GameCardGrid";

type GameDetail = components["schemas"]["GameDetail"];

interface SectionGamesProps {
  game: GameDetail;
}

/** Section "Jeux inclus" — rendue seulement pour les Game de catégorie
 * COLLECTION (la route filtre la section quand la liste est vide). */
export function SectionGames({ game }: SectionGamesProps) {
  const included = game.included_games ?? [];
  if (included.length === 0) return null;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-muted">
        Cette compilation regroupe {included.length} jeu{included.length > 1 ? "x" : ""} accessible
        {included.length > 1 ? "s" : ""} individuellement.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {included.map((g) => (
          <GameCardGrid key={g.id} slug={g.slug ?? ""} name={g.name} assets={g.assets} />
        ))}
      </div>
    </div>
  );
}
