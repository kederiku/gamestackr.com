import { Skeleton } from "../Skeleton";

/** Réserve la même place que le panorama et les deux colonnes de la fiche. */
export function GameDetailSkeleton() {
  return (
    <div className="page-shell pb-12" role="status" aria-label="Chargement de la fiche jeu">
      <Skeleton className="my-4 h-6 w-2/3 max-w-64" />
      <div className="spotlight spotlight-panel">
        <div className="spotlight-body pb-6">
          <Skeleton className="h-10 w-2/3 sm:h-12 lg:h-14" />
          <Skeleton className="mt-3 h-4 w-48" />
          <Skeleton className="mt-5 h-16 w-full" />
          <Skeleton className="mt-5 h-12 w-44 rounded-button" />
        </div>
      </div>
      <Skeleton className="mt-4 h-16 w-full lg:hidden" />

      {/* Grille 2-col desktop : main + sidebar */}
      <div className="mt-2 lg:mt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
        <div className="min-w-0">
          {/* Section nav placeholder */}
          <div className="mb-6 flex gap-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-16" />
          </div>
          {/* Section content placeholders */}
          <div className="space-y-4">
            <Skeleton className="h-7 w-40" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: skeleton placeholders, no dynamic keys needed
                <Skeleton key={i} className="aspect-[2/3] w-full" />
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar placeholder (desktop only) */}
        <aside className="hidden lg:block">
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: skeleton placeholders
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
