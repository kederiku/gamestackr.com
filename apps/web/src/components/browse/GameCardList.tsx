import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { Link } from "react-router";
import { GameImage } from "@/components/GameImage";

type Game = components["schemas"]["Game"];

interface GameCardListProps {
  game: Game;
}

/**
 * Carte landscape pour le mode "liste" de Browse — méta enrichies visibles.
 *
 * WHY : alternative au mode grille (`GameCardGrid`) pour les power-users qui
 *   filtrent finement et veulent voir année + genres + plateformes sans
 *   cliquer sur chaque fiche. Pattern emprunté à Letterboxd diary / Steam
 *   liste / IMDb advanced search. Trade-off accepté vs mode grille :
 *   moins de jeux visibles par viewport (~5 vs 30) mais beaucoup plus
 *   d'info par item — adapté au comparateur (l'utilisateur scrolle moins
 *   mais prend plus de décisions par scroll).
 *   Utilisé aussi par `StudioGamesDecadeBlock` quand viewMode = "list" sur
 *   la fiche studio — comportement identique cross-page.
 * STRUCTURE :
 *   - `<Link>` wrapper rounded-card bg-bg-elevated + hover ring accent
 *   - Cover thumbnail 24×36 portrait (h-36 w-24, GameImage portrait 2:3)
 *   - Bloc texte flex-1 :
 *     - Titre semibold base, hover color accent-from
 *     - Meta line : année + 3 premiers genres (séparateurs `·` typo)
 *     - Plateformes en mini-badges (5 max visibles + "+N" si plus, sinon
 *       le badge group bouffe trop de width)
 * DEPS : `GameImage` (composant racine, cover), `Link` react-router,
 *   `memo` React, aucune query (data déjà nested dans la prop `game`).
 * PERF : wrappée dans `memo()` car utilisée dans le mode liste de Browse
 *   (100+ cards possibles en scroll infini). Même justification que
 *   `GameCardGrid`.
 */
function GameCardListImpl({ game }: GameCardListProps) {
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

export const GameCardList = memo(GameCardListImpl);
