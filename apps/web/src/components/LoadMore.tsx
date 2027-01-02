import { LoaderCircle, RefreshCw, TriangleAlert } from "lucide-react";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";

interface RetryNoticeProps {
  message: string;
  onRetry: () => void;
}

export function RetryNotice({ message, onRetry }: RetryNoticeProps) {
  return <MoreAction message={message} onClick={onRetry} />;
}

/** Conserver le même bouton et son focus pendant les trois états de pagination. */
function MoreAction({
  message,
  onClick,
  loading,
  label,
}: {
  message?: string;
  onClick: () => void;
  loading?: boolean;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 py-5 text-center text-sm">
      {message && (
        <p role="alert" className="flex items-center gap-2 text-status-error">
          <TriangleAlert size={16} aria-hidden className="shrink-0" /> {message}
        </p>
      )}
      <button
        type="button"
        className="action-secondary aria-disabled:cursor-wait"
        onClick={() => {
          if (!loading) onClick();
        }}
        aria-disabled={loading || undefined}
        aria-busy={loading || undefined}
      >
        {loading ? (
          <LoaderCircle aria-hidden size={16} className="animate-spin" />
        ) : message ? (
          <RefreshCw aria-hidden size={16} />
        ) : null}
        {loading ? "Chargement…" : message ? "Réessayer" : label}
      </button>
      {loading && (
        <span className="sr-only" role="status" aria-label="Chargement">
          Chargement en cours
        </span>
      )}
    </div>
  );
}

interface LoadMoreProps {
  items: "jeux" | "playlists" | "sessions";
  loading: boolean;
  failed: boolean;
  onLoadMore: () => void;
}

export function LoadMore({ items, loading, failed, onLoadMore }: LoadMoreProps) {
  const sentinelRef = useInfiniteScroll(onLoadMore, {
    enabled: !loading && !failed,
    rootMargin: "200px",
  });
  return (
    <>
      <div ref={sentinelRef} data-load-more={items} aria-hidden className="h-1" />
      <MoreAction
        onClick={onLoadMore}
        label={`Charger plus de ${items}`}
        loading={loading}
        message={failed && !loading ? "Impossible de charger la suite." : undefined}
      />
    </>
  );
}
