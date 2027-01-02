import type { components } from "@gamestackr/api-types";
import { ChevronRight, Clock, Eye, Search, X } from "lucide-react";
import { GameImage } from "../GameImage";
import { coverIndices } from "../PlaceholderImage";
import { SectionWrapper } from "./internals";

interface GlobalSearchEmptyStateProps {
  recentSearches: Array<{ query: string }>;
  recentlyViewed: Array<{ slug: string; name: string; assets: components["schemas"]["Asset"][] }>;
  onPickQuery: (query: string) => void;
  onRemoveRecent: (query: string) => void;
  onNavigateGame: (slug: string) => void;
}

export function GlobalSearchEmptyState({
  recentSearches,
  recentlyViewed,
  onPickQuery,
  onRemoveRecent,
  onNavigateGame,
}: GlobalSearchEmptyStateProps) {
  const covers = coverIndices(recentlyViewed);
  const hasContent = recentSearches.length > 0 || recentlyViewed.length > 0;
  if (!hasContent) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-accent-muted">
          <Search size={20} className="text-accent" strokeWidth={2} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="font-medium text-sm text-text">Que cherches-tu ?</p>
          <p className="text-text-muted text-xs">
            Jeux, studios, créateurs ou franchises — tape au moins 2 caractères.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {recentSearches.length > 0 ? (
        <SectionWrapper title="Recherches récentes" icon={Clock}>
          {recentSearches.map((s) => (
            <div
              key={s.query}
              className="group/recent flex items-center gap-3 px-4 py-2 transition-colors hover:bg-bg-chip/80"
            >
              <button
                type="button"
                onClick={() => onPickQuery(s.query)}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-bg-chip/80 ring-1 ring-bg-divider/40">
                  <Clock size={12} className="text-text-dim" strokeWidth={2} aria-hidden="true" />
                </div>
                <span className="truncate text-sm text-text">{s.query}</span>
              </button>
              <button
                type="button"
                onClick={() => onRemoveRecent(s.query)}
                aria-label={`Supprimer la recherche « ${s.query} »`}
                className="grid size-11 shrink-0 place-items-center rounded-button text-text-muted hover:bg-bg-chip-active hover:text-text"
              >
                <X size={12} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
          ))}
        </SectionWrapper>
      ) : null}

      {recentlyViewed.length > 0 ? (
        <SectionWrapper title="Vus récemment" icon={Eye}>
          {recentlyViewed.slice(0, 5).map((g, index) => (
            <button
              key={g.slug}
              type="button"
              onClick={() => onNavigateGame(g.slug)}
              className="group/recent-viewed flex w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-bg-chip/80"
            >
              <div
                aria-hidden="true"
                className="h-10 w-7 shrink-0 overflow-hidden rounded shadow-sm ring-1 ring-bg-divider/40"
              >
                <GameImage
                  sizes="28px"
                  illustrationIndex={covers[index]}
                  slug={g.slug}
                  name={g.name}
                  assets={g.assets}
                  preferredType="LIBRARY"
                  aspectRatio="portrait"
                />
              </div>
              <p className="line-clamp-2 min-w-0 flex-1 wrap-anywhere font-medium text-sm text-text">
                {g.name}
              </p>
              <ChevronRight
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className="shrink-0 text-text-dim opacity-0 transition-opacity group-hover/recent-viewed:opacity-100"
              />
            </button>
          ))}
        </SectionWrapper>
      ) : null}
    </div>
  );
}
