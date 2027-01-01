import { useInfiniteScroll } from "@/lib/useInfiniteScroll";
import { LoadingSpinner } from "./LoadingSpinner";

export function RetryNotice({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-center gap-3 py-6 text-center text-sm text-text-muted"
    >
      {message}
      <button type="button" className="action-secondary" onClick={() => onRetry()}>
        Réessayer
      </button>
    </div>
  );
}

interface LoadMoreProps {
  items: "jeux" | "playlists";
  loading: boolean;
  failed: boolean;
  onLoadMore: () => void;
}

/** Le bouton garde la pagination accessible sans défilement. Une erreur exige une relance manuelle. */
export function LoadMore({ items, loading, failed, onLoadMore }: LoadMoreProps) {
  const sentinelRef = useInfiniteScroll(onLoadMore, {
    enabled: !loading && !failed,
    rootMargin: "200px",
  });
  return (
    <>
      <div
        ref={sentinelRef}
        role="status"
        aria-label={`Chargement de plus de ${items}`}
        className="h-1"
      />
      {failed && !loading ? (
        <RetryNotice message="Impossible de charger la suite." onRetry={onLoadMore} />
      ) : (
        <div className="flex justify-center py-6">
          {loading ? (
            <LoadingSpinner size="sm" />
          ) : (
            <button type="button" className="action-secondary" onClick={() => onLoadMore()}>
              Charger plus de {items}
            </button>
          )}
        </div>
      )}
    </>
  );
}
