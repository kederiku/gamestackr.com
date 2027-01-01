import { cn } from "@/lib/cn";

/** Le lien et sa destination restent à la charge de la surface hôte. */
export function Brand({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2", className)}>
      <img src="/favicon.svg" width={34} height={34} alt="" className="shrink-0" />
      <span
        className={cn(
          "font-display font-extrabold text-[1.75rem] text-text uppercase leading-none tracking-tight",
          compact && "sr-only",
        )}
      >
        <span>Game</span>
        <span>Stackr</span>
      </span>
    </span>
  );
}
