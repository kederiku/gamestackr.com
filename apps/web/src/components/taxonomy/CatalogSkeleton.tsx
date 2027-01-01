import { Skeleton } from "@/components/Skeleton";

/** Les catégories ont une introduction puis une liste de groupes ou des liens courts. */
export function CatalogSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Chargement du catalogue"
      className="page-shell min-h-[60vh] py-6"
    >
      <Skeleton className="mb-9 h-4 w-44" />
      <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <Skeleton className="h-12 w-60 max-w-full" />
        <Skeleton className="h-11 w-full max-w-sm rounded-button" />
      </div>
      {compact ? (
        <div className="flex flex-wrap gap-3">
          {Array.from({ length: 18 }, (_, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: formes fixes sans interactions
            <Skeleton key={index} className={index % 3 === 0 ? "h-11 w-36" : "h-11 w-24"} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((id) => (
            <Skeleton key={id} className="h-24 rounded-card" />
          ))}
        </div>
      )}
    </div>
  );
}
