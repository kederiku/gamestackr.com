import { requireSlug } from "@gamestackr/api-client";
import { SearchX, SlidersHorizontal } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router";
import { useGamesInfinite, useGenres, useTags } from "@/api/queries";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { FilterSidebar } from "@/components/browse/FilterSidebar";
import { SortMenu } from "@/components/browse/SortMenu";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { SearchBar } from "@/components/SearchBar";
import { SkeletonCard } from "@/components/Skeleton";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";

export default function BrowseRoute() {
  useDocumentMeta({
    title: "Explorer",
    description: "Parcourez tout le catalogue : recherche, genres, franchises.",
  });

  const filters = useBrowseFilters();
  const [sheetOpen, setSheetOpen] = useState(false);

  // Listes pour le footer SEO crawlable. Le sidebar lui-même fetch ses
  // propres données via les hooks → pas besoin de les passer en props.
  const { data: genres } = useGenres();
  const { data: tags } = useTags();

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useGamesInfinite(
    filters.filters,
  );

  const games = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);

  const handleLoadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);
  const sentinelRef = useInfiniteScroll(handleLoadMore, {
    enabled: hasNextPage && !isFetchingNextPage,
  });

  function renderResults() {
    if (isLoading) {
      return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: skeleton placeholder
            <SkeletonCard key={i} />
          ))}
        </div>
      );
    }
    if (games.length === 0) {
      return (
        <EmptyState
          icon={SearchX}
          title="Aucun jeu trouvé"
          description={
            filters.hasActiveFilters
              ? "Essayez avec d'autres mots-clés ou retirez des filtres."
              : "Le catalogue est vide pour l'instant."
          }
        />
      );
    }
    return (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {games.map((game) => (
            <GameCardGrid
              key={game.id}
              slug={requireSlug(game)}
              name={game.name}
              assets={game.assets}
            />
          ))}
        </div>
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
    <div className="mx-auto max-w-7xl pb-8">
      {/* Titre Explorer : volontairement discret + scroll-away. Le sticky
          header en dessous prend le relais une fois ce bloc dépassé. */}
      <div className="px-4 pt-6 pb-2 sm:px-6 lg:px-8">
        <h1 className="font-semibold text-text text-xl">Explorer</h1>
      </div>

      {/* Sticky : SearchBar + (count + pills) + actions de tri/filtres.
          bg-bg/95 + backdrop-blur masque le contenu qui passe dessous au
          scroll, border-bottom n'apparaît visuellement qu'une fois "collé".
          `top-14` (56px) cale la sticky JUSTE sous le `<Header>` global
          (h-14, sticky top-0 z-30). Sans ce décalage, la sticky passerait
          derrière le Header au scroll → SearchBar disparaît visuellement. */}
      <div className="sticky top-14 z-20 border-bg-divider/40 border-b bg-bg/95 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-8">
        {/* Row 1 : SearchBar + boutons. SearchBar prend l'espace restant. */}
        <div className="flex items-center gap-2 sm:gap-3">
          <SearchBar
            value={filters.search}
            onChange={filters.setSearch}
            placeholder="Rechercher un jeu"
            className="flex-1"
          />
          {/* Bouton "Filtres" mobile/tablet (lg:hidden) — desktop a la
              sidebar permanente, pas besoin du bouton. */}
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex h-12 items-center gap-1.5 rounded-pill bg-bg-chip px-4 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active lg:hidden"
          >
            <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">Filtres</span>
          </button>
          <SortMenu ordering={filters.applied.ordering} onChange={filters.setOrdering} />
        </div>

        {/* Row 2 : count + filtres actifs inline. Toujours rendu (count
            visible même quand pas de filtres). flex-wrap pour gérer
            beaucoup de pills sans pousser le count hors écran. */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="shrink-0 text-sm text-text-muted">
            {games.length} jeu{games.length > 1 ? "x" : ""}
            {hasNextPage ? "+" : ""}
          </p>
          {filters.hasActiveFilters ? <ActiveFiltersBar filters={filters} /> : null}
        </div>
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
          <FilterSidebar filters={filters} />
        </aside>
        <div className="min-w-0 flex-1">{renderResults()}</div>
      </div>

      {/* Bottom-sheet mobile (s'auto-cache sur lg+). */}
      <FilterSheet filters={filters} open={sheetOpen} onClose={() => setSheetOpen(false)} />

      {/* SEO : index complet des genres/tags rendu en HTML initial pour
          l'indexation des sous-pages thématiques par Googlebot. */}
      {(genres && genres.length > 0) || (tags && tags.length > 0) ? (
        <details className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
          <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-full bg-bg-chip px-4 py-2 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active">
            <span>Explorer toutes les catégories</span>
            <span className="text-text-muted text-xs" aria-hidden="true">
              ({(genres?.length ?? 0) + (tags?.length ?? 0)})
            </span>
          </summary>
          <div className="mt-6 space-y-6">
            {genres && genres.length > 0 ? (
              <nav aria-label="Genres">
                <h2 className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
                  Genres
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {genres.map((g) => (
                    <li key={g.id}>
                      <Link
                        to={`/browse?genre=${g.id}`}
                        className="inline-block rounded-pill bg-bg-chip px-3 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
                      >
                        {g.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
            {tags && tags.length > 0 ? (
              <nav aria-label="Tags">
                <h2 className="mb-3 font-semibold text-text-muted text-xs uppercase tracking-wider">
                  Tags
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <li key={t.id}>
                      <Link
                        to={`/browse?tag=${t.id}`}
                        className="inline-block rounded-pill bg-bg-chip px-3 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
                      >
                        {t.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}
