import { hasSlug } from "@gamestackr/api-client";
import { canonicalUrl } from "@gamestackr/constants";

import { SearchX, SlidersHorizontal } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigationType } from "react-router";
import { api } from "@/api/queries";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { FilterSidebar } from "@/components/browse/FilterSidebar";
import { formatGameCount, MobileBottomBar } from "@/components/browse/MobileBottomBar";
import { SortMenu } from "@/components/browse/SortMenu";
import { SurpriseMeButton } from "@/components/browse/SurpriseMeButton";
import { ViewModeToggle } from "@/components/browse/ViewModeToggle";
import { EmptyState } from "@/components/EmptyState";
import { GameResults, GameResultsSkeleton } from "@/components/GameResults";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import { LoadMore, RetryNotice } from "@/components/LoadMore";
import { QueryError } from "@/components/QueryError";
import { pageMeta } from "@/lib/routeMeta";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useDisplayPrefsStore } from "@/prefs/store";

/**
 * Head au build. Canonique figée sur /browse sans query : toutes les variantes
 * filtrées (?genre=&tag=&ordering=…) pointent vers la même ressource → pas de
 * duplicate content (le crawl des combinaisons est aussi bloqué via robots.txt).
 */
export function meta() {
  return pageMeta({
    title: "Catalogue",
    description: "Explore le catalogue par genre, studio ou franchise.",
    canonical: canonicalUrl("/browse"),
  });
}

export default function BrowseRoute() {
  const filters = useBrowseFilters();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);
  const focusResultsOnClose = useRef(false);
  const location = useLocation();
  const navigationType = useNavigationType();

  // Une recherche validée depuis cette même page peut supprimer la carte de départ.
  // Laisser le bouton Précédent et les changements de filtres gérer leur position.
  useEffect(() => {
    if (navigationType !== "PUSH" || !location.state?.focusResults) return;
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView?.({ block: "start" });
  }, [location, navigationType]);

  // Attendre que le dialogue ait libéré le focus. Échap et la croix, eux,
  // conservent le retour au bouton qui a ouvert les filtres.
  useLayoutEffect(() => {
    if (sheetOpen || !focusResultsOnClose.current) return;
    focusResultsOnClose.current = false;
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView?.({ block: "start" });
  }, [sheetOpen]);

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
    isFetching,
    isPaused,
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

  const failed = (isError || isPaused) && !isFetchNextPageError;
  const visibleCount = data ? games.length : undefined;
  const resultCount = visibleCount != null ? formatGameCount(visibleCount, hasNextPage) : undefined;

  function renderResults() {
    if (isLoading) return <GameResultsSkeleton viewMode={viewMode} />;
    if (failed && !games.length) {
      return (
        <QueryError
          title="Erreur de chargement"
          description="Impossible de charger les jeux. Tes filtres sont conservés."
          onRetry={refetch}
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
              ? "Aucun jeu ne correspond à tes critères. Retire un ou plusieurs filtres pour élargir les résultats."
              : "Le catalogue est vide pour l'instant."
          }
          action={
            filters.hasActiveFilters ? (
              <button
                type="button"
                onClick={(event) => {
                  if (event.detail === 0) titleRef.current?.focus();
                  filters.clearAll();
                }}
                className="action-secondary"
              >
                Effacer tous les filtres
              </button>
            ) : null
          }
        />
      );
    }
    return (
      <>
        {failed && !isFetching && (
          <RetryNotice message="Impossible d’actualiser les jeux." onRetry={refetch} />
        )}
        <h2 className="sr-only">Résultats du catalogue</h2>
        <GameResults games={games} viewMode={viewMode} />
        {hasNextPage && (
          <LoadMore
            items="jeux"
            loading={isFetchingNextPage}
            failed={isFetchNextPageError}
            onLoadMore={() => void fetchNextPage({ cancelRefetch: false })}
          />
        )}
      </>
    );
  }

  return (
    <div className="page-shell pb-24 md:pb-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-bg-divider border-b bg-bg py-4 md:sticky md:top-16 md:z-20 md:py-5">
        <div className="flex min-w-0 flex-col gap-x-4 gap-y-1 min-[370px]:flex-row min-[370px]:items-center">
          <h1
            ref={titleRef}
            tabIndex={-1}
            className="h-display-xl rounded-button focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-4"
          >
            Catalogue
          </h1>
          <p className="text-meta min-h-5" aria-live={sheetOpen ? "off" : "polite"}>
            {resultCount}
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
          <a
            href="#catalogue-results"
            className="action-primary pointer-events-none absolute top-2 left-4 z-10 opacity-0 focus:pointer-events-auto focus:opacity-100"
          >
            Aller aux jeux
          </a>
          <FilterSidebar filters={filters} showHeader />
        </aside>
        <div className="min-w-0 flex-1">
          {filters.hasActiveFilters ? (
            <ActiveFiltersBar filters={filters} onEmpty={() => titleRef.current?.focus()} />
          ) : null}
          {showContinueWatching ? <ContinueWatching /> : null}
          <section
            id="catalogue-results"
            ref={resultsRef}
            tabIndex={-1}
            aria-label="Résultats du catalogue"
            className="rounded-card focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-4"
          >
            {renderResults()}
          </section>
        </div>
      </div>

      {/* Bottom-sheet mobile (s'auto-cache sur lg+). */}
      <FilterSheet
        filters={filters}
        open={sheetOpen}
        fallbackFocus={titleRef}
        onClose={() => setSheetOpen(false)}
        resultCount={resultCount}
        onViewResults={() => {
          focusResultsOnClose.current = true;
          setSheetOpen(false);
        }}
      />

      {/* Mobile bottom sticky bar : visible après ~240px de scroll, donne
       *  accès au compteur et au bouton Filtres sans devoir remonter en
       *  haut de la page. Hidden md+ (la sticky bar du haut suffit). */}
      <MobileBottomBar
        count={visibleCount}
        hasMore={hasNextPage}
        onOpenFilters={() => setSheetOpen(true)}
      />
    </div>
  );
}
