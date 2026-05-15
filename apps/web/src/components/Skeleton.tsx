import { cn } from "@/lib/cn";

interface SkeletonProps {
  className?: string;
}

/** Placeholder de chargement avec effet shimmer : un dégradé clair balaye
 *  le bloc de gauche à droite en boucle (1.5s). Plus engageant que le
 *  simple `animate-pulse`, signal clair que ça charge sans être agressif.
 *  Le keyframe `shimmer` est défini dans globals.css. */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative overflow-hidden rounded-lg bg-bg-chip", className)}
    >
      <div className="absolute inset-0 animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-bg-elevated/50 to-transparent" />
    </div>
  );
}

interface SkeletonCardProps {
  className?: string;
}

export function SkeletonCard({ className }: SkeletonCardProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Skeleton className="aspect-[2/3] w-full" />
      <Skeleton className="h-3.5 w-3/4" />
    </div>
  );
}
