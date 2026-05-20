/**
 * Résultats du modal `GlobalSearch` — 4 sections (Jeux, Studios, Créateurs, Franchises).
 *
 * WHY : composant qui rend les 4 sections groupées de résultats avec
 *   highlighting des termes matched (mark) et navigation clavier indexée.
 *   `cursor` incrémental track les indices linéaires across sections pour
 *   que ↑↓ navigue de manière continue (pas par section).
 * STRUCTURE :
 *   - `renderSection<T>()` : helper generic pour les 4 sections — accepte
 *     `renderVisual` + `renderMeta` slots optionnels (les Jeux ont une cover
 *     + année/catégorie, les autres ont juste l'InitialBadge gradient)
 *   - Chaque item : `<button role="option" aria-selected>` avec id stable
 *     `${listboxId}-option-${idx}` pour `aria-activedescendant` du listbox
 *   - `onMouseDown` (preventDefault) au lieu d'onClick : évite que le focus
 *     quitte l'input et casse la nav clavier en cours
 *   - 4 sections en cascade :
 *     - "Jeux" (icône Gamepad2) — avec cover + meta année/catégorie
 *     - "Studios" (icône Library) — InitialBadge violet
 *     - "Créateurs" (icône Film) — InitialBadge rose
 *     - "Franchises" (icône Users) — InitialBadge emerald
 * DEPS :
 *   - Props : `results`, `query`, `highlightedIdx`, callbacks, `listboxId`
 *   - `highlightMatch` (lib/) pour le mark des termes matched
 *   - `gameCategoryLabel` (lib/) pour la meta des jeux
 *   - Sous-composants internes : `SectionWrapper`, `InitialBadge` (internals)
 *   - `GameImage` (composant racine) pour les covers de jeux
 */

import { ChevronRight, Film, Gamepad2, Library, Users } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { gameCategoryLabel } from "@/lib/gameCategoryLabels";
import { highlightMatch } from "@/lib/highlightMatch";
import { GameImage } from "../GameImage";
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
    renderVisual?: (item: T) => ReactNode,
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
              onMouseDown={(e) => {
                e.preventDefault();
                onNavigate(kind, slug);
              }}
              onMouseEnter={() => onHover(idx)}
              className={cn(
                "group/item flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
                isHighlighted && "bg-bg-chip/80",
              )}
            >
              {renderVisual ? renderVisual(item) : <InitialBadge name={item.name} kind={kind} />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-sm text-text">
                  {highlightMatch(item.name, query)}
                </p>
                {renderMeta ? renderMeta(item) : null}
              </div>
              <ChevronRight
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className={cn(
                  "shrink-0 transition-opacity",
                  isHighlighted
                    ? "text-accent-to opacity-100"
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
        // Visuel : cover ratio 2:3 (= 600×900 source) en 64×96 px.
        // Plus grand que l'ancienne version 36×48 → meilleure lecture
        // de la cover quand on scanne les résultats.
        (game) => (
          <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md shadow-sm ring-1 ring-bg-divider/40">
            <GameImage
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
              {category ? <span>{category}</span> : null}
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
