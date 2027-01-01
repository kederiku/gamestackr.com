import { cn } from "@/lib/cn";

interface HeroStatProps {
  value: number | string;
  label: string;
}

export function HeroStat({ value, label }: HeroStatProps) {
  return (
    <div className="flex min-w-0 flex-col-reverse gap-1 wrap-anywhere">
      <dt className="text-text-muted text-xs sm:text-sm">{label}</dt>
      <dd className="h-display-lg text-accent tabular-nums">{value}</dd>
    </div>
  );
}

/** Les trois chiffres d’un studio tiennent sur une ligne. Pour quatre données
 * dont une durée longue, garder deux colonnes sur petit écran. */
export function StatBanner({ stats }: { stats: readonly HeroStatProps[] }) {
  if (!stats.length) return null;
  return (
    <dl
      className={cn(
        "grid items-start gap-x-3 gap-y-3 border-y border-bg-divider py-4 sm:flex sm:flex-wrap sm:gap-x-12 sm:py-5",
        stats.length === 3 ? "grid-cols-3" : "grid-cols-2",
      )}
    >
      {stats.map((stat) => (
        <HeroStat key={stat.label} {...stat} />
      ))}
    </dl>
  );
}
