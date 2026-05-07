import { useParams } from "react-router";
import { useFranchise, useGamesByFranchise } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

export default function FranchiseHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: franchise, isLoading: isFranchiseLoading, isError } = useFranchise(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByFranchise(franchise?.id);

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="franchises"
      name={franchise?.name}
      description={franchise?.description}
      gamesCount={franchise?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isFranchiseLoading || isGamesLoading}
      isError={isError}
    />
  );
}
