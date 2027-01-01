import type { components } from "@gamestackr/api-types";
import { memo } from "react";
import { RankedLink } from "@/components/taxonomy/RankedLink";

interface StudiosIndexTopCardProps {
  studio: components["schemas"]["Company"] & { slug: string };
}

function StudiosIndexTopCardImpl({ studio }: StudiosIndexTopCardProps) {
  return (
    <RankedLink
      to={`/studios/${studio.slug}`}
      title={studio.name}
      logo={studio.logo_url}
      subtitle={[studio.country?.name, studio.founded_year].filter(Boolean).join(" · ")}
      count={studio.games_count}
    />
  );
}

export const StudiosIndexTopCard = memo(StudiosIndexTopCardImpl);
