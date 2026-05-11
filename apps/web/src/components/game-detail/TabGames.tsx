import type { components } from "@gamestackr/api-types";
import { GameCardGrid } from "../GameCardGrid";

type GameDetail = components["schemas"]["GameDetail"];

interface TabGamesProps {
  game: GameDetail;
}

/** Onglet "Jeux inclus" — rendu seulement pour les Game de catégorie
 * COLLECTION. Le tab parent (`GameTabs`) gère sa visibilité (le tab
 * n'apparaît pas si la liste est vide). */
export function TabGames({ game }: TabGamesProps) {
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
