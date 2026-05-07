import { useLocalSearchParams } from "expo-router";
import { useFranchise, useGamesByFranchise } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";

export default function FranchiseHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: franchise, isLoading: isFranchiseLoading, isError } = useFranchise(slug);
  const { data: gamesData, isLoading: isGamesLoading } = useGamesByFranchise(franchise?.id);

  return (
    <TaxonomyHubScreen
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
