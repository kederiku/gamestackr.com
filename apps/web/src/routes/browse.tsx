import { requireSlug } from "@gamestackr/api-client";
import { ArrowDownAZ, Clock, SearchX, X } from "lucide-react";
import { useCallback, useMemo } from "react";
import { Link } from "react-router";
import { useFranchises, useGamesInfinite, useGenres, useTags } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { GenreFilterChips } from "@/components/GenreFilterChips";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { SearchBar } from "@/components/SearchBar";
import { SkeletonCard } from "@/components/Skeleton";
import { TagFilterChips } from "@/components/TagFilterChips";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";

export default function BrowseRoute() {
  useDocumentMeta({
    title: "Explorer",
    description: "Parcourez tout le catalogue : recherche, genres, franchises.",
  });

  const {
    search,
    setSearch,
    genreIds,
    toggleGenre,
    franchiseId,
    setFranchiseId,
    tagIds,
    toggleTag,
    ordering,
    toggleOrdering,
    clearAllFilters,
    filters,
    hasActiveFilters,
  } = useBrowseFilters();

  const { data: genres } = useGenres();
  const { data: franchises } = useFranchises();
  const { data: tags } = useTags();

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useGamesInfinite(filters);

  const games = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);

  const handleLoadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);
  const sentinelRef = useInfiniteScroll(handleLoadMore, {
    enabled: hasNextPage && !isFetchingNextPage,
  });

  const franchiseName = useMemo(
    () => franchises?.find((f) => f.id === franchiseId)?.name,
    [franchises, franchiseId],
  );

  // Rend la zone résultats : pattern early-return uniforme avec les autres
  // routes (games.\$slug, video player) plutôt qu'un ternaire imbriqué.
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
            hasActiveFilters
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
        {/* role="status" + aria-live : annonce le chargement de la page
            suivante aux screen readers. */}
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
      <div className="px-4 pt-6 pb-3 sm:px-6 lg:px-8">
        <h1 className="mb-3 font-bold text-2xl text-text sm:text-3xl">Explorer</h1>
        <SearchBar value={search} onChange={setSearch} placeholder="Rechercher un jeu" />
        <div className="mt-3 flex items-center justify-between">
          <p className="text-sm text-text-muted">
            {games.length} jeu{games.length > 1 ? "x" : ""}
            {hasNextPage ? "+" : ""}
          </p>
          <button
            type="button"
            onClick={toggleOrdering}
            className="flex items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
          >
            {ordering === "-created_at" ? (
              <Clock size={14} strokeWidth={2} />
            ) : (
              <ArrowDownAZ size={14} strokeWidth={2} />
            )}
            {ordering === "-created_at" ? "Récents" : "A → Z"}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {franchiseId !== undefined ? (
            <button
              type="button"
              onClick={() => setFranchiseId(undefined)}
              className="inline-flex items-center gap-2 rounded-full bg-accent-muted/30 px-3 py-1.5 text-sm transition-opacity hover:opacity-80"
            >
              <span className="font-semibold text-accent-to text-xs uppercase tracking-wider">
                Franchise
              </span>
              <span className="font-medium text-text">{franchiseName ?? franchiseId}</span>
              <X size={14} className="text-text" strokeWidth={2.5} />
            </button>
          ) : null}
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="font-medium text-sm text-text-muted underline-offset-2 transition-colors hover:text-text hover:underline"
            >
              Effacer tous les filtres
            </button>
          ) : null}
        </div>
      </div>

      {genres && genres.length > 0 ? (
        <div className="mb-4">
          <GenreFilterChips genres={genres} selectedIds={genreIds} onToggle={toggleGenre} />
        </div>
      ) : null}

      {tags && tags.length > 0 ? (
        <div className="mb-4">
          <TagFilterChips tags={tags} selectedIds={tagIds} onToggle={toggleTag} />
        </div>
      ) : null}

      <div className="px-4 sm:px-6 lg:px-8">{renderResults()}</div>

      {/* SEO : index complet des genres/tags rendu en HTML initial (les bots
          qui crawl /browse trouvent les <a href> de chaque variante filtrée
          et indexent les sous-pages thématiques) MAIS replié dans un
          <details> par défaut → l'utilisateur garde une UI propre, scalable
          à 100+ catégories. Le contenu interne reste dans le DOM même
          quand le widget est fermé : Googlebot, Bingbot, etc. l'indexent.
          Cf. https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics */}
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
