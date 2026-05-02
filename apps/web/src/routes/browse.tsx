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

function parseIdParam(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
}

export default function BrowseRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialGenre = parseIdParam(searchParams.get("genre"));
  const initialFranchise = parseIdParam(searchParams.get("franchise"));
  const initialTag = parseIdParam(searchParams.get("tag"));

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 500);
  const [genreIds, setGenreIds] = useState<number[]>(
    initialGenre !== undefined ? [initialGenre] : [],
  );
  const [franchiseId, setFranchiseId] = useState<number | undefined>(initialFranchise);
  const [tagIds, setTagIds] = useState<number[]>(initialTag !== undefined ? [initialTag] : []);
  const [ordering, setOrdering] = useState<Ordering>("-created_at");
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useDocumentMeta({
    title: "Explorer",
    description: "Parcourez tout le catalogue : recherche, genres, franchises.",
  });

  // Hydrate when navigation params change (Detail chips)
  useEffect(() => {
    if (initialGenre !== undefined && !genreIds.includes(initialGenre)) {
      setGenreIds([initialGenre]);
    }
  }, [initialGenre, genreIds]);

  useEffect(() => {
    if (initialFranchise !== undefined) setFranchiseId(initialFranchise);
  }, [initialFranchise]);

  useEffect(() => {
    if (initialTag !== undefined && !tagIds.includes(initialTag)) {
      setTagIds([initialTag]);
    }
  }, [initialTag, tagIds]);

  // Strip params from URL once consumed (so back button doesn't reapply)
  // biome-ignore lint/correctness/useExhaustiveDependencies: only run on mount
  useEffect(() => {
    if (searchParams.has("genre") || searchParams.has("franchise") || searchParams.has("tag")) {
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
      genres: genreIds.length > 0 ? genreIds : undefined,
      franchise: franchiseId,
      tags: tagIds.length > 0 ? tagIds : undefined,
      ordering,
    }),
    [debouncedSearch, genreIds, franchiseId, tagIds, ordering],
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

  const franchiseName = useMemo(
    () => franchises?.find((f) => f.id === franchiseId)?.name,
    [franchises, franchiseId],
  );

  const toggleGenre = (id: number) =>
    setGenreIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const toggleTag = (id: number) =>
    setTagIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const toggleOrdering = () => setOrdering((o) => (o === "-created_at" ? "name" : "-created_at"));

  const clearAllFilters = () => {
    setSearch("");
    setGenreIds([]);
    setFranchiseId(undefined);
    setTagIds([]);
    toast.success("Filtres effacés");
  };

  const hasActiveFilters =
    search.length > 0 || genreIds.length > 0 || franchiseId !== undefined || tagIds.length > 0;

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
