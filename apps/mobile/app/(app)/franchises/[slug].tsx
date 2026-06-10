import { Redirect, useLocalSearchParams } from "expo-router";
import { api } from "@/api/queries";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";

export default function FranchiseHubScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const {
    data: franchise,
    isLoading: isFranchiseLoading,
    isError,
  } = api.useFranchise(slug || undefined);
  const { data: gamesData, isLoading: isGamesLoading } = api.useGamesByFranchise(franchise?.id);

  if (!slug) return <Redirect href="/(app)/franchises" />;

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
