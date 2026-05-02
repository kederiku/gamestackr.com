import { requireSlug, useDebounced } from "@gamestackr/api-client";
import { ArrowDownAZ, Clock, SearchX, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { useFranchises, useGamesInfinite, useGenres, useTags } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { GameCardGrid } from "@/components/GameCardGrid";
import { GenreFilterChips } from "@/components/GenreFilterChips";
import { SearchBar } from "@/components/SearchBar";
import { SkeletonCard } from "@/components/Skeleton";
import { TagFilterChips } from "@/components/TagFilterChips";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

type Ordering = "name" | "-created_at";

export default function BrowseRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialGenre = searchParams.get("genre");
  const initialFranchise = searchParams.get("franchise");
  const initialTag = searchParams.get("tag");

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 500);
  const [genreSlugs, setGenreSlugs] = useState<string[]>(initialGenre ? [initialGenre] : []);
  const [franchiseSlug, setFranchiseSlug] = useState<string | undefined>(
    initialFranchise ?? undefined,
  );
  const [tagSlugs, setTagSlugs] = useState<string[]>(initialTag ? [initialTag] : []);
  const [ordering, setOrdering] = useState<Ordering>("-created_at");
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useDocumentMeta({
    title: "Explorer",
    description: "Parcourez tout le catalogue : recherche, genres, franchises.",
  });

  // Hydrate when navigation params change (Detail chips)
  useEffect(() => {
    if (initialGenre && !genreSlugs.includes(initialGenre)) {
      setGenreSlugs([initialGenre]);
    }
  }, [initialGenre, genreSlugs]);

  useEffect(() => {
    if (initialFranchise) setFranchiseSlug(initialFranchise);
  }, [initialFranchise]);

  useEffect(() => {
    if (initialTag && !tagSlugs.includes(initialTag)) {
      setTagSlugs([initialTag]);
    }
  }, [initialTag, tagSlugs]);

  // Strip params from URL once consumed (so back button doesn't reapply)
  // biome-ignore lint/correctness/useExhaustiveDependencies: only run on mount
  useEffect(() => {
    if (initialGenre || initialFranchise || initialTag) {
      const next = new URLSearchParams(searchParams);
      next.delete("genre");
      next.delete("franchise");
      next.delete("tag");
      setSearchParams(next, { replace: true });
    }
  }, []);

  const { data: genres } = useGenres();
  const { data: franchises } = useFranchises();
  const { data: tags } = useTags();

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      genres: genreSlugs.length > 0 ? genreSlugs : undefined,
      franchise: franchiseSlug,
      tags: tagSlugs.length > 0 ? tagSlugs : undefined,
      ordering,
    }),
    [debouncedSearch, genreSlugs, franchiseSlug, tagSlugs, ordering],
  );

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useGamesInfinite(filters);

  const games = useMemo(() => data?.pages.flatMap((p) => p.results) ?? [], [data]);

  // Infinite scroll
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const totalCount = data?.pages[0]?.count ?? 0;
  const franchiseName = useMemo(
    () => franchises?.find((f) => f.slug === franchiseSlug)?.name ?? franchiseSlug,
    [franchises, franchiseSlug],
  );

  const toggleGenre = (slug: string) =>
    setGenreSlugs((current) =>
      current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug],
    );

  const toggleTag = (slug: string) =>
    setTagSlugs((current) =>
      current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug],
    );

  const toggleOrdering = () => setOrdering((o) => (o === "-created_at" ? "name" : "-created_at"));

  const clearAllFilters = () => {
    setSearch("");
    setGenreSlugs([]);
    setFranchiseSlug(undefined);
    setTagSlugs([]);
    toast.success("Filtres effacés");
  };

  const hasActiveFilters =
    search.length > 0 || genreSlugs.length > 0 || Boolean(franchiseSlug) || tagSlugs.length > 0;

  return (
    <div className="mx-auto max-w-7xl pb-8">
      <div className="px-4 pt-6 pb-3 sm:px-6 lg:px-8">
        <h1 className="mb-3 font-bold text-2xl text-text sm:text-3xl">Explorer</h1>
        <SearchBar value={search} onChange={setSearch} placeholder="Rechercher un jeu" />
        <div className="mt-3 flex items-center justify-between">
          <p className="text-sm text-text-muted">
            {totalCount} jeu{totalCount > 1 ? "x" : ""}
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
          {franchiseSlug ? (
            <button
              type="button"
              onClick={() => setFranchiseSlug(undefined)}
              className="inline-flex items-center gap-2 rounded-full bg-accent-muted/30 px-3 py-1.5 text-sm transition-opacity hover:opacity-80"
            >
              <span className="font-semibold text-accent-to text-xs uppercase tracking-wider">
                Franchise
              </span>
              <span className="font-medium text-text">{franchiseName}</span>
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
          <GenreFilterChips genres={genres} selectedSlugs={genreSlugs} onToggle={toggleGenre} />
        </div>
      ) : null}

      {tags && tags.length > 0 ? (
        <div className="mb-4">
          <TagFilterChips tags={tags} selectedSlugs={tagSlugs} onToggle={toggleTag} />
        </div>
      ) : null}

      <div className="px-4 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: skeleton placeholder
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : games.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Aucun jeu trouvé"
            description={
              hasActiveFilters
                ? "Essayez avec d'autres mots-clés ou retirez des filtres."
                : "Le catalogue est vide pour l'instant."
            }
          />
        ) : (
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
            <div ref={sentinelRef} className="h-1" />
            {isFetchingNextPage ? (
              <div className="flex justify-center py-8">
                <div className="size-6 animate-spin rounded-full border-2 border-accent-to border-t-transparent" />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
