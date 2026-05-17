import type { components } from "@gamestackr/api-types";
import { Link } from "react-router";
import { GameImage } from "@/components/GameImage";

type Game = components["schemas"]["Game"];

interface GameCardListProps {
  game: Game;
}

/** Card landscape pour le mode "liste" de Browse. Plus de métadonnées
 * visibles qu'en mode grille : nom, année, genres (3 premiers), plateformes
 * (abréviations). Adapté au scan rapide quand l'utilisateur a beaucoup de
 * résultats à parcourir et veut des indices avant de cliquer.
 *
 * Layout : cover thumbnail 64×96 portrait à gauche + bloc texte flex-1.
 * Hover : ring accent identique au pattern GameCard pour cohérence.
 */
export function GameCardList({ game }: GameCardListProps) {
  const genres = game.genres ?? [];
  const platforms = game.platforms ?? [];

  return (
    <Link
      to={`/games/${game.slug}`}
      className="group/card flex items-center gap-4 rounded-card bg-bg-elevated/40 p-3 transition-all hover:bg-bg-elevated hover:ring-2 hover:ring-accent-to/40"
    >
      <div className="h-36 w-24 shrink-0 overflow-hidden rounded-md shadow-sm">
        <GameImage
          slug={game.slug ?? ""}
          name={game.name}
          assets={game.assets}
          aspectRatio="portrait"
        />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-semibold text-base text-text transition-colors group-hover/card:text-accent-from">
          {game.name}
        </h3>
        {/* Meta line : année + 3 premiers genres. Séparateurs `·` typo. */}
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-text-muted">
          {game.first_release_year ? (
            <span className="tabular-nums">{game.first_release_year}</span>
          ) : null}
          {genres.slice(0, 3).map((g, i) => (
            <span key={g.id} className="flex items-center gap-2">
              {i === 0 && !game.first_release_year ? null : (
                <span className="text-text-dim" aria-hidden="true">
                  ·
                </span>
              )}
              <span>{g.name}</span>
            </span>
          ))}
        </div>
        {/* Plateformes en mini-badges. Affiche les 5 premières, +N pour le reste. */}
        {platforms.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {platforms.slice(0, 5).map((p, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: platforms is a string[] of abbreviations, no stable id
                key={`${p}-${i}`}
                className="rounded bg-bg-chip px-1.5 py-0.5 font-medium text-text-muted text-xs"
              >
                {p}
              </span>
            ))}
            {platforms.length > 5 ? (
              <span className="rounded bg-bg-chip px-1.5 py-0.5 font-medium text-text-dim text-xs">
                +{platforms.length - 5}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </Link>
  );
}
