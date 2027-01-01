import { hasSlug } from "@gamestackr/api-client";
import { canonicalUrl } from "@gamestackr/constants";
import { pluralize } from "@gamestackr/utils";
import { SearchX, ServerCrash, SlidersHorizontal } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { api } from "@/api/queries";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { FilterSidebar } from "@/components/browse/FilterSidebar";
import { GameCardList } from "@/components/browse/GameCardList";
import { MobileBottomBar } from "@/components/browse/MobileBottomBar";
import { SortMenu } from "@/components/browse/SortMenu";
import { SurpriseMeButton } from "@/components/browse/SurpriseMeButton";
import { ViewModeToggle } from "@/components/browse/ViewModeToggle";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { GAME_GRID_CLASSES, GameGrid } from "@/components/GameGrid";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { SkeletonCard } from "@/components/Skeleton";
import { pageMeta } from "@/lib/routeMeta";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";
import { useDisplayPrefsStore } from "@/prefs/store";

/**
 * Head au build. Canonique figée sur /browse sans query : toutes les variantes
 * filtrées (?genre=&tag=&ordering=…) pointent vers la même ressource → pas de
 * duplicate content (le crawl des combinaisons est aussi bloqué via robots.txt).
 */
export function meta() {
  return pageMeta({
    title: "Catalogue",
    description: "Parcourez tout le catalogue : recherche, genres, franchises.",
    canonical: canonicalUrl("/browse"),
  });
}

export default function BrowseRoute() {
  const filters = useBrowseFilters();
  const [sheetOpen, setSheetOpen] = useState(false);

  // Mode d'affichage (grille vs liste). Préférence UI persistée via le store
  // `prefs` (Zustand persist, garde mode privé incluse) — pas un filtre URL
  // (ne fait pas partie du deep-link). Selectors ciblés (re-render minimal).
  const viewMode = useDisplayPrefsStore((s) => s.browseViewMode);
  const setViewMode = useDisplayPrefsStore((s) => s.setBrowseViewMode);

  // "Continue à regarder" — uniquement quand aucun filtre actif (sinon ça
  // parasite les résultats filtrés). Le composant gère lui-même son empty
  // state (return null si l'historique est vide).
  const showContinueWatching = !filters.hasActiveFilters;

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isLoading,
    isError,
    refetch,
  } = api.useGamesInfinite(filters.filters);

  // Filtre défensif : un jeu sans slug ferait throw `requireSlug` au rendu de
  // la grille. Le slug est read-only côté DRF (toujours présent en lecture),
  // mais on dégrade proprement plutôt que de crasher la route si l'invariant
  // est violé (cache stale, payload partiel).
  const games = useMemo(
    () => (data?.pages.flatMap((p) => p.results) ?? []).filter(hasSlug),
    [data],
  );

  const handleLoadMore = useCallback(() => {
    void fetchNextPage({ cancelRefetch: false });
  }, [fetchNextPage]);
  const sentinelRef = useInfiniteScroll(handleLoadMore, {
    enabled: hasNextPage && !isFetchingNextPage && !isFetchNextPageError,
  });

  function renderResults() {
    if (isLoading) {
      return (
        <div className={GAME_GRID_CLASSES}>
          {Array.from({ length: 12 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: skeleton placeholder
            <SkeletonCard key={i} />
          ))}
        </div>
      );
    }
    // Erreur réseau / 5xx : sans ce check, `games` serait `[]` et on
    // afficherait à tort le "Aucun jeu trouvé" alors que la requête a échoué.
    if (isError && !isFetchNextPageError) {
      return (
        <EmptyState
          icon={ServerCrash}
          title="Erreur de chargement"
          description="Impossible de récupérer le catalogue pour l'instant. Vérifie ta connexion et réessaie."
          action={
            <button type="button" onClick={() => void refetch()} className="action-secondary">
              Réessayer
            </button>
          }
        />
      );
    }
    if (games.length === 0) {
      return (
        <EmptyState
          icon={SearchX}
          title="Aucun jeu trouvé"
          description={
            filters.hasActiveFilters
              ? "Aucun jeu ne correspond à vos critères. Essayez de retirer un ou plusieurs filtres pour élargir les résultats."
              : "Le catalogue est vide pour l'instant."
          }
          action={
            filters.hasActiveFilters ? (
              <button type="button" onClick={filters.clearAll} className="action-secondary">
                Effacer tous les filtres
              </button>
            ) : null
          }
        />
      );
    }
    return (
      <>
        {viewMode === "grid" ? (
          <GameGrid>
            {games.map((game) => (
              <GameCardGrid
                key={game.id}
                slug={game.slug}
                name={game.name}
                assets={game.assets}
                year={game.first_release_year}
                category={game.category}
              />
            ))}
          </GameGrid>
        ) : (
          // Mode liste : 1 colonne, cards horizontales avec plus de méta
          // visible (année, genres, plateformes). Adapté au scan rapide.
          <div className="flex flex-col gap-2">
            {games.map((game) => (
              <GameCardList key={game.id} game={game} />
            ))}
          </div>
        )}
        <div
          ref={sentinelRef}
          role="status"
          aria-live="polite"
          aria-label="Chargement de plus de jeux"
          className="h-1"
        />
        {isFetchingNextPage ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner size="sm" />
          </div>
        ) : isFetchNextPageError ? (
          <div role="alert" className="py-6 text-center text-sm text-text-muted">
            Impossible de charger la suite du catalogue.{" "}
            <button type="button" onClick={handleLoadMore} className="action-secondary">
              Réessayer
            </button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="page-shell pb-24 md:pb-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-bg-divider border-b bg-bg py-4 md:sticky md:top-16 md:z-20 md:py-5">
        <div className="flex min-w-0 flex-col gap-x-4 gap-y-1 min-[370px]:flex-row min-[370px]:items-center">
          <h1 className="h-display-xl">Catalogue</h1>
          <p className="text-meta" aria-live="polite">
            {games.length}
            {hasNextPage ? "+" : ""} {pluralize(games.length, "jeu", "jeux")}
          </p>
        </div>
        <SurpriseMeButton games={games} className="md:ml-auto" />
        <div className="flex w-full items-center justify-between gap-2 md:w-auto">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            className="action-secondary px-3 lg:hidden"
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
            Filtres
          </button>
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <SortMenu ordering={filters.applied.ordering} onChange={filters.setOrdering} />
        </div>
      </header>

      <div className="mt-5 flex gap-7">
        <aside
          aria-label="Filtres"
          className="sticky top-48 hidden h-fit max-h-[calc(100dvh-13rem)] w-60 shrink-0 overflow-y-auto rounded-card border border-bg-divider bg-bg-elevated lg:block xl:w-64"
        >
          <FilterSidebar filters={filters} showHeader />
        </aside>
        <div className="min-w-0 flex-1">
          {filters.hasActiveFilters ? <ActiveFiltersBar filters={filters} /> : null}
          {showContinueWatching ? <ContinueWatching /> : null}
          {renderResults()}
        </div>
      </div>

      {/* Bottom-sheet mobile (s'auto-cache sur lg+). */}
      <FilterSheet filters={filters} open={sheetOpen} onClose={() => setSheetOpen(false)} />

      {/* Mobile bottom sticky bar : visible après ~240px de scroll, donne
       *  accès au compteur et au bouton Filtres sans devoir remonter en
       *  haut de la page. Hidden md+ (la sticky bar du haut suffit). */}
      <MobileBottomBar
        count={games.length}
        hasMore={hasNextPage}
        onOpenFilters={() => setSheetOpen(true)}
      />
    </div>
  );
}
