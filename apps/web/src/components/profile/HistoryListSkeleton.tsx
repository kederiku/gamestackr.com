import { Skeleton } from "@/components/Skeleton";

/**
 * Placeholder de la liste `/profile/history` pendant le 1er fetch —
 * silhouette de 5 rows (thumbnail + 3 lignes de texte) pour éviter le saut
 * visuel à la résolution. Extrait de la route avec `HistoryRow`.
 */
export function HistoryListSkeleton() {
  return (
    <ul aria-hidden="true" className="space-y-3">
      {[0, 1, 2, 3, 4].map((i) => (
        <li
          key={i}
          className="flex items-stretch gap-3 rounded-card border border-white/[0.05] bg-bg-card/70 p-3 sm:gap-4 sm:p-4"
        >
          <Skeleton className="aspect-video w-[120px] shrink-0 rounded-md sm:w-[160px]" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-40" />
          </div>
        </li>
      ))}
    </ul>
  );
}
