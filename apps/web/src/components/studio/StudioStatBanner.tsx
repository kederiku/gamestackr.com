import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { StatBanner } from "@/components/taxonomy/HeroStat";

type CompanyDetail = components["schemas"]["CompanyDetail"];

interface StudioStatBannerProps {
  company: CompanyDetail;
}

export function StudioStatBanner({ company }: StudioStatBannerProps) {
  const eventsCount = company.events?.length ?? 0;
  const stats = [
    { label: pluralize(company.games_count, "Jeu", "Jeux"), value: company.games_count },
    { label: pluralize(company.developed_count, "Développé"), value: company.developed_count },
    { label: pluralize(company.published_count, "Édité"), value: company.published_count },
    { label: pluralize(eventsCount, "Événement"), value: eventsCount },
  ].filter((s) => s.value > 0);

  return <StatBanner stats={stats} />;
}
