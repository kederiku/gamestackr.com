import { cn } from "@/lib/cn";

interface SkeletonProps {
  className?: string;
}

/** Le parent annonce une seule fois la zone en attente. */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative overflow-hidden rounded-lg bg-bg-chip", className)}
    >
      <div className="absolute inset-0 bg-linear-to-r from-transparent via-text/5 to-transparent motion-safe:animate-[shimmer_1.6s_ease-in-out_infinite]" />
    </div>
  );
}

export function SkeletonCard({ className }: SkeletonProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Skeleton className="aspect-[2/3] w-full rounded-card" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-3 w-1/3" />
    </div>
  );
}
