import { Skeleton } from "@/components/Skeleton";

export function HistoryListSkeleton() {
  return (
    <ul aria-hidden="true" className="divide-y divide-bg-divider">
      {[0, 1, 2, 3, 4].map((i) => (
        <li key={i} className="flex items-center gap-3 py-4 pr-14 sm:gap-5">
          <Skeleton className="aspect-video w-24 shrink-0 rounded-button sm:w-48" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </li>
      ))}
    </ul>
  );
}
