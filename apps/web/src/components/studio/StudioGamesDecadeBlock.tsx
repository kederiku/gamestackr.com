import { hasSlug } from "@gamestackr/api-client";
import { useMemo } from "react";
import { api } from "@/api/queries";
import type { BrowseViewMode } from "@/components/browse/ViewModeToggle";
import { DisclosureButton, DisclosurePanel, useDisclosure } from "@/components/Disclosure";
import { GameResults, GameResultsSkeleton } from "@/components/GameResults";
import { LoadMore, RetryNotice } from "@/components/LoadMore";
import { cn } from "@/lib/cn";

type Role = "DEVELOPER" | "PUBLISHER";

interface StudioGamesDecadeBlockProps {
  slug: string;
  role: Role;
  /** Décennie (1990, 2000, 2010, 2020…). */
  decade: number;
  /** Total connu (du compteur games-decades). Affiché dans le header
   *  même avant fetch. */
  count: number;
  /** Params serveur appliqués (sort + recherche). Inclus dans la
   *  queryKey du hook → re-fetch sur changement. */
  ordering: string;
  search: string;
  /** Section dépliée ou non. State hoisté côté parent (persistance). */
  isOpen: boolean;
  onToggle: () => void;
  viewMode: BrowseViewMode;
}

/**
 * Bloc d'une décennie — header collapsible + lazy fetch des jeux.
 *
 * WHY : pour les studios à long historique (Nintendo, EA, Square), grouper
 *   les jeux par décennie + collapse rend la lecture digérable. Le panneau
 *   ne monte la liste et sa requête qu’à l’ouverture.
 * STRUCTURE :
 *   - Header button (aria-expanded, aria-controls) avec chevron rotatif
 *   - Grille ou liste selon `viewMode` parent
 *   - Pagination par LoadMore avec relance manuelle après erreur
 * DEPS :
 *   - Props : `slug`, `role`, `decade`, `count`, `ordering`, `search`,
 *     `isOpen`, `onToggle`, `viewMode`
 *   - `useCompanyDevelopedGames` / `useCompanyPublishedGames` (TanStack)
 *   - Sous-composants : `GameResults`
 */
export function StudioGamesDecadeBlock({
  slug,
  role,
  decade,
  count,
  ordering,
  search,
  isOpen,
  onToggle,
  viewMode,
}: StudioGamesDecadeBlockProps) {
  const disclosure = useDisclosure(`decade-${decade}-${role}`, isOpen, onToggle);

  return (
    <section
      className={cn(
        "rounded-card border bg-bg-elevated transition-colors",
        isOpen ? "border-accent-ring" : "border-bg-divider",
      )}
    >
      <h3>
        <DisclosureButton
          {...disclosure}
          className="min-h-11 flex-wrap gap-2 rounded-card p-3 hover:bg-bg-card active:bg-bg-chip sm:gap-3 sm:p-4"
        >
          <span className="font-semibold">Années {decade}</span>
          <span className="text-meta">({count})</span>
          <span className="text-meta hidden sm:inline">
            {decade}–{decade + 9}
          </span>
        </DisclosureButton>
      </h3>
      <DisclosurePanel {...disclosure} className="border-bg-divider border-t p-3 sm:p-5">
        <StudioGamesList
          slug={slug}
          studioRole={role}
          count={count}
          decade={decade}
          ordering={ordering}
          search={search}
          viewMode={viewMode}
        />
      </DisclosurePanel>
    </section>
  );
}

interface StudioGamesListProps {
  slug: string;
  studioRole: Role;
  count: number;
  decade?: number;
  ordering: string;
  search: string;
  viewMode: BrowseViewMode;
}

/** Sans décennie, le même endpoint renvoie les jeux du studio toutes années confondues. */
export function StudioGamesList({
  slug,
  studioRole,
  count,
  decade,
  ordering,
  search,
  viewMode,
}: StudioGamesListProps) {
  const params = { decade, ordering, q: search || undefined };
  const developed = api.useCompanyDevelopedGames(
    studioRole === "DEVELOPER" ? slug : undefined,
    params,
  );
  const published = api.useCompanyPublishedGames(
    studioRole === "PUBLISHER" ? slug : undefined,
    params,
  );
  const query = studioRole === "DEVELOPER" ? developed : published;
  const games = useMemo(
    () => query.data?.pages.flatMap((p) => p.results).filter(hasSlug) ?? [],
    [query.data],
  );

  const context = decade === undefined ? "du studio" : "de cette décennie";
  if (query.isError && !query.data) {
    return (
      <RetryNotice message={`Impossible de charger les jeux ${context}.`} onRetry={query.refetch} />
    );
  }

  return (
    <>
      {query.isPending && (
        <GameResultsSkeleton
          label={`Chargement des jeux ${context}`}
          count={search ? Math.min(count, 2) : count}
          viewMode={viewMode}
        />
      )}
      {query.isPlaceholderData && (
        <div role="status" className="relative">
          <span className="absolute top-0 left-0 z-10 rounded-button bg-bg-elevated px-3 py-2 text-sm text-text-muted shadow-sm pointer-events-none">
            Mise à jour des jeux…
          </span>
        </div>
      )}
      {games.length > 0 ? (
        <GameResults games={games} viewMode={viewMode} />
      ) : !query.isPending && !query.isPlaceholderData ? (
        <p role="status" className="wrap-anywhere py-4 text-center text-sm text-text-muted">
          {search
            ? `Aucun jeu ne correspond à « ${search} »${decade === undefined ? "" : " dans cette décennie"}.`
            : decade === undefined
              ? "Aucun jeu à afficher."
              : "Aucun jeu dans cette décennie."}
        </p>
      ) : null}
      {!query.isPlaceholderData && query.hasNextPage && (
        <LoadMore
          items="jeux"
          loading={query.isFetchingNextPage}
          failed={query.isFetchNextPageError}
          onLoadMore={() => void query.fetchNextPage({ cancelRefetch: false })}
        />
      )}
    </>
  );
}
