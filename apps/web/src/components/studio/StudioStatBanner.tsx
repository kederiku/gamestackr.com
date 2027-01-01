import type { components } from "@gamestackr/api-types";
import { StatBanner } from "@/components/taxonomy/HeroStat";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioStatBannerProps {
  company: CompanyDetail;
}

export function StudioStatBanner({ company }: StudioStatBannerProps) {
  const eventsCount = company.events?.length ?? 0;
  const stats = [
    { label: "Jeux", value: company.games_count },
    { label: "Développés", value: company.developed_count },
    { label: "Édités", value: company.published_count },
    { label: "Événements", value: eventsCount },
  ].filter((s) => s.value > 0);

  return <StatBanner stats={stats} />;
}
