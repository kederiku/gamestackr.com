/**
 * Résultats du modal `GlobalSearch` — 4 sections (Jeux, Studios, Créateurs, Franchises).
 *
 * WHY : composant qui rend les 4 sections groupées de résultats avec
 *   highlighting des termes matched (mark) et navigation clavier indexée.
 *   `cursor` incrémental track les indices linéaires across sections pour
 *   que ↑↓ navigue de manière continue (pas par section).
 * Chaque résultat possède un identifiant pour aria-activedescendant
 * et s’active au clic, au toucher ou au clavier.
 */

import { gameCategoryLabel } from "@gamestackr/utils";
import { ChevronRight, Film, Gamepad2, Library, Users } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { highlightMatch } from "@/lib/highlightMatch";
import { GameImage } from "../GameImage";
import { coverIndices } from "../PlaceholderImage";
import { InitialBadge, SectionWrapper } from "./internals";
import type { SearchResults } from "./useGlobalSearchData";

interface GlobalSearchResultsProps {
  results: SearchResults;
  query: string;
  highlightedIdx: number;
  onHover: (idx: number) => void;
  onNavigate: (kind: string, slug: string) => void;
  listboxId: string;
}

export function GlobalSearchResults({
  results,
  query,
  highlightedIdx,
  onHover,
  onNavigate,
  listboxId,
}: GlobalSearchResultsProps) {
  const covers = coverIndices(results.games);
  let cursor = 0;

  /** Generic renderSection : un item doit avoir au moins `slug?` + `name`.
   *  `slug?` (optionnel) au lieu de `slug` (requis) pour matcher
   *  GameListSerializer où le slug est techniquement nullable côté
   *  OpenAPI. Pour les autres types (Company/Creator/Franchise) le slug
   *  est requis donc compatible. */
  const renderSection = <T extends { slug?: string; name: string }>(
    title: string,
    icon: typeof Library,
    items: T[],
    kind: string,
    renderVisual?: (item: T, index: number) => ReactNode,
    renderMeta?: (item: T) => ReactNode,
  ) => {
    if (items.length === 0) return null;
    const baseCursor = cursor;
    cursor += items.length;
    return (
      <SectionWrapper title={title} icon={icon} count={items.length}>
        {items.map((item, i) => {
          const idx = baseCursor + i;
          const isHighlighted = idx === highlightedIdx;
          const slug = item.slug ?? "";
          return (
            <button
              key={`${kind}-${slug}`}
              type="button"
              role="option"
              aria-selected={isHighlighted}
              id={`${listboxId}-option-${idx}`}
              onClick={() => onNavigate(kind, slug)}
              onMouseEnter={() => onHover(idx)}
              className={cn(
                "group/item flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
                isHighlighted && "bg-bg-chip/80",
              )}
            >
              {renderVisual ? renderVisual(item, i) : <InitialBadge name={item.name} kind={kind} />}
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 wrap-anywhere font-medium text-sm text-text">
                  {highlightMatch(item.name, query)}
                </p>
                {renderMeta ? renderMeta(item) : null}
              </div>
              <ChevronRight
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className={cn(
                  "hidden shrink-0 transition-opacity sm:block",
                  isHighlighted
                    ? "text-accent opacity-100"
                    : "text-text-dim opacity-0 group-hover/item:opacity-100",
                )}
              />
            </button>
          );
        })}
      </SectionWrapper>
    );
  };

  return (
    <div>
      {renderSection(
        "Jeux",
        Gamepad2,
        results.games,
        "game",
        (game, index) => (
          <div
            aria-hidden="true"
            className="h-[60px] w-10 shrink-0 sm:h-[72px] sm:w-12 overflow-hidden rounded-md shadow-sm ring-1 ring-bg-divider/40"
          >
            <GameImage
              illustrationIndex={covers[index]}
              slug={game.slug ?? ""}
              name={game.name}
              assets={game.assets}
              preferredType="LIBRARY"
              aspectRatio="portrait"
            />
          </div>
        ),
        // Meta : année + libellé catégorie (Jeu / DLC / Extension / …)
        // séparés par un dot. Skip silencieusement si les 2 sont vides.
        (game) => {
          const year = game.first_release_year;
          const category = gameCategoryLabel(game.category);
          if (!year && !category) return null;
          return (
            <p className="mt-0.5 truncate text-text-dim text-xs">
              {year ? <span className="tabular-nums">{year}</span> : null}
              {year && category ? (
                <span className="mx-1.5 text-text-dim/60" aria-hidden="true">
                  ·
                </span>
              ) : null}
              {category ? <span> {category}</span> : null}
            </p>
          );
        },
      )}
      {renderSection("Studios", Library, results.companies, "company")}
      {renderSection("Créateurs", Film, results.creators, "creator")}
      {renderSection("Franchises", Users, results.franchises, "franchise")}
    </div>
  );
}
