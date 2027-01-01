interface HeroStatProps {
  value: number | string;
  label: string;
}

export function HeroStat({ value, label }: HeroStatProps) {
  return (
    <div className="flex flex-col-reverse gap-1">
      <dt className="text-text-muted text-xs sm:text-sm">{label}</dt>
      <dd className="h-display-lg text-accent tabular-nums">{value}</dd>
    </div>
  );
}
