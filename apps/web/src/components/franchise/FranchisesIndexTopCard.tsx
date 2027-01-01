import type { components } from "@gamestackr/api-types";
import { RankedLink } from "@/components/taxonomy/RankedLink";
import { formatYearRange } from "./formatYearRange";

type Franchise = components["schemas"]["Franchise"];

interface FranchisesIndexTopCardProps {
  franchise: Franchise & { slug: string };
}

export function FranchisesIndexTopCard({ franchise }: FranchisesIndexTopCardProps) {
  return (
    <RankedLink
      to={`/franchises/${franchise.slug}`}
      title={franchise.name}
      subtitle={formatYearRange(franchise.first_release_year, franchise.last_release_year)}
      count={franchise.games_count}
    />
  );
}
