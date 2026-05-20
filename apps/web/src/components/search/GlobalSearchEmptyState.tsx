/**
 * Empty state du modal `GlobalSearch` — affiché quand pas de query (< 2 chars).
 *
 * WHY : transformer l'instant "modal ouverte, rien à chercher encore" en
 *   un moment utile. Au lieu d'un écran vide, on propose des raccourcis :
 *   - Recherches récentes (localStorage) — reprend une session précédente
 *   - Vus récemment (localStorage) — accès rapide aux jeux explorés
 *   Pattern Linear / Vercel command palette. Si rien à afficher (utilisateur
 *   neuf), on affiche un hint encourageant "Que cherches-tu ?".
 * STRUCTURE :
 *   - Si pas de recents ni viewed : illustration centrée + hint
 *   - Sinon : section "Recherches récentes" + section "Vus récemment"
 *   - Recent : button pick (re-remplit l'input) + button remove (X)
 *   - Viewed : button mousedown → navigate vers la fiche (preventDefault
 *     pour éviter que le focus quitte l'input et casse la nav clavier)
 *   - Sections wrapped dans `SectionWrapper` partagé avec Results
 * DEPS :
 *   - Props : `recentSearches`, `recentlyViewed`, callbacks
 *   - Sous-composants : `SectionWrapper` (internals), `GameImage` (composant racine)
 *   - Icônes Lucide : Clock, Eye, X, Search, ChevronRight
 */

import type { components } from "@gamestackr/api-types";
import { ChevronRight, Clock, Eye, Search, X } from "lucide-react";
import { GameImage } from "../GameImage";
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
  const hasContent = recentSearches.length > 0 || recentlyViewed.length > 0;
  if (!hasContent) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-gradient-to-br from-accent-from/15 to-accent-to/15 ring-1 ring-accent-to/20">
          <Search size={20} className="text-accent-to" strokeWidth={2} aria-hidden="true" />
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
                className="flex flex-1 items-center gap-3 text-left"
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
                className="shrink-0 rounded-md p-1 text-text-dim opacity-0 transition-opacity hover:bg-bg-chip-active hover:text-text group-hover/recent:opacity-100"
              >
                <X size={12} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
          ))}
        </SectionWrapper>
      ) : null}

      {recentlyViewed.length > 0 ? (
        <SectionWrapper title="Vus récemment" icon={Eye}>
          {recentlyViewed.slice(0, 5).map((g) => (
            <button
              key={g.slug}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onNavigateGame(g.slug);
              }}
              className="group/recent-viewed flex w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-bg-chip/80"
            >
              <div className="h-10 w-7 shrink-0 overflow-hidden rounded shadow-sm ring-1 ring-bg-divider/40">
                <GameImage
                  slug={g.slug}
                  name={g.name}
                  assets={g.assets}
                  preferredType="LIBRARY"
                  aspectRatio="portrait"
                />
              </div>
              <p className="min-w-0 flex-1 truncate font-medium text-sm text-text">{g.name}</p>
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
