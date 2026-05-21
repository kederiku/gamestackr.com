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
      className="group/card flex items-center gap-4 rounded-card border border-white/[0.04] bg-white/[0.02] p-3 transition-[border-color,background-color,transform] duration-200 hover:-translate-y-px hover:border-white/10 hover:bg-white/[0.04]"
    >
      <div className="h-[108px] w-[72px] shrink-0 overflow-hidden rounded-md shadow-sm">
        <GameImage
          slug={game.slug ?? ""}
          name={game.name}
          assets={game.assets}
          aspectRatio="portrait"
        />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-display font-semibold text-[15px] text-text -tracking-[0.01em] transition-colors group-hover/card:text-accent-to">
          {game.name}
        </h3>
        {/* Meta line : année + 3 premiers genres. Séparateurs `·` typo en
         *  text-faint pour ne pas voler la vedette au contenu. */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[12px] text-text-muted">
          {game.first_release_year ? (
            <span className="tabular-nums">{game.first_release_year}</span>
          ) : null}
          {genres.slice(0, 3).map((g, i) => (
            <span key={g.id} className="flex items-center gap-2">
              {i === 0 && !game.first_release_year ? null : (
                <span className="text-text-faint" aria-hidden="true">
                  ·
                </span>
              )}
              <span>{g.name}</span>
            </span>
          ))}
        </div>
        {/* Plateformes en mini-chips. Affiche les 5 premières, +N pour le
         *  reste — au-delà ça déborde sur 2 lignes en mode tablet portrait. */}
        {platforms.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {platforms.slice(0, 5).map((p, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: platforms is a string[] of abbreviations, no stable id
                key={`${p}-${i}`}
                className="rounded-[4px] bg-bg-chip px-1.5 py-0.5 font-medium font-mono text-[10px] text-text-muted tracking-[0.04em]"
              >
                {p}
              </span>
            ))}
            {platforms.length > 5 ? (
              <span className="rounded-[4px] bg-bg-chip px-1.5 py-0.5 font-medium font-mono text-[10px] text-text-dim">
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
