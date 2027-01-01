import type { components } from "@gamestackr/api-types";
import { HeroStat } from "@/components/taxonomy/HeroStat";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioStatBannerProps {
  company: CompanyDetail;
}

export function StudioStatBanner({ company }: StudioStatBannerProps) {
  const eventsCount = company.events?.length ?? 0;
  const stats = [
    { label: "Jeux", count: company.games_count },
    { label: "Développés", count: company.developed_count },
    { label: "Édités", count: company.published_count },
    { label: "Événements", count: eventsCount },
  ].filter((s) => s.count > 0);

  if (stats.length === 0) return null;

  return (
    <dl className="grid grid-cols-2 gap-5 border-bg-divider border-y py-5 sm:flex sm:gap-12">
      {stats.map((s) => (
        <HeroStat key={s.label} value={s.count} label={s.label} />
      ))}
    </dl>
  );
}
