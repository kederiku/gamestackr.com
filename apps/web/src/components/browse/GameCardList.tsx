import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS, RELEASE_STATUS_LABELS, STATUS_TEXT_CLASS } from "@gamestackr/utils";
import { memo } from "react";
import { Link } from "react-router";
import { GameImage } from "@/components/GameImage";
import { cn } from "@/lib/cn";

type Game = components["schemas"]["Game"];

interface GameCardListProps {
  game: Game;
  illustrationIndex?: number;
}

/** Mode liste partagé entre le catalogue et les jeux d'un studio. */
function GameCardListImpl({ game, illustrationIndex }: GameCardListProps) {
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
      className="card-interactive group/card flex items-center gap-3 p-3 sm:gap-5"
    >
      <div
        aria-hidden="true"
        className="h-[108px] w-[72px] shrink-0 overflow-hidden rounded-md shadow-sm"
      >
        <GameImage
          sizes="72px"
          slug={game.slug ?? ""}
          name={game.name}
          assets={game.assets}
          illustrationIndex={illustrationIndex}
          fallbackTypes={["KEY_ART", "HERO", "BANNER"]}
          aspectRatio="portrait"
        />
      </div>
      <div className="min-w-0 flex-1 wrap-anywhere">
        <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <h3 className="font-semibold text-base text-text leading-snug group-hover/card:text-accent sm:text-lg">
            {game.name}
          </h3>
          {statusLabel ? (
            <span
              data-kind="status"
              className={cn(
                "shrink-0 rounded bg-bg-chip px-2 py-1 font-medium text-xs",
                statusTextClass,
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
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-text-muted">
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
                className="rounded bg-bg-chip px-2 py-1 text-text-muted text-xs"
              >
                {p}
              </span>
            ))}
            {platforms.length > 5 ? (
              <span
                data-kind="platform"
                className="rounded bg-bg-chip px-2 py-1 text-text-muted text-xs"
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
