import { hasSlug } from "@gamestackr/api-client";
import { canonicalUrl } from "@gamestackr/constants";
import { SearchX, ServerCrash, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useGamesInfinite } from "@/api/queries";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { FilterSidebar } from "@/components/browse/FilterSidebar";
import { GameCardList } from "@/components/browse/GameCardList";
import { MobileBottomBar } from "@/components/browse/MobileBottomBar";
import { SortMenu } from "@/components/browse/SortMenu";
import { SurpriseMeButton } from "@/components/browse/SurpriseMeButton";
import { type BrowseViewMode, ViewModeToggle } from "@/components/browse/ViewModeToggle";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { GAME_GRID_CLASSES, GameGrid } from "@/components/GameGrid";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { SkeletonCard } from "@/components/Skeleton";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";

const VIEW_MODE_STORAGE_KEY = STORAGE_KEYS.browseViewMode;

/**
 * Page catalogue — grille filtrable de tous les jeux.
 *
 * WHY : point d'entrée principal pour explorer le catalogue avec filtres
 *   (genre, plateforme, franchise, etc.) + tri + recherche. Filtres
 *   persistés dans l'URL (deep-link friendly) via `useBrowseFilters`.
 *   La recherche live a été déplacée dans `GlobalSearch` (Header) ; ici on
 *   se concentre sur les filtres avancés.
 * STRUCTURE :
 *   - Header éditorial (h1 + sous-titre, scroll-away)
 *   - Sticky bar : count + actions (SurpriseMe / ViewToggle / Filtres / Sort)
 *     + pills filtres actifs sur row 2 (si présents)
 *   - Layout 2 cols (desktop) : FilterSidebar permanente + grille
 *   - "Vous regardiez" en tête de grille si historique vide de filtres
 *   - GameCardGrid (mode grid) ou GameCardList (mode list) + sentinel infini
 *   - FilterSheet (bottom sheet mobile) + MobileBottomBar (sticky)
 * DEPS :
 *   - `useBrowseFilters` (état URL + applied filters + setters)
 *   - `useGamesInfinite(filters)` (TanStack Query infinite)
 *   - `ContinueWatching` (section partagée avec la home — affiche les épisodes en cours)
 *   - `useInfiniteScroll(handleLoadMore)` (sentinel ref)
 *   - localStorage `gamestackr.browse.view-mode` (préférence UI grid/list)
 */
export default function BrowseRoute() {
  useDocumentMeta({
    title: "Catalogue",
    description: "Parcourez tout le catalogue : recherche, genres, franchises.",
    // Canonique figée sur /browse sans query : toutes les variantes filtrées
    // (?genre=&tag=&ordering=…) pointent vers la même ressource → pas de
    // duplicate content. Le crawl des combinaisons est en plus bloqué via
    // robots.txt (Disallow: /browse?).
    canonicalUrl: canonicalUrl("/browse"),
  });

  const filters = useBrowseFilters();
  const [sheetOpen, setSheetOpen] = useState(false);

  // Mode d'affichage (grille vs liste). Préférence UI persistée en
  // localStorage — pas un filtre URL (ne fait pas partie du deep-link).
  // try/catch : Safari en navigation privée throw QuotaExceededError sur
  // toute opération localStorage ; on dégrade silencieusement à "grid"
  // plutôt que de crasher la route.
  const [viewMode, setViewMode] = useState<BrowseViewMode>(() => {
    if (typeof window === "undefined") return "grid";
    try {
      return window.localStorage.getItem(VIEW_MODE_STORAGE_KEY) === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    } catch {
      // Mode privé / quota plein — pas de persistance possible, on
      // continue sans bloquer l'utilisateur.
    }
  }, [viewMode]);

  // "Continue à regarder" — uniquement quand aucun filtre actif (sinon ça
  // parasite les résultats filtrés). Le composant gère lui-même son empty
  // state (return null si l'historique est vide).
  const showContinueWatching = !filters.hasActiveFilters;

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError, refetch } =
    useGamesInfinite(filters.filters);

  // Filtre défensif : un jeu sans slug ferait throw `requireSlug` au rendu de
  // la grille. Le slug est read-only côté DRF (toujours présent en lecture),
  // mais on dégrade proprement plutôt que de crasher la route si l'invariant
  // est violé (cache stale, payload partiel).
  const games = useMemo(
    () => (data?.pages.flatMap((p) => p.results) ?? []).filter(hasSlug),
    [data],
  );

  const handleLoadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);
  const sentinelRef = useInfiniteScroll(handleLoadMore, {
    enabled: hasNextPage && !isFetchingNextPage,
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
    if (isError) {
      return (
        <EmptyState
          icon={ServerCrash}
          title="Erreur de chargement"
          description="Impossible de récupérer le catalogue pour l'instant. Vérifie ta connexion et réessaie."
          action={
            <button
              type="button"
              onClick={() => void refetch()}
              className="font-medium text-accent-from text-sm underline-offset-4 hover:underline"
            >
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
              <div className="flex flex-col items-center gap-3">
                {/* Affiche les filtres actifs en pills cliquables :
                 *  l'utilisateur peut retirer chirurgicalement le filtre
                 *  qu'il pense être trop restrictif sans tout effacer. */}
                <ActiveFiltersBar filters={filters} />
                <button
                  type="button"
                  onClick={filters.clearAll}
                  className="font-medium text-accent-from text-sm underline-offset-4 hover:underline"
                >
                  Effacer tous les filtres
                </button>
              </div>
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
        ) : null}
      </>
    );
  }

  return (
    <div className="mx-auto max-w-[1680px] pb-12">
      {/* Header éditorial — refonte design : eyebrow "Bibliothèque" mono
          uppercase + titre display géant + sous-titre de positionnement.
          Donne le ton "catalogue éditorialisé" vs "résultats de moteur de
          recherche". Scroll-away — la sticky bar en dessous prend le relais
          une fois ce bloc dépassé. */}
      <header className="px-4 pt-10 pb-6 sm:px-6 lg:px-8 lg:pt-14">
        <span className="mb-3 inline-block font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
          Bibliothèque
        </span>
        <h1 className="h-display-xl text-text">Catalogue</h1>
        <p className="mt-4 max-w-[640px] text-[15px] text-text-muted leading-relaxed sm:text-base">
          Le catalogue complet de GameStackr — jeux, extensions, remakes et compilations. Filtre par
          genre, plateforme ou studio ; chaque fiche regroupe les Let's Play de creators YouTube.
        </p>
      </header>

      {/* Sticky : actions (filtres mobile + tri) + count + pills filtres
          actifs. La recherche a été déplacée dans le `<Header>` global
          (GlobalSearch) — accessible depuis n'importe quelle page de l'app,
          plus juste le browse. Le `?search=` reste dans l'URL et hydrate
          `filters.search` au mount via useBrowseFilters. */}
      <div className="sticky top-14 z-20 border-bg-divider/40 border-b bg-bg/75 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
        {/* Row 1 : count + actions (filtres mobile + tri) sur la même ligne. */}
        <div className="flex items-center justify-between gap-3">
          <p className="shrink-0 text-sm text-text-muted tabular-nums">
            {games.length} jeu{games.length > 1 ? "x" : ""}
            {hasNextPage ? "+" : ""}
          </p>
          <div className="flex items-center gap-2 sm:gap-3">
            {/* "Surprends-moi" : pick un jeu random parmi les résultats
                actuels (potentiellement filtrés). Donne envie d'explorer
                quand on n'a pas d'idée précise en tête. */}
            <SurpriseMeButton games={games} />
            {/* Toggle vue grille/liste — préférence persistée. */}
            <ViewModeToggle mode={viewMode} onChange={setViewMode} />
            {/* Bouton "Filtres" mobile/tablet (lg:hidden) — desktop a la
                sidebar permanente, pas besoin du bouton. */}
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-pill bg-bg-chip px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active lg:hidden"
            >
              <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
              <span className="hidden sm:inline">Filtres</span>
            </button>
            <SortMenu ordering={filters.applied.ordering} onChange={filters.setOrdering} />
          </div>
        </div>

        {/* Row 2 : pills filtres actifs (seulement si applicable). */}
        {filters.hasActiveFilters ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <ActiveFiltersBar filters={filters} />
          </div>
        ) : null}
      </div>

      {/* Layout desktop : sidebar permanente à gauche + grille à droite.
          Mobile/tablet : grille pleine largeur, sidebar masquée (s'ouvre
          via FilterSheet).
          `lg:top-[10.5rem]` (168px) cale la sidebar JUSTE sous le combo
          [Header global (56px) + sticky browse (~108px)] pour éviter
          qu'elle soit recouverte au scroll. */}
      <div className="mt-3 flex gap-6 px-4 sm:px-6 lg:px-8">
        <aside
          aria-label="Filtres"
          className="hidden h-[calc(100vh-12rem)] w-[260px] shrink-0 lg:sticky lg:top-[10.5rem] lg:block"
        >
          {/* `showHeader` ajoute l'eyebrow "Filtres" + Reset au-dessus des
           *  sections — utile uniquement en sidebar desktop. Le sheet mobile
           *  (`FilterSheet`) a déjà son propre header. */}
          <FilterSidebar filters={filters} showHeader />
        </aside>
        <div className="min-w-0 flex-1">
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
