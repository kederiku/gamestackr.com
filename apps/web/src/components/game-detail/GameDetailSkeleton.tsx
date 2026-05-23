import { Skeleton } from "../Skeleton";

/**
 * Skeleton complet de la fiche jeu — anti-CLS avant l'arrivée des données.
 *
 * WHY : mime exactement la structure réelle (hero clamp + title block +
 *   grille 2-col desktop sidebar 300px + sections). Remplace l'ancien
 *   `LoadingSpinner fullHeight` qui causait un layout shift à la résolution.
 *   Important pour les Core Web Vitals (CLS).
 * STRUCTURE : breadcrumbs placeholder + hero + title block overlap + mobile
 *   accordion teaser + grid 2-col (main avec section nav + cards / sidebar
 *   méta) cohérents avec `GameHero` / `GameMetaSidebar` / `GameSectionNav`.
 * DEPS : `Skeleton` (composant frère).
 */
export function GameDetailSkeleton() {
  return (
    <div className="pb-12" role="status" aria-label="Chargement de la fiche jeu">
      {/* Breadcrumbs placeholder */}
      <div className="mx-auto max-w-[1680px] pt-5 pb-4">
        <Skeleton className="h-6 w-64 rounded-full" />
      </div>

      {/* Hero image placeholder */}
      <div className="relative mx-auto max-w-[1680px]">
        <div className="h-[clamp(220px,38vh,520px)] overflow-hidden">
          <Skeleton className="size-full rounded-none" />
        </div>
      </div>

      {/* Title block placeholder (overlap -mt-20 comme le vrai) */}
      <div className="relative z-10 mx-auto -mt-20 max-w-[1680px] px-4 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-2/3 sm:h-12 lg:h-14" />
        <Skeleton className="mt-3 h-4 w-48" />
        <Skeleton className="mt-5 h-12 w-44 rounded-button" />
        <div className="mt-5 max-w-prose space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>

      {/* Mobile accordion placeholder */}
      <div className="mx-auto mt-6 max-w-[1680px] border-bg-divider/40 border-t border-b lg:hidden">
        <div className="px-4 py-3">
          <Skeleton className="h-4 w-32" />
        </div>
      </div>

      {/* Grille 2-col desktop : main + sidebar */}
      <div className="mx-auto mt-2 max-w-[1680px] px-4 sm:px-6 lg:mt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8 lg:px-8">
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
