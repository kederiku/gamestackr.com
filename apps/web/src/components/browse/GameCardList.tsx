import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS, RELEASE_STATUS_LABELS, STATUS_TEXT_CLASS } from "@gamestackr/utils";
import { memo } from "react";
import { Link } from "react-router";
import { GameImage } from "@/components/GameImage";
import { cn } from "@/lib/cn";

type Game = components["schemas"]["Game"];

interface GameCardListProps {
  game: Game;
}

/**
 * Carte landscape pour le mode "liste" de Browse — méta enrichies visibles.
 *
 * WHY : alternative au mode grille (`GameCardGrid`) pour les power-users qui
 *   filtrent finement et veulent voir année + genres + plateformes sans
 *   cliquer sur chaque fiche. Pattern Letterboxd diary / Steam liste / IMDb.
 *   Refonte minimal+ alignée sur les cards poster : pas de hover qui change
 *   la couleur du titre (trop vif sur une row dense), juste border + bg subtle.
 *   Eyebrow catégorie sous le titre (DLC/Extension/etc.) pour distinguer du
 *   jeu principal. Badge status (EARLY_ACCESS/BETA/CANCELLED) visible au hover
 *   à droite du titre — info contextuelle, pas critique au scan.
 *   Utilisé aussi par `StudioGamesDecadeBlock` quand viewMode = "list".
 * STRUCTURE :
 *   - `<Link>` wrapper rounded-card bg-bg-elevated + hover border subtle
 *   - Cover thumbnail 24×36 portrait (h-36 w-24, GameImage portrait 2:3)
 *   - Bloc texte flex-1 :
 *     - Titre semibold + eyebrow catégorie sous (si ≠ MAIN_GAME)
 *     - Badge status (si ≠ RELEASED), visible au hover, à droite du titre
 *     - Meta line : année + 3 premiers genres (séparateurs `·` typo)
 *     - Plateformes en mini-badges (5 max + "+N")
 * PERF : wrappée dans `memo()` (mode liste infinite scroll).
 * DEPS : `GameImage`, `Link` react-router, `memo` React, `CATEGORY_LABELS`,
 *   `RELEASE_STATUS_LABELS`, `STATUS_TEXT_CLASS`.
 */
function GameCardListImpl({ game }: GameCardListProps) {
  const genres = game.genres ?? [];
  const platforms = game.platforms ?? [];
  const categoryLabel = game.category ? CATEGORY_LABELS[game.category] : undefined;
  // Les clés de STATUS_TEXT_CLASS gatent l'affichage du badge : RELEASED
  // (état par défaut) n'a pas de classe → pas de badge en mode liste.
  const statusTextClass = game.status ? STATUS_TEXT_CLASS[game.status] : undefined;
  const statusLabel =
    statusTextClass && game.status ? RELEASE_STATUS_LABELS[game.status] : undefined;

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
        {/* Titre + badge status (hover only) sur la même row. Le badge utilise
         *  ml-auto + self-start pour s'aligner en haut à droite indépendamment
         *  de la hauteur du titre (1 ou 2 lignes). */}
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 truncate font-display font-semibold text-[15px] text-text -tracking-[0.01em] transition-colors group-hover/card:text-text">
            {game.name}
          </h3>
          {statusLabel ? (
            <span
              data-kind="status"
              className={cn(
                "shrink-0 self-start whitespace-nowrap",
                "rounded-pill border border-white/[0.06] bg-bg-chip px-2 py-0.5",
                "font-medium font-mono text-[10px] tracking-[0.04em]",
                statusTextClass ?? "text-text-muted",
                "opacity-0 transition-opacity duration-150 group-hover/card:opacity-100",
              )}
            >
              {statusLabel}
            </span>
          ) : null}
        </div>
        {/* Eyebrow catégorie sous le titre — toujours visible si ≠ MAIN_GAME. */}
        {categoryLabel ? (
          <span className="eyebrow mt-0.5 block truncate">{categoryLabel}</span>
        ) : null}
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
        {/* Plateformes en mini-chips (5 max + N). Le badge status partage
         *  bg-bg-chip avec ces chips, distingué par data-kind pour les tests. */}
        {platforms.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {platforms.slice(0, 5).map((p, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: platforms is a string[] of abbreviations, no stable id
                key={`${p}-${i}`}
                data-kind="platform"
                className="rounded-[4px] bg-bg-chip px-1.5 py-0.5 font-medium font-mono text-[10px] text-text-muted tracking-[0.04em]"
              >
                {p}
              </span>
            ))}
            {platforms.length > 5 ? (
              <span
                data-kind="platform"
                className="rounded-[4px] bg-bg-chip px-1.5 py-0.5 font-medium font-mono text-[10px] text-text-dim"
              >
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
